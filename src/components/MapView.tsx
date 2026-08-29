import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  geoContains,
  geoGraticule10,
  geoInterpolate,
  geoPath,
} from "d3-geo";
import { feature } from "topojson-client";
import type { FeatureCollection, Geometry } from "geojson";
import world50m from "world-atlas/countries-50m.json";
import { LocateFixed, Minus, Plus, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { countries as COUNTRY_LOCATIONS } from "@/data/countries";
import {
  clampMapPan,
  createMapProjection,
  getResultZoom,
  type MapPan,
  type MapSize,
} from "@/components/map-utils";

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

interface TouchGesture {
  anchor: MapPan;
  distance: number;
  fingerCount: number;
  moved: boolean;
  position: { x: number; y: number };
  startPan: MapPan;
  startZoom: number;
}

interface MapViewState {
  zoom: number;
  pan: MapPan;
}

const WORLD = { type: "Sphere" } as const;
const MIN_ZOOM = 1;
const MAX_ZOOM = 8;
const MAP_SIZE: MapSize = { width: 800, height: 450 };

const MICROSTATE_NAMES = new Set([
  "Andorra",
  "Antigua and Barbuda",
  "Bahrain",
  "Barbados",
  "Brunei",
  "Cape Verde",
  "Comoros",
  "Dominica",
  "Grenada",
  "Kiribati",
  "Liechtenstein",
  "Luxembourg",
  "Maldives",
  "Malta",
  "Marshall Islands",
  "Mauritius",
  "Micronesia",
  "Monaco",
  "Nauru",
  "Palau",
  "Saint Kitts and Nevis",
  "Saint Lucia",
  "Saint Vincent and the Grenadines",
  "Samoa",
  "San Marino",
  "Seychelles",
  "Singapore",
  "São Tomé and Príncipe",
  "Tonga",
  "Trinidad and Tobago",
  "Tuvalu",
  "Vatican City",
]);
const MICROSTATE_MARKERS = COUNTRY_LOCATIONS.filter((country) => MICROSTATE_NAMES.has(country.name));

type Topology = Parameters<typeof feature>[0];

const topology = world50m as unknown as Topology;
const COUNTRIES = feature(topology, topology.objects.countries) as FeatureCollection<Geometry>;
const BASE_PROJECTION = createMapProjection(MAP_SIZE.width, MAP_SIZE.height);
const PATH_GENERATOR = geoPath(BASE_PROJECTION);
const WORLD_PATH = PATH_GENERATOR(WORLD) || undefined;
const GRATICULE_PATH = PATH_GENERATOR(geoGraticule10()) || undefined;
const EQUATOR_PATH = PATH_GENERATOR({ type: "LineString", coordinates: [[-180, 0], [180, 0]] }) || undefined;
const COUNTRIES_PATH = PATH_GENERATOR(COUNTRIES) || undefined;
const BASE_TRANSLATE = BASE_PROJECTION.translate();

export const MapView: React.FC<MapViewProps> = ({
  onMapClick,
  lastGuess,
  showingResult,
  disabled = false,
  instruction,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mouseGestureRef = useRef<{
    moved: boolean;
    position: { x: number; y: number };
    startPan: MapPan;
  } | null>(null);
  const lastTouchAtRef = useRef(0);
  const framedResultRef = useRef("");
  const touchGestureRef = useRef<TouchGesture | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const pendingViewRef = useRef<MapViewState | null>(null);
  const wheelIdleTimerRef = useRef<number | null>(null);
  const [view, setView] = useState<MapViewState>({ zoom: 1, pan: { x: 0, y: 0 } });
  const [isDragging, setIsDragging] = useState(false);
  const [isWheelZooming, setIsWheelZooming] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const visualId = useId().replace(/:/g, "");
  const { pan, zoom } = view;

  const cancelScheduledView = useCallback(() => {
    if (animationFrameRef.current !== null) cancelAnimationFrame(animationFrameRef.current);
    animationFrameRef.current = null;
    pendingViewRef.current = null;
  }, []);

  useEffect(() => {
    const coarsePointer = window.matchMedia("(pointer: coarse)");
    const checkMobile = () => setIsMobile(window.innerWidth < 768 || coarsePointer.matches);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    coarsePointer.addEventListener?.("change", checkMobile);
    return () => {
      window.removeEventListener("resize", checkMobile);
      coarsePointer.removeEventListener?.("change", checkMobile);
    };
  }, []);

  useEffect(() => () => {
    cancelScheduledView();
    if (wheelIdleTimerRef.current !== null) window.clearTimeout(wheelIdleTimerRef.current);
  }, [cancelScheduledView]);

  useEffect(() => {
    if (!showingResult) {
      framedResultRef.current = "";
      cancelScheduledView();
      setView({ zoom: 1, pan: { x: 0, y: 0 } });
    }
  }, [cancelScheduledView, showingResult]);

  const cameraTransform = `translate(${BASE_TRANSLATE[0] + pan.x} ${BASE_TRANSLATE[1] + pan.y}) scale(${zoom}) translate(${-BASE_TRANSLATE[0]} ${-BASE_TRANSLATE[1]})`;

  useEffect(() => {
    if (!showingResult || !lastGuess) return;
    const resultKey = `${lastGuess.guessLat}:${lastGuess.guessLng}:${lastGuess.location.lat}:${lastGuess.location.lng}`;
    if (framedResultRef.current === resultKey) return;
    framedResultRef.current = resultKey;

    const targetZoom = getResultZoom(lastGuess.distance);
    const sphericalMidpoint = geoInterpolate(
      [lastGuess.guessLng, lastGuess.guessLat],
      [lastGuess.location.lng, lastGuess.location.lat],
    )(0.5);
    const midpoint = BASE_PROJECTION(sphericalMidpoint);
    if (!midpoint) return;

    const targetPan = {
      x: MAP_SIZE.width / 2 - BASE_TRANSLATE[0] - targetZoom * (midpoint[0] - BASE_TRANSLATE[0]),
      y: MAP_SIZE.height / 2 - BASE_TRANSLATE[1] - targetZoom * (midpoint[1] - BASE_TRANSLATE[1]),
    };
    cancelScheduledView();
    setView({ zoom: targetZoom, pan: clampMapPan(targetPan, targetZoom, MAP_SIZE) });
  }, [cancelScheduledView, lastGuess, showingResult]);

  const resetView = () => {
    cancelScheduledView();
    setView({ zoom: 1, pan: { x: 0, y: 0 } });
  };

  const scheduleView = (nextView: MapViewState) => {
    pendingViewRef.current = nextView;
    if (animationFrameRef.current !== null) return;

    animationFrameRef.current = requestAnimationFrame(() => {
      animationFrameRef.current = null;
      const pendingView = pendingViewRef.current;
      pendingViewRef.current = null;
      if (pendingView) setView(pendingView);
    });
  };

  const calculateZoomView = (
    currentView: MapViewState,
    nextZoom: number,
    anchor = { x: MAP_SIZE.width / 2, y: MAP_SIZE.height / 2 },
  ): MapViewState => {
    const constrainedZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoom));
    if (constrainedZoom === currentView.zoom) return currentView;

    const basePoint = [
      BASE_TRANSLATE[0] + (anchor.x - BASE_TRANSLATE[0] - currentView.pan.x) / currentView.zoom,
      BASE_TRANSLATE[1] + (anchor.y - BASE_TRANSLATE[1] - currentView.pan.y) / currentView.zoom,
    ];
    const nextPan = {
      x: anchor.x - BASE_TRANSLATE[0] - constrainedZoom * (basePoint[0] - BASE_TRANSLATE[0]),
      y: anchor.y - BASE_TRANSLATE[1] - constrainedZoom * (basePoint[1] - BASE_TRANSLATE[1]),
    };

    return { zoom: constrainedZoom, pan: clampMapPan(nextPan, constrainedZoom, MAP_SIZE) };
  };

  const zoomTo = (nextZoom: number, anchor = { x: MAP_SIZE.width / 2, y: MAP_SIZE.height / 2 }) => {
    cancelScheduledView();
    setView(calculateZoomView(view, nextZoom, anchor));
  };

  const panBy = (x: number, y: number) => {
    setView((current) => ({
      ...current,
      pan: clampMapPan({ x: current.pan.x + x, y: current.pan.y + y }, current.zoom, MAP_SIZE),
    }));
  };

  const handleKeyDown = (event: React.KeyboardEvent<SVGSVGElement>) => {
    if (disabled) return;
    const panAmount = 100 / zoom;
    if (event.key === "ArrowUp") panBy(0, panAmount);
    else if (event.key === "ArrowDown") panBy(0, -panAmount);
    else if (event.key === "ArrowLeft") panBy(panAmount, 0);
    else if (event.key === "ArrowRight") panBy(-panAmount, 0);
    else if (event.key === "+" || event.key === "=") zoomTo(zoom * 1.25);
    else if (event.key === "-") zoomTo(zoom / 1.25);
    else if (event.key === "0") resetView();
    else return;
    event.preventDefault();
  };

  const clientPointToSvg = (svg: SVGSVGElement, clientX: number, clientY: number) => {
    const point = svg.createSVGPoint();
    point.x = clientX;
    point.y = clientY;
    const matrix = svg.getScreenCTM();
    return matrix ? point.matrixTransform(matrix.inverse()) : null;
  };

  const placeGuess = (
    event: React.MouseEvent<SVGSVGElement> | React.TouchEvent<SVGSVGElement>,
    clientX: number,
    clientY: number,
  ) => {
    if (showingResult || disabled) return;
    const point = clientPointToSvg(event.currentTarget, clientX, clientY);
    if (!point) return;

    const basePoint: [number, number] = [
      BASE_TRANSLATE[0] + (point.x - BASE_TRANSLATE[0] - pan.x) / zoom,
      BASE_TRANSLATE[1] + (point.y - BASE_TRANSLATE[1] - pan.y) / zoom,
    ];
    const coordinates = BASE_PROJECTION.invert?.(basePoint);
    if (!coordinates) return;
    const [rawLng, lat] = coordinates;
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) return;

    let lng = rawLng;
    while (lng > 180) lng -= 360;
    while (lng < -180) lng += 360;

    const rect = event.currentTarget.getBoundingClientRect();
    const microstateHitRadius = (9 * MAP_SIZE.width) / Math.max(1, rect.width);
    const nearestMicrostate = MICROSTATE_MARKERS.reduce<{
      distance: number;
      name: string;
    } | null>((nearest, country) => {
      const projected = BASE_PROJECTION([country.lng, country.lat]);
      const cameraPoint = projectThroughCamera(projected as [number, number] | null);
      if (!cameraPoint) return nearest;
      const distance = Math.hypot(point.x - cameraPoint[0], point.y - cameraPoint[1]);
      return distance <= microstateHitRadius && (!nearest || distance < nearest.distance)
        ? { distance, name: country.name }
        : nearest;
    }, null);
    const clickedCountry = COUNTRIES.features.find((country) => geoContains(country, [lng, lat]));
    const clickedCountryId = nearestMicrostate?.name
      ?? clickedCountry?.properties?.name as string | undefined;
    onMapClick(lat, lng, clickedCountryId);
  };

  const handleMouseDown = (event: React.MouseEvent<SVGSVGElement>) => {
    if (disabled || event.button !== 0) return;
    mouseGestureRef.current = {
      moved: false,
      position: { x: event.clientX, y: event.clientY },
      startPan: pan,
    };
    setIsDragging(true);
  };

  const handleMouseMove = (event: React.MouseEvent<SVGSVGElement>) => {
    const gesture = mouseGestureRef.current;
    if (!gesture) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const deltaX = ((event.clientX - gesture.position.x) * MAP_SIZE.width) / Math.max(1, rect.width);
    const deltaY = ((event.clientY - gesture.position.y) * MAP_SIZE.height) / Math.max(1, rect.height);
    if (Math.hypot(deltaX, deltaY) > 5) gesture.moved = true;
    if (!gesture.moved) return;
    scheduleView({
      zoom,
      pan: clampMapPan({ x: gesture.startPan.x + deltaX, y: gesture.startPan.y + deltaY }, zoom, MAP_SIZE),
    });
  };

  const handleMouseUp = () => setIsDragging(false);

  const handleClick = (event: React.MouseEvent<SVGSVGElement>) => {
    if (Date.now() - lastTouchAtRef.current < 500) return;
    const gesture = mouseGestureRef.current;
    mouseGestureRef.current = null;
    if (gesture?.moved) return;
    placeGuess(event, event.clientX, event.clientY);
  };

  const handleWheel = (event: React.WheelEvent<SVGSVGElement>) => {
    event.preventDefault();
    setIsWheelZooming(true);
    if (wheelIdleTimerRef.current !== null) window.clearTimeout(wheelIdleTimerRef.current);
    wheelIdleTimerRef.current = window.setTimeout(() => setIsWheelZooming(false), 120);
    const point = clientPointToSvg(event.currentTarget, event.clientX, event.clientY);
    const currentView = pendingViewRef.current ?? view;
    scheduleView(calculateZoomView(
      currentView,
      currentView.zoom * (event.deltaY > 0 ? 0.88 : 1.14),
      point ? { x: point.x, y: point.y } : undefined,
    ));
  };

  const handleTouchStart = (event: React.TouchEvent<SVGSVGElement>) => {
    if (disabled) return;
    if (event.touches.length === 2) {
      const distance = Math.hypot(
        event.touches[0].clientX - event.touches[1].clientX,
        event.touches[0].clientY - event.touches[1].clientY,
      );
      const position = {
        x: (event.touches[0].clientX + event.touches[1].clientX) / 2,
        y: (event.touches[0].clientY + event.touches[1].clientY) / 2,
      };
      const anchor = clientPointToSvg(event.currentTarget, position.x, position.y);
      touchGestureRef.current = {
        anchor: anchor ?? { x: MAP_SIZE.width / 2, y: MAP_SIZE.height / 2 },
        distance,
        fingerCount: 2,
        moved: false,
        position,
        startPan: pan,
        startZoom: zoom,
      };
      return;
    }

    if (event.touches.length === 1) {
      const touch = event.touches[0];
      const anchor = clientPointToSvg(event.currentTarget, touch.clientX, touch.clientY);
      touchGestureRef.current = {
        anchor: anchor ?? { x: MAP_SIZE.width / 2, y: MAP_SIZE.height / 2 },
        distance: 0,
        fingerCount: 1,
        moved: false,
        position: { x: touch.clientX, y: touch.clientY },
        startPan: pan,
        startZoom: zoom,
      };
    }
  };

  const handleTouchMove = (event: React.TouchEvent<SVGSVGElement>) => {
    const touchGesture = touchGestureRef.current;
    if (!touchGesture) return;
    const rect = event.currentTarget.getBoundingClientRect();

    if (event.touches.length === 2 && touchGesture.fingerCount === 2) {
      event.preventDefault();
      const distance = Math.hypot(
        event.touches[0].clientX - event.touches[1].clientX,
        event.touches[0].clientY - event.touches[1].clientY,
      );
      const position = {
        x: (event.touches[0].clientX + event.touches[1].clientX) / 2,
        y: (event.touches[0].clientY + event.touches[1].clientY) / 2,
      };
      const currentAnchor = clientPointToSvg(event.currentTarget, position.x, position.y);
      const nextZoom = Math.max(
        MIN_ZOOM,
        Math.min(MAX_ZOOM, touchGesture.startZoom * (distance / Math.max(1, touchGesture.distance))),
      );
      const anchoredView = calculateZoomView(
        { zoom: touchGesture.startZoom, pan: touchGesture.startPan },
        nextZoom,
        touchGesture.anchor,
      );
      const translatedPan = currentAnchor
        ? {
            x: anchoredView.pan.x + currentAnchor.x - touchGesture.anchor.x,
            y: anchoredView.pan.y + currentAnchor.y - touchGesture.anchor.y,
          }
        : anchoredView.pan;
      touchGesture.moved = true;
      setIsDragging(true);
      scheduleView({ zoom: nextZoom, pan: clampMapPan(translatedPan, nextZoom, MAP_SIZE) });
      return;
    }

    if (event.touches.length === 1 && touchGesture.fingerCount === 1) {
      const touch = event.touches[0];
      const deltaX = ((touch.clientX - touchGesture.position.x) * MAP_SIZE.width) / Math.max(1, rect.width);
      const deltaY = ((touch.clientY - touchGesture.position.y) * MAP_SIZE.height) / Math.max(1, rect.height);
      if (Math.hypot(deltaX, deltaY) <= 8) return;
      setIsDragging(true);
      touchGesture.moved = true;
      scheduleView({
        zoom: touchGesture.startZoom,
        pan: clampMapPan(
          { x: touchGesture.startPan.x + deltaX, y: touchGesture.startPan.y + deltaY },
          touchGesture.startZoom,
          MAP_SIZE,
        ),
      });
    }
  };

  const handleTouchEnd = (event: React.TouchEvent<SVGSVGElement>) => {
    const touchGesture = touchGestureRef.current;
    if (!touchGesture) return;

    if (touchGesture.fingerCount === 2 && event.touches.length === 1) {
      const touch = event.touches[0];
      const currentView = pendingViewRef.current ?? view;
      const anchor = clientPointToSvg(event.currentTarget, touch.clientX, touch.clientY);
      touchGestureRef.current = {
        anchor: anchor ?? { x: MAP_SIZE.width / 2, y: MAP_SIZE.height / 2 },
        distance: 0,
        fingerCount: 1,
        moved: true,
        position: { x: touch.clientX, y: touch.clientY },
        startPan: currentView.pan,
        startZoom: currentView.zoom,
      };
      return;
    }

    const shouldPlaceGuess =
      touchGesture.fingerCount === 1 &&
      !touchGesture.moved &&
      event.changedTouches.length === 1;

    if (shouldPlaceGuess) {
      const touch = event.changedTouches[0];
      lastTouchAtRef.current = Date.now();
      placeGuess(event, touch.clientX, touch.clientY);
    }
    setIsDragging(false);
    touchGestureRef.current = null;
  };

  const projectThroughCamera = (point: [number, number] | null): [number, number] | null => point
    ? [
        BASE_TRANSLATE[0] + pan.x + zoom * (point[0] - BASE_TRANSLATE[0]),
        BASE_TRANSLATE[1] + pan.y + zoom * (point[1] - BASE_TRANSLATE[1]),
      ]
    : null;
  const microstateMarkerRadius = isMobile ? 6.5 : 3.75;
  const guessPoint = lastGuess
    ? projectThroughCamera(BASE_PROJECTION([lastGuess.guessLng, lastGuess.guessLat]) as [number, number] | null)
    : null;
  const targetPoint = lastGuess
    ? projectThroughCamera(BASE_PROJECTION([lastGuess.location.lng, lastGuess.location.lat]) as [number, number] | null)
    : null;
  const resultRoute = lastGuess
    ? PATH_GENERATOR({
        type: "LineString",
        coordinates: [
          [lastGuess.guessLng, lastGuess.guessLat],
          [lastGuess.location.lng, lastGuess.location.lat],
        ],
      }) || undefined
    : undefined;

  const interactionLabel = instruction ?? (isMobile ? "Tap to guess · Pinch to zoom" : "Click to guess · Drag to explore");

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden bg-[hsl(var(--map-space))] [contain:strict]"
      data-testid="world-map"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-24 bg-gradient-to-b from-black/20 to-transparent" />

      {!showingResult && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/20 bg-slate-950/75 px-3 py-1.5 text-white shadow-2xl backdrop-blur-md md:bottom-auto md:left-4 md:top-4 md:translate-x-0 md:px-4 md:py-2">
          <div className="flex items-center gap-2 text-[11px] font-bold tracking-wide md:text-xs">
            <LocateFixed className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
            <span>{interactionLabel}</span>
          </div>
        </div>
      )}

      {lastGuess && showingResult && (
        <div className="pointer-events-none absolute left-3 top-3 z-20 rounded-2xl border border-white/20 bg-slate-950/80 px-3.5 py-2.5 text-white shadow-2xl backdrop-blur-md md:left-4 md:top-4 md:px-5 md:py-3">
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-sky-200/80">Distance</div>
          <div className="mt-0.5 text-xl font-black tabular-nums md:text-2xl">{Math.round(lastGuess.distance).toLocaleString()} km</div>
        </div>
      )}

      <div className="absolute right-2 top-2 z-20 flex items-center overflow-hidden rounded-xl border border-white/20 bg-slate-950/75 text-white shadow-2xl backdrop-blur-md md:right-4 md:top-4">
        <Button
          size="icon"
          variant="ghost"
          onClick={() => zoomTo(zoom / 1.3)}
          className="h-11 w-11 rounded-none text-white hover:bg-white/15 hover:text-white sm:h-10 sm:w-10"
          disabled={zoom <= MIN_ZOOM}
          aria-label="Zoom out"
        >
          <Minus className="h-4 w-4" />
        </Button>
        <div className="min-w-12 border-x border-white/15 px-2 text-center text-[10px] font-black tabular-nums text-sky-100" aria-label={`Map zoom ${Math.round(zoom * 100)} percent`}>
          {Math.round(zoom * 100)}%
        </div>
        <Button
          size="icon"
          variant="ghost"
          onClick={() => zoomTo(zoom * 1.3)}
          className="h-11 w-11 rounded-none text-white hover:bg-white/15 hover:text-white sm:h-10 sm:w-10"
          disabled={zoom >= MAX_ZOOM}
          aria-label="Zoom in"
        >
          <Plus className="h-4 w-4" />
        </Button>
        {zoom > MIN_ZOOM && (
          <Button
            size="icon"
            variant="ghost"
            onClick={resetView}
            className="h-11 w-11 rounded-none border-l border-white/15 text-white hover:bg-white/15 hover:text-white sm:h-10 sm:w-10"
            aria-label="Reset map view"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      {!isMobile && !showingResult && !disabled && (
        <div className="pointer-events-none absolute bottom-3 right-3 z-10 hidden rounded-full border border-white/10 bg-slate-950/55 px-3 py-1.5 text-[10px] font-semibold text-white/65 backdrop-blur sm:block">
          Scroll to zoom · Arrow keys to move · 0 to reset
        </div>
      )}

      <svg
        className={`absolute inset-0 h-full w-full touch-none select-none ${
          disabled ? "cursor-not-allowed" : isDragging ? "cursor-grabbing" : showingResult ? "cursor-grab" : "cursor-crosshair"
        }`}
        viewBox={`0 0 ${MAP_SIZE.width} ${MAP_SIZE.height}`}
        role="application"
        aria-label="Interactive world map"
        tabIndex={disabled ? -1 : 0}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          mouseGestureRef.current = null;
          setIsDragging(false);
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => {
          setIsDragging(false);
          touchGestureRef.current = null;
        }}
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <linearGradient id={`${visualId}-space`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="hsl(var(--map-space))" />
            <stop offset="55%" stopColor="hsl(var(--map-space-mid))" />
            <stop offset="100%" stopColor="hsl(var(--map-space-end))" />
          </linearGradient>
          <radialGradient id={`${visualId}-ocean`} cx="38%" cy="30%" r="78%">
            <stop offset="0%" stopColor="hsl(var(--map-water-start))" />
            <stop offset="100%" stopColor="hsl(var(--map-water-end))" />
          </radialGradient>
          <linearGradient id={`${visualId}-land`} x1="0" y1="0" x2="0.75" y2="1">
            <stop offset="0%" stopColor="hsl(var(--map-land-start))" />
            <stop offset="100%" stopColor="hsl(var(--map-land-end))" />
          </linearGradient>
          <pattern id={`${visualId}-stars`} width="44" height="44" patternUnits="userSpaceOnUse">
            <circle cx="4" cy="7" r="0.8" fill="white" opacity="0.16" />
            <circle cx="31" cy="26" r="0.55" fill="white" opacity="0.1" />
          </pattern>
          <clipPath id={`${visualId}-globe-clip`}>
            <path d={WORLD_PATH} />
          </clipPath>
        </defs>

        <rect width={MAP_SIZE.width} height={MAP_SIZE.height} fill={`url(#${visualId}-space)`} />
        <rect width={MAP_SIZE.width} height={MAP_SIZE.height} fill={`url(#${visualId}-stars)`} />

        <g
          transform={cameraTransform}
          className={isDragging || isWheelZooming ? "map-camera map-camera--moving" : "map-camera"}
          style={{ willChange: "transform" }}
        >
          <path d={WORLD_PATH} fill="#020617" opacity={0.28} transform="translate(0 8)" />
          <path
            d={WORLD_PATH}
            fill={`url(#${visualId}-ocean)`}
            stroke="hsl(var(--map-glow))"
            strokeWidth={1.5}
            data-testid="map-sphere"
            className="map-globe-sphere"
          />

          <g clipPath={`url(#${visualId}-globe-clip)`}>
            <path
              d={GRATICULE_PATH}
              fill="none"
              stroke="hsl(var(--map-grid))"
              strokeWidth={0.7}
              opacity={0.28}
              vectorEffect="non-scaling-stroke"
            />

            <path
              d={COUNTRIES_PATH}
              fill={`url(#${visualId}-land)`}
              stroke="hsl(var(--map-border))"
              strokeWidth={0.65}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              className="map-land-mass"
            />

            <path
              d={EQUATOR_PATH}
              fill="none"
              stroke="hsl(var(--map-grid-strong))"
              strokeWidth={0.9}
              opacity={0.42}
              strokeDasharray="4 6"
              vectorEffect="non-scaling-stroke"
            />

            {lastGuess && showingResult && lastGuess.distance > 0 && (
              <path
                d={resultRoute}
                fill="none"
                stroke="hsl(var(--map-route))"
                strokeWidth={2.5}
                strokeDasharray="7 7"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                className="map-route-dash"
              />
            )}
          </g>

          <path d={WORLD_PATH} fill="none" stroke="white" strokeWidth={0.8} opacity={0.25} vectorEffect="non-scaling-stroke" />
        </g>

        {zoom < 3.5 && MICROSTATE_MARKERS.map((country) => {
          const point = projectThroughCamera(BASE_PROJECTION([country.lng, country.lat]) as [number, number] | null);
          if (!point) return null;
          return (
            <g
              key={country.name}
              transform={`translate(${point[0]} ${point[1]})`}
              role="img"
              aria-label={`${country.name} map marker`}
              className="pointer-events-none"
            >
              <circle
                r={microstateMarkerRadius * 2.4}
                fill="hsl(var(--map-glow))"
                opacity={0.12}
              />
              <circle
                r={microstateMarkerRadius}
                fill="hsl(var(--map-glow))"
                stroke="white"
                strokeWidth={1.2}
                opacity={0.95}
              />
            </g>
          );
        })}

        {lastGuess && showingResult && guessPoint && targetPoint && (
          <g>
            <g transform={`translate(${targetPoint[0]} ${targetPoint[1]})`}>
              <title>Correct location</title>
              <circle r="30" fill="hsl(var(--success))" opacity={0.14} className="map-target-pulse" />
              <circle r="16" fill="none" stroke="hsl(var(--success))" strokeWidth={2.5} opacity={0.75} />
              <circle r="8" fill="hsl(var(--success))" stroke="white" strokeWidth={2.5} />
              <circle r="2.5" fill="white" />
            </g>

            <g transform={`translate(${guessPoint[0]} ${guessPoint[1]})`}>
              <title>Your guess</title>
              <circle r="25" fill="hsl(var(--accent))" opacity={0.13} className="map-guess-pop" />
              <circle r="12" fill="hsl(var(--accent))" stroke="white" strokeWidth={2.5} />
              <path d="M -4 -4 L 4 4 M 4 -4 L -4 4" stroke="white" strokeWidth={2} strokeLinecap="round" />
            </g>
          </g>
        )}
      </svg>

      {lastGuess && showingResult && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 hidden items-center gap-3 rounded-full border border-white/10 bg-slate-950/60 px-3 py-1.5 text-[10px] font-bold text-white/80 backdrop-blur sm:flex">
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-success" /> Target</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-accent" /> Your guess</span>
        </div>
      )}
    </div>
  );
};
