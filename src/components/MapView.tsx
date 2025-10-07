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

export const MapView = ({ onMapClick, lastGuess, showingResult }: MapViewProps) => {
  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (showingResult) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Convert pixel coordinates to lat/lng (equirectangular projection)
    const lng = ((x / rect.width) * 360) - 180;
    const lat = 90 - ((y / rect.height) * 180);

    onMapClick(lat, lng);
  };

  const latLngToPercent = (lat: number, lng: number) => {
    const x = ((lng + 180) / 360) * 100;
    const y = ((90 - lat) / 180) * 100;
    return { x, y };
  };

  return (
    <div
      className="w-full h-full relative cursor-crosshair overflow-hidden bg-map-water"
      onClick={handleClick}
    >
      {/* SVG World Map - Simple continents outline */}
      <svg 
        viewBox="0 0 2000 1000" 
        className="absolute inset-0 w-full h-full"
        preserveAspectRatio="xMidYMid slice"
      >
        {/* Ocean background */}
        <rect width="2000" height="1000" fill="hsl(210, 80%, 45%)" />
        
        {/* Simplified continent shapes */}
        <g fill="hsl(210, 30%, 92%)" stroke="hsl(210, 40%, 80%)" strokeWidth="1">
          {/* North America */}
          <path d="M 150 150 Q 200 120 280 140 L 320 160 Q 360 180 400 200 L 420 240 Q 440 280 430 320 L 410 360 Q 380 400 340 420 L 280 440 Q 240 450 200 440 L 180 420 Q 160 380 150 340 L 140 280 Q 135 220 150 150 Z" />
          
          {/* South America */}
          <path d="M 280 500 L 320 480 Q 360 470 380 490 L 400 530 Q 410 580 400 630 L 380 680 Q 360 720 330 750 L 300 770 Q 270 780 250 770 L 230 750 Q 220 720 220 680 L 230 630 Q 240 580 260 540 L 280 500 Z" />
          
          {/* Europe */}
          <path d="M 920 180 L 980 170 Q 1020 175 1050 190 L 1080 210 Q 1100 230 1090 260 L 1070 290 Q 1040 310 1000 315 L 960 310 Q 930 300 910 280 L 900 250 Q 895 215 920 180 Z" />
          
          {/* Africa */}
          <path d="M 960 340 L 1000 330 Q 1040 335 1070 360 L 1090 400 Q 1100 450 1095 500 L 1085 550 Q 1070 600 1045 640 L 1010 670 Q 970 690 930 680 L 900 660 Q 880 630 875 590 L 880 540 Q 890 480 910 430 L 940 380 Q 950 350 960 340 Z" />
          
          {/* Asia */}
          <path d="M 1100 140 L 1180 130 Q 1260 135 1340 150 L 1420 170 Q 1500 190 1560 220 L 1620 260 Q 1660 300 1670 350 L 1660 400 Q 1640 440 1600 470 L 1540 490 Q 1480 500 1420 495 L 1360 485 Q 1300 470 1250 440 L 1200 400 Q 1160 360 1140 310 L 1120 260 Q 1110 210 1100 140 Z" />
          
          {/* Australia */}
          <path d="M 1480 650 L 1540 640 Q 1600 645 1640 670 L 1670 700 Q 1685 730 1680 760 L 1660 790 Q 1630 810 1590 815 L 1540 810 Q 1500 800 1470 780 L 1450 750 Q 1445 710 1480 650 Z" />
          
          {/* Antarctica (bottom strip) */}
          <rect x="0" y="920" width="2000" height="80" fill="hsl(210, 30%, 92%)" />
          
          {/* Greenland */}
          <ellipse cx="480" cy="100" rx="60" ry="80" />
          
          {/* Japan */}
          <ellipse cx="1720" cy="320" rx="25" ry="60" />
          
          {/* UK */}
          <ellipse cx="900" cy="200" rx="15" ry="35" />
          
          {/* New Zealand */}
          <ellipse cx="1820" cy="780" rx="15" ry="45" />
          
          {/* Madagascar */}
          <ellipse cx="1120" cy="660" rx="12" ry="35" />
          
          {/* Iceland */}
          <ellipse cx="840" cy="140" rx="18" ry="15" />
        </g>
        
        {/* Grid lines for better geographic orientation */}
        <g stroke="hsl(210, 40%, 60%)" strokeWidth="0.5" opacity="0.3">
          {/* Latitude lines */}
          {[0, 200, 400, 600, 800, 1000].map(y => (
            <line key={`lat-${y}`} x1="0" y1={y} x2="2000" y2={y} />
          ))}
          {/* Longitude lines */}
          {[0, 400, 800, 1200, 1600, 2000].map(x => (
            <line key={`lng-${x}`} x1={x} y1="0" x2={x} y2="1000" />
          ))}
          {/* Equator (thicker) */}
          <line x1="0" y1="500" x2="2000" y2="500" strokeWidth="1" opacity="0.5" />
          {/* Prime Meridian (thicker) */}
          <line x1="1000" y1="0" x2="1000" y2="1000" strokeWidth="1" opacity="0.5" />
        </g>
      </svg>
      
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
