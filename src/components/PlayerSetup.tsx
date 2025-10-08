import { useState } from "react";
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
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary via-secondary to-accent p-4">
      <Card className="w-full max-w-md p-8 shadow-[var(--shadow-game)]">
        <div className="text-center space-y-6">
          <div className="space-y-2">
            <h1 className="text-5xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
              GeoStess
            </h1>
            <p className="text-muted-foreground text-lg">
              Compete to find countries on the map!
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
    </div>
  );
};
