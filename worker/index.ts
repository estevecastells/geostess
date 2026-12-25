import { getLocations, type GameMode, type Location } from "../src/data/locations";
import { countries, type Country } from "../src/data/countries";
import { buildFlagChoices, buildFlagHint, getCountryFlag } from "../src/data/flags";
import { populationData, type PopulationData } from "../src/data/population";
import { filterCountriesByRegion, filterLocationsByRegion, getCountryRegion, type RegionId } from "../src/data/regions";
import { calculateCityPoints, calculateCountryPoints, calculateDistance, isFuzzyCountryMatch } from "../src/lib/scoring";

interface D1RunResult {
  success: boolean;
  meta?: { changes?: number };
}

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<D1RunResult>;
}

interface D1DatabaseBinding {
  prepare(query: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<D1RunResult[]>;
}

interface Env {
  DB: D1DatabaseBinding;
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
}

type TurnMode = "turns" | "simultaneous";

interface RoomRow {
  code: string;
  host_player_id: string;
  status: "lobby" | "playing" | "finished";
  phase: "lobby" | "question" | "result" | "finished";
  mode: GameMode;
  turn_mode: TurnMode;
  turn_seconds: number;
  region: RegionId;
  total_rounds: number;
  radius_multiplier: number;
  hide_country_name: number;
  current_round: number;
  current_player_index: number;
  question_key: string | null;
  question_json: string | null;
  question_started_at: number | null;
  result_json: string | null;
  used_question_keys: string;
  revision: number;
  created_at: number;
  updated_at: number;
}

interface PlayerRow {
  id: string;
  room_code: string;
  token: string;
  name: string;
  seat: number;
  score: number;
  last_seen: number;
  created_at: number;
}

interface RoundGuessRow {
  id: string;
  room_code: string;
  round_number: number;
  player_id: string;
  guess_json: string;
  points: number;
  distance: number | null;
  created_at: number;
}

type StoredQuestion =
  | {
      kind: "map";
      key: string;
      mode: "countries" | "cities";
      name: string;
      displayName: string;
      lat: number;
      lng: number;
    }
  | {
      kind: "flag";
      key: string;
      mode: "flags";
      name: string;
      lat: number;
      lng: number;
    }
  | {
      kind: "population" | "rank";
      key: string;
      mode: "population" | "rank";
      country: PopulationData;
    };

const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const SUPPORTED_MODES = new Set<GameMode>(["countries", "cities", "flags", "population", "rank"]);
const SUPPORTED_REGIONS = new Set<RegionId>(["all", "europe", "americas", "asia", "africa", "oceania"]);
const SUPPORTED_TURN_MODES = new Set<TurnMode>(["turns", "simultaneous"]);
const ROOM_LIMIT = 10;
const MAX_BODY_BYTES = 16_384;

class HttpError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

function json(data: unknown, status = 200, extraHeaders?: Record<string, string>) {
  return Response.json(data, {
    status,
    headers: {
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      ...extraHeaders,
    },
  });
}

function cacheControlForPath(pathname: string): { header: string; edgeCacheable: boolean } {
  if (pathname.startsWith("/assets/") || /^\/workbox-[^/]+\.js$/.test(pathname)) {
    return { header: "public, max-age=31536000, immutable", edgeCacheable: true };
  }
  if (pathname === "/sw.js") {
    return { header: "public, max-age=0, must-revalidate", edgeCacheable: false };
  }
  if (pathname === "/manifest.webmanifest" || pathname === "/robots.txt") {
    return { header: "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400", edgeCacheable: true };
  }
  if (/\.(?:ico|png|svg|webp|jpg|jpeg|woff2?)$/i.test(pathname)) {
    return { header: "public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800", edgeCacheable: true };
  }
  return { header: "public, max-age=0, must-revalidate", edgeCacheable: false };
}

async function serveAssetWithCache(
  request: Request,
  env: Env,
  ctx?: { waitUntil(promise: Promise<unknown>): void },
): Promise<Response> {
  const url = new URL(request.url);
  const isCacheableMethod = request.method === "GET" || request.method === "HEAD";
  const { header: cacheControl, edgeCacheable } = cacheControlForPath(url.pathname);
  const edgeCache =
    isCacheableMethod && edgeCacheable && typeof caches !== "undefined"
      ? (caches as unknown as { default?: Cache }).default
      : undefined;
  const cacheKey = edgeCache ? new Request(url.toString(), { method: "GET" }) : null;

  if (edgeCache && cacheKey) {
    const cached = await edgeCache.match(cacheKey);
    if (cached) {
      const hitHeaders = new Headers(cached.headers);
      hitHeaders.set("x-worker-cache", "HIT");
      return new Response(request.method === "HEAD" ? null : cached.body, {
        status: cached.status,
        statusText: cached.statusText,
        headers: hitHeaders,
      });
    }
  }

  const assetResponse = await env.ASSETS.fetch(request);
  if (!isCacheableMethod || assetResponse.status !== 200) {
    return assetResponse;
  }

  const headers = new Headers(assetResponse.headers);
  headers.set("cache-control", cacheControl);
  headers.set("x-content-type-options", "nosniff");
  headers.set("referrer-policy", "strict-origin-when-cross-origin");
  headers.set("x-frame-options", "DENY");
  headers.set("x-worker-cache", edgeCacheable ? "MISS" : "BYPASS");

  const response = new Response(assetResponse.body, {
    status: assetResponse.status,
    statusText: assetResponse.statusText,
    headers,
  });

  if (edgeCache && cacheKey && request.method === "GET") {
    const putPromise = edgeCache.put(cacheKey, response.clone());
    if (ctx?.waitUntil) ctx.waitUntil(putPromise);
    else await putPromise;
  }

  return response;
}

function apiError(message: string, status = 400) {
  return json({ error: message }, status);
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_BODY_BYTES) throw new HttpError("Request is too large.", 413);

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    throw new HttpError("Invalid JSON body.", 400);
  }
  if (new TextEncoder().encode(rawText).byteLength > MAX_BODY_BYTES) {
    throw new HttpError("Request is too large.", 413);
  }

  let body: unknown;
  try {
    body = JSON.parse(rawText);
  } catch {
    throw new HttpError("Invalid JSON body.", 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError("Invalid request body.", 400);
  return body as Record<string, unknown>;
}

function sanitizeName(value: unknown) {
  if (typeof value !== "string") throw new HttpError("Enter a nickname.", 400);
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length < 1 || name.length > 24) throw new HttpError("Nickname must be between 1 and 24 characters.", 400);
  return name;
}

