import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  advanceMultiplayerRoom,
  createMultiplayerRoom,
  getMultiplayerRoom,
  joinMultiplayerRoom,
  MultiplayerApiError,
  pollMultiplayerRoom,
  startMultiplayerRoom,
  submitMultiplayerGuess,
  type MultiplayerSession,
} from "./multiplayer";

const session: MultiplayerSession = {
  code: "AB C/12",
  playerId: "player-1",
  token: "secret-token",
};

const room = {
  code: session.code,
  status: "lobby",
  phase: "lobby",
  mode: "countries",
  totalRounds: 2,
  radiusMultiplier: 1,
  hideCountryName: false,
  currentRound: 1,
  currentPlayerId: null,
  hostPlayerId: session.playerId,
  revision: 1,
  question: null,
  result: null,
  players: [],
  you: { id: session.playerId, isHost: true, isCurrentPlayer: false },
} as const;

function jsonResponse(body: unknown, init?: ResponseInit) {
  return new Response(JSON.stringify(body), {
    status: init?.status ?? 200,
    headers: { "content-type": "application/json" },
  });
}

describe("multiplayer API client", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(jsonResponse({ room }));
  });

  it("creates a room with JSON headers and payload", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ room, session }, { status: 201 }));

    await expect(createMultiplayerRoom({ name: "Jessie", mode: "cities", totalRounds: 7 })).resolves.toEqual({ room, session });
    expect(fetchMock).toHaveBeenCalledWith("/api/rooms", {
      method: "POST",
      body: JSON.stringify({ name: "Jessie", mode: "cities", totalRounds: 7 }),
      headers: { "content-type": "application/json" },
    });
  });

  it("joins an encoded room code", async () => {
    await joinMultiplayerRoom(session.code, "Esteve");

    expect(fetchMock).toHaveBeenCalledWith("/api/rooms/AB%20C%2F12/join", {
      method: "POST",
      body: JSON.stringify({ name: "Esteve" }),
      headers: { "content-type": "application/json" },
    });
  });

  it("reads a room using the player token", async () => {
    await getMultiplayerRoom(session);

    expect(fetchMock).toHaveBeenCalledWith("/api/rooms/AB%20C%2F12", {
      headers: { "x-player-token": "secret-token" },
    });
  });

  it.each([
    ["start", startMultiplayerRoom, "/start"],
    ["advance", advanceMultiplayerRoom, "/advance"],
  ])("sends the authenticated %s action", async (_name, action, suffix) => {
    await action(session);

    expect(fetchMock).toHaveBeenCalledWith(`/api/rooms/AB%20C%2F12${suffix}`, {
      method: "POST",
      headers: { "x-player-token": "secret-token" },
    });
  });

  it("submits a map guess with authentication", async () => {
    const guess = { lat: 41.4, lng: 2.2, clickedCountryId: "Spain" };
    await submitMultiplayerGuess(session, guess);

    expect(fetchMock).toHaveBeenCalledWith("/api/rooms/AB%20C%2F12/guess", {
      method: "POST",
      body: JSON.stringify(guess),
      headers: {
        "content-type": "application/json",
        "x-player-token": "secret-token",
      },
    });
  });

  it("surfaces the server error message", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: "Room not found." }, { status: 404 }));

    await expect(getMultiplayerRoom(session)).rejects.toThrow("Room not found.");
  });

  it("uses a stable fallback for an error without a message", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 500 }));

    await expect(startMultiplayerRoom(session)).rejects.toThrow("The multiplayer request failed.");
  });

  it("polls with ETag and handles 304 Not Modified without parsing JSON", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ room }), {
        status: 200,
        headers: { "content-type": "application/json", etag: 'W/"abc-1"' },
      }),
    );
    const first = await pollMultiplayerRoom(session);
    expect(first).toEqual({ room, etag: 'W/"abc-1"', notModified: false });

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 304, headers: { etag: 'W/"abc-1"' } }));
    const second = await pollMultiplayerRoom(session, first.etag);
    expect(second).toEqual({ room: null, etag: 'W/"abc-1"', notModified: true });
    expect(fetchMock).toHaveBeenLastCalledWith("/api/rooms/AB%20C%2F12", {
      headers: { "x-player-token": "secret-token", "if-none-match": 'W/"abc-1"' },
    });

    fetchMock.mockResolvedValueOnce(jsonResponse({ error: "Expired" }, { status: 401 }));
    await expect(pollMultiplayerRoom(session, 'W/"abc-1"')).rejects.toMatchObject({
      name: "MultiplayerApiError",
      message: "Expired",
      status: 401,
    } satisfies Partial<MultiplayerApiError>);
  });
});
