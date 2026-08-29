import { beforeEach, describe, expect, it, vi } from "vitest";
import { getStatistics, resetStatistics, saveStatistics, updateStatistics } from "./statistics";

describe("game statistics", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("returns a fresh empty statistics object", () => {
    const first = getStatistics();
    first.gamesByMode.countries = 99;

    expect(getStatistics()).toMatchObject({
      gamesPlayed: 0,
      totalScore: 0,
      highestScore: 0,
      perfectScores: 0,
      gamesByMode: { countries: 0, cities: 0, population: 0, rank: 0, flags: 0 },
    });
  });

  it("merges legacy partial records with defaults", () => {
    localStorage.setItem("geostess-statistics", JSON.stringify({
      gamesPlayed: 3,
      gamesByMode: { countries: 3 },
    }));

    expect(getStatistics()).toMatchObject({
      gamesPlayed: 3,
      gamesByMode: { countries: 3, cities: 0, population: 0, rank: 0, flags: 0 },
      totalScoreByMode: { countries: 0, cities: 0, population: 0, rank: 0, flags: 0 },
    });
  });

  it("falls back safely when saved JSON is corrupt", () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    localStorage.setItem("geostess-statistics", "not-json");

    expect(getStatistics().gamesPlayed).toBe(0);
    expect(consoleSpy).toHaveBeenCalledWith("Error reading statistics:", expect.any(SyntaxError));
  });

  it("saves and reads a complete record", () => {
    const stats = getStatistics();
    stats.gamesPlayed = 2;
    stats.totalScore = 1500;
    saveStatistics(stats);

    expect(JSON.parse(localStorage.getItem("geostess-statistics")!)).toEqual(stats);
    expect(getStatistics()).toEqual(stats);
  });

  it("records totals, averages, high scores, mode counts, and perfect games", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-29T10:00:00.000Z"));

    updateStatistics("countries", 4000, 5000);
    updateStatistics("countries", 5000, 5000);
    updateStatistics("cities", 3000, 5000);

    expect(getStatistics()).toMatchObject({
      gamesPlayed: 3,
      totalScore: 12000,
      highestScore: 5000,
      gamesByMode: { countries: 2, cities: 1 },
      totalScoreByMode: { countries: 9000, cities: 3000 },
      averageScoreByMode: { countries: 4500, cities: 3000 },
      perfectScores: 1,
      lastPlayed: "2026-08-29T10:00:00.000Z",
    });

    vi.useRealTimers();
  });

  it("resets all persisted values without sharing mutable defaults", () => {
    updateStatistics("flags", 1000, 1000);
    resetStatistics();

    const reset = getStatistics();
    expect(reset.gamesPlayed).toBe(0);
    expect(reset.perfectScores).toBe(0);
    expect(reset.lastPlayed).toBeUndefined();
    expect(reset.gamesByMode.flags).toBe(0);
  });

  it("does not throw when browser storage rejects a write", () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(localStorage, "setItem").mockImplementation(() => {
      throw new DOMException("Storage full");
    });

    expect(() => saveStatistics(getStatistics())).not.toThrow();
    expect(consoleSpy).toHaveBeenCalledWith("Error saving statistics:", expect.any(DOMException));
  });
});
