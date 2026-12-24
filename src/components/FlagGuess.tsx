import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Country } from "@/data/countries";
import { isCountryMatch } from "@/lib/scoring";

interface FlagGuessProps {
  country: Country;
  onGuess: (points: number, isCorrect: boolean) => void;
  learningMode?: boolean;
}

// Country name to flag emoji mapping
const getCountryFlag = (countryName: string): string => {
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

export const FlagGuess = ({ country, onGuess, learningMode = false }: FlagGuessProps) => {
  const [guess, setGuess] = useState("");
  const [showHint, setShowHint] = useState(false);
  const [hasGuessed, setHasGuessed] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [wasSkipped, setWasSkipped] = useState(false);
  const [earnedPoints, setEarnedPoints] = useState(0);

  const flag = getCountryFlag(country.name);

  const handleSkip = () => {
    if (hasGuessed) return;
    setIsCorrect(false);
    setWasSkipped(true);
    setEarnedPoints(0);
    setHasGuessed(true);
    onGuess(0, false); // 0 points for skipping
  };

  const handleSubmit = () => {
    if (!guess.trim() || hasGuessed) return;

    const correct = isCountryMatch(guess, country.name);
    
    setIsCorrect(correct);
    setWasSkipped(false);
    setHasGuessed(true);

    // Calculate points based on accuracy and hints used
    let points = 0;
    if (correct) {
      if (learningMode) {
        points = 500; // Fixed points in learning mode
      } else {
        points = showHint ? 500 : 1000; // Half points if hint was used
      }
    }

    setEarnedPoints(points);
    onGuess(points, correct);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSubmit();
    }
  };

  const getHint = (): string => {
    const name = country.name;
    const words = name.split(' ');
    if (words.length > 1) {
      return `${words[0][0]}${'.'.repeat(words[0].length - 1)} (${words.length} words)`;
    }
    return `${name[0]}${'.'.repeat(name.length - 1)} (${name.length} letters)`;
  };

  return (
    <div className="flex min-h-[100dvh] items-center justify-center overflow-y-auto bg-gradient-to-br from-primary via-secondary to-accent px-3 pb-36 pt-24 sm:p-4 sm:py-24">
      <Card className="my-auto w-full max-w-2xl p-4 shadow-[var(--shadow-game)] sm:p-6 md:p-8">
        <div className="space-y-4 sm:space-y-6">
          {learningMode && (
            <div className="bg-accent/20 border border-accent rounded-lg p-3 text-center">
              <p className="text-sm font-medium text-foreground">
                🎓 Learning Mode - Take your time!
              </p>
            </div>
          )}

          <div className="space-y-3 text-center sm:space-y-4">
            <h2 className="text-2xl font-bold">Which country's flag is this?</h2>
            
            <div className="rounded-lg bg-muted/30 py-4 sm:py-8">
              <div className="select-none text-[88px] leading-none sm:text-[120px]">
                {flag}
              </div>
            </div>

            {!hasGuessed && (
              <div className="space-y-4">
                <Input
                  type="text"
                  aria-label="Country name"
                  value={guess}
                  onChange={(e) => setGuess(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Type country name..."
                  className="text-lg h-14 text-center"
                  autoFocus
                  disabled={hasGuessed}
                />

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

                <Button
                  variant="ghost"
                  onClick={handleSkip}
                  disabled={hasGuessed}
                  className="w-full text-muted-foreground hover:text-foreground"
                >
                  Skip (0 points)
                </Button>

                {showHint && (
                  <div className="bg-primary/10 border border-primary/30 rounded-lg p-3">
                    <p className="text-sm font-medium">Hint: {getHint()}</p>
                  </div>
                )}
              </div>
            )}

            {hasGuessed && (
              <div className="space-y-4">
                <div className={`text-6xl ${isCorrect ? 'text-green-500' : 'text-red-500'}`}>
                  {isCorrect ? '✓' : (wasSkipped ? '⏭️' : '✗')}
                </div>
                <div className="space-y-2">
                  <p className={`text-2xl font-bold ${isCorrect ? 'text-green-500' : wasSkipped ? 'text-orange-500' : 'text-red-500'}`}>
                    {isCorrect ? 'Correct!' : wasSkipped ? 'Skipped' : 'Incorrect!'}
                  </p>
                  <p className="inline-flex rounded-full bg-primary/10 px-3 py-1 text-sm font-bold text-primary tabular-nums">
                    +{earnedPoints.toLocaleString()} pts
                  </p>
                  {!isCorrect && (
                    <p className="text-lg">
                      The correct answer was: <span className="font-bold text-primary">{country.name}</span>
                    </p>
                  )}
                  {learningMode && (
                    <div className="bg-muted/50 rounded-lg p-4 mt-4 text-left">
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
