import type { GameMode } from "@/data/locations";
import type { RegionId } from "@/data/regions";

export type TurnMode = "turns" | "simultaneous";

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

export interface FlagPrompt {
  flag: string;
  choices: string[];
  hint: string;
}

export interface PopulationPrompt {
  country: string;
  area: string;
  density: number;
}

export interface RankPrompt {
  country: string;
  population2024: number;
}

export interface MultiplayerQuestion {
  kind: "map" | "flag" | "population" | "rank";
  label: string;
  instruction: string;
  flag?: string;
  choices?: string[];
  hint?: string;
  populationPrompt?: PopulationPrompt;
  rankPrompt?: RankPrompt;
}

export interface SimultaneousPlayerResult {
  playerId: string;
  playerName: string;
  points: number;
  distance: number;
  guessLat: number | null;
  guessLng: number | null;
  clickedCountryId: string | null;
  guessText: string | null;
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
  guessText?: string | null;
  distance: number;
  points: number;
  playerResults?: SimultaneousPlayerResult[];
}

export interface MultiplayerRoom {
  code: string;
  status: "lobby" | "playing" | "finished";
  phase: "lobby" | "question" | "result" | "finished";
  mode: GameMode;
  turnMode?: TurnMode;
  turnSeconds?: number;
  region?: RegionId;
  totalRounds: number;
  radiusMultiplier: number;
  hideCountryName: boolean;
  currentRound: number;
  currentPlayerId: string | null;
  hostPlayerId: string;
  revision: number;
  questionStartedAt?: number | null;
  question: MultiplayerQuestion | null;
  result: MultiplayerResult | null;
  answeredPlayerIds?: string[];
  players: MultiplayerPlayer[];
  you: {
    id: string;
    isHost: boolean;
    isCurrentPlayer: boolean;
    hasAnswered?: boolean;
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
  mode: GameMode;
  totalRounds: number;
  turnMode?: TurnMode;
  turnSeconds?: number;
  region?: RegionId;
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
  guess: {
    lat?: number;
    lng?: number;
    clickedCountryId?: string;
    answer?: string;
    usedHint?: boolean;
    mode?: "type" | "choices";
    populationGuess?: number;
    rankGuess?: number;
  },
) {
  return request<RoomResponse>(
    `/api/rooms/${encodeURIComponent(session.code)}/guess`,
    { method: "POST", body: JSON.stringify(guess) },
    session.token,
  );
}

export function revealMultiplayerRoom(session: MultiplayerSession) {
  return request<RoomResponse>(
    `/api/rooms/${encodeURIComponent(session.code)}/reveal`,
    { method: "POST" },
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
