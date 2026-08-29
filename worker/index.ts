import { getLocations, type GameMode, type Location } from "../src/data/locations";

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

interface RoomRow {
  code: string;
  host_player_id: string;
  status: "lobby" | "playing" | "finished";
  phase: "lobby" | "question" | "result" | "finished";
  mode: GameMode;
  total_rounds: number;
  radius_multiplier: number;
  hide_country_name: number;
  current_round: number;
  current_player_index: number;
  question_key: string | null;
  question_json: string | null;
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

interface StoredQuestion {
  key: string;
  mode: "countries" | "cities";
  name: string;
  displayName: string;
  lat: number;
  lng: number;
}

interface MapGuess {
  lat: number;
  lng: number;
  clickedCountryId?: string;
}

const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const SUPPORTED_MODES = new Set<GameMode>(["countries", "cities"]);
const ROOM_LIMIT = 10;
const MAX_BODY_BYTES = 16_384;

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

function apiError(message: string, status = 400) {
  return json({ error: message }, status);
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_BODY_BYTES) throw new Error("Request is too large.");

  const body = await request.json();
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Invalid request body.");
  return body as Record<string, unknown>;
}

function sanitizeName(value: unknown) {
  if (typeof value !== "string") throw new Error("Enter a nickname.");
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length < 1 || name.length > 24) throw new Error("Nickname must be between 1 and 24 characters.");
  return name;
}

function sanitizeCode(value: string) {
  const code = value.trim().toUpperCase();
  if (!/^[A-Z2-9]{6}$/.test(code)) throw new Error("Room code must contain 6 letters or numbers.");
  return code;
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

function normalizeAnswer(value: string) {
  return value.toLocaleLowerCase("en").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
}

function calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number) {
  const earthRadiusKm = 6371;
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function calculateCityPoints(distance: number, radiusMultiplier: number) {
  const adjustedDistance = distance / radiusMultiplier;
  if (adjustedDistance < 50) return 1000;
  if (adjustedDistance < 200) return Math.round(1000 - (adjustedDistance - 50) * (250 / 150));
  if (adjustedDistance < 500) return Math.round(750 - (adjustedDistance - 200) * (250 / 300));
  if (adjustedDistance < 1000) return Math.round(500 - (adjustedDistance - 500) * (250 / 500));
  if (adjustedDistance < 2000) return Math.round(250 - (adjustedDistance - 1000) * (150 / 1000));
  if (adjustedDistance < 5000) return Math.round(100 - (adjustedDistance - 2000) * (100 / 3000));
  return 0;
}

function selectQuestion(mode: "countries" | "cities", usedKeys: string[]) {
  const allQuestions = getLocations(mode);
  const unused = allQuestions.filter((location) => !usedKeys.includes(`${mode}:${location.displayName}`));
  const pool = unused.length > 0 ? unused : allQuestions;
  const location = pool[Math.floor(Math.random() * pool.length)] as Location;
  const question: StoredQuestion = {
    key: `${mode}:${location.displayName}`,
    mode,
    name: location.name,
    displayName: location.displayName,
    lat: location.lat,
    lng: location.lng,
  };
  return { question, resetUsed: unused.length === 0 };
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
  const label =
    room.mode === "cities" && room.hide_country_name
      ? question.displayName.split(",")[0]
      : question.displayName;
  return {
    kind: "map",
    label,
    instruction: room.mode === "countries" ? `Find ${label}` : `Locate ${label}`,
  };
}

async function buildRoomState(db: D1DatabaseBinding, room: RoomRow, viewer: PlayerRow) {
  const players = await loadPlayers(db, room.code);
  const currentPlayer = players[room.current_player_index] ?? null;
  const question = room.question_json ? (JSON.parse(room.question_json) as StoredQuestion) : null;
  const result = room.result_json ? JSON.parse(room.result_json) : null;

  return {
    code: room.code,
    status: room.status,
    phase: room.phase,
    mode: room.mode,
    totalRounds: room.total_rounds,
    radiusMultiplier: room.radius_multiplier,
    hideCountryName: Boolean(room.hide_country_name),
    currentRound: room.current_round,
    currentPlayerId: currentPlayer?.id ?? null,
    hostPlayerId: room.host_player_id,
    revision: room.revision,
    question: publicQuestion(room, question),
    result,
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
      isCurrentPlayer: viewer.id === currentPlayer?.id,
    },
  };
}

