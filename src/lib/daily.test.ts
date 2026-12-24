import { beforeEach, describe, expect, it } from "vitest";
import {
  buildDailyShareText,
  getDailyRounds,
  getPuzzleNumber,
  readDailyStorage,
  saveDailyCompletion,
  scoreToEmoji,
} from "./daily";

describe("GeoStess Daily engine", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("produces deterministic 5-round challenges per date", () => {
    const a = getDailyRounds("2026-12-24");
    const b = getDailyRounds("2026-12-24");
    const nextDay = getDailyRounds("2026-12-25");

    expect(a).toEqual(b);
    expect(a).toHaveLength(5);
    expect(a.map((r) => r.kind)).toEqual(["country", "city", "flag", "country", "population"]);
    expect(a).not.toEqual(nextDay);
    expect(getPuzzleNumber("2026-12-24")).toBe(1);
    expect(getPuzzleNumber("2026-12-25")).toBe(2);
  });

  it("tracks consecutive daily streaks and builds shareable emoji summaries", () => {
    const day1 = saveDailyCompletion("2026-12-24", [1000, 820, 500, 1000, 0]);
    expect(day1.currentStreak).toBe(1);
    expect(day1.bestStreak).toBe(1);

    const day2 = saveDailyCompletion("2026-12-25", [1000, 900, 750, 1000, 600]);
    expect(day2.currentStreak).toBe(2);
    expect(day2.bestStreak).toBe(2);
    expect(readDailyStorage().history["2026-12-25"].totalScore).toBe(4250);

    expect(scoreToEmoji(1000)).toBe("🟩");
    expect(scoreToEmoji(500)).toBe("🟨");
    expect(scoreToEmoji(200)).toBe("🟧");
    expect(scoreToEmoji(0)).toBe("🟥");

    const share = buildDailyShareText(day2.history["2026-12-25"], 2, "https://geostess.test");
    expect(share).toContain("GeoStess Daily #2");
    expect(share).toContain("🟩🟩🟨🟩🟨 4,250/5,000 · 🔥 2 streak");
  });
});
