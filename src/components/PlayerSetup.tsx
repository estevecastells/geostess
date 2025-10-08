import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Slider } from "@/components/ui/slider";
import { GameMode } from "@/data/locations";

interface PlayerSetupProps {
  onStartGame: (players: { name: string }[], totalTurns: number, mode: GameMode, radiusMultiplier: number) => void;
}

export const PlayerSetup = ({ onStartGame }: PlayerSetupProps) => {
  const [step, setStep] = useState<"count" | "mode" | "turns" | "names">("count");
  const [playerCount, setPlayerCount] = useState<string>("2");
  const [playerNames, setPlayerNames] = useState<string[]>([]);
  const [totalTurns, setTotalTurns] = useState<string>("10");
  const [gameMode, setGameMode] = useState<GameMode>("countries");
  const [radiusMultiplier, setRadiusMultiplier] = useState<number>(1);
  const [showSeoContent, setShowSeoContent] = useState<boolean>(false);
  const seoContentRef = useRef<HTMLElement>(null);
  const heroRef = useRef<HTMLElement>(null);

  const handleCountSubmit = () => {
    const count = parseInt(playerCount);
    if (count >= 1 && count <= 10) {
      // Initialize player names array with default names
      const defaultNames = Array.from({ length: count }, (_, i) => `Player ${i + 1}`);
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
    const players = playerNames.map(name => ({ name: name.trim() || "Player" }));
    const turns = parseInt(totalTurns);
    onStartGame(players, turns, gameMode, radiusMultiplier);
  };

  const handleToggleSeoContent = () => {
    if (!showSeoContent) {
      setShowSeoContent(true);
      setTimeout(() => {
        seoContentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    } else {
      setShowSeoContent(false);
      heroRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  // Add FAQ structured data for SEO - must be before any conditional returns
  useEffect(() => {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.text = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": [
        {
          "@type": "Question",
          "name": "What is GeoStess?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "GeoStess is a free online geography game where players compete to find countries and cities on an interactive world map. Test your geographical knowledge and compete with friends!"
          }
        },
        {
          "@type": "Question",
          "name": "How do you play GeoStess?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "To play GeoStess: 1) Select the number of players (1-10), 2) Choose between countries or cities mode, 3) Set the number of turns, 4) Take turns double-clicking on the map to guess locations. Points are awarded based on accuracy - closer guesses earn more points!"
          }
        },
        {
          "@type": "Question",
          "name": "Is GeoStess free to play?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Yes! GeoStess is completely free to play. No registration, no downloads, and no hidden costs. Just start playing and test your geography knowledge!"
          }
        },
        {
          "@type": "Question",
          "name": "Can I play GeoStess with friends?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Absolutely! GeoStess supports multiplayer mode with up to 10 players. Perfect for parties, classrooms, or friendly competitions to see who knows geography best!"
          }
        },
        {
          "@type": "Question",
          "name": "What game modes are available in GeoStess?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "GeoStess offers two exciting game modes: Countries mode where you locate countries on the world map, and Cities mode where you find major cities around the globe. Cities mode includes adjustable difficulty settings."
          }
        }
      ]
    });
    document.head.appendChild(script);

    return () => {
      document.head.removeChild(script);
    };
  }, []);

  if (step === "names") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary via-secondary to-accent p-4">
        <Card className="w-full max-w-md p-8 shadow-[var(--shadow-game)]">
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <h2 className="text-3xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                Enter Player Names
              </h2>
              <p className="text-muted-foreground">
                Customize your player names
              </p>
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
              <Button
                onClick={() => setStep("turns")}
                variant="outline"
                className="flex-1 h-12"
              >
                Back
              </Button>
              <Button
                onClick={handleStart}
                className="flex-1 h-12 bg-gradient-to-r from-primary to-secondary"
              >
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
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary via-secondary to-accent p-4">
        <Card className="w-full max-w-md p-8 shadow-[var(--shadow-game)]">
          <div className="text-center space-y-6">
            <div className="space-y-2">
              <h2 className="text-3xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                Select Game Mode
              </h2>
              <p className="text-muted-foreground">
                Choose what to locate
              </p>
            </div>

            <div className="space-y-6 pt-4">
              <RadioGroup value={gameMode} onValueChange={(value) => setGameMode(value as GameMode)}>
                <div className="space-y-3">
                  <div className={`flex items-center space-x-3 border-2 rounded-lg p-4 cursor-pointer transition-all ${gameMode === 'countries' ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/50'}`}
                       onClick={() => setGameMode('countries')}>
                    <RadioGroupItem value="countries" id="countries" />
                    <Label htmlFor="countries" className="flex-1 cursor-pointer">
                      <div className="font-semibold text-lg">Countries</div>
                      <div className="text-sm text-muted-foreground">Find countries on the world map</div>
                    </Label>
                  </div>
                  
                  <div className={`flex items-center space-x-3 border-2 rounded-lg p-4 cursor-pointer transition-all ${gameMode === 'cities' ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/50'}`}
                       onClick={() => setGameMode('cities')}>
                    <RadioGroupItem value="cities" id="cities" />
                    <Label htmlFor="cities" className="flex-1 cursor-pointer">
                      <div className="font-semibold text-lg">Cities</div>
                      <div className="text-sm text-muted-foreground">Find major cities around the world</div>
                    </Label>
                  </div>
                  
                  <div className={`flex items-center space-x-3 border-2 rounded-lg p-4 cursor-pointer transition-all ${gameMode === 'population' ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/50'}`}
                       onClick={() => setGameMode('population')}>
                    <RadioGroupItem value="population" id="population" />
                    <Label htmlFor="population" className="flex-1 cursor-pointer">
                      <div className="font-semibold text-lg">Population Guess</div>
                      <div className="text-sm text-muted-foreground">Guess country populations</div>
                    </Label>
                  </div>
                  
                  <div className={`flex items-center space-x-3 border-2 rounded-lg p-4 cursor-pointer transition-all ${gameMode === 'rank' ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/50'}`}
                       onClick={() => setGameMode('rank')}>
                    <RadioGroupItem value="rank" id="rank" />
                    <Label htmlFor="rank" className="flex-1 cursor-pointer">
                      <div className="font-semibold text-lg">Population Rank</div>
                      <div className="text-sm text-muted-foreground">Guess country population rankings</div>
                    </Label>
                  </div>
                </div>
              </RadioGroup>

              {gameMode === 'cities' && (
                <div className="space-y-3 pt-2">
                  <Label className="text-sm font-medium">
                    Difficulty (scoring radius multiplier)
                  </Label>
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
                      <span>{radiusMultiplier === 1 ? 'Normal' : radiusMultiplier < 1 ? 'Hard' : 'Easy'}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Lower values require more precision for high scores
                    </p>
                  </div>
                </div>
              )}

              <div className="flex gap-3 pt-4">
                <Button
                  onClick={() => setStep("count")}
                  variant="outline"
                  className="flex-1 h-12"
                >
                  Back
                </Button>
                <Button
                  onClick={handleModeSubmit}
                  className="flex-1 h-12 bg-gradient-to-r from-primary to-secondary"
                >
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
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary via-secondary to-accent p-4">
        <Card className="w-full max-w-md p-8 shadow-[var(--shadow-game)]">
          <div className="text-center space-y-6">
            <div className="space-y-2">
              <h2 className="text-3xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                Set Game Length
              </h2>
              <p className="text-muted-foreground">
                How many turns per player?
              </p>
            </div>

            <div className="space-y-4 pt-4">
              <div className="space-y-2">
                <label htmlFor="turns" className="text-sm font-medium">
                  Total Turns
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
                  Between 1 and 50 turns total
                </p>
              </div>

              <div className="flex gap-3 pt-4">
                <Button
                  onClick={() => setStep("mode")}
                  variant="outline"
                  className="flex-1 h-12"
                >
                  Back
                </Button>
                <Button
                  onClick={handleTurnsSubmit}
                  className="flex-1 h-12 bg-gradient-to-r from-primary to-secondary"
                >
                  Next: Names
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary via-secondary to-accent">
      <main className="container mx-auto px-4 py-8">
        {/* Hero Section - Centered */}
        <section ref={heroRef} className="flex flex-col items-center justify-center min-h-screen">
          <Card className="w-full max-w-md p-8 shadow-[var(--shadow-game)]">
            <div className="text-center space-y-6">
              <div className="space-y-2">
                <h1 className="text-5xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                  GeoStess
                </h1>
                <p className="text-muted-foreground text-lg">
                  Test your geography skills on an interactive world map!
                </p>
              </div>

              <div className="space-y-4 pt-4">
                <div className="space-y-2">
                  <label htmlFor="players" className="text-sm font-medium">
                    How many players?
                  </label>
                  <Input
                    id="players"
                    type="number"
                    min="1"
                    max="10"
                    value={playerCount}
                    onChange={(e) => setPlayerCount(e.target.value)}
                    className="text-center text-2xl font-bold h-14"
                  />
                  <p className="text-xs text-muted-foreground">
                    Between 1 and 10 players
                  </p>
                </div>

                <Button
                  onClick={handleCountSubmit}
                  size="lg"
                  className="w-full h-14 text-lg font-semibold bg-gradient-to-r from-primary to-secondary hover:opacity-90 transition-opacity shadow-[var(--shadow-game)]"
                >
                  Next: Select Mode
                </Button>
              </div>

              <div className="pt-4 space-y-2 text-sm text-muted-foreground">
                <p className="font-medium">How to play:</p>
                <ul className="text-left space-y-1">
                  <li>• Choose between countries or cities mode</li>
                  <li>• Take turns guessing locations</li>
                  <li>• Double-click on the map to place your guess</li>
                  <li>• Closer guesses earn more points</li>
                  <li>• Highest score wins!</li>
                </ul>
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
              className={`w-8 h-8 text-white/70 transition-transform duration-300 ${showSeoContent ? 'rotate-180' : ''}`}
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
            <h2 className="text-3xl font-bold mb-4 text-foreground">
              Master World Geography with GeoStess
            </h2>
            <p className="text-muted-foreground mb-4">
              GeoStess is the ultimate free online geography quiz game that challenges your knowledge of world locations. Whether you are a geography enthusiast, student, or teacher, our interactive map game provides an engaging way to learn and test your skills.
            </p>
            <p className="text-muted-foreground">
              Play solo or compete with up to 10 friends in this educational geography challenge. Choose from countries mode featuring over 230 nations and territories, or cities mode with major metropolitan areas from every continent.
            </p>
          </article>

          {/* FAQ Section */}
          <article className="bg-card/80 backdrop-blur rounded-lg p-8 shadow-lg">
            <h2 className="text-3xl font-bold mb-6 text-foreground">
              Frequently Asked Questions
            </h2>
            
            <div className="space-y-6">
              <div>
                <h3 className="text-xl font-semibold mb-2 text-foreground">What is GeoStess?</h3>
                <p className="text-muted-foreground">
                  GeoStess is a free online geography game where players compete to find countries and cities on an interactive world map. Test your geographical knowledge and compete with friends!
                </p>
              </div>

              <div>
                <h3 className="text-xl font-semibold mb-2 text-foreground">How do you play GeoStess?</h3>
                <p className="text-muted-foreground">
                  To play GeoStess: 1) Select the number of players (1-10), 2) Choose between countries or cities mode, 3) Set the number of turns, 4) Take turns double-clicking on the map to guess locations. Points are awarded based on accuracy - closer guesses earn more points!
                </p>
              </div>

              <div>
                <h3 className="text-xl font-semibold mb-2 text-foreground">Is GeoStess free to play?</h3>
                <p className="text-muted-foreground">
                  Yes! GeoStess is completely free to play. No registration, no downloads, and no hidden costs. Just start playing and test your geography knowledge!
                </p>
              </div>

              <div>
                <h3 className="text-xl font-semibold mb-2 text-foreground">Can I play GeoStess with friends?</h3>
                <p className="text-muted-foreground">
                  Absolutely! GeoStess supports multiplayer mode with up to 10 players. Perfect for parties, classrooms, or friendly competitions to see who knows geography best!
                </p>
              </div>

              <div>
                <h3 className="text-xl font-semibold mb-2 text-foreground">What game modes are available in GeoStess?</h3>
                <p className="text-muted-foreground">
                  GeoStess offers two exciting game modes: Countries mode where you locate countries on the world map, and Cities mode where you find major cities around the globe. Cities mode includes adjustable difficulty settings.
                </p>
              </div>

              <div>
                <h3 className="text-xl font-semibold mb-2 text-foreground">How is scoring calculated?</h3>
                <p className="text-muted-foreground">
                  Your score is based on how close your guess is to the actual location. The closer you are, the more points you earn! Distance is measured in kilometers, and perfect guesses within the target radius earn maximum points.
                </p>
              </div>

              <div>
                <h3 className="text-xl font-semibold mb-2 text-foreground">Can GeoStess be used in classrooms?</h3>
                <p className="text-muted-foreground">
                  Yes! GeoStess is perfect for educational settings. Teachers can use it to make geography lessons interactive and engaging. The multiplayer mode encourages friendly competition and helps students learn world geography in a fun way.
                </p>
              </div>
            </div>
          </article>

          {/* Benefits Section */}
          <article className="bg-card/80 backdrop-blur rounded-lg p-8 shadow-lg">
            <h2 className="text-3xl font-bold mb-4 text-foreground">
              Why Play GeoStess?
            </h2>
            <ul className="space-y-3 text-muted-foreground">
              <li className="flex items-start gap-2">
                <span className="text-primary font-bold">✓</span>
                <span><strong>Free Forever:</strong> No registration, subscriptions, or hidden fees</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary font-bold">✓</span>
                <span><strong>Educational:</strong> Learn geography while having fun</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary font-bold">✓</span>
                <span><strong>Multiplayer Fun:</strong> Play with friends and family</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary font-bold">✓</span>
                <span><strong>Two Game Modes:</strong> Countries and cities for varied challenges</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary font-bold">✓</span>
                <span><strong>Interactive Learning:</strong> Engaging way to improve world knowledge</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary font-bold">✓</span>
                <span><strong>Classroom Ready:</strong> Perfect for teachers and students</span>
              </li>
            </ul>
          </article>
          </section>
        )}
      </main>
    </div>
  );
};
