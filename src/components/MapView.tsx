import React, { useEffect, useMemo, useRef, useState } from "react";
import { geoEquirectangular, geoPath, type GeoProjection } from "d3-geo";
import { feature } from "topojson-client";
import world110m from "@/assets/countries-110m.json";
import { MapPin, Target } from "lucide-react";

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

// Types for the imported topojson
type Topology = Parameters<typeof feature>[0];

export const MapView: React.FC<MapViewProps> = ({ onMapClick, lastGuess, showingResult }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 800, height: 450 });

  // Observe container size for responsive projection
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const cr = entry.contentRect;
        setSize({ width: Math.max(320, cr.width), height: Math.max(240, cr.height) });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Prepare GeoJSON features from topojson
  const countries = useMemo(() => {
    const topo = world110m as unknown as Topology;
    const geo = feature(topo, (topo.objects as any).countries);
    return geo;
  }, []);

  // Projection fitted to the container size
  const projection = useMemo<GeoProjection>(() => {
    const proj = geoEquirectangular()
      .fitSize([size.width, size.height], { type: "Sphere" } as any);
    return proj;
  }, [size.width, size.height]);

  const pathGen = useMemo(() => geoPath(projection), [projection]);

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (showingResult) return;
    const svg = e.currentTarget;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const inv = ctm.inverse();
    const loc = pt.matrixTransform(inv);

    const invCoords = projection.invert([loc.x, loc.y]);
    if (!invCoords) return; // Clicked outside projection area
    const [lng, lat] = invCoords; // d3 returns [lng, lat]

    // Normalize longitude to [-180,180]
    let normLng = lng;
    while (normLng > 180) normLng -= 360;
    while (normLng < -180) normLng += 360;

    onMapClick(lat, normLng);
  };

  const project = (lat: number, lng: number) => projection([lng, lat]);

  const guessXY = lastGuess ? project(lastGuess.guessLat, lastGuess.guessLng) : null;
  const targetXY = lastGuess ? project(lastGuess.country.lat, lastGuess.country.lng) : null;

  return (
    <div ref={containerRef} className="w-full h-full relative">
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox={`0 0 ${size.width} ${size.height}`}
        onClick={handleClick}
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Ocean */}
        <rect width={size.width} height={size.height} fill="hsl(var(--map-water))" />

        {/* Countries */}
        <g fill="hsl(var(--map-land))" stroke="hsl(var(--ring))" strokeWidth={0.5}>
          {(countries as any).features?.map((f: any, i: number) => (
            <path key={i} d={pathGen(f) || undefined} />
          ))}
        </g>

        {/* Equator and Prime Meridian for reference */}
        <g stroke="hsl(var(--ring))" opacity={0.25}>
          {/* Equator */}
          <line
            x1={projection([ -180, 0 ])![0]}
            y1={projection([ -180, 0 ])![1]}
            x2={projection([ 180, 0 ])![0]}
            y2={projection([ 180, 0 ])![1]}
            strokeWidth={0.8}
          />
          {/* Prime Meridian */}
          <line
            x1={projection([ 0, -85 ])![0]}
            y1={projection([ 0, -85 ])![1]}
            x2={projection([ 0, 85 ])![0]}
            y2={projection([ 0, 85 ])![1]}
            strokeWidth={0.8}
          />
        </g>

        {lastGuess && showingResult && guessXY && targetXY && (
          <g>
            {/* Connection line */}
            <line
              x1={guessXY[0]}
              y1={guessXY[1]}
              x2={targetXY[0]}
              y2={targetXY[1]}
              stroke="hsl(var(--accent))"
              strokeWidth={3}
              strokeDasharray="10,6"
            />

            {/* Target rings */}
            {[16, 28, 40].map((r, i) => (
              <circle
                key={r}
                cx={targetXY[0]}
                cy={targetXY[1]}
                r={r}
                fill="none"
                stroke="hsl(var(--success))"
                strokeWidth={3}
                opacity={0.5 - i * 0.15}
              />
            ))}
            <circle cx={targetXY[0]} cy={targetXY[1]} r={6} fill="hsl(var(--success))" />

            {/* Guess marker */}
            <circle cx={guessXY[0]} cy={guessXY[1]} r={10} fill="hsl(var(--accent))" />
            <circle cx={guessXY[0]} cy={guessXY[1]} r={4} fill="hsl(var(--accent-foreground))" />

            {/* Distance label */}
            <g>
              <foreignObject
                x={(guessXY[0] + targetXY[0]) / 2 - 60}
                y={(guessXY[1] + targetXY[1]) / 2 - 20}
                width={120}
                height={40}
              >
                <div className="flex items-center justify-center px-2 py-1 rounded-lg border-2 border-primary bg-card/95 text-primary text-sm font-bold shadow-[var(--shadow-game)]">
                  {Math.round(lastGuess.distance)} km
                </div>
              </foreignObject>
            </g>
          </g>
        )}
      </svg>
    </div>
  );
};
