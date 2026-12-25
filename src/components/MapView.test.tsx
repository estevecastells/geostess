import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MapView } from "./MapView";
import { clampMapPan, createMapProjection, getResultZoom } from "./map-utils";

const setSvgCoordinates = () => {
  Object.defineProperty(SVGSVGElement.prototype, "createSVGPoint", {
    configurable: true,
    value: () => ({
      x: 0,
      y: 0,
      matrixTransform() {
        return { x: this.x, y: this.y };
      },
    }),
  });
  Object.defineProperty(SVGSVGElement.prototype, "getScreenCTM", {
    configurable: true,
    value: () => ({ inverse: () => ({}) }),
  });
  vi.spyOn(SVGSVGElement.prototype, "getBoundingClientRect").mockReturnValue({
    bottom: 450,
    height: 450,
    left: 0,
    right: 800,
    top: 0,
    width: 800,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
};

describe("world map geometry", () => {
  it("fits a familiar rectangular world projection inside the requested frame", () => {
    const projection = createMapProjection(800, 450);
    const center = projection([0, 0]);
    const north = projection([0, 80]);

    expect(center?.[0]).toBeCloseTo(400, 0);
    expect(center?.[1]).toBeCloseTo(225, 0);
    expect(north?.[1]).toBeLessThan(center?.[1] ?? 0);
  });

  it("keeps the world in reach while panning", () => {
    const size = { width: 800, height: 450 };
    expect(clampMapPan({ x: 200, y: -200 }, 1, size)).toEqual({ x: 0, y: 0 });
    expect(clampMapPan({ x: 1000, y: -1000 }, 2, size)).toEqual({ x: 464, y: -261 });
  });

  it.each([
    [49, 7],
    [199, 6],
    [499, 4.75],
    [999, 3.5],
    [1999, 2.5],
    [4999, 1.75],
    [5000, 1.25],
  ])("frames a %i km result at %s× zoom", (distance, expectedZoom) => {
    expect(getResultZoom(distance)).toBe(expectedZoom);
  });
});

describe("MapView interactions", () => {
  beforeEach(() => {
    setSvgCoordinates();
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 1024, writable: true });
  });

  it("renders the globe and places a desktop guess", () => {
    const onMapClick = vi.fn();
    render(<MapView onMapClick={onMapClick} showingResult={false} />);

    expect(screen.getByTestId("map-sphere")).toHaveAttribute("d");
    expect(screen.getByText("Click to guess · Drag to explore")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("application", { name: "Interactive world map" }), {
      clientX: 400,
      clientY: 225,
    });
    expect(onMapClick).toHaveBeenCalledOnce();
    expect(onMapClick.mock.calls[0][0]).toBeCloseTo(0, 0);
    expect(onMapClick.mock.calls[0][1]).toBeCloseTo(0, 0);
  });

  it("shows and selects tiny countries such as Andorra", () => {
    const onMapClick = vi.fn();
    render(<MapView onMapClick={onMapClick} showingResult={false} />);

    expect(screen.getByRole("img", { name: "Andorra map marker" })).toBeInTheDocument();
    const andorra = createMapProjection(800, 450)([1.5218, 42.5063]);
    expect(andorra).not.toBeNull();

    fireEvent.click(screen.getByRole("application", { name: "Interactive world map" }), {
      clientX: andorra?.[0],
      clientY: andorra?.[1],
    });

    expect(onMapClick).toHaveBeenCalledOnce();
    expect(onMapClick.mock.calls[0][2]).toBe("Andorra");
  });

  it("zooms, pans with the keyboard, and resets the view", async () => {
    const user = userEvent.setup();
    render(<MapView onMapClick={vi.fn()} showingResult={false} />);

    await user.click(screen.getByRole("button", { name: "Zoom in" }));
    const map = screen.getByRole("application", { name: "Interactive world map" });
    expect(screen.getByLabelText("Map zoom 130 percent")).toHaveTextContent("130%");
    expect(screen.getByRole("button", { name: "Reset map view" })).toBeInTheDocument();

    fireEvent.keyDown(map, { key: "ArrowRight" });
    fireEvent.keyDown(map, { key: "+" });
    expect(screen.getByLabelText("Map zoom 163 percent")).toBeInTheDocument();

    fireEvent.keyDown(map, { key: "0" });
    expect(screen.getByLabelText("Map zoom 100 percent")).toBeInTheDocument();
  });

  it("zooms around the pointer with the wheel", async () => {
    render(<MapView onMapClick={vi.fn()} showingResult={false} />);
    const map = screen.getByRole("application", { name: "Interactive world map" });

    fireEvent.wheel(map, { clientX: 300, clientY: 180, deltaY: -100 });
    await waitFor(() => expect(screen.getByLabelText("Map zoom 114 percent")).toBeInTheDocument());
    fireEvent.wheel(map, { clientX: 300, clientY: 180, deltaY: 100 });
    await waitFor(() => expect(screen.getByLabelText("Map zoom 100 percent")).toBeInTheDocument());
  });

  it("treats a drag as navigation rather than a guess", () => {
    const onMapClick = vi.fn();
    render(<MapView onMapClick={onMapClick} showingResult={false} />);
    const map = screen.getByRole("application", { name: "Interactive world map" });

    fireEvent.mouseDown(map, { button: 0, clientX: 400, clientY: 225 });
    fireEvent.mouseMove(map, { clientX: 470, clientY: 250 });
    fireEvent.mouseUp(map);
    fireEvent.click(map, { clientX: 470, clientY: 250 });

    expect(onMapClick).not.toHaveBeenCalled();
  });

  it("moves one stable geography layer instead of rebuilding country paths", async () => {
    const user = userEvent.setup();
    const { container } = render(<MapView onMapClick={vi.fn()} showingResult={false} />);
    const map = screen.getByRole("application", { name: "Interactive world map" });
    const camera = container.querySelector(".map-camera");
    const countryLayer = container.querySelector(".map-land-mass");
    const countryPathBefore = countryLayer?.getAttribute("d");
    const cameraBefore = camera?.getAttribute("transform");

    expect(container.querySelectorAll(".map-land-mass")).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Zoom in" }));
    fireEvent.mouseDown(map, { button: 0, clientX: 400, clientY: 225 });
    fireEvent.mouseMove(map, { clientX: 500, clientY: 260 });
    fireEvent.mouseUp(map);

    await waitFor(() => expect(camera?.getAttribute("transform")).not.toBe(cameraBefore));
    expect(countryLayer?.getAttribute("d")).toBe(countryPathBefore);
  });

  it("supports a mobile tap and pinch gesture", async () => {
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 390, writable: true });
    const onMapClick = vi.fn();
    const { container } = render(<MapView onMapClick={onMapClick} showingResult={false} />);
    fireEvent(window, new Event("resize"));
    const map = screen.getByRole("application", { name: "Interactive world map" });
    const camera = container.querySelector(".map-camera");

    expect(screen.getByText("Tap to guess · Pinch to zoom")).toBeInTheDocument();
    fireEvent.touchStart(map, { touches: [{ clientX: 400, clientY: 225 }] });
    fireEvent.touchEnd(map, { changedTouches: [{ clientX: 400, clientY: 225 }] });
    expect(onMapClick).toHaveBeenCalledOnce();

    fireEvent.touchStart(map, {
      touches: [{ clientX: 300, clientY: 200 }, { clientX: 500, clientY: 200 }],
    });
    fireEvent.touchMove(map, {
      touches: [{ clientX: 250, clientY: 230 }, { clientX: 570, clientY: 230 }],
    });
    await waitFor(() => expect(screen.getByLabelText("Map zoom 160 percent")).toBeInTheDocument());
    expect(camera?.getAttribute("transform")).toContain("translate(410 270)");

    fireEvent.touchEnd(map, {
      touches: [{ clientX: 570, clientY: 230 }],
      changedTouches: [{ clientX: 250, clientY: 230 }],
    });
    fireEvent.touchMove(map, { touches: [{ clientX: 600, clientY: 250 }] });
    fireEvent.touchEnd(map, { touches: [], changedTouches: [{ clientX: 600, clientY: 250 }] });
    expect(onMapClick).toHaveBeenCalledOnce();

    fireEvent.touchStart(map, { touches: [{ clientX: 400, clientY: 225 }] });
    fireEvent.touchEnd(map, { touches: [], changedTouches: [{ clientX: 400, clientY: 225 }] });
    expect(onMapClick).toHaveBeenCalledTimes(2);
  });

  it("shows a custom instruction and blocks guesses when disabled", () => {
    const onMapClick = vi.fn();
    render(<MapView onMapClick={onMapClick} showingResult={false} disabled instruction="Wait for your turn" />);
    const map = screen.getByRole("application", { name: "Interactive world map" });

    expect(screen.getByText("Wait for your turn")).toBeInTheDocument();
    expect(map).toHaveAttribute("tabindex", "-1");
    fireEvent.click(map, { clientX: 400, clientY: 225 });
    fireEvent.keyDown(map, { key: "+" });
    expect(onMapClick).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Map zoom 100 percent")).toBeInTheDocument();
  });

  it("frames and explains a completed guess", async () => {
    const onMapClick = vi.fn();
    const { container } = render(
      <MapView
        onMapClick={onMapClick}
        showingResult
        lastGuess={{
          location: { lat: 40.4168, lng: -3.7038 },
          guessLat: 0,
          guessLng: 20,
          distance: 1234.6,
        }}
      />,
    );

    expect(screen.getByText("1,235 km")).toBeInTheDocument();
    expect(screen.getByText("Correct location")).toBeInTheDocument();
    expect(screen.getAllByText("Your guess").length).toBeGreaterThan(0);
    expect(screen.getByText("Target")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Map zoom 250 percent")).toBeInTheDocument());

    const map = screen.getByRole("application", { name: "Interactive world map" });
    const camera = container.querySelector(".map-camera");
    const cameraBeforePan = camera?.getAttribute("transform");

    fireEvent.touchStart(map, {
      touches: [{ clientX: 300, clientY: 200 }, { clientX: 500, clientY: 200 }],
    });
    fireEvent.touchMove(map, {
      touches: [{ clientX: 300, clientY: 280 }, { clientX: 500, clientY: 280 }],
    });
    await waitFor(() => expect(camera?.getAttribute("transform")).not.toBe(cameraBeforePan));
    fireEvent.touchEnd(map, { touches: [], changedTouches: [] });
    expect(onMapClick).not.toHaveBeenCalled();
  });

  it("shows a clean green badge without miss route on an exact country hit and hides microstates when disabled", () => {
    const { container } = render(
      <MapView
        onMapClick={vi.fn()}
        showingResult
        showMicrostates={false}
        isExactCountryHit
        resultPoints={1000}
        lastGuess={{
          location: { lat: 40.4168, lng: -3.7038 },
          guessLat: 41.3874,
          guessLng: 2.1686,
          distance: 505,
        }}
      />,
    );

    expect(screen.getByText("Correct country")).toBeInTheDocument();
    expect(screen.getByText("+1,000 pts")).toBeInTheDocument();
    expect(screen.queryByText("505 km")).not.toBeInTheDocument();
    expect(container.querySelector(".map-route-dash")).toBeNull();
    expect(screen.queryByRole("img", { name: "Andorra map marker" })).not.toBeInTheDocument();
  });

  it("highlights target and clicked country polygons and reports clicked country on miss", () => {
    render(
      <MapView
        onMapClick={vi.fn()}
        showingResult
        targetCountryName="Spain"
        clickedCountryName="France"
        resultPoints={0}
        lastGuess={{
          location: { lat: 40.4168, lng: -3.7038 },
          guessLat: 46.2276,
          guessLng: 2.2137,
          distance: 790,
        }}
      />,
    );

    expect(screen.getByTestId("target-country-highlight")).toHaveAttribute("d");
    expect(screen.getByTestId("clicked-country-highlight")).toHaveAttribute("d");
    expect(screen.getByText("You clicked France")).toBeInTheDocument();
  });

  it("renders a clean timeout state without a 0 km badge or phantom guess marker", () => {
    render(
      <MapView
        onMapClick={vi.fn()}
        showingResult
        timedOut
        targetCountryName="Spain"
        resultPoints={0}
        lastGuess={{
          location: { lat: 40.4637, lng: -3.7492 },
          guessLat: 40.4637,
          guessLng: -3.7492,
          distance: 0,
        }}
      />,
    );

    expect(screen.getByText("Time's up")).toBeInTheDocument();
    expect(screen.getByText("+0 pts")).toBeInTheDocument();
    expect(screen.queryByText("0 km")).not.toBeInTheDocument();
    expect(screen.queryByText("Your guess")).not.toBeInTheDocument();
    expect(screen.getByText("Correct location")).toBeInTheDocument();
    expect(screen.getByTestId("target-country-highlight")).toHaveAttribute("d");
  });
});
