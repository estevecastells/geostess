import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Users, TrendingUp, Globe } from "lucide-react";
import { PopulationData, formatPopulation } from "@/data/population";

interface PopulationGuessProps {
  country: PopulationData;
  onGuess: (guess: number) => void;
}

export const PopulationGuess = ({ country, onGuess }: PopulationGuessProps) => {
  const [guess, setGuess] = useState<string>("");
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState<number | null>(null);

  const handleSubmit = () => {
    const guessNum = parseInt(guess.replace(/,/g, ""));
    if (isNaN(guessNum) || guessNum <= 0) return;

    const actualPop = country.population2024;
    const difference = Math.abs(actualPop - guessNum);
    const percentageOff = (difference / actualPop) * 100;
    
    // Score from 0-1000, higher is better
    let calculatedScore = Math.max(0, 1000 - (percentageOff * 10));
    calculatedScore = Math.round(calculatedScore);
    
    setScore(calculatedScore);
    setSubmitted(true);
    onGuess(calculatedScore);
  };

  const formatNumber = (val: string) => {
    const num = val.replace(/,/g, "");
    if (num === "") return "";
    return parseInt(num).toLocaleString();
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary via-secondary to-accent p-4">
      <Card className="w-full max-w-2xl p-8 shadow-[var(--shadow-game)]">
        <div className="space-y-6">
          {/* Header */}
          <div className="text-center space-y-3">
            <div className="flex items-center justify-center gap-3">
              <Globe className="w-12 h-12 text-primary animate-pulse" />
              <h2 className="text-4xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                {country.country}
              </h2>
            </div>
            <p className="text-muted-foreground text-lg">
              Guess the population in 2024
            </p>
          </div>

          {/* Stats Display */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-gradient-to-br from-primary/10 to-secondary/10 rounded-lg p-4 border border-primary/20">
              <div className="flex items-center gap-2 mb-2">
                <Users className="w-5 h-5 text-primary" />
                <span className="text-sm font-medium text-muted-foreground">Area</span>
              </div>
              <p className="text-2xl font-bold text-foreground">{country.area}</p>
            </div>
            <div className="bg-gradient-to-br from-secondary/10 to-accent/10 rounded-lg p-4 border border-secondary/20">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="w-5 h-5 text-secondary" />
                <span className="text-sm font-medium text-muted-foreground">Density</span>
              </div>
              <p className="text-2xl font-bold text-foreground">{country.density}/km²</p>
            </div>
          </div>

          {!submitted ? (
            <>
              {/* Input Section */}
              <div className="space-y-4">
                <label htmlFor="population-guess" className="block text-sm font-medium text-center">
                  Enter your guess
                </label>
                <Input
                  id="population-guess"
                  type="text"
                  value={guess}
                  onChange={(e) => {
                    const formatted = formatNumber(e.target.value);
                    setGuess(formatted);
                  }}
                  placeholder="e.g., 50,000,000"
                  className="text-center text-3xl font-bold h-16"
                  onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
                />
                <p className="text-xs text-muted-foreground text-center">
                  Enter the population as a number
                </p>
              </div>

              <Button
                onClick={handleSubmit}
                disabled={!guess}
                className="w-full h-14 text-lg font-semibold bg-gradient-to-r from-primary to-secondary hover:opacity-90"
              >
                Submit Guess
              </Button>
            </>
          ) : (
            <>
              {/* Results */}
              <div className="space-y-4 animate-fade-in">
                <div className="bg-gradient-to-r from-primary/20 to-secondary/20 rounded-lg p-6 text-center border-2 border-primary/30">
                  <p className="text-sm text-muted-foreground mb-2">Actual Population</p>
                  <p className="text-4xl font-bold text-primary">
                    {country.population2024.toLocaleString()}
                  </p>
                  <p className="text-lg text-muted-foreground mt-2">
                    ({formatPopulation(country.population2024)})
                  </p>
                </div>

                <div className="bg-gradient-to-r from-secondary/20 to-accent/20 rounded-lg p-6 text-center border-2 border-secondary/30">
                  <p className="text-sm text-muted-foreground mb-2">Your Guess</p>
                  <p className="text-3xl font-bold text-foreground">
                    {parseInt(guess.replace(/,/g, "")).toLocaleString()}
                  </p>
                </div>

                <div className="bg-gradient-to-r from-accent/20 to-primary/20 rounded-lg p-6 text-center border-2 border-accent/30">
                  <p className="text-sm text-muted-foreground mb-2">Score</p>
                  <p className="text-5xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                    {score}
                  </p>
                  <p className="text-sm text-muted-foreground mt-2">out of 1000</p>
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="bg-muted/50 rounded p-3 text-center">
                    <p className="text-muted-foreground">World Rank</p>
                    <p className="text-xl font-bold text-foreground">#{country.worldRank}</p>
                  </div>
                  <div className="bg-muted/50 rounded p-3 text-center">
                    <p className="text-muted-foreground">World %</p>
                    <p className="text-xl font-bold text-foreground">
                      {(country.worldPercentage * 100).toFixed(2)}%
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </Card>
    </div>
  );
};
