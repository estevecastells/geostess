import { describe, expect, it } from "vitest";
import { countries } from "@/data/countries";
import {
  calculateCityPoints,
  calculateCountryPoints,
  calculateDistance,
  isFuzzyCountryMatch,
  normalizeCountryAnswer,
} from "./scoring";

describe("geography scoring", () => {
  it("normalizes accents, punctuation, spacing, and case", () => {
    expect(normalizeCountryAnswer("  São Tomé & Príncipe ")).toBe("saotomeprincipe");
    expect(normalizeCountryAnswer("CÔTE-D'IVOIRE")).toBe("cotedivoire");
  });

  it("calculates great-circle distance and rounds to kilometres", () => {
    expect(calculateDistance(41.3874, 2.1686, 41.3874, 2.1686)).toBe(0);
    expect(calculateDistance(41.3874, 2.1686, 40.4168, -3.7038)).toBeGreaterThanOrEqual(504);
    expect(calculateDistance(41.3874, 2.1686, 40.4168, -3.7038)).toBeLessThanOrEqual(506);
    expect(calculateDistance(0, 0, 0, 180)).toBe(20015);
  });

  it.each([
    [0, 1000],
    [49, 1000],
    [50, 1000],
    [125, 875],
    [200, 750],
    [350, 625],
    [500, 500],
    [750, 375],
    [1000, 250],
    [1500, 175],
    [2000, 100],
    [3500, 50],
    [5000, 0],
    [10000, 0],
  ])("scores a city guess %ikm away as %i", (distance, expected) => {
    expect(calculateCityPoints(distance)).toBe(expected);
  });

  it("applies difficulty multipliers and protects against invalid values", () => {
    expect(calculateCityPoints(100, 2)).toBe(1000);
    expect(calculateCityPoints(100, 0.5)).toBe(750);
    expect(calculateCityPoints(100, 0)).toBe(calculateCityPoints(100, 1));
    expect(calculateCityPoints(-50, 1)).toBe(1000);
  });

  it("awards country points only for a normalized exact match or known alias", () => {
    expect(calculateCountryPoints("São Tomé and Príncipe", "Sao Tome and Principe")).toBe(1000);
    expect(calculateCountryPoints("United States of America", "United States")).toBe(1000);
    expect(calculateCountryPoints("Czechia", "Czech Republic")).toBe(1000);
    expect(calculateCountryPoints("Côte d'Ivoire", "Ivory Coast")).toBe(1000);
    expect(calculateCountryPoints("Dem. Rep. Congo", "Democratic Republic of the Congo")).toBe(1000);
    expect(calculateCountryPoints("Bosnia and Herz.", "Bosnia and Herzegovina")).toBe(1000);
    expect(calculateCountryPoints("Dominican Rep.", "Dominican Republic")).toBe(1000);
    expect(calculateCountryPoints("S. Sudan", "South Sudan")).toBe(1000);
    expect(calculateCountryPoints("Eq. Guinea", "Equatorial Guinea")).toBe(1000);
    expect(calculateCountryPoints("Macedonia", "North Macedonia")).toBe(1000);
    expect(calculateCountryPoints("Spain", "France")).toBe(0);
    expect(calculateCountryPoints(undefined, "Spain")).toBe(0);
  });

  it("never returns NaN for antipodal coordinates with floating-point overshoot", () => {
    const antipodalPairs: Array<[number, number, number, number]> = [
      [-24.09718654417118, -9.728039387854523, 24.09718654417118, 170.27196061214548],
      [-80.23554122189799, -154.05220903276978, 80.23554122189799, 25.94779096723022],
      [-46.61713389685956, 158.48695436046387, 46.61713389685956, -21.51304563953613],
    ];
    for (const [lat1, lng1, lat2, lng2] of antipodalPairs) {
      const distance = calculateDistance(lat1, lng1, lat2, lng2);
      expect(Number.isFinite(distance)).toBe(true);
      expect(distance).toBe(20015);
    }
  });

  it("allows small typos without accepting a different real country", () => {
    expect(isFuzzyCountryMatch("Switerland", "Switzerland")).toBe(true);
    expect(isFuzzyCountryMatch("Icelnd", "Iceland")).toBe(true);
    expect(isFuzzyCountryMatch("Soth Korea", "South Korea")).toBe(true);

    expect(isFuzzyCountryMatch("Ireland", "Iceland")).toBe(false);
    expect(isFuzzyCountryMatch("Iceland", "Ireland")).toBe(false);
    expect(isFuzzyCountryMatch("North Korea", "South Korea")).toBe(false);
    expect(isFuzzyCountryMatch("South Korea", "North Korea")).toBe(false);

    for (let i = 0; i < countries.length; i += 1) {
      for (let j = 0; j < countries.length; j += 1) {
        if (i === j) continue;
        expect(
          isFuzzyCountryMatch(countries[i].name, countries[j].name),
          `"${countries[i].name}" must not fuzzy-match "${countries[j].name}"`,
        ).toBe(false);
      }
    }
  });
});
