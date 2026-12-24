import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { countries as ALL_COUNTRIES, type Country } from "@/data/countries";
import { isFuzzyCountryMatch, normalizeCountryAnswer } from "@/lib/scoring";

interface FlagGuessProps {
  country: Country;
  onGuess: (points: number, isCorrect: boolean) => void;
  onSubmitDetail?: (meta: { answer: string; usedHint: boolean; mode: "type" | "choices" }) => void;
  learningMode?: boolean;
}

// Country name to flag emoji mapping (exported for reuse in Daily & Multiplayer)
export const getCountryFlag = (countryName: string): string => {
  const flagMap: Record<string, string> = {
    "United States": "🇺🇸", "Canada": "🇨🇦", "Mexico": "🇲🇽", "Guatemala": "🇬🇹",
    "Honduras": "🇭🇳", "Nicaragua": "🇳🇮", "El Salvador": "🇸🇻", "Costa Rica": "🇨🇷",
    "Panama": "🇵🇦", "Belize": "🇧🇿", "Cuba": "🇨🇺", "Jamaica": "🇯🇲",
    "Dominican Republic": "🇩🇴", "Haiti": "🇭🇹", "Puerto Rico": "🇵🇷",
    "Trinidad and Tobago": "🇹🇹", "Bahamas": "🇧🇸", "Barbados": "🇧🇧",
    "Brazil": "🇧🇷", "Argentina": "🇦🇷", "Chile": "🇨🇱", "Colombia": "🇨🇴",
    "Peru": "🇵🇪", "Venezuela": "🇻🇪", "Ecuador": "🇪🇨", "Bolivia": "🇧🇴",
    "Paraguay": "🇵🇾", "Uruguay": "🇺🇾", "Guyana": "🇬🇾", "Suriname": "🇸🇷",
    "French Guiana": "🇬🇫", "United Kingdom": "🇬🇧", "France": "🇫🇷",
    "Germany": "🇩🇪", "Italy": "🇮🇹", "Spain": "🇪🇸", "Portugal": "🇵🇹",
    "Netherlands": "🇳🇱", "Belgium": "🇧🇪", "Switzerland": "🇨🇭", "Austria": "🇦🇹",
    "Ireland": "🇮🇪", "Luxembourg": "🇱🇺", "Monaco": "🇲🇨", "Sweden": "🇸🇪",
    "Norway": "🇳🇴", "Finland": "🇫🇮", "Denmark": "🇩🇰", "Iceland": "🇮🇸",
    "Estonia": "🇪🇪", "Latvia": "🇱🇻", "Lithuania": "🇱🇹", "Poland": "🇵🇱",
    "Czech Republic": "🇨🇿", "Slovakia": "🇸🇰", "Hungary": "🇭🇺", "Romania": "🇷🇴",
    "Bulgaria": "🇧🇬", "Ukraine": "🇺🇦", "Belarus": "🇧🇾", "Moldova": "🇲🇩",
    "Russia": "🇷🇺", "Greece": "🇬🇷", "Albania": "🇦🇱", "North Macedonia": "🇲🇰",
    "Serbia": "🇷🇸", "Croatia": "🇭🇷", "Bosnia and Herzegovina": "🇧🇦",
    "Slovenia": "🇸🇮", "Montenegro": "🇲🇪", "Kosovo": "🇽🇰", "Cyprus": "🇨🇾",
    "Malta": "🇲🇹", "Turkey": "🇹🇷", "Iran": "🇮🇷", "Iraq": "🇮🇶",
    "Saudi Arabia": "🇸🇦", "Israel": "🇮🇱", "Jordan": "🇯🇴", "Lebanon": "🇱🇧",
    "Syria": "🇸🇾", "Yemen": "🇾🇪", "Oman": "🇴🇲", "United Arab Emirates": "🇦🇪",
    "Qatar": "🇶🇦", "Kuwait": "🇰🇼", "Bahrain": "🇧🇭", "Palestine": "🇵🇸",
    "Armenia": "🇦🇲", "Azerbaijan": "🇦🇿", "Georgia": "🇬🇪", "Afghanistan": "🇦🇫",
    "Kazakhstan": "🇰🇿", "Uzbekistan": "🇺🇿", "Turkmenistan": "🇹🇲",
    "Tajikistan": "🇹🇯", "Kyrgyzstan": "🇰🇬", "China": "🇨🇳", "Japan": "🇯🇵",
    "South Korea": "🇰🇷", "North Korea": "🇰🇵", "Mongolia": "🇲🇳", "Taiwan": "🇹🇼",
    "Hong Kong": "🇭🇰", "Macau": "🇲🇴", "India": "🇮🇳", "Pakistan": "🇵🇰",
    "Bangladesh": "🇧🇩", "Nepal": "🇳🇵", "Sri Lanka": "🇱🇰", "Bhutan": "🇧🇹",
    "Maldives": "🇲🇻", "Indonesia": "🇮🇩", "Thailand": "🇹🇭", "Vietnam": "🇻🇳",
    "Philippines": "🇵🇭", "Malaysia": "🇲🇾", "Singapore": "🇸🇬", "Myanmar": "🇲🇲",
    "Cambodia": "🇰🇭", "Laos": "🇱🇦", "Brunei": "🇧🇳", "East Timor": "🇹🇱",
    "Australia": "🇦🇺", "New Zealand": "🇳🇿", "Papua New Guinea": "🇵🇬",
    "Fiji": "🇫🇯", "Solomon Islands": "🇸🇧", "Vanuatu": "🇻🇺", "Samoa": "🇼🇸",
    "Tonga": "🇹🇴", "Palau": "🇵🇼", "Micronesia": "🇫🇲", "Egypt": "🇪🇬",
    "Morocco": "🇲🇦", "Algeria": "🇩🇿", "Tunisia": "🇹🇳", "Libya": "🇱🇾",
    "Sudan": "🇸🇩", "South Sudan": "🇸🇸", "Mauritania": "🇲🇷",
    "Western Sahara": "🇪🇭", "Nigeria": "🇳🇬", "Ghana": "🇬🇭", "Senegal": "🇸🇳",
    "Cameroon": "🇨🇲", "Ivory Coast": "🇨🇮", "Mali": "🇲🇱", "Burkina Faso": "🇧🇫",
    "Niger": "🇳🇪", "Guinea": "🇬🇳", "Benin": "🇧🇯", "Togo": "🇹🇬",
    "Sierra Leone": "🇸🇱", "Liberia": "🇱🇷", "The Gambia": "🇬🇲",
    "Guinea-Bissau": "🇬🇼", "Cape Verde": "🇨🇻", "Kenya": "🇰🇪", "Ethiopia": "🇪🇹",
    "Tanzania": "🇹🇿", "Uganda": "🇺🇬", "Somalia": "🇸🇴", "Eritrea": "🇪🇷",
    "Djibouti": "🇩🇯", "Rwanda": "🇷🇼", "Burundi": "🇧🇮", "Seychelles": "🇸🇨",
    "Mauritius": "🇲🇺", "Comoros": "🇰🇲",
    "Democratic Republic of the Congo": "🇨🇩", "Republic of the Congo": "🇨🇬",
    "Central African Republic": "🇨🇫", "Chad": "🇹🇩", "Gabon": "🇬🇦",
    "Equatorial Guinea": "🇬🇶", "São Tomé and Príncipe": "🇸🇹",
    "South Africa": "🇿🇦", "Zimbabwe": "🇿🇼", "Mozambique": "🇲🇿", "Angola": "🇦🇴",
    "Madagascar": "🇲🇬", "Zambia": "🇿🇲", "Namibia": "🇳🇦", "Botswana": "🇧🇼",
    "Malawi": "🇲🇼", "Lesotho": "🇱🇸", "Eswatini": "🇸🇿", "Greenland": "🇬🇱",
    "Liechtenstein": "🇱🇮", "San Marino": "🇸🇲", "Vatican City": "🇻🇦",
    "Andorra": "🇦🇩", "Saint Lucia": "🇱🇨", "Saint Vincent and the Grenadines": "🇻🇨",
    "Grenada": "🇬🇩", "Antigua and Barbuda": "🇦🇬", "Dominica": "🇩🇲",
    "Saint Kitts and Nevis": "🇰🇳", "Marshall Islands": "🇲🇭", "Kiribati": "🇰🇮",
    "Tuvalu": "🇹🇻", "Nauru": "🇳🇷", "Timor-Leste": "🇹🇱",
  };
  return flagMap[countryName] || "🏴";
};

