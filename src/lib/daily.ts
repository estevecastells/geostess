import { countries, type Country } from "@/data/countries";
import { cities, type City } from "@/data/cities";
import { populationData, type PopulationData } from "@/data/population";

export type DailyRound =
  | { kind: "country"; country: Country }
  | { kind: "city"; city: City }
  | { kind: "flag"; country: Country }
  | { kind: "population"; population: PopulationData };

export interface DailyCompletion {
  dateKey: string;
  puzzleNumber: number;
  scores: number[];
  totalScore: number;
  completedAt: string;
}

export interface DailyStorage {
  currentStreak: number;
  bestStreak: number;
  lastDateKey?: string;
  history: Record<string, DailyCompletion>;
}

const DAILY_STORAGE_KEY = "geostess-daily-v1";
const EPOCH_UTC_MS = Date.UTC(2026, 11, 24); // Dec 24, 2026 -> Daily #1

export function getTodayDateKey(now = new Date()): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const day = String(now.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getPuzzleNumber(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  const utcMs = Date.UTC(y, (m || 1) - 1, d || 1);
  return Math.max(1, Math.floor((utcMs - EPOCH_UTC_MS) / 86_400_000) + 1);
}

function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getDailyRounds(dateKey: string): DailyRound[] {
  const rand = mulberry32(hashSeed(`geostess-daily:${dateKey}`));
  const pickIndex = (len: number, exclude = new Set<number>()) => {
    for (let tries = 0; tries < 50; tries++) {
      const idx = Math.floor(rand() * len);
      if (!exclude.has(idx)) {
        exclude.add(idx);
        return idx;
      }
    }
    return 0;
  };

  const usedCountries = new Set<number>();
  const c1 = countries[pickIndex(countries.length, usedCountries)];
  const city1 = cities[pickIndex(cities.length)];
  const flag1 = countries[pickIndex(countries.length, usedCountries)];
  const c2 = countries[pickIndex(countries.length, usedCountries)];
  const pop1 = populationData[pickIndex(populationData.length)];

  return [
    { kind: "country", country: c1 },
    { kind: "city", city: city1 },
    { kind: "flag", country: flag1 },
    { kind: "country", country: c2 },
    { kind: "population", population: pop1 },
  ];
}

export function readDailyStorage(): DailyStorage {
  try {
    const raw = localStorage.getItem(DAILY_STORAGE_KEY);
    if (!raw) return { currentStreak: 0, bestStreak: 0, history: {} };
    const parsed = JSON.parse(raw) as Partial<DailyStorage>;
    return {
      currentStreak: Number(parsed.currentStreak) || 0,
      bestStreak: Number(parsed.bestStreak) || 0,
      lastDateKey: parsed.lastDateKey,
      history: parsed.history && typeof parsed.history === "object" ? parsed.history : {},
    };
  } catch {
    return { currentStreak: 0, bestStreak: 0, history: {} };
  }
}

function getPreviousDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const prev = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) - 1));
  return getTodayDateKey(prev);
}

export function saveDailyCompletion(dateKey: string, scores: number[]): DailyStorage {
  const storage = readDailyStorage();
  if (storage.history[dateKey]) return storage;

  const totalScore = scores.reduce((sum, s) => sum + s, 0);
  const prevKey = getPreviousDateKey(dateKey);
  const nextStreak = storage.lastDateKey === prevKey ? storage.currentStreak + 1 : 1;

  const next: DailyStorage = {
    currentStreak: nextStreak,
    bestStreak: Math.max(storage.bestStreak, nextStreak),
    lastDateKey: dateKey,
    history: {
      ...storage.history,
      [dateKey]: {
        dateKey,
        puzzleNumber: getPuzzleNumber(dateKey),
        scores,
        totalScore,
        completedAt: new Date().toISOString(),
      },
    },
  };

  try {
    localStorage.setItem(DAILY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage failures
  }
  return next;
}

export function scoreToEmoji(score: number): string {
  if (score >= 800) return "🟩";
  if (score >= 450) return "🟨";
  if (score > 0) return "🟧";
  return "🟥";
}

export function buildDailyShareText(completion: DailyCompletion, streak: number, origin?: string): string {
  const squares = completion.scores.map(scoreToEmoji).join("");
  const streakPart = streak > 1 ? ` · 🔥 ${streak} streak` : "";
  const url = `${origin || "https://geostess.estevecastells.workers.dev"}/daily`;
  return `🌍 GeoStess Daily #${completion.puzzleNumber}\n${squares} ${completion.totalScore.toLocaleString()}/5,000${streakPart}\n${url}`;
}
