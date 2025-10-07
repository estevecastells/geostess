import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

interface PlayerSetupProps {
  onStartGame: (players: { name: string }[]) => void;
}

export const PlayerSetup = ({ onStartGame }: PlayerSetupProps) => {
  const [step, setStep] = useState<"count" | "names">("count");
  const [playerCount, setPlayerCount] = useState<string>("2");
  const [playerNames, setPlayerNames] = useState<string[]>([]);

  const handleCountSubmit = () => {
    const count = parseInt(playerCount);
    if (count >= 1 && count <= 10) {
      // Initialize player names array with default names
      const defaultNames = Array.from({ length: count }, (_, i) => `Player ${i + 1}`);
      setPlayerNames(defaultNames);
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
    onStartGame(players);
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
                onClick={() => setStep("count")}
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

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary via-secondary to-accent p-4">
      <Card className="w-full max-w-md p-8 shadow-[var(--shadow-game)]">
        <div className="text-center space-y-6">
          <div className="space-y-2">
            <h1 className="text-5xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
              GeoGuess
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
              Next: Enter Names
            </Button>
          </div>

          <div className="pt-4 space-y-2 text-sm text-muted-foreground">
            <p className="font-medium">How to play:</p>
            <ul className="text-left space-y-1">
              <li>• Take turns guessing country locations</li>
              <li>• Click on the map where you think it is</li>
              <li>• Closer guesses earn more points</li>
              <li>• No country repeats in a session</li>
            </ul>
          </div>
        </div>
      </Card>
    </div>
  );
};
