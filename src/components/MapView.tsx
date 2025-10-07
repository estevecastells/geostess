import { useRef } from "react";

interface MapViewProps {
  onMapClick: (lat: number, lng: number) => void;
  lastGuess?: {
    country: { lat: number; lng: number };
    guessLat: number;
    guessLng: number;
    distance: number;
  } | null;
  showingResult: boolean;
}

// Extracted from the provided SVG (src/assets/world.svg)
// mapsvg:geoViewBox="-169.110266 83.600842 190.486279 -58.508473"
const MAP_BOUNDS = {
  minLng: -169.110266,
  maxLat: 83.600842,
  maxLng: 190.486279,
  minLat: -58.508473,
};

// Intrinsic size of the provided SVG (width/height attributes in the file)
const VIEWBOX_WIDTH = 1009.6727;
const VIEWBOX_HEIGHT = 665.96301;

// Convert lat/lng to coordinates within the SVG viewBox
function latLngToSvg(lat: number, lng: number) {
  // Normalize longitude to be within [-180, 180]
  let Lng = lng;
  while (Lng > 180) Lng -= 360;
  while (Lng < -180) Lng += 360;

  // If longitude outside bounds, wrap into the extended bounds range
  if (Lng < MAP_BOUNDS.minLng) {
    Lng += 360;
  }
  if (Lng > MAP_BOUNDS.maxLng) {
    Lng -= 360;
  }

  const xNorm = (Lng - MAP_BOUNDS.minLng) / (MAP_BOUNDS.maxLng - MAP_BOUNDS.minLng);
  const yNorm = (MAP_BOUNDS.maxLat - lat) / (MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat);

  return {
    x: xNorm * VIEWBOX_WIDTH,
    y: yNorm * VIEWBOX_HEIGHT,
  };
}

export const MapView = ({ onMapClick, lastGuess, showingResult }: MapViewProps) => {
  const svgRef = useRef<SVGSVGElement | null>(null);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (showingResult) return;
    const svg = svgRef.current;
    if (!svg) return;

    // Convert screen coordinates to SVG viewBox coordinates using the current transform matrix
    const pt = (svg as any).createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = (svg as any).getScreenCTM();
    if (!ctm) return;
    const inv = (ctm as DOMMatrix).inverse();
    const loc = pt.matrixTransform(inv as any);

    // Convert SVG coords to lat/lng
    const xNorm = Math.min(1, Math.max(0, loc.x / VIEWBOX_WIDTH));
    const yNorm = Math.min(1, Math.max(0, loc.y / VIEWBOX_HEIGHT));

    let lng = MAP_BOUNDS.minLng + xNorm * (MAP_BOUNDS.maxLng - MAP_BOUNDS.minLng);
    const lat = MAP_BOUNDS.maxLat - yNorm * (MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat);

    // Normalize longitude to [-180, 180]
    while (lng > 180) lng -= 360;
    while (lng < -180) lng += 360;

    onMapClick(lat, lng);
  };

  const guessPoint = lastGuess
    ? latLngToSvg(lastGuess.guessLat, lastGuess.guessLng)
    : null;
  const targetPoint = lastGuess
    ? latLngToSvg(lastGuess.country.lat, lastGuess.country.lng)
    : null;

  return (
    <div className="w-full h-full relative overflow-hidden bg-map-water">
      {/* Base image fills container with same aspect behavior as overlay SVG */}
      <img
        src={new URL("../assets/world.svg", import.meta.url).toString()}
        alt="World Map"
        className="absolute inset-0 w-full h-full object-contain select-none pointer-events-none"
        draggable={false}
      />

      {/* Overlay SVG with the SAME viewBox and preserveAspectRatio to match the image exactly */}
      <svg
        ref={svgRef}
        viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
        preserveAspectRatio="xMidYMid meet"
        className="absolute inset-0 w-full h-full"
        onClick={handleSvgClick}
      >
        {/* Invisible rect to ensure the whole surface is clickable */}
        <rect x="0" y="0" width={VIEWBOX_WIDTH} height={VIEWBOX_HEIGHT} fill="transparent" />

        {lastGuess && showingResult && guessPoint && targetPoint && (
          <g>
            {/* Line connecting guess to target */}
            <line
              x1={guessPoint.x}
              y1={guessPoint.y}
              x2={targetPoint.x}
              y2={targetPoint.y}
              stroke="hsl(var(--accent))"
              strokeWidth={4}
              strokeDasharray="10,6"
              opacity={0.9}
            />

            {/* Target rings */}
            {[20, 36, 52].map((r, i) => (
              <circle
                key={r}
                cx={targetPoint.x}
                cy={targetPoint.y}
                r={r}
                fill="none"
                stroke="hsl(var(--success))"
                strokeWidth={3}
                opacity={0.4 - i * 0.1}
              />
            ))}
            <circle cx={targetPoint.x} cy={targetPoint.y} r={6} fill="hsl(var(--success))" />

            {/* Guess pin */}
            <circle cx={guessPoint.x} cy={guessPoint.y} r={10} fill="hsl(var(--accent))" />
            <circle cx={guessPoint.x} cy={guessPoint.y} r={4} fill="hsl(var(--accent-foreground))" />

            {/* Distance label at midpoint */}
            <g>
              <rect
                x={(guessPoint.x + targetPoint.x) / 2 - 48}
                y={(guessPoint.y + targetPoint.y) / 2 - 22}
                width={96}
                height={28}
                rx={8}
                ry={8}
                fill="hsl(var(--card))"
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                opacity={0.95}
              />
              <text
                x={(guessPoint.x + targetPoint.x) / 2}
                y={(guessPoint.y + targetPoint.y) / 2 - 4}
                textAnchor="middle"
                fontSize="14"
                fontWeight={700}
                fill="hsl(var(--primary))"
              >
                {Math.round(lastGuess.distance)} km
              </text>
              <text
                x={(guessPoint.x + targetPoint.x) / 2}
                y={(guessPoint.y + targetPoint.y) / 2 + 12}
                textAnchor="middle"
                fontSize="10"
                fill="hsl(var(--muted-foreground))"
              >
                distance
              </text>
            </g>
          </g>
        )}
      </svg>
    </div>
  );
};