function sanitizeCode(value: string) {
  const code = value.trim().toUpperCase();
  if (!/^[A-Z2-9]{6}$/.test(code)) throw new HttpError("Room code must contain 6 letters or numbers.", 400);
  return code;
}

function sanitizeDateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new HttpError("Invalid date key.", 400);
  return value;
}

function randomRoomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (byte) => ROOM_CODE_ALPHABET[byte % ROOM_CODE_ALPHABET.length]).join("");
}

function clamp(value: unknown, min: number, max: number, fallback: number) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function selectQuestion(mode: GameMode, usedKeys: string[], region: RegionId = "all"): { question: StoredQuestion; resetUsed: boolean } {
  if (mode === "flags") {
    const all = filterCountriesByRegion(countries, region);
    const unused = all.filter((c) => !usedKeys.includes(`flags:${c.name}`));
    const pool = unused.length > 0 ? unused : all;
    const picked = pool[Math.floor(Math.random() * pool.length)] as Country;
    return {
      question: { kind: "flag", key: `flags:${picked.name}`, mode: "flags", name: picked.name, lat: picked.lat, lng: picked.lng },
      resetUsed: unused.length === 0,
    };
  }

  if (mode === "population" || mode === "rank") {
    const filtered = region === "all" ? populationData : populationData.filter((c) => getCountryRegion(c.country) === region);
    const all = filtered.length > 0 ? filtered : populationData;
    const unused = all.filter((c) => !usedKeys.includes(`${mode}:${c.country}`));
    const pool = unused.length > 0 ? unused : all;
    const picked = pool[Math.floor(Math.random() * pool.length)] as PopulationData;
    return {
      question: { kind: mode, key: `${mode}:${picked.country}`, mode, country: picked },
      resetUsed: unused.length === 0,
    };
  }

  const allQuestions = filterLocationsByRegion(getLocations(mode), region);
  const unused = allQuestions.filter((location) => !usedKeys.includes(`${mode}:${location.displayName}`));
  const pool = unused.length > 0 ? unused : allQuestions;
  const location = pool[Math.floor(Math.random() * pool.length)] as Location;
  return {
    question: {
      kind: "map",
      key: `${mode}:${location.displayName}`,
      mode,
      name: location.name,
      displayName: location.displayName,
      lat: location.lat,
      lng: location.lng,
    },
    resetUsed: unused.length === 0,
  };
}

async function loadRoom(db: D1DatabaseBinding, code: string) {
  return db.prepare("SELECT * FROM rooms WHERE code = ?").bind(code).first<RoomRow>();
}

async function loadPlayers(db: D1DatabaseBinding, code: string) {
  const result = await db
    .prepare("SELECT * FROM players WHERE room_code = ? ORDER BY seat ASC")
    .bind(code)
    .all<PlayerRow>();
  return result.results;
}

async function loadRoundGuesses(db: D1DatabaseBinding, code: string, roundNumber: number) {
  const result = await db
    .prepare("SELECT * FROM round_guesses WHERE room_code = ? AND round_number = ? ORDER BY created_at ASC")
    .bind(code, roundNumber)
    .all<RoundGuessRow>();
  return result.results;
}