function buildMultipleChoices(targetName: string): string[] {
  let seed = 0;
  for (let i = 0; i < targetName.length; i++) {
    seed = (seed * 31 + targetName.charCodeAt(i)) >>> 0;
  }
  const others = ALL_COUNTRIES.map((c) => c.name).filter((n) => n !== targetName);
  const picks: string[] = [targetName];
  let cursor = seed;
  while (picks.length < 4 && others.length > 0) {
    cursor = (cursor * 1664525 + 1013904223) >>> 0;
    const idx = cursor % others.length;
    picks.push(others.splice(idx, 1)[0]);
  }
  // Deterministic shuffle
  for (let i = picks.length - 1; i > 0; i--) {
    cursor = (cursor * 1664525 + 1013904223) >>> 0;
    const j = cursor % (i + 1);
    [picks[i], picks[j]] = [picks[j], picks[i]];
  }
  return picks;
}

export const FlagGuess = ({ country, onGuess, onSubmitDetail, learningMode = false }: FlagGuessProps) => {
  const [inputMode, setInputMode] = useState<"type" | "choices">("type");
  const [guess, setGuess] = useState("");
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [showHint, setShowHint] = useState(false);
  const [hasGuessed, setHasGuessed] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [wasSkipped, setWasSkipped] = useState(false);
  const [earnedPoints, setEarnedPoints] = useState(0);

  const flag = getCountryFlag(country.name);
  const multipleChoices = useMemo(() => buildMultipleChoices(country.name), [country.name]);

  const suggestions = useMemo(() => {
    const query = normalizeCountryAnswer(guess);
    if (query.length < 2 || hasGuessed) return [];
    const startsWith: string[] = [];
    const contains: string[] = [];
    for (const item of ALL_COUNTRIES) {
      const norm = normalizeCountryAnswer(item.name);
      if (norm === query) return [];
      if (norm.startsWith(query)) startsWith.push(item.name);
      else if (norm.includes(query)) contains.push(item.name);
    }
    return [...startsWith, ...contains].slice(0, 5);
  }, [guess, hasGuessed]);

  const handleSkip = () => {
    if (hasGuessed) return;
    setIsCorrect(false);
    setWasSkipped(true);
    setEarnedPoints(0);
    setHasGuessed(true);
    onSubmitDetail?.({ answer: "", usedHint: showHint, mode: inputMode });
    onGuess(0, false); // 0 points for skipping
  };

  const finalizeAnswer = (submittedText: string, mode: "type" | "choices") => {
    if (!submittedText.trim() || hasGuessed) return;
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
    onSubmitDetail?.({ answer: submittedText, usedHint: showHint, mode });
    onGuess(points, correct);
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

  const getHint = (): string => {
    const name = country.name;
    const words = name.split(" ");
    if (words.length > 1) {
      return `${words[0][0]}${".".repeat(words[0].length - 1)} (${words.length} words)`;
    }
    return `${name[0]}${".".repeat(name.length - 1)} (${name.length} letters)`;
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
                        disabled={hasGuessed}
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
                        disabled={showHint || hasGuessed}
                        className="h-14 w-full text-sm md:text-base"
                      >
                        <span className="hidden sm:inline">💡 Show Hint {!learningMode && "(-50% points)"}</span>
                        <span className="inline sm:hidden">💡 Hint {!learningMode && "(-50%)"}</span>
                      </Button>
                      <Button
                        onClick={handleSubmit}
                        disabled={!guess.trim() || hasGuessed}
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
                  disabled={hasGuessed}
                  className="w-full text-muted-foreground hover:text-foreground"
                >
                  Skip (0 points)
                </Button>

                {showHint && (
                  <div className="rounded-lg border border-primary/30 bg-primary/10 p-3">
                    <p className="text-sm font-medium">Hint: {getHint()}</p>
                  </div>
                )}
              </div>
            )}

            {hasGuessed && (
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