async function createRoom(request: Request, env: Env) {
  const body = await readJson(request);
  const name = sanitizeName(body.name);
  const mode = typeof body.mode === "string" ? (body.mode as GameMode) : "countries";
  if (!SUPPORTED_MODES.has(mode)) throw new Error("This online game mode is not available yet.");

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
          code, host_player_id, status, phase, mode, total_rounds,
          radius_multiplier, hide_country_name, current_round,
          current_player_index, used_question_keys, revision, created_at, updated_at
        ) VALUES (?, ?, 'lobby', 'lobby', ?, ?, ?, ?, 1, 0, '[]', 1, ?, ?)`,
      )
      .bind(code, playerId, mode, totalRounds, radiusMultiplier, hideCountryName ? 1 : 0, now, now),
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
  const players = await loadPlayers(env.DB, code);
  if (players.length >= ROOM_LIMIT) return apiError("This room is full.", 409);

  const now = Date.now();
  const playerId = crypto.randomUUID();
  const token = crypto.randomUUID();
  const seat = players.length;

  await env.DB.batch([
    env.DB
      .prepare(
        "INSERT INTO players (id, room_code, token, name, seat, score, last_seen, created_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?)",
      )
      .bind(playerId, code, token, name, seat, now, now),
    env.DB
      .prepare("UPDATE rooms SET revision = revision + 1, updated_at = ? WHERE code = ? AND status = 'lobby'")
      .bind(now, code),
  ]);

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

  return json({ room: await buildRoomState(env.DB, room, player) });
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

  const { question } = selectQuestion(room.mode as "countries" | "cities", []);
  const now = Date.now();
  await env.DB
    .prepare(
      `UPDATE rooms SET
        status = 'playing', phase = 'question', current_round = 1,
        current_player_index = 0, question_key = ?, question_json = ?,
        result_json = NULL, used_question_keys = ?, revision = revision + 1,
        updated_at = ?
      WHERE code = ? AND status = 'lobby'`,
    )
    .bind(question.key, JSON.stringify(question), JSON.stringify([question.key]), now, code)
    .run();

  const updatedRoom = await loadRoom(env.DB, code);
  if (!updatedRoom) throw new Error("Could not start the room.");
  return json({ room: await buildRoomState(env.DB, updatedRoom, player) });
}

async function submitGuess(code: string, request: Request, env: Env) {
  const player = await authenticatePlayer(env.DB, code, request);
  if (!player) return apiError("Your room session is no longer valid.", 401);

  const room = await loadRoom(env.DB, code);
  if (!room) return apiError("Room not found.", 404);
  if (room.status !== "playing" || room.phase !== "question") return apiError("This turn is not accepting guesses.", 409);

  const players = await loadPlayers(env.DB, code);
  const currentPlayer = players[room.current_player_index];
  if (!currentPlayer || currentPlayer.id !== player.id) return apiError("Wait for your turn.", 403);
  if (!room.question_json) throw new Error("The current question is missing.");

  const body = await readJson(request);
  const lat = Number(body.lat);
  const lng = Number(body.lng);
  const clickedCountryId = typeof body.clickedCountryId === "string" ? body.clickedCountryId.slice(0, 80) : undefined;
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    return apiError("Choose a valid location on the map.");
  }

  const question = JSON.parse(room.question_json) as StoredQuestion;
  const distance = calculateDistance(lat, lng, question.lat, question.lng);
  const points =
    room.mode === "countries"
      ? clickedCountryId && normalizeAnswer(clickedCountryId) === normalizeAnswer(question.name)
        ? 1000
        : 0
      : calculateCityPoints(distance, room.radius_multiplier);
  const turnNumber = (room.current_round - 1) * ROOM_LIMIT + room.current_player_index;
  const answerId = crypto.randomUUID();
  const now = Date.now();
  const guess: MapGuess = { lat, lng, clickedCountryId };
  const result = {
    playerId: player.id,
    playerName: player.name,
    answer: question.displayName,
    targetLat: question.lat,
    targetLng: question.lng,
    guessLat: lat,
    guessLng: lng,
    clickedCountryId: clickedCountryId ?? null,
    distance,
    points,
  };

  const inserted = await env.DB
    .prepare(
      "INSERT INTO answers (id, room_code, turn_number, player_id, guess_json, points, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(room_code, turn_number) DO NOTHING RETURNING id",
    )
    .bind(answerId, code, turnNumber, player.id, JSON.stringify(guess), points, now)
    .first<{ id: string }>();
  if (!inserted) return apiError("A guess was already submitted for this turn.", 409);

  await env.DB.batch([
    env.DB.prepare("UPDATE players SET score = score + ? WHERE id = ? AND room_code = ?").bind(points, player.id, code),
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

async function advanceRoom(code: string, request: Request, env: Env) {
  const player = await authenticatePlayer(env.DB, code, request);
  if (!player) return apiError("Your room session is no longer valid.", 401);

  const room = await loadRoom(env.DB, code);
  if (!room) return apiError("Room not found.", 404);
  if (player.id !== room.host_player_id) return apiError("Only the host can advance the game.", 403);
  if (room.status !== "playing" || room.phase !== "result") return apiError("Finish the current turn first.", 409);

  const players = await loadPlayers(env.DB, code);
  let nextPlayerIndex = room.current_player_index + 1;
  let nextRound = room.current_round;
  if (nextPlayerIndex >= players.length) {
    nextPlayerIndex = 0;
    nextRound += 1;
  }

  const now = Date.now();
  if (nextRound > room.total_rounds) {
    await env.DB
      .prepare(
        "UPDATE rooms SET status = 'finished', phase = 'finished', question_key = NULL, question_json = NULL, result_json = NULL, revision = revision + 1, updated_at = ? WHERE code = ? AND phase = 'result'",
      )
      .bind(now, code)
      .run();
  } else {
    const usedKeys = JSON.parse(room.used_question_keys || "[]") as string[];
    const { question, resetUsed } = selectQuestion(room.mode as "countries" | "cities", usedKeys);
    const nextUsedKeys = resetUsed ? [question.key] : [...usedKeys, question.key];
    await env.DB
      .prepare(
        `UPDATE rooms SET
          phase = 'question', current_round = ?, current_player_index = ?,
          question_key = ?, question_json = ?, result_json = NULL,
          used_question_keys = ?, revision = revision + 1, updated_at = ?
        WHERE code = ? AND phase = 'result'`,
      )
      .bind(nextRound, nextPlayerIndex, question.key, JSON.stringify(question), JSON.stringify(nextUsedKeys), now, code)
      .run();
  }

  const updatedRoom = await loadRoom(env.DB, code);
  if (!updatedRoom) throw new Error("Could not advance the room.");
  return json({ room: await buildRoomState(env.DB, updatedRoom, player) });
}

async function handleApi(request: Request, env: Env) {
  const url = new URL(request.url);
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts[0] !== "api" || parts[1] !== "rooms") return apiError("API route not found.", 404);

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
    case "advance":
      return advanceRoom(code, request, env);
    default:
      return apiError("API route not found.", 404);
  }
}

export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      try {
        return await handleApi(request, env);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unexpected server error.";
        return apiError(message, message.includes("not found") ? 404 : 500);
      }
    }
    return env.ASSETS.fetch(request);
  },
};
