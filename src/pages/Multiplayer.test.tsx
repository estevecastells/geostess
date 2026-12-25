import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Multiplayer from "./Multiplayer";
import type { MultiplayerRoom, MultiplayerSession } from "@/lib/multiplayer";

const { pollMock, submitMock } = vi.hoisted(() => ({
  pollMock: vi.fn(),
  submitMock: vi.fn(),
}));

vi.mock("@/lib/multiplayer", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/multiplayer")>();
  return {
    ...actual,
    pollMultiplayerRoom: pollMock,
    submitMultiplayerGuess: submitMock,
  };
});

const session: MultiplayerSession = {
  code: "ABC234",
  playerId: "p1",
  token: "tok-1",
};

function makeFlagRoom(overrides: Partial<MultiplayerRoom> = {}): MultiplayerRoom {
  return {
    code: "ABC234",
    status: "playing",
    phase: "question",
    mode: "flags",
    turnMode: "simultaneous",
    turnSeconds: 0,
    region: "all",
    totalRounds: 3,
    radiusMultiplier: 1,
    hideCountryName: false,
    currentRound: 1,
    currentPlayerId: null,
    hostPlayerId: "p1",
    revision: 2,
    questionStartedAt: 1_700_000_000_000,
    question: {
      kind: "flag",
      label: "Identify this flag",
      instruction: "Type the country name",
      flag: "🇨🇭",
      choices: ["Switzerland", "Austria", "Denmark", "Norway"],
      hint: "S.......... (11 letters)",
    },
    result: null,
    answeredPlayerIds: [],
    players: [
      { id: "p1", name: "Host", seat: 0, score: 0, isHost: true },
      { id: "p2", name: "Guest", seat: 1, score: 0, isHost: false },
    ],
    you: { id: "p1", isHost: true, isCurrentPlayer: true, hasAnswered: false },
    ...overrides,
  };
}

describe("Multiplayer simultaneous non-map rounds", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("geostess-multiplayer-session", JSON.stringify(session));
    pollMock.mockReset();
    submitMock.mockReset();
  });

  it("preserves typed flag input when another player answers and bumps revision", async () => {
    const user = userEvent.setup();
    const initialRoom = makeFlagRoom({ revision: 2, answeredPlayerIds: [] });
    const afterOpponentAnswered = makeFlagRoom({ revision: 3, answeredPlayerIds: ["p2"] });

    pollMock
      .mockResolvedValueOnce({ room: initialRoom, etag: 'W/"ABC234-2-p1"', notModified: false })
      .mockResolvedValue({ room: afterOpponentAnswered, etag: 'W/"ABC234-3-p1"', notModified: false });

    render(
      <MemoryRouter>
        <Multiplayer />
      </MemoryRouter>,
    );

    const input = await screen.findByLabelText("Country name");
    await user.type(input, "Switz");
    expect(input).toHaveValue("Switz");

    // Trigger an immediate visibility-based poll that receives revision 3
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    await waitFor(() => expect(screen.getByText("1/2 answered")).toBeInTheDocument());
    expect(screen.getByLabelText("Country name")).toHaveValue("Switz");
  });

  it("renders redacted online population and rank prompts without secret answer fields", async () => {
    const user = userEvent.setup();
    const popRoom: MultiplayerRoom = {
      ...makeFlagRoom(),
      mode: "population",
      question: {
        kind: "population",
        label: "Spain",
        instruction: "Guess the 2024 population",
        populationPrompt: { country: "Spain", area: "499.6K", density: 95 },
      },
    };
    const submittedRoom: MultiplayerRoom = {
      ...popRoom,
      revision: 3,
      answeredPlayerIds: ["p1"],
      you: { id: "p1", isHost: true, isCurrentPlayer: false, hasAnswered: true },
    };

    pollMock.mockResolvedValue({ room: popRoom, etag: 'W/"ABC234-2-p1"', notModified: false });
    submitMock.mockResolvedValueOnce({ room: submittedRoom });

    render(
      <MemoryRouter>
        <Multiplayer />
      </MemoryRouter>,
    );

    const input = await screen.findByLabelText("Enter your guess");
    expect(screen.getByText("499.6K")).toBeInTheDocument();
    expect(screen.getByText("95/km²")).toBeInTheDocument();

    await user.type(input, "47000000");
    await user.click(screen.getByRole("button", { name: "Submit Guess" }));

    expect(submitMock).toHaveBeenCalledWith(session, { populationGuess: 47_000_000 });
    await waitFor(() => expect(screen.getByText(/Answer locked in/)).toBeInTheDocument());
  });

  it("renders redacted online rank prompts and submits rank guesses", async () => {
    const user = userEvent.setup();
    const rankRoom: MultiplayerRoom = {
      ...makeFlagRoom(),
      mode: "rank",
      question: {
        kind: "rank",
        label: "Spain",
        instruction: "Guess the global population rank",
        rankPrompt: { country: "Spain", population2024: 47_473_373 },
      },
    };
    const submittedRoom: MultiplayerRoom = {
      ...rankRoom,
      revision: 3,
      answeredPlayerIds: ["p1"],
      you: { id: "p1", isHost: true, isCurrentPlayer: false, hasAnswered: true },
    };

    pollMock.mockResolvedValue({ room: rankRoom, etag: 'W/"ABC234-2-p1"', notModified: false });
    submitMock.mockResolvedValueOnce({ room: submittedRoom });

    render(
      <MemoryRouter>
        <Multiplayer />
      </MemoryRouter>,
    );

    const input = await screen.findByLabelText("What is its world rank by population?");
    await user.type(input, "32");
    await user.click(screen.getByRole("button", { name: "Submit Guess" }));

    expect(submitMock).toHaveBeenCalledWith(session, { rankGuess: 32 });
    await waitFor(() => expect(screen.getByText(/Answer locked in/)).toBeInTheDocument());
  });
});
