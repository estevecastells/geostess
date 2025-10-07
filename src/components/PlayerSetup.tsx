import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

interface PlayerSetupProps {
  onStartGame: (playerCount: number) => void;
}

export const PlayerSetup = ({ onStartGame }: PlayerSetupProps) => {
  const [playerCount, setPlayerCount] = useState<string>("2");

  const handleStart = () => {
    const count = parseInt(playerCount);
    if (count >= 1 && count <= 10) {
      onStartGame(count);
    }
  };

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
              onClick={handleStart}
              size="lg"
              className="w-full h-14 text-lg font-semibold bg-gradient-to-r from-primary to-secondary hover:opacity-90 transition-opacity shadow-[var(--shadow-game)]"
            >
              Start Game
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