async function authenticatePlayer(db: D1DatabaseBinding, code: string, request: Request) {
  const token = request.headers.get("x-player-token");
  if (!token || token.length > 128) return null;
  return db
    .prepare("SELECT * FROM players WHERE room_code = ? AND token = ?")
    .bind(code, token)
    .first<PlayerRow>();
}

function publicQuestion(room: RoomRow, question: StoredQuestion | null) {
  if (!question || room.status !== "playing") return null;
  if (question.kind === "flag") {
    return {
      kind: "flag" as const,
      label: "Identify this flag",
      instruction: "Type the country name",
      flag: getCountryFlag(question.name),
      choices: buildFlagChoices(question.name),
      hint: buildFlagHint(question.name),
    };
  }
  if (question.kind === "population") {
    return {
      kind: "population" as const,
      label: question.country.country,
      instruction: "Guess the 2024 population",
      populationPrompt: {
        country: question.country.country,
        area: question.country.area,
        density: question.country.density,
      },
    };
  }
  if (question.kind === "rank") {
    return {
      kind: "rank" as const,
      label: question.country.country,
      instruction: "Guess the global population rank",
      rankPrompt: {
        country: question.country.country,
        population2024: question.country.population2024,
      },
    };
  }
  const label =
    room.mode === "cities" && room.hide_country_name
      ? question.displayName.split(",")[0]
      : question.displayName;
  return {
    kind: "map" as const,
    label,
    instruction: room.mode === "countries" ? `Find ${label}` : `Locate ${label}`,
  };
}

async function buildRoomState(db: D1DatabaseBinding, room: RoomRow, viewer: PlayerRow) {
  const players = await loadPlayers(db, room.code);
  const turnMode: TurnMode = room.turn_mode === "simultaneous" ? "simultaneous" : "turns";
  const currentPlayer = turnMode === "turns" ? (players[room.current_player_index] ?? null) : null;
  const question = room.question_json ? (JSON.parse(room.question_json) as StoredQuestion) : null;
  const result = room.result_json ? JSON.parse(room.result_json) : null;
  const roundGuesses =
    turnMode === "simultaneous" && room.status === "playing"
      ? await loadRoundGuesses(db, room.code, room.current_round)
      : [];
  const answeredPlayerIds = roundGuesses.map((g) => g.player_id);
  const viewerHasAnswered = answeredPlayerIds.includes(viewer.id);

  return {
    code: room.code,
    status: room.status,
    phase: room.phase,
    mode: room.mode,
    turnMode,
    turnSeconds: room.turn_seconds ?? 0,
    region: (room.region ?? "all") as RegionId,
    totalRounds: room.total_rounds,
    radiusMultiplier: room.radius_multiplier,
    hideCountryName: Boolean(room.hide_country_name),
    currentRound: room.current_round,
    currentPlayerId: currentPlayer?.id ?? null,
    hostPlayerId: room.host_player_id,
    revision: room.revision,
    questionStartedAt: room.question_started_at ?? null,
    question: publicQuestion(room, question),
    result,
    answeredPlayerIds,
    players: players.map((player) => ({
      id: player.id,
      name: player.name,
      seat: player.seat,
      score: player.score,
      isHost: player.id === room.host_player_id,
    })),
    you: {
      id: viewer.id,
      isHost: viewer.id === room.host_player_id,
      isCurrentPlayer: turnMode === "simultaneous" ? (room.phase === "question" && !viewerHasAnswered) : viewer.id === currentPlayer?.id,
      hasAnswered: viewerHasAnswered,
    },
  };
}

