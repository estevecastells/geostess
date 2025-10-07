import { MapPin, Target } from "lucide-react";
import worldMap from "@/assets/world.svg";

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

export const MapView = ({ onMapClick, lastGuess, showingResult }: MapViewProps) => {
  // SVG geographic bounds from the mapsvg:geoViewBox="-169.110266 83.600842 190.486279 -58.508473"
  // Format: minLng maxLat maxLng minLat
  const MAP_BOUNDS = {
    minLng: -169.110266,
    maxLat: 83.600842, 
    maxLng: 190.486279,
    minLat: -58.508473
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (showingResult) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Convert pixel coordinates to lat/lng using the SVG's actual geographic bounds
    const lng = MAP_BOUNDS.minLng + ((x / rect.width) * (MAP_BOUNDS.maxLng - MAP_BOUNDS.minLng));
    const lat = MAP_BOUNDS.maxLat - ((y / rect.height) * (MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat));

    // Clamp to valid lat/lng ranges and handle longitude wrap-around
    const clampedLat = Math.max(-90, Math.min(90, lat));
    let clampedLng = lng;
    
    // Handle longitude wrap-around (normalize to -180 to 180)
    while (clampedLng > 180) clampedLng -= 360;
    while (clampedLng < -180) clampedLng += 360;

    onMapClick(clampedLat, clampedLng);
  };

  const latLngToPercent = (lat: number, lng: number) => {
    // Handle longitude wrap-around for display
    let displayLng = lng;
    while (displayLng > 180) displayLng -= 360;
    while (displayLng < -180) displayLng += 360;
    
    // If longitude is still outside map bounds, try wrapping the other way
    if (displayLng < MAP_BOUNDS.minLng) {
      displayLng += 360;
    }
    if (displayLng > MAP_BOUNDS.maxLng) {
      displayLng -= 360;
    }
    
    const x = ((displayLng - MAP_BOUNDS.minLng) / (MAP_BOUNDS.maxLng - MAP_BOUNDS.minLng)) * 100;
    const y = ((MAP_BOUNDS.maxLat - lat) / (MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat)) * 100;
    
    // Clamp to 0-100% to ensure markers stay within the map
    return { 
      x: Math.max(0, Math.min(100, x)), 
      y: Math.max(0, Math.min(100, y)) 
    };
  };

  return (
    <div
      className="w-full h-full relative cursor-crosshair overflow-hidden bg-map-water"
      onClick={handleClick}
    >
      {/* World Map SVG */}
      <div className="absolute inset-0 w-full h-full">
        <img 
          src={worldMap} 
          alt="World Map"
          className="w-full h-full object-contain select-none pointer-events-none"
          style={{
            filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.1))'
          }}
          draggable={false}
        />
      </div>
      
      {lastGuess && showingResult && (
        <>
          {/* Distance indicator circle */}
          <div
            className="absolute pointer-events-none z-5"
            style={{
              left: `${latLngToPercent(lastGuess.country.lat, lastGuess.country.lng).x}%`,
              top: `${latLngToPercent(lastGuess.country.lat, lastGuess.country.lng).y}%`,
              transform: 'translate(-50%, -50%)',
            }}
          >
            {/* Accuracy rings */}
            {[1, 0.7, 0.4].map((opacity, i) => (
              <div
                key={i}
                className="absolute rounded-full border-2 border-success animate-pulse"
                style={{
                  width: `${(i + 1) * 40}px`,
                  height: `${(i + 1) * 40}px`,
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  opacity: opacity,
                  animationDelay: `${i * 0.15}s`,
                }}
              />
            ))}
          </div>

          {/* Line connecting guess to actual location */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none z-5">
            <line
              x1={`${latLngToPercent(lastGuess.guessLat, lastGuess.guessLng).x}%`}
              y1={`${latLngToPercent(lastGuess.guessLat, lastGuess.guessLng).y}%`}
              x2={`${latLngToPercent(lastGuess.country.lat, lastGuess.country.lng).x}%`}
              y2={`${latLngToPercent(lastGuess.country.lat, lastGuess.country.lng).y}%`}
              stroke="hsl(var(--accent))"
              strokeWidth="3"
              strokeDasharray="10,5"
              className="animate-pulse"
            />
          </svg>
          
          {/* User's guess marker */}
          <div
            className="absolute -translate-x-1/2 -translate-y-full z-10 drop-shadow-lg"
            style={{
              left: `${latLngToPercent(lastGuess.guessLat, lastGuess.guessLng).x}%`,
              top: `${latLngToPercent(lastGuess.guessLat, lastGuess.guessLng).y}%`,
              animation: 'bounce 1s ease-in-out 3',
            }}
          >
            <MapPin className="w-10 h-10 text-accent" fill="currentColor" />
            <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap bg-accent text-accent-foreground px-2 py-1 rounded text-xs font-bold">
              Your Guess
            </div>
          </div>

          {/* Actual country location marker */}
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 z-10 drop-shadow-lg"
            style={{
              left: `${latLngToPercent(lastGuess.country.lat, lastGuess.country.lng).x}%`,
              top: `${latLngToPercent(lastGuess.country.lat, lastGuess.country.lng).y}%`,
            }}
          >
            <Target className="w-12 h-12 text-success animate-pulse" strokeWidth={3} />
            <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap bg-success text-success-foreground px-2 py-1 rounded text-xs font-bold">
              Target
            </div>
          </div>

          {/* Distance label at midpoint */}
          <div
            className="absolute z-10 bg-card/95 backdrop-blur px-3 py-2 rounded-lg shadow-lg border-2 border-primary"
            style={{
              left: `${(latLngToPercent(lastGuess.guessLat, lastGuess.guessLng).x + latLngToPercent(lastGuess.country.lat, lastGuess.country.lng).x) / 2}%`,
              top: `${(latLngToPercent(lastGuess.guessLat, lastGuess.guessLng).y + latLngToPercent(lastGuess.country.lat, lastGuess.country.lng).y) / 2}%`,
              transform: 'translate(-50%, -50%)',
            }}
          >
            <div className="text-lg font-bold text-primary">
              {lastGuess.distance.toFixed(0)} km
            </div>
            <div className="text-xs text-muted-foreground">distance</div>
          </div>
        </>
      )}
    </div>
  );
};
