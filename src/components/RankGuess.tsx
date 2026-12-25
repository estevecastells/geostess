import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Trophy, Medal, Award } from "lucide-react";
import { PopulationData, formatPopulation } from "@/data/population";
import type { RankPrompt } from "@/lib/multiplayer";

type RankGuessProps =
  | {
      country: PopulationData;
      prompt?: never;
      onGuess: (score: number) => void;
      onSubmitValue?: (rank: number) => void;
      learningMode?: boolean;
      disabled?: boolean;
    }
  | {
      country?: undefined;
      prompt: RankPrompt;
      onGuess?: (score: number) => void;
      onSubmitValue: (rank: number) => void;
      learningMode?: boolean;
      disabled?: boolean;
    };

export const RankGuess = ({
  country,
  prompt,
  onGuess,
  onSubmitValue,
  learningMode = false,
  disabled = false,
}: RankGuessProps) => {
  const [guess, setGuess] = useState<string>("");
  const [submitted, setSubmitted] = useState(false);
  const [submittedRank, setSubmittedRank] = useState<number | null>(null);
  const [score, setScore] = useState<number | null>(null);

  const display = prompt ?? country;
  const parsedRank = parseInt(guess, 10);
  const isValidRank = Number.isInteger(parsedRank) && parsedRank >= 1 && parsedRank <= 234;

  const handleSubmit = () => {
    if (submitted || disabled || !isValidRank) return;
    onSubmitValue?.(parsedRank);
    if (!country) return;

    const actualRank = country.worldRank;
    const difference = Math.abs(actualRank - parsedRank);
    
    // Score from 0-1000, higher is better
    // Perfect guess = 1000, off by 1 = ~950, off by 10 = ~500, etc.
    let calculatedScore = Math.max(0, 1000 - (difference * 50));
    calculatedScore = Math.round(calculatedScore);
    
    setSubmittedRank(parsedRank);
    setScore(calculatedScore);
    setSubmitted(true);
    onGuess?.(calculatedScore);
  };

  const getRankIcon = (rank: number) => {
    if (rank === 1) return <Trophy className="w-16 h-16 text-yellow-500 animate-bounce" />;
    if (rank <= 3) return <Medal className="w-16 h-16 text-orange-500 animate-bounce" />;
    if (rank <= 10) return <Award className="w-16 h-16 text-blue-500 animate-bounce" />;
    return <Trophy className="w-16 h-16 text-primary animate-pulse" />;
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
          <div className="text-center space-y-3 md:space-y-4">
            <div className="flex justify-center">
              <div className="bg-gradient-to-br from-primary/20 to-secondary/20 rounded-full p-3 md:p-4 border-4 border-primary/30">
                <Trophy className="w-8 h-8 md:w-12 md:h-12 text-primary" />
              </div>
            </div>
            <h2 className="text-2xl md:text-4xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
              {display.country}
            </h2>
            <p className="text-muted-foreground text-base md:text-lg">
              Guess its population rank in the world
            </p>
          </div>

          {/* Population Display */}
          <div className="bg-gradient-to-r from-primary/10 to-secondary/10 rounded-lg p-4 md:p-6 border border-primary/20">
            <p className="text-center text-xs md:text-sm text-muted-foreground mb-2">Population 2024</p>
            <p className="text-center text-2xl md:text-3xl font-bold text-primary">
              {display.population2024.toLocaleString()}
            </p>
            <p className="text-center text-base md:text-lg text-muted-foreground mt-1">
              ({formatPopulation(display.population2024)})
            </p>
          </div>

          {!submitted ? (
            <>
              {/* Input Section */}
              <div className="space-y-3 md:space-y-4">
                <label htmlFor="rank-guess" className="block text-sm font-medium text-center">
                  What is its world rank by population?
                </label>
                <div className="flex items-center justify-center gap-2 md:gap-3">
                  <span className="text-2xl md:text-3xl font-bold text-muted-foreground">#</span>
                  <Input
                    id="rank-guess"
                    type="number"
                    inputMode="numeric"
                    autoFocus
                    disabled={disabled}
                    min="1"
                    max="234"
                    value={guess}
                    onChange={(e) => setGuess(e.target.value)}
                    placeholder="1-234"
                    className="text-center text-2xl md:text-3xl font-bold h-12 md:h-16 w-32 md:w-48"
                    onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
                  />
                </div>
                <p className={`text-xs text-center ${guess && !isValidRank ? "font-semibold text-destructive" : "text-muted-foreground"}`}>
                  {guess && !isValidRank ? "Enter a rank between 1 and 234" : "1 = highest population, 234 = lowest population"}
                </p>
              </div>

              <Button
                onClick={handleSubmit}
                disabled={!isValidRank || disabled}
                className="w-full h-12 md:h-14 text-base md:text-lg font-semibold bg-gradient-to-r from-primary to-secondary hover:opacity-90"
              >
                Submit Guess
              </Button>
            </>
          ) : country ? (
            <>
              {/* Results */}
              <div className="space-y-3 md:space-y-4 animate-fade-in">
                <div className="flex justify-center mb-2 md:mb-4">
                  {getRankIcon(country.worldRank)}
                </div>

                <div className="bg-gradient-to-r from-primary/20 to-secondary/20 rounded-lg p-4 md:p-6 text-center border-2 border-primary/30">
                  <p className="text-xs md:text-sm text-muted-foreground mb-2">Actual World Rank</p>
                  <p className="text-4xl md:text-6xl font-bold text-primary">
                    #{country.worldRank}
                  </p>
                </div>

                <div className="bg-gradient-to-r from-secondary/20 to-accent/20 rounded-lg p-4 md:p-6 text-center border-2 border-secondary/30">
                  <p className="text-xs md:text-sm text-muted-foreground mb-2">Your Guess</p>
                  <p className="text-3xl md:text-5xl font-bold text-foreground">
                    #{submittedRank ?? guess}
                  </p>
                  <p className="text-xs md:text-sm text-muted-foreground mt-2">
                    Off by {Math.abs(country.worldRank - (submittedRank ?? 0))} {Math.abs(country.worldRank - (submittedRank ?? 0)) === 1 ? 'position' : 'positions'}
                  </p>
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
                    <p className="text-xs md:text-sm text-muted-foreground">World %</p>
                    <p className="text-lg md:text-xl font-bold text-foreground">
                      {(country.worldPercentage * 100).toFixed(2)}%
                    </p>
                  </div>
                  <div className="bg-muted/50 rounded p-2 md:p-3 text-center">
                    <p className="text-xs md:text-sm text-muted-foreground">Growth Rate</p>
                    <p className="text-lg md:text-xl font-bold text-foreground">
                      {country.growthRate > 0 ? '+' : ''}{(country.growthRate * 100).toFixed(2)}%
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