async function createRoom(request: Request, env: Env) {
  const body = await readJson(request);
  const name = sanitizeName(body.name);
  const mode = typeof body.mode === "string" ? (body.mode as GameMode) : "countries";
  if (!SUPPORTED_MODES.has(mode)) throw new HttpError("This online game mode is not available yet.", 400);

  const turnMode = typeof body.turnMode === "string" && SUPPORTED_TURN_MODES.has(body.turnMode as TurnMode)
    ? (body.turnMode as TurnMode)
    : "turns";
  const region = typeof body.region === "string" && SUPPORTED_REGIONS.has(body.region as RegionId)
    ? (body.region as RegionId)
    : "all";
  const turnSeconds = Math.round(clamp(body.turnSeconds, 0, 120, 0));
  const totalRounds = Math.round(clamp(body.totalRounds, 1, 20, 5));
  const radiusMultiplier = clamp(body.radiusMultiplier, 0.5, 2, 1);
  const hideCountryName = mode === "cities" && Boolean(body.hideCountryName);
  let code = randomRoomCode();

  for (let attempt = 0; attempt < 5; attempt += 1) {
    if (!(await loadRoom(env.DB, code))) break;
    code = randomRoomCode();
  }

  if (await loadRoom(env.DB, code)) throw new Error("Could not create a unique room code. Try again.");

  const now = Date.now();
  const playerId = crypto.randomUUID();
  const token = crypto.randomUUID();

  await env.DB.batch([
    env.DB
      .prepare(
        `INSERT INTO rooms (
          code, host_player_id, status, phase, mode, turn_mode, turn_seconds, region,
          total_rounds, radius_multiplier, hide_country_name, current_round,
          current_player_index, used_question_keys, revision, created_at, updated_at
        ) VALUES (?, ?, 'lobby', 'lobby', ?, ?, ?, ?, ?, ?, ?, 1, 0, '[]', 1, ?, ?)`,
      )
      .bind(code, playerId, mode, turnMode, turnSeconds, region, totalRounds, radiusMultiplier, hideCountryName ? 1 : 0, now, now),
    env.DB
      .prepare(
        "INSERT INTO players (id, room_code, token, name, seat, score, last_seen, created_at) VALUES (?, ?, ?, ?, 0, 0, ?, ?)",
      )
      .bind(playerId, code, token, name, now, now),
  ]);

  const room = await loadRoom(env.DB, code);
  const player = await authenticatePlayer(env.DB, code, new Request(request.url, { headers: { "x-player-token": token } }));
  if (!room || !player) throw new Error("Room creation failed.");

  return json({ session: { code, playerId, token }, room: await buildRoomState(env.DB, room, player) }, 201);
}

async function joinRoom(code: string, request: Request, env: Env) {
  const room = await loadRoom(env.DB, code);
  if (!room) return apiError("Room not found.", 404);
  if (room.status !== "lobby") return apiError("This game has already started.", 409);

  const body = await readJson(request);
  const name = sanitizeName(body.name);

  const now = Date.now();
  const playerId = crypto.randomUUID();
  const token = crypto.randomUUID();
  let inserted: { id: string } | null = null;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      inserted = await env.DB
        .prepare(
          `INSERT INTO players (id, room_code, token, name, seat, score, last_seen, created_at)
           SELECT ?, ?, ?, ?, COALESCE((SELECT MAX(seat) + 1 FROM players WHERE room_code = ?), 0), 0, ?, ?
           WHERE EXISTS (SELECT 1 FROM rooms WHERE code = ? AND status = 'lobby')
             AND (SELECT COUNT(*) FROM players WHERE room_code = ?) < ?
           RETURNING id`,
        )
        .bind(playerId, code, token, name, code, now, now, code, code, ROOM_LIMIT)
        .first<{ id: string }>();
      break;
    } catch (error) {
      const msg = error instanceof Error ? error.message : "";
      if (attempt < 4 && msg.includes("UNIQUE")) continue;
      throw error;
    }
  }

  if (!inserted) {
    const latestRoom = await loadRoom(env.DB, code);
    if (!latestRoom) return apiError("Room not found.", 404);
    if (latestRoom.status !== "lobby") return apiError("This game has already started.", 409);
    return apiError("This room is full.", 409);
  }

  await env.DB
    .prepare("UPDATE rooms SET revision = revision + 1, updated_at = ? WHERE code = ? AND status = 'lobby'")
    .bind(Date.now(), code)
    .run();

  const updatedRoom = await loadRoom(env.DB, code);
  const player = await authenticatePlayer(env.DB, code, new Request(request.url, { headers: { "x-player-token": token } }));
  if (!updatedRoom || !player) throw new Error("Could not join the room.");

  return json({ session: { code, playerId, token }, room: await buildRoomState(env.DB, updatedRoom, player) }, 201);
}

async function getRoom(code: string, request: Request, env: Env) {
  const player = await authenticatePlayer(env.DB, code, request);
  if (!player) return apiError("Your room session is no longer valid.", 401);

  const room = await loadRoom(env.DB, code);
  if (!room) return apiError("Room not found.", 404);

  const now = Date.now();
  if (player.last_seen < now - 10_000) {
    await env.DB.prepare("UPDATE players SET last_seen = ? WHERE id = ?").bind(now, player.id).run();
  }

  const etag = `W/"${room.code}-${room.revision}-${player.id}"`;
  if (request.headers.get("if-none-match") === etag) {
    return new Response(null, {
      status: 304,
      headers: {
        "cache-control": "no-store",
        etag,
        "x-content-type-options": "nosniff",
      },
    });
  }

  return json({ room: await buildRoomState(env.DB, room, player) }, 200, { etag });
}

