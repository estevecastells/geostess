export function normalizeCountryAnswer(value: string) {
  return value
    .toLocaleLowerCase("en")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

export function calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number) {
  const earthRadiusKm = 6371;
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;

  return Math.round(earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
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
  if (!clickedCountryId) return 0;
  return normalizeCountryAnswer(clickedCountryId) === normalizeCountryAnswer(targetCountryName) ? 1000 : 0;
}
