import { useEffect, useRef } from "react";
import { MapPin, Target } from "lucide-react";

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
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Set canvas size to match container
    const resizeCanvas = () => {
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
      drawMap();
    };

    const drawMap = () => {
      // Draw ocean background
      ctx.fillStyle = "hsl(210, 80%, 45%)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw simplified continents (approximate shapes)
      ctx.fillStyle = "hsl(210, 30%, 92%)";
      
      // North America
      ctx.beginPath();
      ctx.ellipse(canvas.width * 0.2, canvas.height * 0.3, 120, 100, 0.3, 0, Math.PI * 2);
      ctx.fill();

      // South America
      ctx.beginPath();
      ctx.ellipse(canvas.width * 0.25, canvas.height * 0.65, 70, 100, 0.2, 0, Math.PI * 2);
      ctx.fill();

      // Europe
      ctx.beginPath();
      ctx.ellipse(canvas.width * 0.5, canvas.height * 0.25, 80, 60, 0, 0, Math.PI * 2);
      ctx.fill();

      // Africa
      ctx.beginPath();
      ctx.ellipse(canvas.width * 0.52, canvas.height * 0.5, 90, 110, 0, 0, Math.PI * 2);
      ctx.fill();

      // Asia
      ctx.beginPath();
      ctx.ellipse(canvas.width * 0.7, canvas.height * 0.3, 150, 100, 0, 0, Math.PI * 2);
      ctx.fill();

      // Australia
      ctx.beginPath();
      ctx.ellipse(canvas.width * 0.8, canvas.height * 0.7, 60, 50, 0, 0, Math.PI * 2);
      ctx.fill();

      // Draw grid lines
      ctx.strokeStyle = "hsl(210, 40%, 60%, 0.2)";
      ctx.lineWidth = 1;
      
      // Latitude lines
      for (let i = 1; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(0, (canvas.height / 6) * i);
        ctx.lineTo(canvas.width, (canvas.height / 6) * i);
        ctx.stroke();
      }

      // Longitude lines
      for (let i = 1; i < 8; i++) {
        ctx.beginPath();
        ctx.moveTo((canvas.width / 8) * i, 0);
        ctx.lineTo((canvas.width / 8) * i, canvas.height);
        ctx.stroke();
      }
    };

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    return () => {
      window.removeEventListener("resize", resizeCanvas);
    };
  }, []);

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (showingResult) return;

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Convert pixel coordinates to lat/lng (simplified projection)
    const lng = ((x / rect.width) * 360) - 180;
    const lat = 90 - ((y / rect.height) * 180);

    onMapClick(lat, lng);
  };

  const latLngToPixel = (lat: number, lng: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };

    const x = ((lng + 180) / 360) * rect.width;
    const y = ((90 - lat) / 180) * rect.height;

    return { x, y };
  };

  return (
    <div
      ref={containerRef}
      className="w-full h-full relative cursor-crosshair"
      onClick={handleClick}
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full"
      />
      
      {lastGuess && showingResult && (
        <>
          {/* User's guess marker */}
          <div
            className="absolute -translate-x-1/2 -translate-y-full z-10 animate-bounce"
            style={{
              left: `${latLngToPixel(lastGuess.guessLat, lastGuess.guessLng).x}px`,
              top: `${latLngToPixel(lastGuess.guessLat, lastGuess.guessLng).y}px`,
            }}
          >
            <MapPin className="w-10 h-10 text-accent drop-shadow-lg" fill="currentColor" />
          </div>

          {/* Actual country location marker */}
          <div
            className="absolute -translate-x-1/2 -translate-y-full z-10 animate-pulse"
            style={{
              left: `${latLngToPixel(lastGuess.country.lat, lastGuess.country.lng).x}px`,
              top: `${latLngToPixel(lastGuess.country.lat, lastGuess.country.lng).y}px`,
            }}
          >
            <Target className="w-10 h-10 text-success drop-shadow-lg" />
          </div>

          {/* Line connecting guess to actual location */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none z-5">
            <line
              x1={latLngToPixel(lastGuess.guessLat, lastGuess.guessLng).x}
              y1={latLngToPixel(lastGuess.guessLat, lastGuess.guessLng).y}
              x2={latLngToPixel(lastGuess.country.lat, lastGuess.country.lng).x}
              y2={latLngToPixel(lastGuess.country.lat, lastGuess.country.lng).y}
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