async function startRoom(code: string, request: Request, env: Env) {
  const player = await authenticatePlayer(env.DB, code, request);
  if (!player) return apiError("Your room session is no longer valid.", 401);

  const room = await loadRoom(env.DB, code);
  if (!room) return apiError("Room not found.", 404);
  if (player.id !== room.host_player_id) return apiError("Only the host can start the game.", 403);
  if (room.status !== "lobby") return apiError("The game has already started.", 409);

  const players = await loadPlayers(env.DB, code);
  if (players.length < 1) return apiError("Invite at least one player.", 409);

  const { question } = selectQuestion(room.mode, [], (room.region ?? "all") as RegionId);
  const now = Date.now();
  await env.DB
    .prepare(
      `UPDATE rooms SET
        status = 'playing', phase = 'question', current_round = 1,
        current_player_index = 0, question_key = ?, question_json = ?,
        question_started_at = ?, result_json = NULL, used_question_keys = ?,
        revision = revision + 1, updated_at = ?
      WHERE code = ? AND status = 'lobby'`,
    )
    .bind(question.key, JSON.stringify(question), now, JSON.stringify([question.key]), now, code)
    .run();

  const updatedRoom = await loadRoom(env.DB, code);
  if (!updatedRoom) throw new Error("Could not start the room.");
  return json({ room: await buildRoomState(env.DB, updatedRoom, player) });
}

function evaluateGuess(room: RoomRow, question: StoredQuestion, body: Record<string, unknown>) {
  if (question.kind === "map") {
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    const clickedCountryId = typeof body.clickedCountryId === "string" ? body.clickedCountryId.slice(0, 80) : undefined;
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      throw new HttpError("Choose a valid location on the map.", 400);
    }
    const distance = calculateDistance(lat, lng, question.lat, question.lng);
    const points =
      room.mode === "countries"
        ? calculateCountryPoints(clickedCountryId, question.name)
        : calculateCityPoints(distance, room.radius_multiplier);
    return {
      points,
      distance,
      guessPayload: { lat, lng, clickedCountryId },
      answer: question.displayName,
      targetLat: question.lat,
      targetLng: question.lng,
      guessLat: lat,
      guessLng: lng,
      clickedCountryId: clickedCountryId ?? null,
    };
  }

  if (question.kind === "flag") {
    const text = typeof body.answer === "string" ? body.answer.slice(0, 80) : "";
    const usedHint = Boolean(body.usedHint);
    const choiceMode = body.mode === "choices";
    const correct = text.trim().length > 0 && isFuzzyCountryMatch(text, question.name);
    const points = correct ? (choiceMode ? (usedHint ? 400 : 750) : (usedHint ? 500 : 1000)) : 0;
    return {
      points,
      distance: 0,
      guessPayload: { answer: text, usedHint, mode: choiceMode ? "choices" : "type" },
      answer: question.name,
      targetLat: question.lat,
      targetLng: question.lng,
      guessLat: question.lat,
      guessLng: question.lng,
      clickedCountryId: null,
      guessText: text || "(skipped)",
    };
  }

  if (question.kind === "population") {
    const guessNum = Number(body.populationGuess);
    if (!Number.isFinite(guessNum) || guessNum <= 0) {
      throw new HttpError("Enter a valid population estimate.", 400);
    }
    const actual = question.country.population2024;
    const pctOff = (Math.abs(actual - guessNum) / actual) * 100;
    const points = Math.round(Math.max(0, 1000 - pctOff * 10));
    return {
      points,
      distance: 0,
      guessPayload: { populationGuess: guessNum },
      answer: `${question.country.country}: ${actual.toLocaleString()}`,
      targetLat: 0,
      targetLng: 0,
      guessLat: 0,
      guessLng: 0,
      clickedCountryId: null,
      guessText: guessNum.toLocaleString(),
    };
  }

  // rank
  const guessRank = Math.round(Number(body.rankGuess));
  if (!Number.isFinite(guessRank) || guessRank < 1 || guessRank > 234) {
    throw new HttpError("Enter a rank between 1 and 234.", 400);
  }
  const actualRank = question.country.worldRank;
  const points = Math.round(Math.max(0, 1000 - Math.abs(actualRank - guessRank) * 50));
  return {
    points,
    distance: 0,
    guessPayload: { rankGuess: guessRank },
    answer: `${question.country.country}: #${actualRank}`,
    targetLat: 0,
    targetLng: 0,
    guessLat: 0,
    guessLng: 0,
    clickedCountryId: null,
    guessText: `#${guessRank}`,
  };
}

