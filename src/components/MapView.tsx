import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  geoBounds,
  geoContains,
  geoGraticule10,
  geoInterpolate,
  geoPath,
} from "d3-geo";
import { feature } from "topojson-client";
import type { Feature, FeatureCollection, Geometry, MultiPolygon, Position } from "geojson";
import world110m from "world-atlas/countries-110m.json";
import { LocateFixed, Minus, Plus, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { countries as COUNTRY_LOCATIONS } from "@/data/countries";
import { canonicalizeCountryName } from "@/lib/scoring";
import {
  clampMapPan,
  createMapProjection,
  getResultZoom,
  type MapPan,
  type MapSize,
} from "@/components/map-utils";

export interface MultiGuessMarker {
  playerId: string;
  playerName: string;
  lat: number;
  lng: number;
  points: number;
  distance?: number;
  color: string;
}

interface MapViewProps {
  onMapClick: (lat: number, lng: number, clickedCountryId?: string) => void;
  lastGuess?: {
    location: { lat: number; lng: number };
    guessLat: number;
    guessLng: number;
    distance: number;
  } | null;
  showingResult: boolean;
  timedOut?: boolean;
  disabled?: boolean;
  instruction?: string;
  showMicrostates?: boolean;
  isExactCountryHit?: boolean;
  resultPoints?: number;
  targetCountryName?: string;
  clickedCountryName?: string;
  multiGuesses?: MultiGuessMarker[];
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

interface IndexedCountryFeature {
  feature: Feature<Geometry>;
  name: string;
  minLng: number;
  minLat: number;
  maxLng: number;
  maxLat: number;
  crossesAntimeridian: boolean;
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
  "Hong Kong",
  "Kiribati",
  "Liechtenstein",
  "Luxembourg",
  "Macau",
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

const roundPath = (path: string | null | undefined) =>
  path ? path.replace(/(\d+\.\d)\d+/g, "$1") : undefined;

type Topology = Parameters<typeof feature>[0];

const topology = world110m as unknown as Topology;
const COUNTRIES = feature(topology, topology.objects.countries) as FeatureCollection<Geometry>;
const BASE_PROJECTION = createMapProjection(MAP_SIZE.width, MAP_SIZE.height);
const PATH_GENERATOR = geoPath(BASE_PROJECTION);
const WORLD_PATH = roundPath(PATH_GENERATOR(WORLD));
const GRATICULE_PATH = roundPath(PATH_GENERATOR(geoGraticule10()));
const EQUATOR_PATH = roundPath(PATH_GENERATOR({ type: "LineString", coordinates: [[-180, 0], [180, 0]] }));
const COUNTRIES_PATH = roundPath(PATH_GENERATOR(COUNTRIES));
const BASE_TRANSLATE = BASE_PROJECTION.translate();

const MICROSTATE_POINTS = COUNTRY_LOCATIONS
  .filter((country) => MICROSTATE_NAMES.has(country.name))
  .map((country) => {
    const projected = BASE_PROJECTION([country.lng, country.lat]) as [number, number] | null;
    return projected ? { name: country.name, x: projected[0], y: projected[1] } : null;
  })
  .filter((item): item is { name: string; x: number; y: number } => item !== null);

const INDEXED_COUNTRIES: IndexedCountryFeature[] = COUNTRIES.features
  .map((countryFeature) => {
    const [[minLng, minLat], [maxLng, maxLat]] = geoBounds(countryFeature);
    return {
      feature: countryFeature,
      name: String(countryFeature.properties?.name ?? ""),
      minLng,
      minLat,
      maxLng,
      maxLat,
      crossesAntimeridian: minLng > maxLng,
    };
  })
  .filter((entry) => entry.name.length > 0);

function isFrenchGuianaRing(ring: Position[]): boolean {
  if (!ring.length) return false;
  const [lng, lat] = ring[0];
  return lng >= -55 && lng <= -51 && lat >= 1.8 && lat <= 6.2;
}

// Precomputed per-country SVG paths for instant emerald/coral result highlighting (zero cost during pan/zoom).
const COUNTRY_PATH_MAP: Map<string, string> = (() => {
  const map = new Map<string, string>();
  for (const countryFeature of COUNTRIES.features) {
    const rawName = String(countryFeature.properties?.name ?? "");
    if (!rawName) continue;
    if (rawName === "France" && countryFeature.geometry?.type === "MultiPolygon") {
      const coords = (countryFeature.geometry as MultiPolygon).coordinates;
      const fgCoords = coords.filter((poly) => isFrenchGuianaRing(poly[0] ?? []));
      const metroCoords = coords.filter((poly) => !isFrenchGuianaRing(poly[0] ?? []));
      if (fgCoords.length > 0) {
        const fgPath = roundPath(PATH_GENERATOR({ type: "MultiPolygon", coordinates: fgCoords }));
        if (fgPath) map.set(canonicalizeCountryName("French Guiana"), fgPath);
      }
      if (metroCoords.length > 0) {
        const metroPath = roundPath(PATH_GENERATOR({ type: "MultiPolygon", coordinates: metroCoords }));
        if (metroPath) map.set(canonicalizeCountryName("France"), metroPath);
      }
      continue;
    }
    const d = roundPath(PATH_GENERATOR(countryFeature));
    if (d) {
      const key = canonicalizeCountryName(rawName);
      const existing = map.get(key);
      map.set(key, existing ? `${existing} ${d}` : d);
    }
  }
  return map;
})();

function getCountryPolygonPath(countryName?: string): string | undefined {
  if (!countryName) return undefined;
  return COUNTRY_PATH_MAP.get(canonicalizeCountryName(countryName));
}

function findCountryAtPoint(lng: number, lat: number): string | undefined {
  for (const entry of INDEXED_COUNTRIES) {
    if (lat < entry.minLat - 0.5 || lat > entry.maxLat + 0.5) continue;
    const inLng = entry.crossesAntimeridian
      ? lng >= entry.minLng - 0.5 || lng <= entry.maxLng + 0.5
      : lng >= entry.minLng - 0.5 && lng <= entry.maxLng + 0.5;
    if (!inLng) continue;
    if (geoContains(entry.feature, [lng, lat])) {
      // Natural Earth merges French Guiana into France's MultiPolygon
      if (entry.name === "France" && lng >= -55 && lng <= -51 && lat >= 1.8 && lat <= 6.2) {
        return "French Guiana";
      }
      return entry.name;
    }
  }
  return undefined;
}

function buildCameraTransform(view: MapViewState) {
  return `translate(${BASE_TRANSLATE[0] + view.pan.x} ${BASE_TRANSLATE[1] + view.pan.y}) scale(${view.zoom}) translate(${-BASE_TRANSLATE[0]} ${-BASE_TRANSLATE[1]})`;
}

function clientToSvgPoint(rect: DOMRect, clientX: number, clientY: number): { x: number; y: number } | null {
  if (rect.width <= 0 || rect.height <= 0) return null;
  const scale = Math.min(rect.width / MAP_SIZE.width, rect.height / MAP_SIZE.height);
  const renderedWidth = MAP_SIZE.width * scale;
  const renderedHeight = MAP_SIZE.height * scale;
  const offsetX = rect.left + (rect.width - renderedWidth) / 2;
  const offsetY = rect.top + (rect.height - renderedHeight) / 2;
  return {
    x: (clientX - offsetX) / scale,
    y: (clientY - offsetY) / scale,
  };
}

interface StaticMapLayersProps {
  visualId: string;
  strokeZoom: number;
  resultRoute?: string;
  targetHighlightPath?: string;
  clickedHighlightPath?: string;
}

// Memoized geography layers: zero React reconciliation or CPU stroke re-tessellation during pan/zoom gestures.
const StaticMapLayers = React.memo(({
  visualId,
  strokeZoom,
  resultRoute,
  targetHighlightPath,
  clickedHighlightPath,
}: StaticMapLayersProps) => {
  const inv = 1 / Math.max(1, strokeZoom);
  return (
    <>
      <path d={WORLD_PATH} fill="#020617" opacity={0.28} transform="translate(0 8)" />
      <path
        d={WORLD_PATH}
        fill={`url(#${visualId}-ocean)`}
        stroke="hsl(var(--map-glow))"
        strokeWidth={1.5 * inv}
        data-testid="map-sphere"
        className="map-globe-sphere"
      />
      <path
        d={GRATICULE_PATH}
        fill="none"
        stroke="hsl(var(--map-grid))"
        strokeWidth={0.7 * inv}
        opacity={0.28}
      />
      <path
        d={COUNTRIES_PATH}
        fill={`url(#${visualId}-land)`}
        stroke="hsl(var(--map-border))"
        strokeWidth={0.65 * inv}
        strokeLinejoin="round"
        className="map-land-mass"
      />
      {clickedHighlightPath && (
        <path
          d={clickedHighlightPath}
          fill="hsl(var(--accent))"
          fillOpacity={0.36}
          stroke="hsl(var(--accent))"
          strokeWidth={1.6 * inv}
          strokeLinejoin="round"
          data-testid="clicked-country-highlight"
        />
      )}
      {targetHighlightPath && (
        <path
          d={targetHighlightPath}
          fill="hsl(var(--success))"
          fillOpacity={0.42}
          stroke="hsl(var(--success))"
          strokeWidth={1.8 * inv}
          strokeLinejoin="round"
          data-testid="target-country-highlight"
        />
      )}
      <path
        d={EQUATOR_PATH}
        fill="none"
        stroke="hsl(var(--map-grid-strong))"
        strokeWidth={0.9 * inv}
        opacity={0.42}
        strokeDasharray={`${4 * inv} ${6 * inv}`}
      />
      {resultRoute && (
        <path
          d={resultRoute}
          fill="none"
          stroke="hsl(var(--map-route))"
          strokeWidth={2.5 * inv}
          strokeDasharray={`${7 * inv} ${7 * inv}`}
          strokeLinecap="round"
          className="map-route-dash"
        />
      )}
      <path d={WORLD_PATH} fill="none" stroke="white" strokeWidth={0.8 * inv} opacity={0.25} />
    </>
  );
});
StaticMapLayers.displayName = "StaticMapLayers";

export const MapView: React.FC<MapViewProps> = ({
  onMapClick,
  lastGuess,
  showingResult,
  timedOut = false,
  disabled = false,
  instruction,
  showMicrostates = true,
  isExactCountryHit = false,
  resultPoints,
  targetCountryName,
  clickedCountryName,
  multiGuesses,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const cameraRef = useRef<SVGGElement | null>(null);
  const zoomLabelRef = useRef<HTMLDivElement | null>(null);
  const microstateRefs = useRef<(SVGGElement | null)[]>([]);
  const targetMarkerRef = useRef<SVGGElement | null>(null);
  const guessMarkerRef = useRef<SVGGElement | null>(null);
  const multiMarkerRefs = useRef<(SVGGElement | null)[]>([]);
  const svgRectRef = useRef<DOMRect | null>(null);
  const mouseGestureRef = useRef<{
    moved: boolean;
    position: { x: number; y: number };
    startPan: MapPan;
    startZoom: number;
  } | null>(null);
  const lastTouchAtRef = useRef(0);
  const framedResultRef = useRef("");
  const touchGestureRef = useRef<TouchGesture | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const pendingViewRef = useRef<MapViewState | null>(null);
  const viewRef = useRef<MapViewState>({ zoom: 1, pan: { x: 0, y: 0 } });
  const settleTimerRef = useRef<number | null>(null);
  const [view, setView] = useState<MapViewState>({ zoom: 1, pan: { x: 0, y: 0 } });
  const [settledZoom, setSettledZoom] = useState(1);
  const [isZoomed, setIsZoomed] = useState(false);
  const [isMaxZoom, setIsMaxZoom] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const visualId = useId().replace(/:/g, "");
  // Always read live camera state so incidental re-renders (e.g. cursor/button toggles) never snap back mid-gesture.
  const activeRenderView = viewRef.current ?? view;
  const { pan, zoom } = activeRenderView;
  const lastGuessBaseRef = useRef<{ guess: [number, number] | null; target: [number, number] | null }>({
    guess: null,
    target: null,
  });
  lastGuessBaseRef.current = {
    guess: lastGuess ? (BASE_PROJECTION([lastGuess.guessLng, lastGuess.guessLat]) as [number, number] | null) : null,
    target: lastGuess ? (BASE_PROJECTION([lastGuess.location.lng, lastGuess.location.lat]) as [number, number] | null) : null,
  };
  const multiGuessesBaseRef = useRef<Array<[number, number] | null>>([]);
  multiGuessesBaseRef.current = (multiGuesses ?? []).map(
    (g) => BASE_PROJECTION([g.lng, g.lat]) as [number, number] | null,
  );

  const applyViewToDom = useCallback((nextView: MapViewState) => {
    viewRef.current = nextView;
    if (cameraRef.current) {
      cameraRef.current.setAttribute("transform", buildCameraTransform(nextView));
    }
    const { pan: nextPan, zoom: nextZoom } = nextView;
    if (showMicrostates) {
      for (let i = 0; i < MICROSTATE_POINTS.length; i++) {
        const node = microstateRefs.current[i];
        if (!node) continue;
        const country = MICROSTATE_POINTS[i];
        const x = BASE_TRANSLATE[0] + nextPan.x + nextZoom * (country.x - BASE_TRANSLATE[0]);
        const y = BASE_TRANSLATE[1] + nextPan.y + nextZoom * (country.y - BASE_TRANSLATE[1]);
        if (x < -20 || x > MAP_SIZE.width + 20 || y < -20 || y > MAP_SIZE.height + 20) {
          if (node.style.display !== "none") node.style.display = "none";
        } else {
          if (node.style.display === "none") node.style.display = "";
          node.setAttribute("transform", `translate(${x} ${y})`);
        }
      }
    }
    const baseGuess = lastGuessBaseRef.current.guess;
    if (guessMarkerRef.current && baseGuess) {
      const gx = BASE_TRANSLATE[0] + nextPan.x + nextZoom * (baseGuess[0] - BASE_TRANSLATE[0]);
      const gy = BASE_TRANSLATE[1] + nextPan.y + nextZoom * (baseGuess[1] - BASE_TRANSLATE[1]);
      guessMarkerRef.current.setAttribute("transform", `translate(${gx} ${gy})`);
    }
    const baseTarget = lastGuessBaseRef.current.target;
    if (targetMarkerRef.current && baseTarget) {
      const tx = BASE_TRANSLATE[0] + nextPan.x + nextZoom * (baseTarget[0] - BASE_TRANSLATE[0]);
      const ty = BASE_TRANSLATE[1] + nextPan.y + nextZoom * (baseTarget[1] - BASE_TRANSLATE[1]);
      targetMarkerRef.current.setAttribute("transform", `translate(${tx} ${ty})`);
    }
    const multiBase = multiGuessesBaseRef.current;
    for (let i = 0; i < multiBase.length; i++) {
      const node = multiMarkerRefs.current[i];
      const pt = multiBase[i];
      if (!node || !pt) continue;
      const mx = BASE_TRANSLATE[0] + nextPan.x + nextZoom * (pt[0] - BASE_TRANSLATE[0]);
      const my = BASE_TRANSLATE[1] + nextPan.y + nextZoom * (pt[1] - BASE_TRANSLATE[1]);
      node.setAttribute("transform", `translate(${mx} ${my})`);
    }
    if (zoomLabelRef.current) {
      const pct = Math.round(nextZoom * 100);
      const label = `Map zoom ${pct} percent`;
      if (zoomLabelRef.current.getAttribute("aria-label") !== label) {
        zoomLabelRef.current.setAttribute("aria-label", label);
        zoomLabelRef.current.textContent = `${pct}%`;
      }
    }
    const zoomed = nextZoom > MIN_ZOOM;
    const maxed = nextZoom >= MAX_ZOOM;
    setIsZoomed((prev) => (prev === zoomed ? prev : zoomed));
    setIsMaxZoom((prev) => (prev === maxed ? prev : maxed));
  }, [showMicrostates]);

  const getCachedRect = useCallback(() => {
    const svg = svgRef.current;
    if (!svg) return null;
    if (!svgRectRef.current || svgRectRef.current.width === 0) {
      svgRectRef.current = svg.getBoundingClientRect();
    }
    return svgRectRef.current;
  }, []);

  const refreshRect = useCallback(() => {
    const svg = svgRef.current;
    if (svg) svgRectRef.current = svg.getBoundingClientRect();
    return svgRectRef.current;
  }, []);

  const cancelScheduledView = useCallback(() => {
    if (animationFrameRef.current !== null) cancelAnimationFrame(animationFrameRef.current);
    animationFrameRef.current = null;
    pendingViewRef.current = null;
  }, []);

  const scheduleViewSettle = useCallback((nextView: MapViewState) => {
    if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
    settleTimerRef.current = window.setTimeout(() => {
      settleTimerRef.current = null;
      setView(viewRef.current);
      setSettledZoom(nextView.zoom);
    }, 120);
  }, []);

  const commitImmediateView = useCallback((nextView: MapViewState) => {
    cancelScheduledView();
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    applyViewToDom(nextView);
    setView(nextView);
    setSettledZoom(nextView.zoom);
  }, [applyViewToDom, cancelScheduledView]);

  const scheduleView = useCallback((nextView: MapViewState) => {
    pendingViewRef.current = nextView;
    if (animationFrameRef.current !== null) return;

    animationFrameRef.current = requestAnimationFrame(() => {
      animationFrameRef.current = null;
      const pendingView = pendingViewRef.current;
      pendingViewRef.current = null;
      if (!pendingView) return;
      // Direct DOM transform update: zero React reconciliation during active pan/zoom gestures.
      applyViewToDom(pendingView);
      scheduleViewSettle(pendingView);
    });
  }, [applyViewToDom, scheduleViewSettle]);

  useEffect(() => {
    const coarsePointer = window.matchMedia("(pointer: coarse)");
    const checkMobile = () => setIsMobile(window.innerWidth < 768 || coarsePointer.matches);
    const handleResize = () => {
      checkMobile();
      svgRectRef.current = null;
    };
    checkMobile();
    window.addEventListener("resize", handleResize);
    coarsePointer.addEventListener?.("change", checkMobile);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && containerRef.current) {
      observer = new ResizeObserver(() => {
        svgRectRef.current = null;
      });
      observer.observe(containerRef.current);
    }

    return () => {
      window.removeEventListener("resize", handleResize);
      coarsePointer.removeEventListener?.("change", checkMobile);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => () => {
    cancelScheduledView();
    if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
  }, [cancelScheduledView]);

  useEffect(() => {
    if (!showingResult) {
      framedResultRef.current = "";
      commitImmediateView({ zoom: 1, pan: { x: 0, y: 0 } });
    }
  }, [commitImmediateView, showingResult]);

  useEffect(() => {
    if (!showingResult || !lastGuess) return;
    const resultKey = `${lastGuess.guessLat}:${lastGuess.guessLng}:${lastGuess.location.lat}:${lastGuess.location.lng}`;
    if (framedResultRef.current === resultKey) return;
    framedResultRef.current = resultKey;

    const targetZoom = timedOut ? 3.5 : getResultZoom(lastGuess.distance);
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
    commitImmediateView({ zoom: targetZoom, pan: clampMapPan(targetPan, targetZoom, MAP_SIZE) });
  }, [commitImmediateView, lastGuess, showingResult, timedOut]);

  const calculateZoomView = useCallback((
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
  }, []);

  // Native non-passive wheel listener prevents browser page scroll while zooming and smooths trackpad pinch/scroll.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = getCachedRect();
      const point = rect ? clientToSvgPoint(rect, event.clientX, event.clientY) : null;
      const currentView = pendingViewRef.current ?? viewRef.current;
      const clampedDelta = Math.max(-250, Math.min(250, event.deltaY));
      const scaleDivisor = event.ctrlKey ? 28 : 100;
      const zoomFactor = Math.pow(1.14, -clampedDelta / scaleDivisor);
      scheduleView(calculateZoomView(
        currentView,
        currentView.zoom * zoomFactor,
        point ?? undefined,
      ));
    };

    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [calculateZoomView, getCachedRect, scheduleView]);

  // Keep dragging active even if the cursor briefly leaves the SVG bounds.
  useEffect(() => {
    if (!isDragging) return;
    const onWindowMouseUp = () => setIsDragging(false);
    window.addEventListener("mouseup", onWindowMouseUp);
    return () => window.removeEventListener("mouseup", onWindowMouseUp);
  }, [isDragging]);

  const resetView = () => {
    commitImmediateView({ zoom: 1, pan: { x: 0, y: 0 } });
  };

  const zoomTo = (nextZoom: number, anchor = { x: MAP_SIZE.width / 2, y: MAP_SIZE.height / 2 }) => {
    commitImmediateView(calculateZoomView(viewRef.current, nextZoom, anchor));
  };

  const panBy = (x: number, y: number) => {
    const current = viewRef.current;
    commitImmediateView({
      ...current,
      pan: clampMapPan({ x: current.pan.x + x, y: current.pan.y + y }, current.zoom, MAP_SIZE),
    });
  };

  const handleKeyDown = (event: React.KeyboardEvent<SVGSVGElement>) => {
    if (disabled) return;
    const currentZoom = viewRef.current.zoom;
    const panAmount = 100 / currentZoom;
    if (event.key === "ArrowUp") panBy(0, panAmount);
    else if (event.key === "ArrowDown") panBy(0, -panAmount);
    else if (event.key === "ArrowLeft") panBy(panAmount, 0);
    else if (event.key === "ArrowRight") panBy(-panAmount, 0);
    else if (event.key === "+" || event.key === "=") zoomTo(currentZoom * 1.25);
    else if (event.key === "-") zoomTo(currentZoom / 1.25);
    else if (event.key === "0") resetView();
    else return;
    event.preventDefault();
  };

  const projectThroughCamera = (point: [number, number] | null): [number, number] | null => point
    ? [
        BASE_TRANSLATE[0] + pan.x + zoom * (point[0] - BASE_TRANSLATE[0]),
        BASE_TRANSLATE[1] + pan.y + zoom * (point[1] - BASE_TRANSLATE[1]),
      ]
    : null;

  const placeGuess = (clientX: number, clientY: number) => {
    if (showingResult || disabled) return;
    const rect = refreshRect();
    if (!rect) return;
    const point = clientToSvgPoint(rect, clientX, clientY);
    if (!point) return;

    const activeView = pendingViewRef.current ?? viewRef.current;
    const basePoint: [number, number] = [
      BASE_TRANSLATE[0] + (point.x - BASE_TRANSLATE[0] - activeView.pan.x) / activeView.zoom,
      BASE_TRANSLATE[1] + (point.y - BASE_TRANSLATE[1] - activeView.pan.y) / activeView.zoom,
    ];
    const coordinates = BASE_PROJECTION.invert?.(basePoint);
    if (!coordinates) return;
    const [rawLng, lat] = coordinates;
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) return;

    let lng = rawLng;
    while (lng > 180) lng -= 360;
    while (lng < -180) lng += 360;

    const microstateHitRadius = (9 * MAP_SIZE.width) / Math.max(1, rect.width);
    const nearestMicrostate = showMicrostates
      ? MICROSTATE_POINTS.reduce<{
          distance: number;
          name: string;
        } | null>((nearest, country) => {
          const cameraX = BASE_TRANSLATE[0] + activeView.pan.x + activeView.zoom * (country.x - BASE_TRANSLATE[0]);
          const cameraY = BASE_TRANSLATE[1] + activeView.pan.y + activeView.zoom * (country.y - BASE_TRANSLATE[1]);
          const distance = Math.hypot(point.x - cameraX, point.y - cameraY);
          return distance <= microstateHitRadius && (!nearest || distance < nearest.distance)
            ? { distance, name: country.name }
            : nearest;
        }, null)
      : null;

    const clickedCountryId = nearestMicrostate?.name ?? findCountryAtPoint(lng, lat);
    onMapClick(lat, lng, clickedCountryId);
  };

  const handleMouseDown = (event: React.MouseEvent<SVGSVGElement>) => {
    if (disabled || event.button !== 0) return;
    refreshRect();
    const currentView = pendingViewRef.current ?? viewRef.current;
    mouseGestureRef.current = {
      moved: false,
      position: { x: event.clientX, y: event.clientY },
      startPan: currentView.pan,
      startZoom: currentView.zoom,
    };
    setIsDragging(true);
  };

  const handleMouseMove = (event: React.MouseEvent<SVGSVGElement>) => {
    const gesture = mouseGestureRef.current;
    if (!gesture) return;
    const rect = getCachedRect();
    if (!rect) return;
    const deltaX = ((event.clientX - gesture.position.x) * MAP_SIZE.width) / Math.max(1, rect.width);
    const deltaY = ((event.clientY - gesture.position.y) * MAP_SIZE.height) / Math.max(1, rect.height);
    if (Math.hypot(deltaX, deltaY) > 5) gesture.moved = true;
    if (!gesture.moved) return;
    scheduleView({
      zoom: gesture.startZoom,
      pan: clampMapPan({ x: gesture.startPan.x + deltaX, y: gesture.startPan.y + deltaY }, gesture.startZoom, MAP_SIZE),
    });
  };

  const handleMouseUp = () => setIsDragging(false);

  const handleClick = (event: React.MouseEvent<SVGSVGElement>) => {
    if (Date.now() - lastTouchAtRef.current < 500) return;
    const gesture = mouseGestureRef.current;
    mouseGestureRef.current = null;
    if (gesture?.moved) return;
    placeGuess(event.clientX, event.clientY);
  };

  const handleTouchStart = (event: React.TouchEvent<SVGSVGElement>) => {
    if (disabled) return;
    const rect = refreshRect();
    const currentView = pendingViewRef.current ?? viewRef.current;
    if (event.touches.length === 2) {
      const distance = Math.hypot(
        event.touches[0].clientX - event.touches[1].clientX,
        event.touches[0].clientY - event.touches[1].clientY,
      );
      const position = {
        x: (event.touches[0].clientX + event.touches[1].clientX) / 2,
        y: (event.touches[0].clientY + event.touches[1].clientY) / 2,
      };
      const anchor = rect ? clientToSvgPoint(rect, position.x, position.y) : null;
      touchGestureRef.current = {
        anchor: anchor ?? { x: MAP_SIZE.width / 2, y: MAP_SIZE.height / 2 },
        distance,
        fingerCount: 2,
        moved: false,
        position,
        startPan: currentView.pan,
        startZoom: currentView.zoom,
      };
      return;
    }

    if (event.touches.length === 1) {
      const touch = event.touches[0];
      const anchor = rect ? clientToSvgPoint(rect, touch.clientX, touch.clientY) : null;
      touchGestureRef.current = {
        anchor: anchor ?? { x: MAP_SIZE.width / 2, y: MAP_SIZE.height / 2 },
        distance: 0,
        fingerCount: 1,
        moved: false,
        position: { x: touch.clientX, y: touch.clientY },
        startPan: currentView.pan,
        startZoom: currentView.zoom,
      };
    }
  };

  const handleTouchMove = (event: React.TouchEvent<SVGSVGElement>) => {
    const touchGesture = touchGestureRef.current;
    if (!touchGesture) return;
    const rect = getCachedRect();
    if (!rect) return;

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
      const currentAnchor = clientToSvgPoint(rect, position.x, position.y);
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
      const currentView = pendingViewRef.current ?? viewRef.current;
      const rect = getCachedRect();
      const anchor = rect ? clientToSvgPoint(rect, touch.clientX, touch.clientY) : null;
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
      placeGuess(touch.clientX, touch.clientY);
    }
    setIsDragging(false);
    touchGestureRef.current = null;
  };

  const cameraTransform = buildCameraTransform(activeRenderView);
  const microstateMarkerRadius = isMobile ? 4.2 : 2.35;
  const guessPoint = lastGuess
    ? projectThroughCamera(BASE_PROJECTION([lastGuess.guessLng, lastGuess.guessLat]) as [number, number] | null)
    : null;
  const targetPoint = lastGuess
    ? projectThroughCamera(BASE_PROJECTION([lastGuess.location.lng, lastGuess.location.lat]) as [number, number] | null)
    : null;
  const resultRoute = lastGuess && showingResult && !timedOut && !isExactCountryHit && lastGuess.distance > 0
    ? roundPath(PATH_GENERATOR({
        type: "LineString",
        coordinates: [
          [lastGuess.guessLng, lastGuess.guessLat],
          [lastGuess.location.lng, lastGuess.location.lat],
        ],
      }))
    : undefined;

  const targetHighlightPath = showingResult ? getCountryPolygonPath(targetCountryName) : undefined;
  const clickedHighlightPath =
    showingResult && !isExactCountryHit && clickedCountryName && clickedCountryName !== targetCountryName
      ? getCountryPolygonPath(clickedCountryName)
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
        <div
          className={`pointer-events-none absolute left-3 top-3 z-20 rounded-2xl border px-3.5 py-2.5 text-white shadow-2xl backdrop-blur-md md:left-4 md:top-4 md:px-5 md:py-3 ${
            timedOut
              ? "border-orange-400/40 bg-slate-950/85"
              : isExactCountryHit
                ? "border-emerald-400/40 bg-emerald-950/85"
                : "border-white/20 bg-slate-950/80"
          }`}
        >
          {timedOut ? (
            <>
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-orange-300">Time&apos;s up</div>
              <div className="mt-0.5 text-xl font-black tabular-nums md:text-2xl">+0 pts</div>
            </>
          ) : isExactCountryHit ? (
            <>
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-300">Correct country</div>
              <div className="mt-0.5 text-xl font-black tabular-nums md:text-2xl">
                +{(resultPoints ?? 1000).toLocaleString()} pts
              </div>
            </>
          ) : (
            <>
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-sky-200/80">Distance</div>
              <div className="mt-0.5 flex items-baseline gap-2.5">
                <span className="text-xl font-black tabular-nums md:text-2xl">
                  {Math.round(lastGuess.distance).toLocaleString()} km
                </span>
                {resultPoints !== undefined && (
                  <span className="text-xs font-bold tabular-nums text-sky-200 md:text-sm">
                    +{resultPoints.toLocaleString()} pts
                  </span>
                )}
              </div>
              {clickedCountryName && clickedCountryName !== targetCountryName && (
                <div className="mt-1 text-[11px] font-semibold text-orange-200">
                  You clicked {clickedCountryName}
                </div>
              )}
            </>
          )}
        </div>
      )}

      <div className="absolute right-2 top-2 z-20 flex items-center overflow-hidden rounded-xl border border-white/20 bg-slate-950/75 text-white shadow-2xl backdrop-blur-md md:right-4 md:top-4">
        <Button
          size="icon"
          variant="ghost"
          onClick={() => zoomTo(viewRef.current.zoom / 1.3)}
          className="h-11 w-11 rounded-none text-white hover:bg-white/15 hover:text-white sm:h-10 sm:w-10"
          disabled={!isZoomed}
          aria-label="Zoom out"
        >
          <Minus className="h-4 w-4" />
        </Button>
        <div
          ref={zoomLabelRef}
          className="min-w-12 border-x border-white/15 px-2 text-center text-[10px] font-black tabular-nums text-sky-100"
          aria-label={`Map zoom ${Math.round(zoom * 100)} percent`}
        >
          {Math.round(zoom * 100)}%
        </div>
        <Button
          size="icon"
          variant="ghost"
          onClick={() => zoomTo(viewRef.current.zoom * 1.3)}
          className="h-11 w-11 rounded-none text-white hover:bg-white/15 hover:text-white sm:h-10 sm:w-10"
          disabled={isMaxZoom}
          aria-label="Zoom in"
        >
          <Plus className="h-4 w-4" />
        </Button>
        {isZoomed && (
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
        ref={svgRef}
        className={`absolute inset-0 h-full w-full touch-none select-none ${
          disabled ? "cursor-not-allowed" : isDragging ? "cursor-grabbing" : showingResult ? "cursor-grab" : "cursor-crosshair"
        }`}
        viewBox={`0 0 ${MAP_SIZE.width} ${MAP_SIZE.height}`}
        role="application"
        aria-label="Interactive world map"
        tabIndex={disabled ? -1 : 0}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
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
        </defs>

        <rect width={MAP_SIZE.width} height={MAP_SIZE.height} fill={`url(#${visualId}-space)`} pointerEvents="none" />
        <rect width={MAP_SIZE.width} height={MAP_SIZE.height} fill={`url(#${visualId}-stars)`} pointerEvents="none" />

        <g
          ref={cameraRef}
          transform={cameraTransform}
          className={isDragging ? "map-camera map-camera--moving" : "map-camera"}
          pointerEvents="none"
          style={{ willChange: "transform" }}
        >
          <StaticMapLayers
            visualId={visualId}
            strokeZoom={settledZoom}
            resultRoute={resultRoute}
            targetHighlightPath={targetHighlightPath}
            clickedHighlightPath={clickedHighlightPath}
          />
        </g>

        {showMicrostates && (
          <g pointerEvents="none">
            {MICROSTATE_POINTS.map((country, index) => {
              const x = BASE_TRANSLATE[0] + pan.x + zoom * (country.x - BASE_TRANSLATE[0]);
              const y = BASE_TRANSLATE[1] + pan.y + zoom * (country.y - BASE_TRANSLATE[1]);
              const offscreen = x < -20 || x > MAP_SIZE.width + 20 || y < -20 || y > MAP_SIZE.height + 20;
              return (
                <g
                  key={country.name}
                  ref={(el) => { microstateRefs.current[index] = el; }}
                  transform={`translate(${x} ${y})`}
                  style={offscreen ? { display: "none" } : undefined}
                  role="img"
                  aria-label={`${country.name} map marker`}
                >
                  <circle
                    r={microstateMarkerRadius + 0.9}
                    fill="#020617"
                    opacity={0.18}
                  />
                  <circle
                    r={microstateMarkerRadius}
                    fill="hsl(var(--map-land-start))"
                    stroke="hsl(var(--map-border))"
                    strokeWidth={0.85}
                    opacity={0.96}
                  />
                </g>
              );
            })}
          </g>
        )}

        {lastGuess && showingResult && targetPoint && (
          <g pointerEvents="none">
            <g ref={targetMarkerRef} transform={`translate(${targetPoint[0]} ${targetPoint[1]})`}>
              <title>Correct location</title>
              <circle r="30" fill="hsl(var(--success))" opacity={0.14} className="map-target-pulse" />
              <circle r="16" fill="none" stroke="hsl(var(--success))" strokeWidth={2.5} opacity={0.75} />
              <circle r="8" fill="hsl(var(--success))" stroke="white" strokeWidth={2.5} />
              <circle r="2.5" fill="white" />
            </g>

            {!timedOut && (!multiGuesses || multiGuesses.length === 0) && guessPoint && (
              <g ref={guessMarkerRef} transform={`translate(${guessPoint[0]} ${guessPoint[1]})`}>
                <title>Your guess</title>
                <circle r="25" fill="hsl(var(--accent))" opacity={0.13} className="map-guess-pop" />
                <circle r="12" fill="hsl(var(--accent))" stroke="white" strokeWidth={2.5} />
                <path d="M -4 -4 L 4 4 M 4 -4 L -4 4" stroke="white" strokeWidth={2} strokeLinecap="round" />
              </g>
            )}

            {multiGuesses && multiGuesses.map((item, idx) => {
              const projected = projectThroughCamera(BASE_PROJECTION([item.lng, item.lat]) as [number, number] | null);
              if (!projected) return null;
              return (
                <g
                  key={item.playerId}
                  ref={(el) => { multiMarkerRefs.current[idx] = el; }}
                  transform={`translate(${projected[0]} ${projected[1]})`}
                >
                  <title>{`${item.playerName}: +${item.points} pts`}</title>
                  <circle r="9" fill={item.color} stroke="white" strokeWidth={2.2} />
                  <rect
                    x={12}
                    y={-10}
                    rx={5}
                    width={Math.min(110, Math.max(46, item.playerName.length * 6.5 + 14))}
                    height={20}
                    fill="#020617"
                    fillOpacity={0.82}
                  />
                  <text
                    x={18}
                    y={3.5}
                    fill="white"
                    fontSize={10}
                    fontWeight={700}
                  >
                    {item.playerName.slice(0, 14)}
                  </text>
                </g>
              );
            })}
          </g>
        )}
      </svg>

      {lastGuess && showingResult && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 hidden items-center gap-3 rounded-full border border-white/10 bg-slate-950/60 px-3 py-1.5 text-[10px] font-bold text-white/80 backdrop-blur sm:flex">
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-success" /> Target</span>
          {!timedOut && <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-accent" /> Your guess</span>}
        </div>
      )}
    </div>
  );
};
