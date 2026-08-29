import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { PlayerSetup } from "./PlayerSetup";

function renderSetup(onStartGame = vi.fn()) {
  return {
    onStartGame,
    ...render(
      <MemoryRouter>
        <PlayerSetup onStartGame={onStartGame} />
      </MemoryRouter>,
    ),
  };
}

describe("PlayerSetup", () => {
  it("starts a guided solo practice from the landing page without setup", async () => {
    const user = userEvent.setup();
    const { onStartGame } = renderSetup();

    await user.click(screen.getByRole("button", { name: /Start solo practice:/ }));

    expect(onStartGame).toHaveBeenCalledWith([{ name: "You" }], 10, "countries", 1, false, true, true);
  });

  it("keeps invalid player counts on the first step", async () => {
    const user = userEvent.setup();
    renderSetup();

    const count = screen.getByLabelText("Players on this device");
    await user.clear(count);
    await user.type(count, "0");
    await user.click(screen.getByRole("button", { name: "Choose game mode" }));

    expect(screen.getByRole("heading", { name: "GeoStess" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Select Game Mode" })).not.toBeInTheDocument();
  });

  it("completes a flags learning-mode setup and persists edited names", async () => {
    const user = userEvent.setup();
    localStorage.setItem("geostess-player-names", JSON.stringify(["Jessie", "Esteve"]));
    const { onStartGame } = renderSetup();

    await user.click(screen.getByRole("button", { name: "Choose game mode" }));
    await user.click(screen.getByText("Flag Recognition"));
    await user.click(screen.getByRole("switch", { name: /Learning Mode/ }));
    await user.click(screen.getByRole("button", { name: "Choose rounds" }));

    const rounds = screen.getByLabelText("Number of Rounds");
    await user.clear(rounds);
    await user.type(rounds, "3");
    await user.click(screen.getByRole("button", { name: "Name players" }));

    expect(screen.getByDisplayValue("Jessie")).toBeInTheDocument();
    const secondName = screen.getByLabelText("Player 2");
    await user.clear(secondName);
    await user.type(secondName, "  Geo Friend  ");
    await user.click(screen.getByRole("button", { name: "Start game" }));

    expect(onStartGame).toHaveBeenCalledWith(
      [{ name: "Jessie" }, { name: "Geo Friend" }],
      3,
      "flags",
      1,
      false,
      true,
    );
    expect(JSON.parse(localStorage.getItem("geostess-player-names")!)).toEqual(["Jessie", "Geo Friend"]);
  });

  it("supports city difficulty, expert mode, back navigation, and blank-name fallback", async () => {
    const user = userEvent.setup();
    const { onStartGame } = renderSetup();

    const count = screen.getByLabelText("Players on this device");
    await user.clear(count);
    await user.type(count, "1");
    await user.click(screen.getByRole("button", { name: "Choose game mode" }));
    await user.click(screen.getByText("Cities"));
    await user.click(screen.getByRole("switch", { name: /Hide country name/ }));

    const slider = screen.getByRole("slider");
    slider.focus();
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    await user.click(screen.getByRole("button", { name: "Choose rounds" }));
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("heading", { name: "Select Game Mode" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Choose rounds" }));
    await user.click(screen.getByRole("button", { name: "Name players" }));

    await user.clear(screen.getByLabelText("Player 1"));
    await user.click(screen.getByRole("button", { name: "Start game" }));

    expect(onStartGame).toHaveBeenCalledWith([{ name: "Player 1" }], 5, "cities", 0.8, true, false);
  });

  it("rejects out-of-range rounds and tolerates invalid saved names", async () => {
    const user = userEvent.setup();
    localStorage.setItem("geostess-player-names", "not-json");
    renderSetup();

    await user.click(screen.getByRole("button", { name: "Choose game mode" }));
    await user.click(screen.getByRole("button", { name: "Choose rounds" }));
    const rounds = screen.getByLabelText("Number of Rounds");
    await user.clear(rounds);
    await user.type(rounds, "51");
    const continueButton = screen.getByRole("button", { name: "Name players" });

    expect(continueButton).toBeDisabled();
    expect(screen.getByText("Enter a number from 1 to 50.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Set Game Length" })).toBeInTheDocument();
  });

  it("adds and removes its FAQ structured data", () => {
    const { unmount } = renderSetup();
    const script = document.head.querySelector('script[type="application/ld+json"]');
    expect(script?.textContent).toContain('"@type":"FAQPage"');

    unmount();
    expect(document.head.querySelector('script[type="application/ld+json"]')).toBeNull();
  });
});
