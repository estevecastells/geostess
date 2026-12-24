import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Country } from "@/data/countries";
import type { PopulationData } from "@/data/population";
import { FlagGuess } from "./FlagGuess";
import { PopulationGuess } from "./PopulationGuess";
import { RankGuess } from "./RankGuess";

const populationCountry: PopulationData = {
  country: "Testland",
  population2024: 10_000_000,
  population2023: 9_900_000,
  area: "100K",
  density: 100,
  growthRate: 0.01,
  worldPercentage: 0.00125,
  worldRank: 10,
};

const flagCountry: Country = {
  name: "United States",
  lat: 37.0902,
  lng: -95.7129,
};

describe("PopulationGuess", () => {
  it("formats the input and awards a perfect score", async () => {
    const user = userEvent.setup();
    const onGuess = vi.fn();
    render(<PopulationGuess country={populationCountry} onGuess={onGuess} />);

    const input = screen.getByLabelText("Enter your guess");
    await user.type(input, "10000000");
    expect(input).toHaveValue("10,000,000");
    await user.click(screen.getByRole("button", { name: "Submit Guess" }));

    expect(onGuess).toHaveBeenCalledWith(1000);
    expect(screen.getByText("Actual Population")).toBeInTheDocument();
    expect(screen.getByText("#10")).toBeInTheDocument();
  });

  it("scores percentage error and clamps large misses to zero", async () => {
    const user = userEvent.setup();
    const tenPercentOff = vi.fn();
    const first = render(<PopulationGuess country={populationCountry} onGuess={tenPercentOff} />);
    await user.type(screen.getByLabelText("Enter your guess"), "9000000{enter}");
    expect(tenPercentOff).toHaveBeenCalledWith(900);

    first.unmount();
    const hugeMiss = vi.fn();
    render(<PopulationGuess country={populationCountry} onGuess={hugeMiss} />);
    await user.type(screen.getByLabelText("Enter your guess"), "30000000{enter}");
    expect(hugeMiss).toHaveBeenCalledWith(0);
  });

  it("rejects non-positive guesses and shows learning mode", async () => {
    const user = userEvent.setup();
    const onGuess = vi.fn();
    render(<PopulationGuess country={populationCountry} onGuess={onGuess} learningMode />);

    expect(screen.getByText(/Learning Mode/)).toBeInTheDocument();
    await user.type(screen.getByLabelText("Enter your guess"), "abc0{enter}");
    expect(screen.getByLabelText("Enter your guess")).toHaveValue("0");
    expect(onGuess).not.toHaveBeenCalled();
  });
});

describe("RankGuess", () => {
  it("awards 1000 for the exact population rank", async () => {
    const user = userEvent.setup();
    const onGuess = vi.fn();
    render(<RankGuess country={populationCountry} onGuess={onGuess} />);

    await user.type(screen.getByLabelText("What is its world rank by population?"), "10{enter}");

    expect(onGuess).toHaveBeenCalledWith(1000);
    expect(screen.getByText("Actual World Rank")).toBeInTheDocument();
    expect(screen.getByText("Off by 0 positions")).toBeInTheDocument();
  });

  it("subtracts 50 points per missed position and floors at zero", async () => {
    const user = userEvent.setup();
    const nearGuess = vi.fn();
    const first = render(<RankGuess country={populationCountry} onGuess={nearGuess} />);
    await user.type(screen.getByLabelText("What is its world rank by population?"), "15");
    await user.click(screen.getByRole("button", { name: "Submit Guess" }));
    expect(nearGuess).toHaveBeenCalledWith(750);
    expect(screen.getByText("Off by 5 positions")).toBeInTheDocument();

    first.unmount();
    const farGuess = vi.fn();
    render(<RankGuess country={populationCountry} onGuess={farGuess} learningMode />);
    await user.type(screen.getByLabelText("What is its world rank by population?"), "50{enter}");
    expect(farGuess).toHaveBeenCalledWith(0);
    expect(screen.getByText(/Learning Mode/)).toBeInTheDocument();
  });

  it("ignores rank zero and out-of-range ranks above 234", async () => {
    const user = userEvent.setup();
    const onGuess = vi.fn();
    render(<RankGuess country={populationCountry} onGuess={onGuess} />);
    const input = screen.getByLabelText("What is its world rank by population?");
    await user.type(input, "0{enter}");
    expect(onGuess).not.toHaveBeenCalled();

    await user.clear(input);
    await user.type(input, "235{enter}");
    expect(onGuess).not.toHaveBeenCalled();
    expect(screen.getByText("Enter a rank between 1 and 234")).toBeInTheDocument();
  });
});