async function finalizeSimultaneousRound(
  db: D1DatabaseBinding,
  room: RoomRow,
  question: StoredQuestion,
  players: PlayerRow[],
) {
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const targetLat = question.kind === "map" || question.kind === "flag" ? question.lat : 0;
  const targetLng = question.kind === "map" || question.kind === "flag" ? question.lng : 0;
  const answer =
    question.kind === "map"
      ? question.displayName
      : question.kind === "flag"
        ? question.name
        : question.kind === "population"
          ? `${question.country.country}: ${question.country.population2024.toLocaleString()}`
          : `${question.country.country}: #${question.country.worldRank}`;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const guesses = await loadRoundGuesses(db, room.code, room.current_round);
    const guessCount = guesses.length;
    const playerResults = guesses.map((g) => {
      const p = playerMap.get(g.player_id);
      const parsed = JSON.parse(g.guess_json) as { lat?: number; lng?: number; clickedCountryId?: string; answer?: string; populationGuess?: number; rankGuess?: number };
      return {
        playerId: g.player_id,
        playerName: p?.name ?? "Player",
        points: g.points,
        distance: g.distance ?? 0,
        guessLat: parsed.lat ?? null,
        guessLng: parsed.lng ?? null,
        clickedCountryId: parsed.clickedCountryId ?? null,
        guessText:
          parsed.answer !== undefined
            ? (parsed.answer || "(skipped)")
            : parsed.populationGuess !== undefined
              ? parsed.populationGuess.toLocaleString()
              : parsed.rankGuess !== undefined
                ? `#${parsed.rankGuess}`
                : null,
      };
    });

    const best = [...playerResults].sort((a, b) => b.points - a.points)[0] ?? null;
    const result = {
      playerId: best?.playerId ?? "",
      playerName: best?.playerName ?? "Everyone",
      answer,
      targetLat,
      targetLng,
      guessLat: best?.guessLat ?? targetLat,
      guessLng: best?.guessLng ?? targetLng,
      clickedCountryId: best?.clickedCountryId ?? null,
      distance: best?.distance ?? 0,
      points: best?.points ?? 0,
      playerResults,
    };

    const now = Date.now();
    const statements: D1PreparedStatement[] = guesses.map((g) =>
      db
        .prepare(
          `UPDATE players
           SET score = score + ?
           WHERE id = ? AND room_code = ?
             AND EXISTS (
               SELECT 1 FROM rooms
               WHERE code = ? AND status = 'playing' AND phase = 'question' AND current_round = ?
             )
             AND (SELECT COUNT(*) FROM round_guesses WHERE room_code = ? AND round_number = ?) = ?`,
        )
        .bind(g.points, g.player_id, room.code, room.code, room.current_round, room.code, room.current_round, guessCount),
    );
    statements.push(
      db
        .prepare(
          `UPDATE rooms
           SET phase = 'result', result_json = ?, revision = revision + 1, updated_at = ?
           WHERE code = ? AND status = 'playing' AND phase = 'question' AND current_round = ?
             AND (SELECT COUNT(*) FROM round_guesses WHERE room_code = ? AND round_number = ?) = ?`,
        )
        .bind(JSON.stringify(result), now, room.code, room.current_round, room.code, room.current_round, guessCount),
    );

    const batchResults = await db.batch(statements);
    const roomUpdate = batchResults[batchResults.length - 1];
    if ((roomUpdate?.meta?.changes ?? 0) > 0) return;

    const latestRoom = await loadRoom(db, room.code);
    if (
      !latestRoom ||
      latestRoom.status !== "playing" ||
      latestRoom.phase !== "question" ||
      latestRoom.current_round !== room.current_round
    ) {
      return;
    }
  }
}

