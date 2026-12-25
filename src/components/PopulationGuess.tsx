import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Users, TrendingUp, Globe } from "lucide-react";
import { PopulationData, formatPopulation } from "@/data/population";
import type { PopulationPrompt } from "@/lib/multiplayer";

type PopulationGuessProps =
  | {
      country: PopulationData;
      prompt?: never;
      onGuess: (guess: number) => void;
      onSubmitValue?: (value: number) => void;
      learningMode?: boolean;
      disabled?: boolean;
    }
  | {
      country?: undefined;
      prompt: PopulationPrompt;
      onGuess?: (guess: number) => void;
      onSubmitValue: (value: number) => void;
      learningMode?: boolean;
      disabled?: boolean;
    };

export const PopulationGuess = ({
  country,
  prompt,
  onGuess,
  onSubmitValue,
  learningMode = false,
  disabled = false,
}: PopulationGuessProps) => {
  const [guess, setGuess] = useState<string>("");
  const [submitted, setSubmitted] = useState(false);
  const [submittedValue, setSubmittedValue] = useState<number | null>(null);
  const [score, setScore] = useState<number | null>(null);

  const display = prompt ?? country;
  const parsedGuess = parseInt(guess.replace(/\D/g, ""), 10);
  const isValidGuess = Number.isFinite(parsedGuess) && parsedGuess > 0;

  const handleSubmit = () => {
    if (submitted || disabled || !isValidGuess) return;
    onSubmitValue?.(parsedGuess);
    if (!country) return;

    const actualPop = country.population2024;
    const difference = Math.abs(actualPop - parsedGuess);
    const percentageOff = (difference / actualPop) * 100;
    
    // Score from 0-1000, higher is better
    let calculatedScore = Math.max(0, 1000 - (percentageOff * 10));
    calculatedScore = Math.round(calculatedScore);
    
    setSubmittedValue(parsedGuess);
    setScore(calculatedScore);
    setSubmitted(true);
    onGuess?.(calculatedScore);
  };

  const formatNumber = (val: string) => {
    const digits = val.replace(/\D/g, "");
    if (digits === "") return "";
    return parseInt(digits, 10).toLocaleString();
  };

  return (
    <div className="flex min-h-[100dvh] items-center justify-center overflow-y-auto bg-gradient-to-br from-primary via-secondary to-accent px-3 pb-36 pt-24 sm:p-4 sm:py-24">
      <Card className="my-auto w-full max-w-2xl p-4 shadow-[var(--shadow-game)] sm:p-6 md:p-8">
        <div className="space-y-4 md:space-y-6">
          {learningMode && (
            <div className="bg-accent/20 border border-accent rounded-lg p-3 text-center">
              <p className="text-sm font-medium text-foreground">
                🎓 Learning Mode - Take your time and learn!
              </p>
            </div>
          )}

          {/* Header */}
          <div className="text-center space-y-2 md:space-y-3">
            <div className="flex items-center justify-center gap-2 md:gap-3">
              <Globe className="w-8 h-8 md:w-12 md:h-12 text-primary animate-pulse" />
              <h2 className="text-2xl md:text-4xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                {display.country}
              </h2>
            </div>
            <p className="text-muted-foreground text-base md:text-lg">
              Guess the population in 2024
            </p>
          </div>

          {/* Stats Display */}
          <div className="grid grid-cols-2 gap-3 md:gap-4">
            <div className="bg-gradient-to-br from-primary/10 to-secondary/10 rounded-lg p-3 md:p-4 border border-primary/20">
              <div className="flex items-center gap-2 mb-1 md:mb-2">
                <Users className="w-4 h-4 md:w-5 md:h-5 text-primary" />
                <span className="text-xs md:text-sm font-medium text-muted-foreground">Area</span>
              </div>
              <p className="text-lg md:text-2xl font-bold text-foreground">{display.area}</p>
            </div>
            <div className="bg-gradient-to-br from-secondary/10 to-accent/10 rounded-lg p-3 md:p-4 border border-secondary/20">
              <div className="flex items-center gap-2 mb-1 md:mb-2">
                <TrendingUp className="w-4 h-4 md:w-5 md:h-5 text-secondary" />
                <span className="text-xs md:text-sm font-medium text-muted-foreground">Density</span>
              </div>
              <p className="text-lg md:text-2xl font-bold text-foreground">{display.density}/km²</p>
            </div>
          </div>

          {!submitted ? (
            <>
              {/* Input Section */}
              <div className="space-y-3 md:space-y-4">
                <label htmlFor="population-guess" className="block text-sm font-medium text-center">
                  Enter your guess
                </label>
                <Input
                  id="population-guess"
                  type="text"
                  inputMode="numeric"
                  autoFocus
                  disabled={disabled}
                  value={guess}
                  onChange={(e) => {
                    const formatted = formatNumber(e.target.value);
                    setGuess(formatted);
                  }}
                  placeholder="e.g., 50,000,000"
                  className="text-center text-2xl md:text-3xl font-bold h-12 md:h-16"
                  onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
                />
                <p className="text-xs text-muted-foreground text-center">
                  Enter the population as a number
                </p>
              </div>

              <Button
                onClick={handleSubmit}
                disabled={!isValidGuess || disabled}
                className="w-full h-12 md:h-14 text-base md:text-lg font-semibold bg-gradient-to-r from-primary to-secondary hover:opacity-90"
              >
                Submit Guess
              </Button>
            </>
          ) : country ? (
            <>
              {/* Results */}
              <div className="space-y-3 md:space-y-4 animate-fade-in">
                <div className="bg-gradient-to-r from-primary/20 to-secondary/20 rounded-lg p-4 md:p-6 text-center border-2 border-primary/30">
                  <p className="text-xs md:text-sm text-muted-foreground mb-2">Actual Population</p>
                  <p className="text-2xl md:text-4xl font-bold text-primary">
                    {country.population2024.toLocaleString()}
                  </p>
                  <p className="text-sm md:text-lg text-muted-foreground mt-1 md:mt-2">
                    ({formatPopulation(country.population2024)})
                  </p>
                </div>

                <div className="bg-gradient-to-r from-secondary/20 to-accent/20 rounded-lg p-4 md:p-6 text-center border-2 border-secondary/30">
                  <p className="text-xs md:text-sm text-muted-foreground mb-2">Your Guess</p>
                  <p className="text-xl md:text-3xl font-bold text-foreground">
                    {(submittedValue ?? 0).toLocaleString()}
                  </p>
                  {submittedValue !== null && (
                    <p className="text-xs md:text-sm text-muted-foreground mt-1">
                      {submittedValue === country.population2024
                        ? "Exact match!"
                        : `${((Math.abs(country.population2024 - submittedValue) / country.population2024) * 100).toFixed(1)}% off`}
                    </p>
                  )}
                </div>

                <div className="bg-gradient-to-r from-accent/20 to-primary/20 rounded-lg p-4 md:p-6 text-center border-2 border-accent/30">
                  <p className="text-xs md:text-sm text-muted-foreground mb-2">Score</p>
                  <p className="text-3xl md:text-5xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                    {score}
                  </p>
                  <p className="text-xs md:text-sm text-muted-foreground mt-1 md:mt-2">out of 1000</p>
                </div>

                <div className="grid grid-cols-2 gap-2 md:gap-3 text-sm">
                  <div className="bg-muted/50 rounded p-2 md:p-3 text-center">
                    <p className="text-xs md:text-sm text-muted-foreground">World Rank</p>
                    <p className="text-lg md:text-xl font-bold text-foreground">#{country.worldRank}</p>
                  </div>
                  <div className="bg-muted/50 rounded p-2 md:p-3 text-center">
                    <p className="text-xs md:text-sm text-muted-foreground">World %</p>
                    <p className="text-lg md:text-xl font-bold text-foreground">
                      {(country.worldPercentage * 100).toFixed(2)}%
                    </p>
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </div>
      </Card>
    </div>
  );
};
