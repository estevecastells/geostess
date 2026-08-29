import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ScoreBoard } from "./ScoreBoard";

describe("ScoreBoard", () => {
  it("shows every player, score, and available distance", () => {
    render(
      <ScoreBoard
        currentPlayerIndex={1}
        players={[
          { name: "Jessie", score: 750, lastDistance: 123.6 },
          { name: "Esteve", score: 1000 },
        ]}
      />,
    );

    expect(screen.getByText("Jessie")).toBeInTheDocument();
    expect(screen.getByText("Esteve")).toBeInTheDocument();
    expect(screen.getByText("124km")).toBeInTheDocument();
    expect(screen.getByText("750")).toBeInTheDocument();
    expect(screen.getByText("1000")).toBeInTheDocument();
    expect(screen.getByText("Turn")).toBeInTheDocument();
  });

  it("cycles the visual palette for more than ten players", () => {
    const players = Array.from({ length: 11 }, (_, index) => ({ name: `P${index + 1}`, score: index }));
    render(<ScoreBoard players={players} currentPlayerIndex={10} />);

    expect(screen.getByText("P11")).toBeInTheDocument();
    expect(screen.getAllByText("pts")).toHaveLength(11);
  });
});
