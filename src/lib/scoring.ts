import { countries } from "../data/countries";

export function normalizeCountryAnswer(value: string) {
  return value
    .toLocaleLowerCase("en")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

const COUNTRY_ALIASES: Record<string, string> = {
  // Natural Earth / world-atlas abbreviations and common alternate names
  unitedstatesofamerica: "unitedstates",
  usa: "unitedstates",
  us: "unitedstates",
  dominicanrep: "dominicanrepublic",
  czechia: "czechrepublic",
  macedonia: "northmacedonia",
  bosniaandherz: "bosniaandherzegovina",
  bosnia: "bosniaandherzegovina",
  macao: "macau",
  easttimor: "timorleste",
  solomonis: "solomonislands",
  ssudan: "southsudan",
  wsahara: "westernsahara",
  cotedivoire: "ivorycoast",
  gambia: "thegambia",
  caboverde: "capeverde",
  demrepcongo: "democraticrepublicofthecongo",
  drc: "democraticrepublicofthecongo",
  drcongo: "democraticrepublicofthecongo",
  congo: "republicofthecongo",
  centralafricanrep: "centralafricanrepublic",
  car: "centralafricanrepublic",
  eqguinea: "equatorialguinea",
  vatican: "vaticancity",
  stvinandgren: "saintvincentandthegrenadines",
  stvincentandthegrenadines: "saintvincentandthegrenadines",
  antiguaandbarb: "antiguaandbarbuda",
  stkittsandnevis: "saintkittsandnevis",
  stlucia: "saintlucia",
  marshallis: "marshallislands",
  uk: "unitedkingdom",
  greatbritain: "unitedkingdom",
  britain: "unitedkingdom",
  uae: "unitedarabemirates",
  swaziland: "eswatini",
  burma: "myanmar",
  holland: "netherlands",
  turkey: "turkey",
  turkiye: "turkey",
  ncypru: "cyprus",
  ncyprus: "cyprus",
  somaliland: "somalia",
};

export function canonicalizeCountryName(value: string) {
  const normalized = normalizeCountryAnswer(value);
  return COUNTRY_ALIASES[normalized] ?? normalized;
}

const KNOWN_CANONICAL_COUNTRIES = new Set<string>([
  ...countries.map((country) => canonicalizeCountryName(country.name)),
  ...Object.values(COUNTRY_ALIASES),
]);

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = curr;
  }
  return prev[b.length];
}

export function isCountryMatch(answer: string | undefined, targetCountryName: string) {
  if (!answer) return false;
  return canonicalizeCountryName(answer) === canonicalizeCountryName(targetCountryName);
}

/**
 * Allows small typos for typed answers (e.g. Flag Recognition):
 * - exact / alias match always passes
 * - 1 edit allowed for canonical names >= 5 chars
 * - 2 edits allowed for canonical names >= 10 chars
 */
export function isFuzzyCountryMatch(answer: string | undefined, targetCountryName: string) {
  if (!answer) return false;
  const canonAnswer = canonicalizeCountryName(answer);
  const canonTarget = canonicalizeCountryName(targetCountryName);
  if (canonAnswer === canonTarget) return true;
  if (canonAnswer.length < 4 || KNOWN_CANONICAL_COUNTRIES.has(canonAnswer)) return false;
  const maxEdits = canonTarget.length >= 10 ? 2 : canonTarget.length >= 5 ? 1 : 0;
  if (maxEdits === 0 || Math.abs(canonAnswer.length - canonTarget.length) > maxEdits) return false;
  return levenshteinDistance(canonAnswer, canonTarget) <= maxEdits;
}

export function calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number) {
  const earthRadiusKm = 6371;
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const clampedA = Math.min(1, Math.max(0, a));

  return Math.round(earthRadiusKm * 2 * Math.atan2(Math.sqrt(clampedA), Math.sqrt(1 - clampedA)));
}

export function calculateCityPoints(distance: number, radiusMultiplier = 1) {
  const safeMultiplier = Number.isFinite(radiusMultiplier) && radiusMultiplier > 0 ? radiusMultiplier : 1;
  const adjustedDistance = Math.max(0, distance) / safeMultiplier;

  if (adjustedDistance < 50) return 1000;
  if (adjustedDistance < 200) return Math.round(1000 - (adjustedDistance - 50) * (250 / 150));
  if (adjustedDistance < 500) return Math.round(750 - (adjustedDistance - 200) * (250 / 300));
  if (adjustedDistance < 1000) return Math.round(500 - (adjustedDistance - 500) * (250 / 500));
  if (adjustedDistance < 2000) return Math.round(250 - (adjustedDistance - 1000) * (150 / 1000));
  if (adjustedDistance < 5000) return Math.round(100 - (adjustedDistance - 2000) * (100 / 3000));
  return 0;
}

export function calculateCountryPoints(clickedCountryId: string | undefined, targetCountryName: string) {
  return isCountryMatch(clickedCountryId, targetCountryName) ? 1000 : 0;
}
