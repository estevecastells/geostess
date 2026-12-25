/// <reference types="@cloudflare/vitest-plugin/types" />

import { env, SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";

interface Session {
  code: string;
  playerId: string;
  token: string;
}

interface ApiResponse {
  error?: string;
  session?: Session;
  room?: {
    code: string;
    status: "lobby" | "playing" | "finished";
    phase: "lobby" | "question" | "result" | "finished";
    mode: "countries" | "cities";
    totalRounds: number;
    radiusMultiplier: number;
    hideCountryName: boolean;
    currentRound: number;
    currentPlayerId: string | null;
    revision: number;
    question: { label: string; instruction: string } | null;
    result: { points: number; playerId: string; answer: string; distance: number } | null;
    players: Array<{ id: string; name: string; score: number; isHost: boolean }>;
    you: { id: string; isHost: boolean; isCurrentPlayer: boolean };
  };
}

async function request(path: string, init: RequestInit = {}, token?: string) {
  const response = await SELF.fetch(`https://geostess.test${path}`, {
    ...init,
    headers: {
      ...(init.body ? { "content-type": "application/json" } : {}),
      ...(token ? { "x-player-token": token } : {}),
      ...init.headers,
    },
  });
  return { response, body: (await response.json()) as ApiResponse };
}

async function createRoom(overrides: Record<string, unknown> = {}) {
  const result = await request("/api/rooms", {
    method: "POST",
    body: JSON.stringify({ name: "Host", mode: "countries", totalRounds: 1, ...overrides }),
  });
  expect(result.response.status).toBe(201);
  expect(result.body.session).toBeDefined();
  return result.body as Required<Pick<ApiResponse, "session" | "room">>;
}

async function joinRoom(code: string, name = "Guest") {
  const result = await request(`/api/rooms/${code}/join`, {
    method: "POST",
    body: JSON.stringify({ name }),
  });
  expect(result.response.status).toBe(201);
  return result.body as Required<Pick<ApiResponse, "session" | "room">>;
}

describe("multiplayer Worker", () => {
  it("creates a normalized room and returns security headers", async () => {
    const { response, body } = await request("/api/rooms", {
      method: "POST",
      body: JSON.stringify({ name: "  Jessie   Test  ", mode: "countries", totalRounds: 99 }),
    });

    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(body.session?.code).toMatch(/^[A-Z2-9]{6}$/);
    expect(body.session?.token).toBeTruthy();
    expect(body.room).toMatchObject({
      status: "lobby",
      phase: "lobby",
      mode: "countries",
      totalRounds: 20,
      currentRound: 1,
      revision: 1,
    });
    expect(body.room?.players[0]).toMatchObject({ name: "Jessie Test", score: 0, isHost: true });
    expect(body.room?.you).toMatchObject({ isHost: true, isCurrentPlayer: true });
  });

  it("validates room creation input", async () => {
    const unsupported = await request("/api/rooms", {
      method: "POST",
      body: JSON.stringify({ name: "Player", mode: "capitals-invalid", totalRounds: 5 }),
    });
    expect(unsupported.response.status).toBe(400);
    expect(unsupported.body.error).toBe("This online game mode is not available yet.");

    const longName = await request("/api/rooms", {
      method: "POST",
      body: JSON.stringify({ name: "x".repeat(25), mode: "countries" }),
    });
    expect(longName.response.status).toBe(400);
    expect(longName.body.error).toMatch(/between 1 and 24/);

    const invalidBody = await request("/api/rooms", {
      method: "POST",
      body: JSON.stringify([]),
    });
    expect(invalidBody.response.status).toBe(400);
    expect(invalidBody.body.error).toBe("Invalid request body.");

    const invalidJson = await request("/api/rooms", {
      method: "POST",
      body: "{",
    });
    expect(invalidJson.response.status).toBe(400);
    expect(invalidJson.body.error).toBe("Invalid JSON body.");
  });

  it("supports a complete two-player countries match", async () => {
    const host = await createRoom();
    const guest = await joinRoom(host.session.code, "Guest");

    const guestStart = await request(`/api/rooms/${host.session.code}/start`, { method: "POST" }, guest.session.token);
    expect(guestStart.response.status).toBe(403);
    expect(guestStart.body.error).toBe("Only the host can start the game.");

    const started = await request(`/api/rooms/${host.session.code}/start`, { method: "POST" }, host.session.token);
    expect(started.response.status).toBe(200);
    expect(started.body.room).toMatchObject({ status: "playing", phase: "question", currentRound: 1 });
    expect(started.body.room?.players).toHaveLength(2);
    expect(started.body.room?.you.isCurrentPlayer).toBe(true);
    const firstAnswer = started.body.room!.question!.label;

    const outOfTurn = await request(
      `/api/rooms/${host.session.code}/guess`,
      { method: "POST", body: JSON.stringify({ lat: 0, lng: 0, clickedCountryId: firstAnswer }) },
      guest.session.token,
    );
    expect(outOfTurn.response.status).toBe(403);
    expect(outOfTurn.body.error).toBe("Wait for your turn.");

    const hostGuess = await request(
      `/api/rooms/${host.session.code}/guess`,
      { method: "POST", body: JSON.stringify({ lat: 0, lng: 0, clickedCountryId: firstAnswer }) },
      host.session.token,
    );
    expect(hostGuess.response.status).toBe(200);
    expect(hostGuess.body.room?.phase).toBe("result");
    expect(hostGuess.body.room?.result).toMatchObject({ playerId: host.session.playerId, points: 1000 });
    expect(hostGuess.body.room?.players[0].score).toBe(1000);

    const guestAdvance = await request(`/api/rooms/${host.session.code}/advance`, { method: "POST" }, guest.session.token);
    expect(guestAdvance.response.status).toBe(403);

    const secondTurn = await request(`/api/rooms/${host.session.code}/advance`, { method: "POST" }, host.session.token);
    expect(secondTurn.body.room).toMatchObject({ phase: "question", currentRound: 1, currentPlayerId: guest.session.playerId });

    const invalidCoordinates = await request(
      `/api/rooms/${host.session.code}/guess`,
      { method: "POST", body: JSON.stringify({ lat: 91, lng: 0 }) },
      guest.session.token,
    );
    expect(invalidCoordinates.response.status).toBe(400);
    expect(invalidCoordinates.body.error).toMatch(/valid location/);

    const guestGuess = await request(
      `/api/rooms/${host.session.code}/guess`,
      { method: "POST", body: JSON.stringify({ lat: 0, lng: 0, clickedCountryId: "Definitely Wrong" }) },
      guest.session.token,
    );
    expect(guestGuess.body.room?.result?.points).toBe(0);

    const finished = await request(`/api/rooms/${host.session.code}/advance`, { method: "POST" }, host.session.token);
    expect(finished.body.room).toMatchObject({ status: "finished", phase: "finished", question: null, result: null });

    const lateJoin = await request(`/api/rooms/${host.session.code}/join`, {
      method: "POST",
      body: JSON.stringify({ name: "Late" }),
    });
    expect(lateJoin.response.status).toBe(409);
    expect(lateJoin.body.error).toMatch(/already started/);
  });

  it("runs cities mode with expert labels and distance scoring", async () => {
    const host = await createRoom({
      mode: "cities",
      totalRounds: 1,
      radiusMultiplier: 2,
      hideCountryName: true,
    });
    expect(host.room).toMatchObject({ mode: "cities", radiusMultiplier: 2, hideCountryName: true });

    const started = await request(`/api/rooms/${host.session.code}/start`, { method: "POST" }, host.session.token);
    expect(started.body.room?.question?.label).not.toContain(",");
    expect(started.body.room?.question?.instruction).toMatch(/^Locate /);

    const guessed = await request(
      `/api/rooms/${host.session.code}/guess`,
      { method: "POST", body: JSON.stringify({ lat: 41.3874, lng: 2.1686 }) },
      host.session.token,
    );
    expect(guessed.response.status).toBe(200);
    expect(guessed.body.room?.result?.distance).toBeGreaterThanOrEqual(0);
    expect(guessed.body.room?.result?.points).toBeGreaterThanOrEqual(0);
    expect(guessed.body.room?.result?.points).toBeLessThanOrEqual(1000);
  });

  it("authenticates reads and reports missing rooms and routes", async () => {
    const host = await createRoom();

    const unauthenticated = await request(`/api/rooms/${host.session.code}`);
    expect(unauthenticated.response.status).toBe(401);
    expect(unauthenticated.body.error).toMatch(/session/);

    const authenticated = await request(`/api/rooms/${host.session.code}`, {}, host.session.token);
    expect(authenticated.response.status).toBe(200);
    expect(authenticated.body.room?.code).toBe(host.session.code);
    const etag = authenticated.response.headers.get("etag");
    expect(etag).toBeTruthy();

    const notModified = await SELF.fetch(`https://geostess.test/api/rooms/${host.session.code}`, {
      headers: {
        "x-player-token": host.session.token,
        "if-none-match": etag!,
      },
    });
    expect(notModified.status).toBe(304);
    expect(notModified.headers.get("cache-control")).toBe("no-store");

    const missing = await request("/api/rooms/ABC234/join", {
      method: "POST",
      body: JSON.stringify({ name: "Guest" }),
    });
    expect(missing.response.status).toBe(404);
    expect(missing.body.error).toBe("Room not found.");

    const unknown = await request(`/api/rooms/${host.session.code}/dance`, { method: "POST" }, host.session.token);
    expect(unknown.response.status).toBe(404);
    expect(unknown.body.error).toBe("API route not found.");
  });

  it("caps a lobby at ten players", async () => {
    const host = await createRoom();
    for (let player = 2; player <= 10; player += 1) {
      await joinRoom(host.session.code, `Player ${player}`);
    }

    const full = await request(`/api/rooms/${host.session.code}/join`, {
      method: "POST",
      body: JSON.stringify({ name: "Player 11" }),
    });
    expect(full.response.status).toBe(409);
    expect(full.body.error).toBe("This room is full.");
  });

  it("supports simultaneous multiplayer rooms and all 5 online modes", async () => {
    const host = await createRoom({ mode: "flags", turnMode: "simultaneous", totalRounds: 1, region: "europe" });
    const guest = await joinRoom(host.session.code, "Guest");

    const started = await request(`/api/rooms/${host.session.code}/start`, { method: "POST" }, host.session.token);
    expect(started.response.status).toBe(200);
    expect(started.body.room).toMatchObject({ status: "playing", phase: "question", mode: "flags" });
    const storedRow = await env.DB
      .prepare("SELECT question_json FROM rooms WHERE code = ?")
      .bind(host.session.code)
      .first<{ question_json: string }>();
    const answerName = (JSON.parse(storedRow!.question_json) as { name: string }).name;
    expect(answerName).toBeTruthy();

    // Host submits first -> phase stays question until guest answers
    const hostGuess = await request(
      `/api/rooms/${host.session.code}/guess`,
      { method: "POST", body: JSON.stringify({ answer: answerName }) },
      host.session.token,
    );
    expect(hostGuess.response.status).toBe(200);
    expect(hostGuess.body.room?.phase).toBe("question");

    // Guest submits -> auto-reveals simultaneous round and awards points to both
    const guestGuess = await request(
      `/api/rooms/${host.session.code}/guess`,
      { method: "POST", body: JSON.stringify({ answer: "Wrongland" }) },
      guest.session.token,
    );
    expect(guestGuess.response.status).toBe(200);
    expect(guestGuess.body.room?.phase).toBe("result");
    expect(guestGuess.body.room?.players[0].score).toBe(1000);
    expect(guestGuess.body.room?.players[1].score).toBe(0);
  });

  it("records and aggregates global daily challenge scores", async () => {
    const first = await request("/api/daily/2026-12-24/score", {
      method: "POST",
      body: JSON.stringify({ score: 3000, maxScore: 5000 }),
    });
    expect(first.response.status).toBe(201);
    expect(first.body).toMatchObject({ plays: 1, averageScore: 3000, bestScore: 3000, percentile: 0 });

    const second = await request("/api/daily/2026-12-24/score", {
      method: "POST",
      body: JSON.stringify({ score: 4500, maxScore: 5000 }),
    });
    expect(second.response.status).toBe(201);
    expect(second.body).toMatchObject({ plays: 2, averageScore: 3750, bestScore: 4500, percentile: 50 });

    const stats = await request("/api/daily/2026-12-24/stats?score=4500");
    expect(stats.response.status).toBe(200);
    expect(stats.body).toMatchObject({ plays: 2, bestScore: 4500, percentile: 50 });
  });

  it("never double-scores when simultaneous guesses or host reveal race", async () => {
    const host = await createRoom({ mode: "countries", turnMode: "simultaneous", totalRounds: 2 });
    const guest = await joinRoom(host.session.code, "Guest");

    const started = await request(`/api/rooms/${host.session.code}/start`, { method: "POST" }, host.session.token);
    const answer = started.body.room!.question!.label;

    // Both players submit correct guesses concurrently -> each must earn 1000, never 2000
    const [hostRes, guestRes] = await Promise.all([
      request(
        `/api/rooms/${host.session.code}/guess`,
        { method: "POST", body: JSON.stringify({ lat: 0, lng: 0, clickedCountryId: answer }) },
        host.session.token,
      ),
      request(
        `/api/rooms/${host.session.code}/guess`,
        { method: "POST", body: JSON.stringify({ lat: 0, lng: 0, clickedCountryId: answer }) },
        guest.session.token,
      ),
    ]);
    expect(hostRes.response.status).toBe(200);
    expect(guestRes.response.status).toBe(200);

    const afterRound1 = await request(`/api/rooms/${host.session.code}`, {}, host.session.token);
    expect(afterRound1.body.room?.phase).toBe("result");
    expect(afterRound1.body.room?.players[0].score).toBe(1000);
    expect(afterRound1.body.room?.players[1].score).toBe(1000);

    // Round 2: host guesses, then guest guess races with host reveal -> no double-scoring
    const round2 = await request(`/api/rooms/${host.session.code}/advance`, { method: "POST" }, host.session.token);
    const answer2 = round2.body.room!.question!.label;
    await request(
      `/api/rooms/${host.session.code}/guess`,
      { method: "POST", body: JSON.stringify({ lat: 0, lng: 0, clickedCountryId: answer2 }) },
      host.session.token,
    );

    await Promise.all([
      request(
        `/api/rooms/${host.session.code}/guess`,
        { method: "POST", body: JSON.stringify({ lat: 0, lng: 0, clickedCountryId: answer2 }) },
        guest.session.token,
      ),
      request(`/api/rooms/${host.session.code}/reveal`, { method: "POST" }, host.session.token),
    ]);

    const afterRound2 = await request(`/api/rooms/${host.session.code}`, {}, host.session.token);
    expect(afterRound2.body.room?.phase).toBe("result");
    expect(afterRound2.body.room?.players[0].score).toBe(2000);
    expect(afterRound2.body.room?.players[1].score).toBeLessThanOrEqual(2000);
  });

  it("handles concurrent lobby joins without seat collisions", async () => {
    const host = await createRoom();
    const joins = await Promise.all([
      request(`/api/rooms/${host.session.code}/join`, { method: "POST", body: JSON.stringify({ name: "Guest A" }) }),
      request(`/api/rooms/${host.session.code}/join`, { method: "POST", body: JSON.stringify({ name: "Guest B" }) }),
      request(`/api/rooms/${host.session.code}/join`, { method: "POST", body: JSON.stringify({ name: "Guest C" }) }),
    ]);

    expect(joins.map((j) => j.response.status)).toEqual([201, 201, 201]);
    const roomState = await request(`/api/rooms/${host.session.code}`, {}, host.session.token);
    expect(roomState.body.room?.players).toHaveLength(4);
  });

  it("does not leak secret answers in online flags, population, or rank questions", async () => {
    // Population mode must omit population2024, population2023, worldRank, worldPercentage, growthRate
    const popHost = await createRoom({ mode: "population", totalRounds: 1 });
    const popStarted = await request(`/api/rooms/${popHost.session.code}/start`, { method: "POST" }, popHost.session.token);
    const popQuestion = popStarted.body.room?.question as Record<string, unknown>;
    expect(popQuestion.populationCountry).toBeUndefined();
    expect(popQuestion.populationPrompt).toMatchObject({
      country: expect.any(String),
      area: expect.any(String),
      density: expect.any(Number),
    });
    expect(popQuestion.populationPrompt).not.toHaveProperty("population2024");
    expect(popQuestion.populationPrompt).not.toHaveProperty("worldRank");

    // Rank mode must omit worldRank
    const rankHost = await createRoom({ mode: "rank", totalRounds: 1 });
    const rankStarted = await request(`/api/rooms/${rankHost.session.code}/start`, { method: "POST" }, rankHost.session.token);
    const rankQuestion = rankStarted.body.room?.question as Record<string, unknown>;
    expect(rankQuestion.populationCountry).toBeUndefined();
    expect(rankQuestion.rankPrompt).toMatchObject({
      country: expect.any(String),
      population2024: expect.any(Number),
    });
    expect(rankQuestion.rankPrompt).not.toHaveProperty("worldRank");

    // Flags mode must omit flagCountry (name/coords) and only expose flag emoji, choices, and hint
    const flagHost = await createRoom({ mode: "flags", totalRounds: 1 });
    const flagStarted = await request(`/api/rooms/${flagHost.session.code}/start`, { method: "POST" }, flagHost.session.token);
    const flagQuestion = flagStarted.body.room?.question as Record<string, unknown>;
    expect(flagQuestion.flagCountry).toBeUndefined();
    expect(flagQuestion.flag).toEqual(expect.any(String));
    expect(flagQuestion.hint).toEqual(expect.any(String));
    expect(Array.isArray(flagQuestion.choices)).toBe(true);
    expect(flagQuestion.choices).toHaveLength(4);

    // Verify stored target in DB is indeed one of the 4 choices
    const row = await env.DB
      .prepare("SELECT question_json FROM rooms WHERE code = ?")
      .bind(flagHost.session.code)
      .first<{ question_json: string }>();
    const stored = JSON.parse(row!.question_json) as { name: string };
    expect(flagQuestion.choices).toContain(stored.name);
  });

  it("rejects oversized request bodies even without a content-length header", async () => {
    const oversized = JSON.stringify({ name: "A".repeat(20_000), mode: "countries" });
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(oversized));
        controller.close();
      },
    });
    const response = await SELF.fetch("https://geostess.test/api/rooms", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: stream,
      // @ts-expect-error duplex is required by fetch streams in workerd
      duplex: "half",
    });
    expect(response.status).toBe(413);
  });
});
