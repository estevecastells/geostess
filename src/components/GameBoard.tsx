import { useState, useEffect } from "react";
import { MapView } from "./MapView";
import { ScoreBoard } from "./ScoreBoard";
import { TurnIndicator } from "./TurnIndicator";
import { Button } from "@/components/ui/button";
import { countries, Country } from "@/data/countries";
import { toast } from "sonner";

interface Player {
  name: string;
  score: number;
}

interface GameBoardProps {
  playerCount: number;
  onRestart: () => void;
}

interface GuessResult {
  country: Country;
  guessLat: number;
  guessLng: number;
  distance: number;
  points: number;
}

export const GameBoard = ({ playerCount, onRestart }: GameBoardProps) => {
  const [players, setPlayers] = useState<Player[]>([]);
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [currentCountry, setCurrentCountry] = useState<Country | null>(null);
  const [usedCountries, setUsedCountries] = useState<Set<string>>(new Set());
  const [lastGuess, setLastGuess] = useState<GuessResult | null>(null);
  const [isShowingResult, setIsShowingResult] = useState(false);
  const [gameOver, setGameOver] = useState(false);

  useEffect(() => {
    // Initialize players
    const initialPlayers: Player[] = [];
    for (let i = 1; i <= playerCount; i++) {
      initialPlayers.push({
        name: `Player ${i}`,
        score: 0,
      });
    }
    setPlayers(initialPlayers);
    selectNewCountry();
  }, [playerCount]);

  const selectNewCountry = () => {
    const availableCountries = countries.filter(
      (c) => !usedCountries.has(c.name)
    );

    if (availableCountries.length === 0) {
      setGameOver(true);
      toast.success("Game Over! All countries guessed!");
      return;
    }

    const randomIndex = Math.floor(Math.random() * availableCountries.length);
    const selected = availableCountries[randomIndex];
    setCurrentCountry(selected);
    setLastGuess(null);
    setIsShowingResult(false);
  };

  const calculateDistance = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
    const R = 6371; // Earth's radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const calculatePoints = (distance: number): number => {
    // Max points for perfect guess (within 50km)
    if (distance < 50) return 1000;
    // Decreasing points based on distance
    const points = Math.max(0, Math.floor(1000 - distance));
    return points;
  };

  const handleMapClick = (lat: number, lng: number) => {
    if (!currentCountry || isShowingResult) return;

    const distance = calculateDistance(
      lat,
      lng,
      currentCountry.lat,
      currentCountry.lng
    );
    const points = calculatePoints(distance);

    const result: GuessResult = {
      country: currentCountry,
      guessLat: lat,
      guessLng: lng,
      distance,
      points,
    };

    setLastGuess(result);
    setIsShowingResult(true);

    // Update player score
    const updatedPlayers = [...players];
    updatedPlayers[currentPlayerIndex].score += points;
    setPlayers(updatedPlayers);

    // Show result toast
    toast.success(
      `${distance.toFixed(0)}km away! +${points} points`,
      {
        duration: 3000,
      }
    );
  };

  const handleNextTurn = () => {
    // Mark country as used
    if (currentCountry) {
      setUsedCountries((prev) => new Set([...prev, currentCountry.name]));
    }

    // Move to next player
    setCurrentPlayerIndex((prev) => (prev + 1) % playerCount);
    
    // Select new country
    selectNewCountry();
  };

  if (gameOver) {
    const winner = players.reduce((prev, current) =>
      prev.score > current.score ? prev : current
    );

    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary via-secondary to-accent p-4">
        <div className="text-center space-y-6 bg-card p-12 rounded-xl shadow-[var(--shadow-game)]">
          <h1 className="text-5xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            Game Over!
          </h1>
          <div className="space-y-4">
            <p className="text-2xl">
              🏆 Winner: <span className="font-bold text-primary">{winner.name}</span>
            </p>
            <p className="text-xl text-muted-foreground">
              with {winner.score} points!
            </p>
          </div>
          <div className="space-y-2 pt-4">
            <p className="font-semibold">Final Scores:</p>
            {players
              .sort((a, b) => b.score - a.score)
              .map((player, index) => (
                <div key={player.name} className="flex justify-between px-8">
                  <span>
                    {index + 1}. {player.name}
                  </span>
                  <span className="font-bold">{player.score}</span>
                </div>
              ))}
          </div>
          <Button
            onClick={onRestart}
            size="lg"
            className="mt-6 bg-gradient-to-r from-primary to-secondary"
          >
            Play Again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-map-bg">
      <div className="flex items-center justify-between p-4 bg-card/95 backdrop-blur shadow-md">
        <div className="flex items-center gap-4">
          <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
            GeoGuess
          </h1>
          {currentCountry && (
            <div className="text-lg">
              Find: <span className="font-bold text-primary">{currentCountry.name}</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-4">
          <TurnIndicator
            currentPlayer={players[currentPlayerIndex]}
            totalPlayers={playerCount}
          />
          <Button variant="outline" size="sm" onClick={onRestart}>
            Restart
          </Button>
        </div>
      </div>

      <div className="flex-1 relative">
        <MapView
          onMapClick={handleMapClick}
          lastGuess={lastGuess}
          showingResult={isShowingResult}
        />
        
        {isShowingResult && lastGuess && (
          <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10">
            <Button
              onClick={handleNextTurn}
              size="lg"
              className="bg-gradient-to-r from-accent to-primary shadow-[var(--shadow-game)] text-lg px-8"
            >
              Next Turn →
            </Button>
          </div>
        )}
      </div>

      <ScoreBoard players={players} currentPlayerIndex={currentPlayerIndex} />
    </div>
  );
};
