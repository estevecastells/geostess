import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GameBoard } from "./GameBoard";

const { updateStatisticsMock, toastMock } = vi.hoisted(() => ({
  updateStatisticsMock: vi.fn(),
  toastMock: {
    custom: vi.fn(),
    success: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock("@/data/locations", () => ({
  getLocations: (mode: string) => mode === "cities"
    ? [{ name: "Barcelona", displayName: "Barcelona, Spain", lat: 41.3874, lng: 2.1686 }]
    : [{ name: "Spain", displayName: "Spain", lat: 40.4637, lng: -3.7492 }],
}));

vi.mock("@/data/population", () => ({
  populationData: [{
    country: "Testland",
    population2024: 10_000_000,
    population2023: 9_900_000,
    area: "100K",
    density: 100,
    growthRate: 0.01,
    worldPercentage: 0.001,
    worldRank: 10,
  }],
}));

vi.mock("@/data/countries", () => ({
  countries: [{ name: "Spain", lat: 40.4637, lng: -3.7492 }],
}));

vi.mock("./MapView", () => ({
  MapView: ({ onMapClick }: { onMapClick: (lat: number, lng: number, country?: string) => void }) => (
    <div>
      <button onClick={() => onMapClick(40.4637, -3.7492, "Spain")}>Click Spain</button>
      <button onClick={() => onMapClick(48.8566, 2.3522, "France")}>Click France</button>
      <button onClick={() => onMapClick(40.4637, -3.7492)}>Click without border</button>
      <button onClick={() => onMapClick(41.3874, 2.1686)}>Click Barcelona</button>
    </div>
  ),
}));

vi.mock("./PopulationGuess", () => ({
  PopulationGuess: ({ onGuess }: { onGuess: (points: number) => void }) => (
    <button onClick={() => onGuess(800)}>Submit population</button>
  ),
}));

vi.mock("./RankGuess", () => ({
  RankGuess: ({ onGuess }: { onGuess: (points: number) => void }) => (
    <button onClick={() => onGuess(750)}>Submit rank</button>
  ),
}));

vi.mock("./FlagGuess", () => ({
  FlagGuess: ({ onGuess }: { onGuess: (points: number, correct: boolean) => void }) => (
    <div>
      <button onClick={() => onGuess(1000, true)}>Correct flag</button>
      <button onClick={() => onGuess(0, false)}>Wrong flag</button>
    </div>
  ),
}));

vi.mock("sonner", () => ({ toast: toastMock }));
vi.mock("@/lib/statistics", () => ({ updateStatistics: updateStatisticsMock }));

const baseProps = {
  players: [{ name: "Jessie" }],
  totalTurns: 1,
  radiusMultiplier: 1,
  hideCountryName: false,
  learningMode: false,
  onRestart: vi.fn(),
};

describe("GameBoard flows", () => {
  beforeEach(() => {
    vi.spyOn(Math, "random").mockReturnValue(0);
  });

  it("plays and finishes a correct countries round", async () => {
    const user = userEvent.setup();
    const onRestart = vi.fn();
    render(<GameBoard {...baseProps} gameMode="countries" onRestart={onRestart} />);

    expect(screen.getByText("Spain")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Click Spain" }));
    expect(toastMock.custom).toHaveBeenCalled();
    expect(screen.getByText("1000")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Next Turn/ }));

    expect(await screen.findByRole("heading", { name: "Game Over!" })).toBeInTheDocument();
    expect(screen.getByText(/Winner:/)).toHaveTextContent("Jessie");
    await waitFor(() => expect(updateStatisticsMock).toHaveBeenCalledWith("countries", 1000, 1000));
    await user.click(screen.getByRole("button", { name: "Set up another game" }));
    expect(onRestart).toHaveBeenCalledOnce();
  });

  it("finishes solo practice without presenting the player as a winner", async () => {
    const user = userEvent.setup();
    const onRestart = vi.fn();
    render(
      <GameBoard
        {...baseProps}
        players={[{ name: "You" }]}
        gameMode="countries"
        learningMode
        soloPractice
        onRestart={onRestart}
      />,
    );

    expect(screen.getByText("Your turn")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Click Spain" }));
    await user.click(screen.getByRole("button", { name: /Next Turn/ }));

    expect(await screen.findByRole("heading", { name: "Practice complete!" })).toBeInTheDocument();
    expect(screen.getByText(/Your score:/)).toHaveTextContent("1000 points");
    expect(screen.queryByText(/Winner:/)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back to start" }));
    expect(onRestart).toHaveBeenCalledOnce();
  });

  it("gives no country points for a wrong or borderless click", async () => {
    const user = userEvent.setup();
    const first = render(<GameBoard {...baseProps} gameMode="countries" />);
    await user.click(screen.getByRole("button", { name: "Click France" }));
    expect(screen.getByText("0")).toBeInTheDocument();

    first.unmount();
    render(<GameBoard {...baseProps} gameMode="countries" />);
    await user.click(screen.getByRole("button", { name: "Click without border" }));
    expect(screen.getByText("0")).toBeInTheDocument();
  });

  it("scores an exact city click and honors the restart control", async () => {
    const user = userEvent.setup();
    const onRestart = vi.fn();
    render(<GameBoard {...baseProps} gameMode="cities" hideCountryName onRestart={onRestart} />);

    expect(screen.getByText("Barcelona")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Restart game" }));
    expect(onRestart).toHaveBeenCalledOnce();
    await user.click(screen.getByRole("button", { name: "Click Barcelona" }));
    expect(screen.getByText("1000")).toBeInTheDocument();
  });

  it.each([
    ["population", "Submit population", 800],
    ["rank", "Submit rank", 750],
  ] as const)("plays the %s mode through game over", async (gameMode, button, score) => {
    const user = userEvent.setup();
    render(<GameBoard {...baseProps} gameMode={gameMode} learningMode />);

    expect(screen.getByText("🎓 Learning Mode")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: button }));
    expect(screen.getByText(String(score))).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Next Turn/ }));
    expect(await screen.findByText(`with ${score} points!`)).toBeInTheDocument();
  });

  it("plays flag mode and advances between two players before ending", async () => {
    const user = userEvent.setup();
    render(
      <GameBoard
        {...baseProps}
        players={[{ name: "Jessie" }, { name: "Esteve" }]}
        gameMode="flags"
        learningMode
      />,
    );

    await user.click(screen.getByRole("button", { name: "Correct flag" }));
    await user.click(screen.getByRole("button", { name: /Next Turn/ }));
    expect(screen.getByText("Esteve's turn")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Wrong flag" }));
    await user.click(screen.getByRole("button", { name: /Next Turn/ }));

    expect(await screen.findByText("with 1000 points!")).toBeInTheDocument();
    expect(screen.getByText(/Winner:/)).toHaveTextContent("Jessie");
    await waitFor(() => expect(updateStatisticsMock).toHaveBeenCalledTimes(1));
    expect(updateStatisticsMock).toHaveBeenCalledWith("flags", 1000, 1000);
  });

  it("reports a tied game instead of choosing an arbitrary winner", async () => {
    const user = userEvent.setup();
    render(
      <GameBoard
        {...baseProps}
        players={[{ name: "Jessie" }, { name: "Esteve" }]}
        gameMode="flags"
      />,
    );

    await user.click(screen.getByRole("button", { name: "Wrong flag" }));
    await user.click(screen.getByRole("button", { name: /Next Turn/ }));
    await user.click(screen.getByRole("button", { name: "Wrong flag" }));
    await user.click(screen.getByRole("button", { name: /Next Turn/ }));

    expect(await screen.findByText(/Tie:/)).toHaveTextContent("Jessie & Esteve");
  });

  it("blocks late flag and population submissions after the turn timer expires", async () => {
    vi.useFakeTimers();
    try {
      const flagRun = render(<GameBoard {...baseProps} gameMode="flags" turnSeconds={1} />);
      expect(screen.getByRole("button", { name: "Correct flag" })).toBeInTheDocument();

      await act(async () => {
        vi.advanceTimersByTime(1000);
      });

      expect(toastMock.info).toHaveBeenCalledWith("⏱ Time's up! +0 pts");
      expect(screen.queryByRole("button", { name: "Correct flag" })).not.toBeInTheDocument();
      expect(screen.getByText(/Time's up/)).toBeInTheDocument();
      expect(screen.getByText("Spain")).toBeInTheDocument();
      expect(screen.getByText("0")).toBeInTheDocument();

      flagRun.unmount();

      render(<GameBoard {...baseProps} gameMode="population" turnSeconds={1} />);
      expect(screen.getByRole("button", { name: "Submit population" })).toBeInTheDocument();

      await act(async () => {
        vi.advanceTimersByTime(1000);
      });

      expect(screen.queryByRole("button", { name: "Submit population" })).not.toBeInTheDocument();
      expect(screen.getByText(/Time's up/)).toBeInTheDocument();
      expect(screen.getByText("Testland")).toBeInTheDocument();
      expect(screen.getByText("0")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
