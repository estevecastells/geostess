import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { GameMode } from "@/data/locations";

interface PlayerSetupProps {
  onStartGame: (
    players: { name: string }[],
    totalTurns: number,
    mode: GameMode,
    radiusMultiplier: number,
    hideCountryName: boolean,
    learningMode: boolean,
  ) => void;
}

export const PlayerSetup = ({ onStartGame }: PlayerSetupProps) => {
  const [step, setStep] = useState<"count" | "mode" | "turns" | "names">("count");
  const [playerCount, setPlayerCount] = useState<string>("2");
  const [playerNames, setPlayerNames] = useState<string[]>([]);
  const [totalTurns, setTotalTurns] = useState<string>("5");
  const [gameMode, setGameMode] = useState<GameMode>("countries");
  const [radiusMultiplier, setRadiusMultiplier] = useState<number>(1);
  const [hideCountryName, setHideCountryName] = useState<boolean>(false);
  const [learningMode, setLearningMode] = useState<boolean>(false);
  const [showSeoContent, setShowSeoContent] = useState<boolean>(false);
  const seoContentRef = useRef<HTMLElement>(null);
  const heroRef = useRef<HTMLElement>(null);

  // Load saved player names from localStorage on mount
  useEffect(() => {
    const savedNames = localStorage.getItem("geostess-player-names");
    if (savedNames) {
      try {
        const parsed = JSON.parse(savedNames);
        if (Array.isArray(parsed)) {
          // Will be used when setting player count
        }
      } catch (e) {
        // Invalid data, ignore
      }
    }
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [step]);

  const handleCountSubmit = () => {
    const count = parseInt(playerCount);
    if (count >= 1 && count <= 10) {
      // Try to load saved names
      const savedNames = localStorage.getItem("geostess-player-names");
      let defaultNames = Array.from({ length: count }, (_, i) => `Player ${i + 1}`);

      if (savedNames) {
        try {
          const parsed = JSON.parse(savedNames);
          if (Array.isArray(parsed)) {
            // Use saved names for the number of players, fill rest with defaults
            defaultNames = Array.from({ length: count }, (_, i) => parsed[i] || `Player ${i + 1}`);
          }
        } catch (e) {
          // Invalid data, use defaults
        }
      }

      setPlayerNames(defaultNames);
      setStep("mode");
    }
  };

  const handleModeSubmit = () => {
    setStep("turns");
  };

  const handleTurnsSubmit = () => {
    const turns = parseInt(totalTurns);
    if (turns >= 1 && turns <= 50) {
      setStep("names");
    }
  };

  const handleNameChange = (index: number, name: string) => {
    const updated = [...playerNames];
    updated[index] = name;
    setPlayerNames(updated);
  };

  const handleStart = () => {
    const players = playerNames.map((name) => ({ name: name.trim() || "Player" }));
    const turns = parseInt(totalTurns);

    // Save player names to localStorage for future games
    localStorage.setItem("geostess-player-names", JSON.stringify(playerNames.map((n) => n.trim())));

    onStartGame(players, turns, gameMode, radiusMultiplier, hideCountryName, learningMode);
  };

  const handleToggleSeoContent = () => {
    if (!showSeoContent) {
      setShowSeoContent(true);
      setTimeout(() => {
        seoContentRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    } else {
      setShowSeoContent(false);
      heroRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  // Add FAQ structured data for SEO - must be before any conditional returns
  useEffect(() => {
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.text = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "What is GeoStess?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "GeoStess is a free online geography game where players compete to find countries and cities on an interactive world map. Test your geographical knowledge and compete with friends!",
          },
        },
        {
          "@type": "Question",
          name: "How do you play GeoStess?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "To play GeoStess: 1) Select the number of players (1-10), 2) Choose between countries or cities mode, 3) Set the number of turns, 4) Take turns double-clicking on the map to guess locations. Points are awarded based on accuracy - closer guesses earn more points!",
          },
        },
        {
          "@type": "Question",
          name: "Is GeoStess free to play?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes! GeoStess is completely free to play. No registration, no downloads, and no hidden costs. Just start playing and test your geography knowledge!",
          },
        },
        {
          "@type": "Question",
          name: "Can I play GeoStess with friends?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Absolutely! GeoStess supports multiplayer mode with up to 10 players. Perfect for parties, classrooms, or friendly competitions to see who knows geography best!",
          },
        },
        {
          "@type": "Question",
          name: "What game modes are available in GeoStess?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "GeoStess offers four exciting game modes: Countries mode where you locate countries on the world map, Cities mode where you find major cities with adjustable difficulty, Population Guess where you estimate country populations, and Population Rank where you guess countries' global population rankings.",
          },
        },
        {
          "@type": "Question",
          name: "Who created GeoStess?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "GeoStess was created by Jessie and Esteve (Stess for short), two data enthusiasts passionate about geography and interactive learning. They built this game to make learning geography fun and engaging for everyone.",
          },
        },
      ],
    });
    document.head.appendChild(script);

    return () => {
      document.head.removeChild(script);
    };
  }, []);

  if (step === "names") {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-gradient-to-br from-primary via-secondary to-accent p-3 sm:p-4">
        <Card className="w-full max-w-md p-5 shadow-[var(--shadow-game)] sm:p-8">
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <h2 className="text-3xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                Enter Player Names
              </h2>
              <p className="text-muted-foreground">Customize your player names</p>
            </div>

            <div className="space-y-3 max-h-96 overflow-y-auto">
              {playerNames.map((name, index) => (
                <div key={index} className="space-y-1">
                  <label htmlFor={`player-${index}`} className="text-sm font-medium">
                    Player {index + 1}
                  </label>
                  <Input
                    id={`player-${index}`}
                    type="text"
                    value={name}
                    onChange={(e) => handleNameChange(index, e.target.value)}
                    placeholder={`Player ${index + 1}`}
                    className="h-12"
                  />
                </div>
              ))}
            </div>

            <div className="flex gap-3 pt-4">
              <Button onClick={() => setStep("turns")} variant="outline" className="flex-1 h-12">
                Back
              </Button>
              <Button onClick={handleStart} className="flex-1 h-12 bg-gradient-to-r from-primary to-secondary">
                Start Game
              </Button>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  if (step === "mode") {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-gradient-to-br from-primary via-secondary to-accent p-3 sm:p-4">
        <Card className="w-full max-w-md p-5 shadow-[var(--shadow-game)] sm:p-8">
          <div className="text-center space-y-6">
            <div className="space-y-2">
              <h2 className="text-3xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                Select Game Mode
              </h2>
              <p className="text-muted-foreground">Choose what to locate</p>
            </div>

            <div className="space-y-6 pt-4">
              <RadioGroup value={gameMode} onValueChange={(value) => setGameMode(value as GameMode)}>
                <div className="space-y-3">
                  <div
                    className={`flex items-center space-x-2 md:space-x-3 border-2 rounded-lg p-3 md:p-4 cursor-pointer transition-all ${gameMode === "countries" ? "border-primary bg-primary/10" : "border-border hover:border-primary/50"}`}
                    onClick={() => setGameMode("countries")}
                  >
                    <RadioGroupItem value="countries" id="countries" />
                    <Label htmlFor="countries" className="flex-1 cursor-pointer">
                      <div className="font-semibold text-base md:text-lg">Countries</div>
                      <div className="text-xs md:text-sm text-muted-foreground">Find countries on the world map</div>
                    </Label>
                  </div>

                  <div
                    className={`flex items-center space-x-2 md:space-x-3 border-2 rounded-lg p-3 md:p-4 cursor-pointer transition-all ${gameMode === "cities" ? "border-primary bg-primary/10" : "border-border hover:border-primary/50"}`}
                    onClick={() => setGameMode("cities")}
                  >
                    <RadioGroupItem value="cities" id="cities" />
                    <Label htmlFor="cities" className="flex-1 cursor-pointer">
                      <div className="font-semibold text-base md:text-lg">Cities</div>
                      <div className="text-xs md:text-sm text-muted-foreground">Find major cities around the world</div>
                    </Label>
                  </div>

                  <div
                    className={`flex items-center space-x-2 md:space-x-3 border-2 rounded-lg p-3 md:p-4 cursor-pointer transition-all ${gameMode === "population" ? "border-primary bg-primary/10" : "border-border hover:border-primary/50"}`}
                    onClick={() => setGameMode("population")}
                  >
                    <RadioGroupItem value="population" id="population" />
                    <Label htmlFor="population" className="flex-1 cursor-pointer">
                      <div className="font-semibold text-base md:text-lg">Population Guess</div>
                      <div className="text-xs md:text-sm text-muted-foreground">Guess country populations</div>
                    </Label>
                  </div>

                  <div
                    className={`flex items-center space-x-2 md:space-x-3 border-2 rounded-lg p-3 md:p-4 cursor-pointer transition-all ${gameMode === "rank" ? "border-primary bg-primary/10" : "border-border hover:border-primary/50"}`}
                    onClick={() => setGameMode("rank")}
                  >
                    <RadioGroupItem value="rank" id="rank" />
                    <Label htmlFor="rank" className="flex-1 cursor-pointer">
                      <div className="font-semibold text-base md:text-lg">Population Rank</div>
                      <div className="text-xs md:text-sm text-muted-foreground">Guess country population rankings</div>
                    </Label>
                  </div>

                  <div
                    className={`flex items-center space-x-2 md:space-x-3 border-2 rounded-lg p-3 md:p-4 cursor-pointer transition-all ${gameMode === "flags" ? "border-primary bg-primary/10" : "border-border hover:border-primary/50"}`}
                    onClick={() => setGameMode("flags")}
                  >
                    <RadioGroupItem value="flags" id="flags" />
                    <Label htmlFor="flags" className="flex-1 cursor-pointer">
                      <div className="font-semibold text-base md:text-lg">Flag Recognition</div>
                      <div className="text-xs md:text-sm text-muted-foreground">Identify countries by their flags</div>
                    </Label>
                  </div>
                </div>
              </RadioGroup>

              {/* Learning Mode Toggle - available for all game modes */}
              <div className="flex items-center justify-between p-4 border-2 border-accent/30 rounded-lg bg-accent/10">
                <div className="flex-1">
                  <Label htmlFor="learning-mode" className="text-sm font-medium cursor-pointer">
                    🎓 Learning Mode
                  </Label>
                  <p className="text-xs text-muted-foreground mt-1">
                    Practice with hints, no time pressure, and educational feedback
                  </p>
                </div>
                <Switch id="learning-mode" checked={learningMode} onCheckedChange={setLearningMode} />
              </div>

              {gameMode === "cities" && (
                <div className="space-y-4 pt-2">
                  <div className="space-y-3">
                    <Label className="text-sm font-medium">Difficulty (scoring radius multiplier)</Label>
                    <div className="space-y-2">
                      <Slider
                        value={[radiusMultiplier]}
                        onValueChange={(value) => setRadiusMultiplier(value[0])}
                        min={0.5}
                        max={2}
                        step={0.1}
                        className="w-full"
                      />
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>Harder (×{radiusMultiplier.toFixed(1)})</span>
                        <span>{radiusMultiplier === 1 ? "Normal" : radiusMultiplier < 1 ? "Hard" : "Easy"}</span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Lower values require more precision for high scores
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-4 border border-border rounded-lg bg-background/50">
                    <div className="flex-1">
                      <Label htmlFor="hide-country" className="text-sm font-medium cursor-pointer">
                        Hide country name (Expert Mode)
                      </Label>
                      <p className="text-xs text-muted-foreground mt-1">
                        Show only city name without country for extra challenge
                      </p>
                    </div>
                    <Switch id="hide-country" checked={hideCountryName} onCheckedChange={setHideCountryName} />
                  </div>
                </div>
              )}

              <div className="flex gap-3 pt-4">
                <Button onClick={() => setStep("count")} variant="outline" className="flex-1 h-12">
                  Back
                </Button>
                <Button onClick={handleModeSubmit} className="flex-1 h-12 bg-gradient-to-r from-primary to-secondary">
                  Next: Set Turns
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  if (step === "turns") {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-gradient-to-br from-primary via-secondary to-accent p-3 sm:p-4">
        <Card className="w-full max-w-md p-5 shadow-[var(--shadow-game)] sm:p-8">
          <div className="text-center space-y-6">
            <div className="space-y-2">
              <h2 className="text-3xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                Set Game Length
              </h2>
              <p className="text-muted-foreground">How many rounds? (Each round = all players take a turn)</p>
            </div>

            <div className="space-y-4 pt-4">
              <div className="space-y-2">
                <label htmlFor="turns" className="text-sm font-medium">
                  Number of Rounds
                </label>
                <Input
                  id="turns"
                  type="number"
                  min="1"
                  max="50"
                  value={totalTurns}
                  onChange={(e) => setTotalTurns(e.target.value)}
                  className="text-center text-2xl font-bold h-14"
                />
                <p className="text-xs text-muted-foreground">
                  {parseInt(totalTurns) || 1} round{parseInt(totalTurns) !== 1 ? "s" : ""} = {playerCount} players ×{" "}
                  {totalTurns} = {(parseInt(playerCount) || 0) * (parseInt(totalTurns) || 0)} total guesses
                </p>
              </div>

              <div className="flex gap-3 pt-4">
                <Button onClick={() => setStep("mode")} variant="outline" className="flex-1 h-12">
                  Back
                </Button>
                <Button onClick={handleTurnsSubmit} className="flex-1 h-12 bg-gradient-to-r from-primary to-secondary">
                  Next: Player Names
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-gradient-to-br from-primary via-secondary to-accent bg-[length:200%_200%] animate-gradient-shift">
      <main className="container mx-auto px-3 py-4 sm:px-4 sm:py-8">
        {/* Hero Section - Centered */}
        <section ref={heroRef} className="flex min-h-[100dvh] flex-col items-center justify-center py-4">
          <Card className="w-full max-w-md border-2 border-primary/20 p-5 shadow-[var(--shadow-game)] sm:p-10">
            <div className="space-y-6 text-center sm:space-y-8">
              <div className="space-y-3">
                <h1 className="text-5xl font-bold bg-gradient-to-r from-primary via-secondary to-accent bg-[length:200%_200%] bg-clip-text text-transparent animate-gradient-shift sm:text-6xl">
                  GeoStess
                </h1>
                <p className="text-lg font-medium text-muted-foreground sm:text-xl">Master geography with GeoStess</p>
                <p className="text-sm text-muted-foreground/80">
                  Test your knowledge of locations, flags, and populations
                </p>
              </div>

              <div className="space-y-4 pt-2">
                <div className="space-y-2">
                  <label htmlFor="players" className="text-sm font-medium text-foreground">
                    Number of Players
                  </label>
                  <Input
                    id="players"
                    type="number"
                    min="1"
                    max="10"
                    value={playerCount}
                    onChange={(e) => setPlayerCount(e.target.value)}
                    className="text-center text-3xl font-bold h-16 border-2 border-primary/30 focus:border-primary"
                  />
                </div>

                <div className="pt-2 space-y-2">
                  <Button
                    onClick={handleCountSubmit}
                    size="lg"
                    className="w-full h-16 text-xl font-bold bg-gradient-to-r from-accent via-primary to-secondary via-accent bg-[length:300%_300%] animate-gradient-shift hover:opacity-90 transition-all hover:scale-[1.02] shadow-lg"
                  >
                    Start Playing
                  </Button>
                  <Link to="/multiplayer" className="block">
                    <Button variant="outline" size="lg" className="h-14 w-full border-2 bg-card/80 text-base font-bold">
                      🌍 Play Online
                    </Button>
                  </Link>
                  <p className="text-xs text-muted-foreground">Next: Choose your game mode</p>
                </div>
              </div>

              <div className="pt-2 space-y-2 text-sm text-muted-foreground border-t border-border pt-6">
                <p className="font-semibold text-foreground">5 Game Modes:</p>
                <ul className="text-left space-y-1.5 text-xs">
                  <li>
                    🗺️ <strong>Countries:</strong> Find countries on the world map
                  </li>
                  <li>
                    🏙️ <strong>Cities:</strong> Locate major cities worldwide
                  </li>
                  <li>
                    👥 <strong>Population Guess:</strong> Estimate country populations
                  </li>
                  <li>
                    🏅 <strong>Population Rank:</strong> Guess world rankings
                  </li>
                  <li>
                    🚩 <strong>Flag Recognition:</strong> Identify countries by flags
                  </li>
                  <li>
                    🎓 <strong>Learning Mode:</strong> Practice with hints & feedback
                  </li>
                </ul>
                <Link to="/statistics" className="block w-full mt-4">
                  <Button variant="outline" className="w-full">
                    📊 View Statistics
                  </Button>
                </Link>
              </div>
            </div>
          </Card>

          {/* Scroll Down Arrow */}
          <button
            onClick={handleToggleSeoContent}
            className="mt-12 animate-bounce hover:scale-110 transition-transform focus:outline-none"
            aria-label="Show more information"
          >
            <svg
              className={`w-8 h-8 text-white/70 transition-transform duration-300 ${showSeoContent ? "rotate-180" : ""}`}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path d="M19 14l-7 7m0 0l-7-7m7 7V3"></path>
            </svg>
          </button>
        </section>

        {/* SEO Content Section */}
        {showSeoContent && (
          <section ref={seoContentRef} className="max-w-4xl mx-auto py-16 space-y-12 animate-fade-in">
            <article className="bg-card/80 backdrop-blur rounded-lg p-8 shadow-lg">
              <h2 className="text-3xl font-bold mb-4 text-foreground">Master World Geography with GeoStess</h2>
              <p className="text-muted-foreground mb-4">
                GeoStess is the ultimate free online geography quiz game that challenges your knowledge of world
                locations. Whether you are a geography enthusiast, student, or teacher, our interactive game provides
                multiple engaging ways to learn and test your skills.
              </p>
              <p className="text-muted-foreground mb-4">
                Play solo or compete with up to 10 friends in this educational geography challenge. Choose from four
                exciting game modes:
              </p>
              <ul className="space-y-2 text-muted-foreground ml-4">
                <li>
                  <strong>🗺️ Countries:</strong> Locate over 230 countries and territories on the world map
                </li>
                <li>
                  <strong>🏙️ Cities:</strong> Find major metropolitan areas from every continent with adjustable
                  difficulty
                </li>
                <li>
                  <strong>📊 Population Guess:</strong> Test your knowledge by estimating country populations
                </li>
                <li>
                  <strong>🏆 Population Rank:</strong> Challenge yourself to guess where countries rank in global
                  population
                </li>
              </ul>
            </article>

            {/* FAQ Section */}
            <article className="bg-card/80 backdrop-blur rounded-lg p-8 shadow-lg">
              <h2 className="text-3xl font-bold mb-6 text-foreground">Frequently Asked Questions</h2>

              <Accordion type="single" collapsible className="space-y-4">
                <AccordionItem value="item-1" className="border rounded-lg px-6 bg-card/50">
                  <AccordionTrigger className="text-lg font-semibold text-foreground hover:no-underline">
                    What is GeoStess?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground pt-2">
                    GeoStess is a free online geography game where players compete to find countries and cities on an
                    interactive world map. Test your geographical knowledge and compete with friends!
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-2" className="border rounded-lg px-6 bg-card/50">
                  <AccordionTrigger className="text-lg font-semibold text-foreground hover:no-underline">
                    How do you play GeoStess?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground pt-2">
                    To play GeoStess: 1) Select the number of players (1-10), 2) Choose between countries or cities
                    mode, 3) Set the number of turns, 4) Take turns double-clicking on the map to guess locations.
                    Points are awarded based on accuracy - closer guesses earn more points!
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-3" className="border rounded-lg px-6 bg-card/50">
                  <AccordionTrigger className="text-lg font-semibold text-foreground hover:no-underline">
                    Is GeoStess free to play?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground pt-2">
                    Yes! GeoStess is completely free to play. No registration, no downloads, and no hidden costs. Just
                    start playing and test your geography knowledge!
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-4" className="border rounded-lg px-6 bg-card/50">
                  <AccordionTrigger className="text-lg font-semibold text-foreground hover:no-underline">
                    Can I play GeoStess with friends?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground pt-2">
                    Absolutely! GeoStess supports multiplayer mode with up to 10 players. Perfect for parties,
                    classrooms, or friendly competitions to see who knows geography best!
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-5" className="border rounded-lg px-6 bg-card/50">
                  <AccordionTrigger className="text-lg font-semibold text-foreground hover:no-underline">
                    What game modes are available in GeoStess?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground pt-2">
                    GeoStess offers four exciting game modes: <strong>Countries</strong> mode where you locate countries
                    on the world map, <strong>Cities</strong> mode where you find major cities around the globe with
                    adjustable difficulty, <strong>Population Guess</strong> where you estimate country populations, and{" "}
                    <strong>Population Rank</strong> where you guess where countries rank globally by population.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-6" className="border rounded-lg px-6 bg-card/50">
                  <AccordionTrigger className="text-lg font-semibold text-foreground hover:no-underline">
                    Who created GeoStess?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground pt-2">
                    GeoStess was created by <strong>Jessie and Esteve</strong> (Stess for short), two data enthusiasts
                    passionate about geography and interactive learning. They built this game to make learning geography
                    fun and engaging for everyone.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-7" className="border rounded-lg px-6 bg-card/50">
                  <AccordionTrigger className="text-lg font-semibold text-foreground hover:no-underline">
                    How is scoring calculated?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground pt-2">
                    Your score is based on how close your guess is to the actual location. The closer you are, the more
                    points you earn! Distance is measured in kilometers, and perfect guesses within the target radius
                    earn maximum points.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-8" className="border rounded-lg px-6 bg-card/50">
                  <AccordionTrigger className="text-lg font-semibold text-foreground hover:no-underline">
                    Can GeoStess be used in classrooms?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground pt-2">
                    Yes! GeoStess is perfect for educational settings. Teachers can use it to make geography lessons
                    interactive and engaging. The multiplayer mode encourages friendly competition and helps students
                    learn world geography in a fun way.
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </article>

            {/* Benefits Section */}
            <article className="bg-card/80 backdrop-blur rounded-lg p-8 shadow-lg">
              <h2 className="text-3xl font-bold mb-4 text-foreground">Why Play GeoStess?</h2>
              <ul className="space-y-3 text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>Free Forever:</strong> No registration, subscriptions, or hidden fees
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>Educational:</strong> Learn geography while having fun
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>Multiplayer Fun:</strong> Play with friends and family
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>Four Game Modes:</strong> Map-based and population challenges for varied gameplay
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>Interactive Learning:</strong> Engaging way to improve world knowledge
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>Classroom Ready:</strong> Perfect for teachers and students
                  </span>
                </li>
              </ul>
            </article>

            {/* Quiz Links Section */}
            <article className="bg-card/80 backdrop-blur rounded-lg p-8">
              <h2 className="text-2xl font-bold mb-4 text-foreground text-center">Explore Our Quiz Modes</h2>
              <div className="grid md:grid-cols-2 gap-4">
                <a
                  href="/countries-quiz"
                  className="block p-4 border-2 border-primary/30 rounded-lg hover:border-primary hover:bg-primary/5 transition-all"
                >
                  <h3 className="font-bold text-lg mb-1">🌍 Countries Quiz</h3>
                  <p className="text-sm text-muted-foreground">Locate 230+ countries on the world map</p>
                </a>
                <a
                  href="/cities-quiz"
                  className="block p-4 border-2 border-primary/30 rounded-lg hover:border-primary hover:bg-primary/5 transition-all"
                >
                  <h3 className="font-bold text-lg mb-1">🏙️ Cities Quiz</h3>
                  <p className="text-sm text-muted-foreground">Find major cities with adjustable difficulty</p>
                </a>
                <a
                  href="/population-quiz"
                  className="block p-4 border-2 border-primary/30 rounded-lg hover:border-primary hover:bg-primary/5 transition-all"
                >
                  <h3 className="font-bold text-lg mb-1">📊 Population Quiz</h3>
                  <p className="text-sm text-muted-foreground">Guess country populations accurately</p>
                </a>
                <a
                  href="/rank-quiz"
                  className="block p-4 border-2 border-primary/30 rounded-lg hover:border-primary hover:bg-primary/5 transition-all"
                >
                  <h3 className="font-bold text-lg mb-1">🏆 Rank Quiz</h3>
                  <p className="text-sm text-muted-foreground">Guess global population rankings</p>
                </a>
              </div>
            </article>
          </section>
        )}
      </main>
    </div>
  );
};
