import { geoEquirectangular } from "d3-geo";

export interface MapSize {
  width: number;
  height: number;
}

export interface MapPan {
  x: number;
  y: number;
}

const WORLD = { type: "Sphere" } as const;
const MIN_ZOOM = 1;

export const createMapProjection = (width: number, height: number) => {
  const horizontalPadding = Math.max(12, Math.min(34, width * 0.035));
  const verticalPadding = Math.max(18, Math.min(38, height * 0.06));

  return geoEquirectangular().fitExtent(
    [
      [horizontalPadding, verticalPadding],
      [width - horizontalPadding, height - verticalPadding],
    ],
    WORLD,
  );
};

export const clampMapPan = (pan: MapPan, zoom: number, size: MapSize): MapPan => {
  if (zoom <= MIN_ZOOM) return { x: 0, y: 0 };
  const maxX = (size.width * (zoom - 1)) / 2 + size.width * 0.08;
  const maxY = (size.height * (zoom - 1)) / 2 + size.height * 0.08;
  return {
    x: Math.max(-maxX, Math.min(maxX, pan.x)),
    y: Math.max(-maxY, Math.min(maxY, pan.y)),
  };
};

export const getResultZoom = (distance: number) => {
  if (distance < 50) return 7;
  if (distance < 200) return 6;
  if (distance < 500) return 4.75;
  if (distance < 1000) return 3.5;
  if (distance < 2000) return 2.5;
  if (distance < 5000) return 1.75;
  return 1.25;
};