async function submitGuess(code: string, request: Request, env: Env) {
  const player = await authenticatePlayer(env.DB, code, request);
  if (!player) return apiError("Your room session is no longer valid.", 401);

  const room = await loadRoom(env.DB, code);
  if (!room) return apiError("Room not found.", 404);
  if (room.status !== "playing" || room.phase !== "question") return apiError("This turn is not accepting guesses.", 409);
  if (!room.question_json) throw new Error("The current question is missing.");

  const players = await loadPlayers(env.DB, code);
  const question = JSON.parse(room.question_json) as StoredQuestion;
  const body = await readJson(request);
  const turnMode: TurnMode = room.turn_mode === "simultaneous" ? "simultaneous" : "turns";

  if (turnMode === "simultaneous") {
    const evaluated = evaluateGuess(room, question, body);
    const now = Date.now();
    const inserted = await env.DB
      .prepare(
        `INSERT INTO round_guesses (id, room_code, round_number, player_id, guess_json, points, distance, created_at)
         SELECT ?, ?, ?, ?, ?, ?, ?, ?
         WHERE EXISTS (
           SELECT 1 FROM rooms
           WHERE code = ? AND status = 'playing' AND phase = 'question' AND current_round = ?
         )
         ON CONFLICT(room_code, round_number, player_id) DO NOTHING
         RETURNING id`,
      )
      .bind(
        crypto.randomUUID(),
        code,
        room.current_round,
        player.id,
        JSON.stringify(evaluated.guessPayload),
        evaluated.points,
        evaluated.distance,
        now,
        code,
        room.current_round,
      )
      .first<{ id: string }>();

    if (!inserted) {
      const latestRoom = await loadRoom(env.DB, code);
      if (
        !latestRoom ||
        latestRoom.status !== "playing" ||
        latestRoom.phase !== "question" ||
        latestRoom.current_round !== room.current_round
      ) {
        return apiError("This turn is not accepting guesses.", 409);
      }
      return apiError("You already answered this round.", 409);
    }

    const guesses = await loadRoundGuesses(env.DB, code, room.current_round);
    if (guesses.length >= players.length) {
      await finalizeSimultaneousRound(env.DB, room, question, players);
    } else {
      await env.DB
        .prepare("UPDATE rooms SET revision = revision + 1, updated_at = ? WHERE code = ? AND phase = 'question' AND current_round = ?")
        .bind(now, code, room.current_round)
        .run();
    }

    const updatedRoom = await loadRoom(env.DB, code);
    if (!updatedRoom) throw new Error("Could not save the guess.");
    return json({ room: await buildRoomState(env.DB, updatedRoom, player) });
  }

  // Sequential turns mode
  const currentPlayer = players[room.current_player_index];
  if (!currentPlayer || currentPlayer.id !== player.id) return apiError("Wait for your turn.", 403);

  const evaluated = evaluateGuess(room, question, body);
  const turnNumber = (room.current_round - 1) * ROOM_LIMIT + room.current_player_index;
  const answerId = crypto.randomUUID();
  const now = Date.now();
  const result = {
    playerId: player.id,
    playerName: player.name,
    answer: evaluated.answer,
    targetLat: evaluated.targetLat,
    targetLng: evaluated.targetLng,
    guessLat: evaluated.guessLat,
    guessLng: evaluated.guessLng,
    clickedCountryId: evaluated.clickedCountryId,
    guessText: "guessText" in evaluated ? evaluated.guessText : null,
    distance: evaluated.distance,
    points: evaluated.points,
  };

  const inserted = await env.DB
    .prepare(
      "INSERT INTO answers (id, room_code, turn_number, player_id, guess_json, points, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(room_code, turn_number) DO NOTHING RETURNING id",
    )
    .bind(answerId, code, turnNumber, player.id, JSON.stringify(evaluated.guessPayload), evaluated.points, now)
    .first<{ id: string }>();
  if (!inserted) return apiError("A guess was already submitted for this turn.", 409);

  await env.DB.batch([
    env.DB.prepare("UPDATE players SET score = score + ? WHERE id = ? AND room_code = ?").bind(evaluated.points, player.id, code),
    env.DB
      .prepare(
        "UPDATE rooms SET phase = 'result', result_json = ?, revision = revision + 1, updated_at = ? WHERE code = ? AND phase = 'question'",
      )
      .bind(JSON.stringify(result), now, code),
  ]);

  const updatedRoom = await loadRoom(env.DB, code);
  if (!updatedRoom) throw new Error("Could not save the guess.");
  return json({ room: await buildRoomState(env.DB, updatedRoom, player) });
}

async function revealRoom(code: string, request: Request, env: Env) {
  const player = await authenticatePlayer(env.DB, code, request);
  if (!player) return apiError("Your room session is no longer valid.", 401);

  const room = await loadRoom(env.DB, code);
  if (!room) return apiError("Room not found.", 404);
  if (player.id !== room.host_player_id) return apiError("Only the host can reveal the round.", 403);
  if (room.status !== "playing" || room.phase !== "question" || room.turn_mode !== "simultaneous") {
    return apiError("This round cannot be revealed right now.", 409);
  }
  if (!room.question_json) throw new Error("The current question is missing.");

  const players = await loadPlayers(env.DB, code);
  const question = JSON.parse(room.question_json) as StoredQuestion;
  await finalizeSimultaneousRound(env.DB, room, question, players);

  const updatedRoom = await loadRoom(env.DB, code);
  if (!updatedRoom) throw new Error("Could not reveal the round.");
  return json({ room: await buildRoomState(env.DB, updatedRoom, player) });
}

async function advanceRoom(code: string, request: Request, env: Env) {
  const player = await authenticatePlayer(env.DB, code, request);
  if (!player) return apiError("Your room session is no longer valid.", 401);

  const room = await loadRoom(env.DB, code);
  if (!room) return apiError("Room not found.", 404);
  if (player.id !== room.host_player_id) return apiError("Only the host can advance the game.", 403);
  if (room.status !== "playing" || room.phase !== "result") return apiError("Finish the current turn first.", 409);

  const players = await loadPlayers(env.DB, code);
  const turnMode: TurnMode = room.turn_mode === "simultaneous" ? "simultaneous" : "turns";
  let nextPlayerIndex = room.current_player_index;
  let nextRound = room.current_round;

  if (turnMode === "simultaneous") {
    nextPlayerIndex = 0;
    nextRound += 1;
  } else {
    nextPlayerIndex = room.current_player_index + 1;
    if (nextPlayerIndex >= players.length) {
      nextPlayerIndex = 0;
      nextRound += 1;
    }
  }

  const now = Date.now();
  if (nextRound > room.total_rounds) {
    await env.DB
      .prepare(
        "UPDATE rooms SET status = 'finished', phase = 'finished', question_key = NULL, question_json = NULL, question_started_at = NULL, result_json = NULL, revision = revision + 1, updated_at = ? WHERE code = ? AND phase = 'result'",
      )
      .bind(now, code)
      .run();
  } else {
    const usedKeys = JSON.parse(room.used_question_keys || "[]") as string[];
    const { question, resetUsed } = selectQuestion(room.mode, usedKeys, (room.region ?? "all") as RegionId);
    const nextUsedKeys = resetUsed ? [question.key] : [...usedKeys, question.key];
    await env.DB
      .prepare(
        `UPDATE rooms SET
          phase = 'question', current_round = ?, current_player_index = ?,
          question_key = ?, question_json = ?, question_started_at = ?, result_json = NULL,
          used_question_keys = ?, revision = revision + 1, updated_at = ?
        WHERE code = ? AND phase = 'result'`,
      )
      .bind(nextRound, nextPlayerIndex, question.key, JSON.stringify(question), now, JSON.stringify(nextUsedKeys), now, code)
      .run();
  }

  const updatedRoom = await loadRoom(env.DB, code);
  if (!updatedRoom) throw new Error("Could not advance the room.");
  return json({ room: await buildRoomState(env.DB, updatedRoom, player) });
}

