import React, { useEffect, useMemo, useRef, useState } from "react";
import { geoEquirectangular, geoPath, type GeoProjection } from "d3-geo";
import { feature } from "topojson-client";
import world110m from "@/assets/countries-110m.json";
import { Target, ZoomIn, ZoomOut, ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface MapViewProps {
  onMapClick: (lat: number, lng: number, clickedCountryId?: string) => void;
  lastGuess?: {
    location: { lat: number; lng: number };
    guessLat: number;
    guessLng: number;
    distance: number;
  } | null;
  showingResult: boolean;
  disabled?: boolean;
  instruction?: string;
}

const createBaseProjection = (width: number, height: number) => {
  const horizontalPadding = Math.max(6, Math.min(18, width * 0.025));
  const usableMapHeight = Math.min(height, width * 0.58);
  const verticalOffset = Math.max(0, (height - usableMapHeight) / 2);

  return geoEquirectangular().fitExtent(
    [
      [horizontalPadding, verticalOffset + 4],
      [width - horizontalPadding, verticalOffset + usableMapHeight - 4],
    ],
    { type: "Sphere" } as any,
  );
};

// Types for the imported topojson
type Topology = Parameters<typeof feature>[0];

export const MapView: React.FC<MapViewProps> = ({ onMapClick, lastGuess, showingResult, disabled = false, instruction }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 800, height: 450 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [userInteracted, setUserInteracted] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // Detect mobile device
  useEffect(() => {
    const coarsePointer = window.matchMedia("(pointer: coarse)");
    const checkMobile = () => setIsMobile(window.innerWidth < 768 || coarsePointer.matches);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    coarsePointer.addEventListener?.('change', checkMobile);
    return () => {
      window.removeEventListener('resize', checkMobile);
      coarsePointer.removeEventListener?.('change', checkMobile);
    };
  }, []);

  // Keyboard navigation support
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showingResult || disabled) return;
      
      const panAmount = 150 / zoom; // Increased pan speed based on zoom level
      
      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault();
          setUserInteracted(true);
          setPan(prev => ({ ...prev, y: prev.y + panAmount }));
          break;
        case 'ArrowDown':
          e.preventDefault();
          setUserInteracted(true);
          setPan(prev => ({ ...prev, y: prev.y - panAmount }));
          break;
        case 'ArrowLeft':
          e.preventDefault();
          setUserInteracted(true);
          setPan(prev => ({ ...prev, x: prev.x + panAmount }));
          break;
        case 'ArrowRight':
          e.preventDefault();
          setUserInteracted(true);
          setPan(prev => ({ ...prev, x: prev.x - panAmount }));
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [disabled, showingResult, zoom]);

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

  // Reset zoom when turn changes
  useEffect(() => {
    if (!showingResult) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setUserInteracted(false);
    }
  }, [showingResult]);

  // Auto-zoom when showing result (unless user has interacted)
  useEffect(() => {
    if (showingResult && lastGuess && !userInteracted) {
      const { guessLat, guessLng, location } = lastGuess;
      
      // Calculate the distance between the two points in kilometers
      const R = 6371; // Earth's radius in km
      const toRad = (deg: number) => (deg * Math.PI) / 180;
      const dLat = toRad(location.lat - guessLat);
      const dLng = toRad(location.lng - guessLng);
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(guessLat)) *
          Math.cos(toRad(location.lat)) *
          Math.sin(dLng / 2) *
          Math.sin(dLng / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      const distanceKm = R * c;
      
      // Calculate center point
      const centerLat = (guessLat + location.lat) / 2;
      const centerLng = (guessLng + location.lng) / 2;
      
      // Determine zoom level based on distance
      // The goal is to show both points clearly with good framing
      let targetZoom: number;
      
      if (distanceKm < 50) {
        // Very close - zoom in a lot
        targetZoom = 10;
      } else if (distanceKm < 200) {
        // Close - high zoom
        targetZoom = 7;
      } else if (distanceKm < 500) {
        // Medium distance
        targetZoom = 5;
      } else if (distanceKm < 1000) {
        // Far
        targetZoom = 3.5;
      } else if (distanceKm < 2000) {
        // Very far
        targetZoom = 2.5;
      } else {
        // Extremely far
        targetZoom = 1.5;
      }
      
      // Calculate the pan needed to center on the midpoint
      const baseProjection = createBaseProjection(size.width, size.height);
      
      // Project the center point with the base projection
      const centerPoint = baseProjection([centerLng, centerLat]);
      
      if (centerPoint) {
        const panX = (size.width / 2 - centerPoint[0]) * targetZoom;
        const panY = (size.height / 2 - centerPoint[1]) * targetZoom;
        
        setZoom(targetZoom);
        setPan({ x: panX, y: panY });
      }
    }
  }, [showingResult, lastGuess, userInteracted, size.width, size.height]);

  // Prepare GeoJSON features from topojson
  const countries = useMemo(() => {
    const topo = world110m as unknown as Topology;
    const geo = feature(topo, (topo.objects as any).countries) as any;
    return geo;
  }, []);

  // Projection fitted to the container size with zoom
  const projection = useMemo<GeoProjection>(() => {
    const base = createBaseProjection(size.width, size.height);
    const baseScale = base.scale() || 1;
    const baseTranslate = base.translate();
    const proj = base
      .scale(baseScale * zoom)
      .translate([baseTranslate[0] + pan.x, baseTranslate[1] + pan.y]);
    return proj;
  }, [size.width, size.height, zoom, pan]);

  const pathGen = useMemo(() => geoPath(projection), [projection]);

  // Handle both double-click and single tap on mobile
  const handleMapInteraction = (e: React.MouseEvent<SVGSVGElement> | React.TouchEvent<SVGSVGElement>) => {
    if (showingResult || disabled) return;
    
    const svg = e.currentTarget;
    let clientX: number, clientY: number;
    
    if ('changedTouches' in e && e.changedTouches.length > 0) {
      // Touch event - use changedTouches for touchend
      clientX = e.changedTouches[0].clientX;
      clientY = e.changedTouches[0].clientY;
    } else if ('touches' in e && e.touches.length > 0) {
      // Touch event - use touches for touchstart/touchmove
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      // Mouse event
      clientX = (e as React.MouseEvent).clientX;
      clientY = (e as React.MouseEvent).clientY;
    }
    
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const inv = ctm.inverse();
    const loc = pt.matrixTransform(inv);

    const invCoords = projection.invert([loc.x, loc.y]);
    if (!invCoords) return;
    const [lng, lat] = invCoords;

    let normLng = lng;
    while (normLng > 180) normLng -= 360;
    while (normLng < -180) normLng += 360;

    // Find which country was clicked
    let clickedCountryId: string | undefined;
    if (countries?.features) {
      const clickedCountry = countries.features.find((country: any) => {
        const path = geoPath(projection);
        const countryPath = path(country);
        if (!countryPath) return false;
        
        // Use Canvas API to check if point is in path
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return false;
        
        const path2d = new Path2D(countryPath);
        return ctx.isPointInPath(path2d, loc.x, loc.y);
      });
      clickedCountryId = clickedCountry?.properties?.name;
    }

    onMapClick(lat, normLng, clickedCountryId);
  };

  const handleDoubleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    handleMapInteraction(e);
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    setUserInteracted(true);
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    setZoom(prev => Math.max(1, Math.min(10, prev * delta)));
  };

  // Touch handling for mobile
  const [touchStart, setTouchStart] = useState<{ dist: number; center: { x: number; y: number }; time: number; pos: { x: number; y: number }; fingerCount: number } | null>(null);

  const handleTouchStart = (e: React.TouchEvent<SVGSVGElement>) => {
    if (e.touches.length === 2) {
      // Pinch to zoom
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const centerX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const centerY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      setTouchStart({ dist, center: { x: centerX, y: centerY }, time: Date.now(), pos: { x: centerX, y: centerY }, fingerCount: 2 });
    } else if (e.touches.length === 1) {
      // Single touch - record starting position and time for tap vs drag detection
      const touch = e.touches[0];
      setTouchStart({ 
        dist: 0, 
        center: { x: touch.clientX, y: touch.clientY },
        time: Date.now(),
        pos: { x: touch.clientX, y: touch.clientY },
        fingerCount: 1
      });
      setDragStart({ x: touch.clientX - pan.x, y: touch.clientY - pan.y });
    }
  };

  const handleTouchMove = (e: React.TouchEvent<SVGSVGElement>) => {
    if (e.touches.length === 2 && touchStart) {
      // Pinch zoom
      e.preventDefault();
      setUserInteracted(true);
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const scale = dist / touchStart.dist;
      setZoom(prev => Math.max(1, Math.min(10, prev * scale)));
      setTouchStart({ ...touchStart, dist, fingerCount: 2 });
    } else if (e.touches.length === 1 && touchStart) {
      const touch = e.touches[0];
      const dx = Math.abs(touch.clientX - touchStart.pos.x);
      const dy = Math.abs(touch.clientY - touchStart.pos.y);
      
      // If moved more than 15px, consider it a drag
      if (dx > 15 || dy > 15) {
        setIsDragging(true);
        setPan({ x: touch.clientX - dragStart.x, y: touch.clientY - dragStart.y });
      }
    }
  };

  const handleTouchEndMap = (e: React.TouchEvent<SVGSVGElement>) => {
    if (!touchStart) {
      setIsDragging(false);
      return;
    }

    const touchDuration = Date.now() - touchStart.time;
    
    // Only register as tap if:
    // - It was a single finger touch (not pinch zoom)
    // - It was quick (< 250ms)
    // - Didn't drag
    // - Only one finger lifted
    if (
      touchStart.fingerCount === 1 &&
      !isDragging && 
      touchDuration < 250 && 
      e.changedTouches.length === 1
    ) {
      handleMapInteraction(e);
    }
    
    setIsDragging(false);
    setTouchStart(null);
  };

  const handleMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if (showingResult || disabled) return;
    setUserInteracted(true);
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!isDragging) return;
    setPan({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleZoomIn = () => {
    setUserInteracted(true);
    setZoom(prev => Math.min(10, prev * 1.3));
  };

  const handleZoomOut = () => {
    setUserInteracted(true);
    setZoom(prev => Math.max(1, prev / 1.3));
  };

  const handleReset = () => {
    setUserInteracted(true);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handlePan = (direction: 'up' | 'down' | 'left' | 'right') => {
    setUserInteracted(true);
    const panAmount = 150 / zoom; // Increased pan speed based on zoom level
    
    switch (direction) {
      case 'up':
        setPan(prev => ({ ...prev, y: prev.y + panAmount }));
        break;
      case 'down':
        setPan(prev => ({ ...prev, y: prev.y - panAmount }));
        break;
      case 'left':
        setPan(prev => ({ ...prev, x: prev.x + panAmount }));
        break;
      case 'right':
        setPan(prev => ({ ...prev, x: prev.x - panAmount }));
        break;
    }
  };

  const project = (lat: number, lng: number) => projection([lng, lat]);

  const guessXY = lastGuess ? project(lastGuess.guessLat, lastGuess.guessLng) : null;
  const targetXY = lastGuess ? project(lastGuess.location.lat, lastGuess.location.lng) : null;

  return (
    <div ref={containerRef} className="w-full h-full relative">
      {/* Distance label - responsive positioning */}
      {lastGuess && showingResult && (
        <div className="absolute bottom-16 md:bottom-24 left-1/2 -translate-x-1/2 z-30">
          <div className="px-4 md:px-6 py-2 md:py-3 rounded-lg border-2 border-primary bg-card/95 backdrop-blur text-foreground shadow-2xl">
            <div className="text-center">
              <div className="text-muted-foreground text-xs font-semibold">Distance</div>
              <div className="text-primary text-xl md:text-2xl font-extrabold">{Math.round(lastGuess.distance)} km</div>
            </div>
          </div>
        </div>
      )}
      {/* Instructions - mobile-friendly */}
      {!showingResult && (
        <div className="absolute bottom-3 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full border bg-card/95 px-3 py-1.5 shadow-lg backdrop-blur md:bottom-auto md:left-4 md:top-4 md:translate-x-0 md:rounded-lg md:px-4 md:py-2">
          <p className="text-[11px] font-semibold md:text-sm">
            {instruction ?? (isMobile ? 'Tap the map to place your guess' : 'Double-click to place your guess')}
          </p>
        </div>
      )}

      <div className="absolute right-2 top-2 z-20 flex flex-col gap-1.5 md:right-4 md:top-4 md:gap-2">
        <Button
          size="icon"
          variant="secondary"
          onClick={handleZoomIn}
          className="h-9 w-9 shadow-lg"
          disabled={zoom >= 10}
          aria-label="Zoom in"
        >
          <ZoomIn className="h-4 w-4" />
        </Button>
        <Button
          size="icon"
          variant="secondary"
          onClick={handleZoomOut}
          className="h-9 w-9 shadow-lg"
          disabled={zoom <= 1}
          aria-label="Zoom out"
        >
          <ZoomOut className="h-4 w-4" />
        </Button>
        {zoom !== 1 && (
          <Button
            size="icon"
            variant="secondary"
            onClick={handleReset}
            className="h-9 w-9 shadow-lg"
            aria-label="Reset map view"
          >
            <Target className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Desktop keyboard-style navigation. Mobile already supports drag and pinch. */}
      {!showingResult && !disabled && (
        <div className="absolute bottom-28 right-4 z-20 hidden lg:block">
          <div className="grid grid-cols-3 gap-0.5 md:gap-1 bg-card/95 backdrop-blur p-1.5 md:p-2 rounded-lg shadow-lg border">
            {/* Top row */}
            <div></div>
            <Button
              size="icon"
              variant="secondary"
              onClick={() => handlePan('up')}
              className="h-11 w-11 md:h-10 md:w-10"
            >
              <ArrowUp className="h-5 w-5 md:h-4 md:w-4" />
            </Button>
            <div></div>
            {/* Middle row */}
            <Button
              size="icon"
              variant="secondary"
              onClick={() => handlePan('left')}
              className="h-11 w-11 md:h-10 md:w-10"
            >
              <ArrowLeft className="h-5 w-5 md:h-4 md:w-4" />
            </Button>
            <Button
              size="icon"
              variant="secondary"
              onClick={handleReset}
              className="h-11 w-11 md:h-10 md:w-10"
              title="Reset view"
            >
              <Target className="h-4 w-4 md:h-3 md:w-3" />
            </Button>
            <Button
              size="icon"
              variant="secondary"
              onClick={() => handlePan('right')}
              className="h-11 w-11 md:h-10 md:w-10"
            >
              <ArrowRight className="h-5 w-5 md:h-4 md:w-4" />
            </Button>
            {/* Bottom row */}
            <div></div>
            <Button
              size="icon"
              variant="secondary"
              onClick={() => handlePan('down')}
              className="h-11 w-11 md:h-10 md:w-10"
            >
              <ArrowDown className="h-5 w-5 md:h-4 md:w-4" />
            </Button>
            <div></div>
          </div>
        </div>
      )}

      <svg
        className={`absolute inset-0 h-full w-full touch-none ${disabled ? "cursor-not-allowed" : "cursor-grab active:cursor-grabbing"}`}
        viewBox={`0 0 ${size.width} ${size.height}`}
        onDoubleClick={handleDoubleClick}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEndMap}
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
              stroke="hsl(var(--ring))"
              strokeWidth={3}
              strokeDasharray="10,6"
              opacity={0.6}
            />

            {/* Correct Location (Target) - GREEN with glow */}
            <g>
              {/* Outer glow */}
              <circle
                cx={targetXY[0]}
                cy={targetXY[1]}
                r={50}
                fill="hsl(var(--success))"
                opacity={0.15}
                className="animate-pulse"
              />
              {/* Target rings */}
              {[24, 36, 48].map((r, i) => (
                <circle
                  key={r}
                  cx={targetXY[0]}
                  cy={targetXY[1]}
                  r={r}
                  fill="none"
                  stroke="hsl(var(--success))"
                  strokeWidth={3}
                  opacity={0.7 - i * 0.2}
                  className={i === 0 ? "animate-pulse" : ""}
                />
              ))}
              {/* Main marker */}
              <circle cx={targetXY[0]} cy={targetXY[1]} r={14} fill="hsl(var(--success))" opacity={1} stroke="white" strokeWidth={3} />
              <circle cx={targetXY[0]} cy={targetXY[1]} r={5} fill="white" />
              
              {/* "Correct Location" label with icon */}
              <foreignObject
                x={targetXY[0] - 80}
                y={targetXY[1] - 85}
                width={160}
                height={60}
              >
                <div className="flex flex-col items-center gap-1">
                  <div className="px-4 py-2 rounded-full bg-success text-success-foreground text-sm font-bold shadow-2xl whitespace-nowrap border-2 border-white">
                    ✓ Correct Location
                  </div>
                </div>
              </foreignObject>
            </g>

            {/* Your Guess marker - RED with glow */}
            <g>
              {/* Outer glow */}
              <circle
                cx={guessXY[0]}
                cy={guessXY[1]}
                r={45}
                fill="hsl(var(--destructive))"
                opacity={0.15}
                className="animate-pulse"
              />
              {/* Pulsing ring */}
              <circle
                cx={guessXY[0]}
                cy={guessXY[1]}
                r={30}
                fill="none"
                stroke="hsl(var(--destructive))"
                strokeWidth={3}
                opacity={0.6}
                className="animate-pulse"
              />
              {/* Main marker */}
              <circle cx={guessXY[0]} cy={guessXY[1]} r={16} fill="hsl(var(--destructive))" opacity={1} stroke="white" strokeWidth={3} />
              <circle cx={guessXY[0]} cy={guessXY[1]} r={6} fill="white" />
              
              {/* "Your Guess" label with icon */}
              <foreignObject
                x={guessXY[0] - 65}
                y={guessXY[1] + 25}
                width={130}
                height={60}
              >
                <div className="flex flex-col items-center gap-1">
                  <div className="px-4 py-2 rounded-full bg-destructive text-destructive-foreground text-sm font-bold shadow-2xl whitespace-nowrap border-2 border-white">
                    ✗ Your Guess
                  </div>
                </div>
              </foreignObject>
            </g>

          </g>
        )}
      </svg>
    </div>
  );
};