describe("FlagGuess", () => {
  it("accepts normalized spelling and awards full points", async () => {
    const user = userEvent.setup();
    const onGuess = vi.fn();
    render(<FlagGuess country={flagCountry} onGuess={onGuess} />);

    expect(screen.getByText("🇺🇸")).toBeInTheDocument();
    await user.type(screen.getByPlaceholderText("Type country name..."), " united-states ");
    await user.click(screen.getByRole("button", { name: "Submit Answer" }));

    expect(onGuess).toHaveBeenCalledWith(1000, true);
    expect(screen.getByText("Correct!")).toBeInTheDocument();
  });

  it("halves the score after revealing a multi-word hint", async () => {
    const user = userEvent.setup();
    const onGuess = vi.fn();
    render(<FlagGuess country={flagCountry} onGuess={onGuess} />);

    await user.click(screen.getByRole("button", { name: /Show Hint/ }));
    expect(screen.getByText("Hint: U..... (2 words)")).toBeInTheDocument();
    await user.type(screen.getByPlaceholderText("Type country name..."), "United States");
    await user.click(screen.getByRole("button", { name: "Submit Answer" }));
    expect(onGuess).toHaveBeenCalledWith(500, true);
  });

  it("awards fixed learning points and reveals coordinates", async () => {
    const user = userEvent.setup();
    const onGuess = vi.fn();
    render(<FlagGuess country={flagCountry} onGuess={onGuess} learningMode />);

    await user.type(screen.getByPlaceholderText("Type country name..."), "United States{enter}");
    expect(onGuess).toHaveBeenCalledWith(500, true);
    expect(screen.getByText(/37.09°N, 95.71°W/)).toBeInTheDocument();
  });

  it("accepts aliases and unaccented diacritics", async () => {
    const user = userEvent.setup();
    const aliasGuess = vi.fn();
    const first = render(<FlagGuess country={flagCountry} onGuess={aliasGuess} />);
    await user.type(screen.getByPlaceholderText("Type country name..."), "USA{enter}");
    expect(aliasGuess).toHaveBeenCalledWith(1000, true);

    first.unmount();
    const diacriticGuess = vi.fn();
    render(
      <FlagGuess
        country={{ name: "São Tomé and Príncipe", lat: 0.1864, lng: 6.6131 }}
        onGuess={diacriticGuess}
      />,
    );
    await user.type(screen.getByPlaceholderText("Type country name..."), "Sao Tome and Principe{enter}");
    expect(diacriticGuess).toHaveBeenCalledWith(1000, true);
  });

  it("reports incorrect answers and supports skipping", async () => {
    const user = userEvent.setup();
    const wrong = vi.fn();
    const first = render(<FlagGuess country={flagCountry} onGuess={wrong} />);
    await user.type(screen.getByPlaceholderText("Type country name..."), "Canada");
    await user.click(screen.getByRole("button", { name: "Submit Answer" }));
    expect(wrong).toHaveBeenCalledWith(0, false);
    expect(screen.getByText("Incorrect!")).toBeInTheDocument();

    first.unmount();
    const skipped = vi.fn();
    render(<FlagGuess country={flagCountry} onGuess={skipped} />);
    await user.click(screen.getByRole("button", { name: "Skip (0 points)" }));
    expect(skipped).toHaveBeenCalledWith(0, false);
    expect(screen.getByText("Skipped")).toBeInTheDocument();
  });

  it("accepts minor typos and supports 4-choices multiple choice mode", async () => {
    const user = userEvent.setup();
    const typoGuess = vi.fn();
    const first = render(
      <FlagGuess country={{ name: "Switzerland", lat: 46.8182, lng: 8.2275 }} onGuess={typoGuess} />,
    );
    await user.type(screen.getByPlaceholderText("Type country name..."), "Switerland{enter}");
    expect(typoGuess).toHaveBeenCalledWith(1000, true);

    first.unmount();
    const choiceGuess = vi.fn();
    render(<FlagGuess country={flagCountry} onGuess={choiceGuess} />);
    await user.click(screen.getByRole("button", { name: /4 Choices/ }));
    await user.click(screen.getByRole("button", { name: "United States" }));
    expect(choiceGuess).toHaveBeenCalledWith(750, true);
  });
});