async function computeDailyStats(db: D1DatabaseBinding, dateKey: string, userScore?: number) {
  const agg = await db
    .prepare("SELECT COUNT(*) as plays, COALESCE(AVG(score), 0) as avg_score, COALESCE(MAX(score), 0) as best_score FROM daily_scores WHERE date_key = ?")
    .bind(dateKey)
    .first<{ plays: number; avg_score: number; best_score: number }>();
  const plays = Number(agg?.plays ?? 0);
  let percentile: number | undefined;
  if (typeof userScore === "number" && Number.isFinite(userScore) && plays > 0) {
    const lower = await db
      .prepare("SELECT COUNT(*) as c FROM daily_scores WHERE date_key = ? AND score < ?")
      .bind(dateKey, userScore)
      .first<{ c: number }>();
    percentile = Math.round((Number(lower?.c ?? 0) / plays) * 100);
  }
  return {
    plays,
    averageScore: Math.round(Number(agg?.avg_score ?? 0)),
    bestScore: Number(agg?.best_score ?? 0),
    ...(percentile !== undefined ? { percentile } : {}),
  };
}

async function handleDailyApi(parts: string[], request: Request, env: Env) {
  if (parts.length !== 4) return apiError("API route not found.", 404);
  const dateKey = sanitizeDateKey(parts[2]);

  if (parts[3] === "score" && request.method === "POST") {
    const body = await readJson(request);
    const score = Math.round(Number(body.score));
    const maxScore = Math.round(clamp(body.maxScore, 1000, 10000, 5000));
    if (!Number.isFinite(score) || score < 0 || score > maxScore) {
      return apiError("Invalid daily score.", 400);
    }
    await env.DB
      .prepare("INSERT INTO daily_scores (id, date_key, score, max_score, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(crypto.randomUUID(), dateKey, score, maxScore, Date.now())
      .run();
    return json(await computeDailyStats(env.DB, dateKey, score), 201);
  }

  if (parts[3] === "stats" && request.method === "GET") {
    const url = new URL(request.url);
    const scoreParam = url.searchParams.get("score");
    const score = scoreParam !== null && scoreParam !== "" ? Number(scoreParam) : undefined;
    return json(await computeDailyStats(env.DB, dateKey, score));
  }

  return apiError("API route not found.", 404);
}

async function handleApi(request: Request, env: Env) {
  const url = new URL(request.url);
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts[0] !== "api") return apiError("API route not found.", 404);

  if (parts[1] === "daily") return handleDailyApi(parts, request, env);
  if (parts[1] !== "rooms") return apiError("API route not found.", 404);

  if (parts.length === 2 && request.method === "POST") return createRoom(request, env);
  if (parts.length < 3) return apiError("API route not found.", 404);

  const code = sanitizeCode(parts[2]);
  if (parts.length === 3 && request.method === "GET") return getRoom(code, request, env);
  if (parts.length !== 4 || request.method !== "POST") return apiError("API route not found.", 404);

  switch (parts[3]) {
    case "join":
      return joinRoom(code, request, env);
    case "start":
      return startRoom(code, request, env);
    case "guess":
      return submitGuess(code, request, env);
    case "reveal":
      return revealRoom(code, request, env);
    case "advance":
      return advanceRoom(code, request, env);
    default:
      return apiError("API route not found.", 404);
  }
}

export default {
  async fetch(request: Request, env: Env, ctx?: { waitUntil(promise: Promise<unknown>): void }) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      try {
        return await handleApi(request, env);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unexpected server error.";
        return apiError(message, error instanceof HttpError ? error.status : 500);
      }
    }
    return serveAssetWithCache(request, env, ctx);
  },
};
