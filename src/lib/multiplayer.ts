export interface MultiplayerSession {
  code: string;
  playerId: string;
  token: string;
}

export interface MultiplayerPlayer {
  id: string;
  name: string;
  seat: number;
  score: number;
  isHost: boolean;
}

export interface MultiplayerQuestion {
  kind: "map";
  label: string;
  instruction: string;
}

export interface MultiplayerResult {
  playerId: string;
  playerName: string;
  answer: string;
  targetLat: number;
  targetLng: number;
  guessLat: number;
  guessLng: number;
  clickedCountryId: string | null;
  distance: number;
  points: number;
}

export interface MultiplayerRoom {
  code: string;
  status: "lobby" | "playing" | "finished";
  phase: "lobby" | "question" | "result" | "finished";
  mode: "countries" | "cities";
  totalRounds: number;
  radiusMultiplier: number;
  hideCountryName: boolean;
  currentRound: number;
  currentPlayerId: string | null;
  hostPlayerId: string;
  revision: number;
  question: MultiplayerQuestion | null;
  result: MultiplayerResult | null;
  players: MultiplayerPlayer[];
  you: {
    id: string;
    isHost: boolean;
    isCurrentPlayer: boolean;
  };
}

interface RoomResponse {
  room: MultiplayerRoom;
}

interface SessionResponse extends RoomResponse {
  session: MultiplayerSession;
}

export class MultiplayerApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "MultiplayerApiError";
  }
}

async function request<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      ...(init.body ? { "content-type": "application/json" } : {}),
      ...(token ? { "x-player-token": token } : {}),
      ...init.headers,
    },
  });
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new MultiplayerApiError(data.error || "The multiplayer request failed.", response.status);
  return data;
}

export function createMultiplayerRoom(input: {
  name: string;
  mode: "countries" | "cities";
  totalRounds: number;
}) {
  return request<SessionResponse>("/api/rooms", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function joinMultiplayerRoom(code: string, name: string) {
  return request<SessionResponse>(`/api/rooms/${encodeURIComponent(code)}/join`, {
    method: "POST",
    body: JSON.stringify({ name }),
  });
}

export function getMultiplayerRoom(session: MultiplayerSession) {
  return request<RoomResponse>(`/api/rooms/${encodeURIComponent(session.code)}`, {}, session.token);
}

export async function pollMultiplayerRoom(
  session: MultiplayerSession,
  etag?: string | null,
): Promise<{ room: MultiplayerRoom; etag: string | null; notModified: false } | { room: null; etag: string | null; notModified: true }> {
  const headers: Record<string, string> = { "x-player-token": session.token };
  if (etag) headers["if-none-match"] = etag;
  const response = await fetch(`/api/rooms/${encodeURIComponent(session.code)}`, { headers });
  const nextEtag = response.headers.get("etag") ?? etag ?? null;
  if (response.status === 304) {
    return { room: null, etag: nextEtag, notModified: true };
  }
  const data = (await response.json()) as RoomResponse & { error?: string };
  if (!response.ok) {
    throw new MultiplayerApiError(data.error || "The multiplayer request failed.", response.status);
  }
  return { room: data.room, etag: nextEtag, notModified: false };
}

export function startMultiplayerRoom(session: MultiplayerSession) {
  return request<RoomResponse>(
    `/api/rooms/${encodeURIComponent(session.code)}/start`,
    { method: "POST" },
    session.token,
  );
}

export function submitMultiplayerGuess(
  session: MultiplayerSession,
  guess: { lat: number; lng: number; clickedCountryId?: string },
) {
  return request<RoomResponse>(
    `/api/rooms/${encodeURIComponent(session.code)}/guess`,
    { method: "POST", body: JSON.stringify(guess) },
    session.token,
  );
}

export function advanceMultiplayerRoom(session: MultiplayerSession) {
  return request<RoomResponse>(
    `/api/rooms/${encodeURIComponent(session.code)}/advance`,
    { method: "POST" },
    session.token,
  );
}
