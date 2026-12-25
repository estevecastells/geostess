import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { countries as ALL_COUNTRIES, type Country } from "@/data/countries";
import { buildFlagChoices, buildFlagHint, getCountryFlag } from "@/data/flags";
import type { FlagPrompt } from "@/lib/multiplayer";
import { isFuzzyCountryMatch, normalizeCountryAnswer } from "@/lib/scoring";

type FlagGuessProps =
  | {
      country: Country;
      prompt?: never;
      onGuess: (points: number, isCorrect: boolean) => void;
      onSubmitDetail?: (meta: { answer: string; usedHint: boolean; mode: "type" | "choices" }) => void;
      learningMode?: boolean;
      disabled?: boolean;
    }
  | {
      country?: undefined;
      prompt: FlagPrompt;
      onGuess?: (points: number, isCorrect: boolean) => void;
      onSubmitDetail: (meta: { answer: string; usedHint: boolean; mode: "type" | "choices" }) => void;
      learningMode?: boolean;
      disabled?: boolean;
    };

export const FlagGuess = ({
  country,
  prompt,
  onGuess,
  onSubmitDetail,
  learningMode = false,
  disabled = false,
}: FlagGuessProps) => {
  const [inputMode, setInputMode] = useState<"type" | "choices">("type");
  const [guess, setGuess] = useState("");
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [showHint, setShowHint] = useState(false);
  const [hasGuessed, setHasGuessed] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [wasSkipped, setWasSkipped] = useState(false);
  const [earnedPoints, setEarnedPoints] = useState(0);

  const flag = prompt ? prompt.flag : getCountryFlag(country.name);
  const multipleChoices = useMemo(
    () => (prompt ? prompt.choices : buildFlagChoices(country.name)),
    [country, prompt],
  );
  const hintText = prompt ? prompt.hint : buildFlagHint(country.name);

  const suggestions = useMemo(() => {
    const query = normalizeCountryAnswer(guess);
    if (query.length < 2 || hasGuessed || disabled) return [];
    const startsWith: string[] = [];
    const contains: string[] = [];
    for (const item of ALL_COUNTRIES) {
      const norm = normalizeCountryAnswer(item.name);
      if (norm === query) return [];
      if (norm.startsWith(query)) startsWith.push(item.name);
      else if (norm.includes(query)) contains.push(item.name);
    }
    return [...startsWith, ...contains].slice(0, 5);
  }, [disabled, guess, hasGuessed]);

  const handleSkip = () => {
    if (hasGuessed || disabled) return;
    onSubmitDetail?.({ answer: "", usedHint: showHint, mode: inputMode });
    if (!country) return;
    setIsCorrect(false);
    setWasSkipped(true);
    setEarnedPoints(0);
    setHasGuessed(true);
    onGuess?.(0, false); // 0 points for skipping
  };

  const finalizeAnswer = (submittedText: string, mode: "type" | "choices") => {
    if (!submittedText.trim() || hasGuessed || disabled) return;
    onSubmitDetail?.({ answer: submittedText, usedHint: showHint, mode });
    if (!country) return;

    const correct = isFuzzyCountryMatch(submittedText, country.name);
    setIsCorrect(correct);
    setWasSkipped(false);
    setHasGuessed(true);

    let points = 0;
    if (correct) {
      if (learningMode) {
        points = 500;
      } else if (mode === "choices") {
        points = showHint ? 400 : 750;
      } else {
        points = showHint ? 500 : 1000;
      }
    }

    setEarnedPoints(points);
    onGuess?.(points, correct);
  };

  const handleSubmit = () => finalizeAnswer(guess, "type");

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (suggestions.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveSuggestion((prev) => (prev + 1) % suggestions.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveSuggestion((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
        return;
      }
      if ((e.key === "Enter" || e.key === "Tab") && activeSuggestion >= 0) {
        e.preventDefault();
        const picked = suggestions[activeSuggestion];
        setGuess(picked);
        setActiveSuggestion(-1);
        if (e.key === "Enter") finalizeAnswer(picked, "type");
        return;
      }
    }
    if (e.key === "Enter") {
      handleSubmit();
    }
  };

  return (
    <div className="flex min-h-[100dvh] items-center justify-center overflow-y-auto bg-gradient-to-br from-primary via-secondary to-accent px-3 pb-36 pt-24 sm:p-4 sm:py-24">
      <Card className="my-auto w-full max-w-2xl p-4 shadow-[var(--shadow-game)] sm:p-6 md:p-8">
        <div className="space-y-4 sm:space-y-6">
          {learningMode && (
            <div className="rounded-lg border border-accent bg-accent/20 p-3 text-center">
              <p className="text-sm font-medium text-foreground">
                🎓 Learning Mode - Take your time!
              </p>
            </div>
          )}

          <div className="space-y-3 text-center sm:space-y-4">
            <h2 className="text-2xl font-bold">Which country&apos;s flag is this?</h2>

            <div className="rounded-lg bg-muted/30 py-4 sm:py-8">
              <div className="select-none text-[88px] leading-none sm:text-[120px]">
                {flag}
              </div>
            </div>

            {!hasGuessed && (
              <div className="space-y-4">
                <div className="inline-flex rounded-full border bg-muted/50 p-1 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setInputMode("type")}
                    className={`rounded-full px-3 py-1 transition-colors ${inputMode === "type" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
                  >
                    Type name (1,000 pts)
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputMode("choices")}
                    className={`rounded-full px-3 py-1 transition-colors ${inputMode === "choices" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
                  >
                    4 Choices (750 pts)
                  </button>
                </div>

                {inputMode === "type" ? (
                  <>
                    <div className="relative">
                      <Input
                        type="text"
                        aria-label="Country name"
                        value={guess}
                        onChange={(e) => {
                          setGuess(e.target.value);
                          setActiveSuggestion(-1);
                        }}
                        onKeyDown={handleKeyDown}
                        placeholder="Type country name..."
                        className="h-14 text-center text-lg"
                        autoComplete="off"
                        autoFocus
                        disabled={hasGuessed || disabled}
                      />
                      {suggestions.length > 0 && (
                        <ul
                          role="listbox"
                          aria-label="Country suggestions"
                          className="absolute left-0 right-0 top-full z-30 mt-1 overflow-hidden rounded-xl border bg-card shadow-xl"
                        >
                          {suggestions.map((name, idx) => (
                            <li key={name}>
                              <button
                                type="button"
                                role="option"
                                aria-selected={idx === activeSuggestion}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                  setGuess(name);
                                  setActiveSuggestion(-1);
                                }}
                                className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-sm font-semibold transition-colors ${
                                  idx === activeSuggestion ? "bg-primary/15 text-primary" : "hover:bg-muted/70"
                                }`}
                              >
                                <span>{name}</span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <Button
                        variant="outline"
                        onClick={() => setShowHint(true)}
                        disabled={showHint || hasGuessed || disabled}
                        className="h-14 w-full text-sm md:text-base"
                      >
                        <span className="hidden sm:inline">💡 Show Hint {!learningMode && "(-50% points)"}</span>
                        <span className="inline sm:hidden">💡 Hint {!learningMode && "(-50%)"}</span>
                      </Button>
                      <Button
                        onClick={handleSubmit}
                        disabled={!guess.trim() || hasGuessed || disabled}
                        className="h-14 w-full bg-gradient-to-r from-primary to-secondary"
                      >
                        Submit Answer
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {multipleChoices.map((option) => (
                      <Button
                        key={option}
                        type="button"
                        variant="outline"
                        disabled={hasGuessed || disabled}
                        onClick={() => finalizeAnswer(option, "choices")}
                        className="h-14 justify-center text-base font-bold hover:border-primary hover:bg-primary/10"
                      >
                        {option}
                      </Button>
                    ))}
                  </div>
                )}

                <Button
                  variant="ghost"
                  onClick={handleSkip}
                  disabled={hasGuessed || disabled}
                  className="w-full text-muted-foreground hover:text-foreground"
                >
                  Skip (0 points)
                </Button>

                {showHint && (
                  <div className="rounded-lg border border-primary/30 bg-primary/10 p-3">
                    <p className="text-sm font-medium">Hint: {hintText}</p>
                  </div>
                )}
              </div>
            )}

            {hasGuessed && country && (
              <div className="space-y-4">
                <div className={`text-6xl ${isCorrect ? "text-green-500" : "text-red-500"}`}>
                  {isCorrect ? "✓" : (wasSkipped ? "⏭️" : "✗")}
                </div>
                <div className="space-y-2">
                  <p className={`text-2xl font-bold ${isCorrect ? "text-green-500" : wasSkipped ? "text-orange-500" : "text-red-500"}`}>
                    {isCorrect ? "Correct!" : wasSkipped ? "Skipped" : "Incorrect!"}
                  </p>
                  <p className="inline-flex rounded-full bg-primary/10 px-3 py-1 text-sm font-bold tabular-nums text-primary">
                    +{earnedPoints.toLocaleString()} pts
                  </p>
                  {!isCorrect && (
                    <p className="text-lg">
                      The correct answer was: <span className="font-bold text-primary">{country.name}</span>
                    </p>
                  )}
                  {learningMode && (
                    <div className="mt-4 rounded-lg bg-muted/50 p-4 text-left">
                      <p className="text-sm text-muted-foreground">
                        <strong>Location:</strong> {Math.abs(country.lat).toFixed(2)}°{country.lat >= 0 ? "N" : "S"}, {Math.abs(country.lng).toFixed(2)}°{country.lng >= 0 ? "E" : "W"}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
};
