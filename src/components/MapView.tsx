import { MapPin, Target } from "lucide-react";
import worldMap from "@/assets/world-map.svg";

interface MapViewProps {
  onMapClick: (lat: number, lng: number) => void;
  lastGuess?: {
    country: { lat: number; lng: number };
    guessLat: number;
    guessLng: number;
  } | null;
  showingResult: boolean;
}

export const MapView = ({ onMapClick, lastGuess, showingResult }: MapViewProps) => {
  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (showingResult) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Convert pixel coordinates to lat/lng (simplified equirectangular projection)
    const lng = ((x / rect.width) * 360) - 180;
    const lat = 90 - ((y / rect.height) * 180);

    onMapClick(lat, lng);
  };

  const latLngToPixel = (lat: number, lng: number, rect: DOMRect) => {
    const x = ((lng + 180) / 360) * rect.width;
    const y = ((90 - lat) / 180) * rect.height;
    return { x, y };
  };

  return (
    <div
      className="w-full h-full relative cursor-crosshair overflow-hidden"
      onClick={handleClick}
    >
      <img
        src={worldMap}
        alt="World Map"
        className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
        draggable={false}
      />
      
      {lastGuess && showingResult && (
        <>
          {/* User's guess marker */}
          <div
            className="absolute -translate-x-1/2 -translate-y-full z-10 animate-bounce"
            style={{
              left: `${((lastGuess.guessLng + 180) / 360) * 100}%`,
              top: `${((90 - lastGuess.guessLat) / 180) * 100}%`,
            }}
          >
            <MapPin className="w-10 h-10 text-accent drop-shadow-lg" fill="currentColor" />
          </div>

          {/* Actual country location marker */}
          <div
            className="absolute -translate-x-1/2 -translate-y-full z-10 animate-pulse"
            style={{
              left: `${((lastGuess.country.lng + 180) / 360) * 100}%`,
              top: `${((90 - lastGuess.country.lat) / 180) * 100}%`,
            }}
          >
            <Target className="w-10 h-10 text-success drop-shadow-lg" />
          </div>

          {/* Line connecting guess to actual location */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none z-5">
            <line
              x1={`${((lastGuess.guessLng + 180) / 360) * 100}%`}
              y1={`${((90 - lastGuess.guessLat) / 180) * 100}%`}
              x2={`${((lastGuess.country.lng + 180) / 360) * 100}%`}
              y2={`${((90 - lastGuess.country.lat) / 180) * 100}%`}
              stroke="hsl(var(--accent))"
              strokeWidth="3"
              strokeDasharray="10,5"
              className="animate-pulse"
            />
          </svg>
        </>
      )}
    </div>
  );
};
