import { useState, useEffect } from "react";
import { MapView } from "./MapView";
import { ScoreBoard } from "./ScoreBoard";
import { PopulationGuess } from "./PopulationGuess";
import { RankGuess } from "./RankGuess";
import { FlagGuess } from "./FlagGuess";
import { Button } from "@/components/ui/button";
import { getLocations, GameMode, Location } from "@/data/locations";
import { populationData, PopulationData } from "@/data/population";
import { countries, Country } from "@/data/countries";
import { toast } from "sonner";

interface Player {
  name: string;
  score: number;
  lastDistance?: number;
}

interface GameBoardProps {
  players: { name: string }[];
  totalTurns: number;
  gameMode: GameMode;
  radiusMultiplier: number;
  hideCountryName: boolean;
  learningMode: boolean;
  onRestart: () => void;
}

interface GuessResult {
  location: Location;
  guessLat: number;
  guessLng: number;
  distance: number;
  points: number;
}

interface GameStatusBarProps {
  currentRound: number;
  totalTurns: number;
  playerName: string;
  learningMode: boolean;
  onRestart: () => void;
}

const GameStatusBar = ({ currentRound, totalTurns, playerName, learningMode, onRestart }: GameStatusBarProps) => (
  <div className="fixed inset-x-0 top-0 z-50 border-b bg-card/95 px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] shadow-md backdrop-blur">
    <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Round {currentRound} / {totalTurns}
        </div>
        <div className="truncate text-sm font-bold text-foreground">{playerName}&apos;s turn</div>
        {learningMode && <div className="text-[11px] font-semibold text-accent">🎓 Learning Mode</div>}
      </div>
      <Button variant="outline" size="sm" onClick={onRestart} className="shrink-0">
        Restart
      </Button>
    </div>
  </div>
);

export const GameBoard = ({ players: initialPlayers, totalTurns, gameMode, radiusMultiplier, hideCountryName, learningMode, onRestart }: GameBoardProps) => {
  const [players, setPlayers] = useState<Player[]>(initialPlayers.map(p => ({ ...p, score: 0 })));
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [currentLocation, setCurrentLocation] = useState<Location | null>(null);
  const [currentPopulationCountry, setCurrentPopulationCountry] = useState<PopulationData | null>(null);
  const [currentFlagCountry, setCurrentFlagCountry] = useState<Country | null>(null);
  const [usedLocations, setUsedLocations] = useState<Set<string>>(new Set());
  const [lastGuess, setLastGuess] = useState<GuessResult | null>(null);
  const [isShowingResult, setIsShowingResult] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [currentRound, setCurrentRound] = useState(1);
  const [locations] = useState<Location[]>(() => getLocations(gameMode));
  const [populationCountries] = useState<PopulationData[]>(() => populationData);
  const [flagCountries] = useState<Country[]>(() => countries);

  const isPopulationMode = gameMode === "population" || gameMode === "rank";
  const isFlagMode = gameMode === "flags";

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, []);

  useEffect(() => {
    if (isPopulationMode) {
      selectNewPopulationCountry();
    } else if (isFlagMode) {
      selectNewFlagCountry();
    } else {
      selectNewLocation();
    }
  }, []);

  const selectNewPopulationCountry = () => {
    const availableCountries = populationCountries.filter(
      (country) => !usedLocations.has(country.country)
    );

    if (availableCountries.length === 0) {
      setGameOver(true);
      toast.success("Game Over! All countries used!");
      return;
    }

    const randomIndex = Math.floor(Math.random() * availableCountries.length);
    const selected = availableCountries[randomIndex];
    setCurrentPopulationCountry(selected);
    setIsShowingResult(false);
  };

  const selectNewFlagCountry = () => {
    const availableCountries = flagCountries.filter(
      (country) => !usedLocations.has(country.name)
    );

    if (availableCountries.length === 0) {
      setGameOver(true);
      toast.success("Game Over! All flags guessed!");
      return;
    }

    const randomIndex = Math.floor(Math.random() * availableCountries.length);
    const selected = availableCountries[randomIndex];
    setCurrentFlagCountry(selected);
    setIsShowingResult(false);
  };

  const selectNewLocation = () => {
    const availableLocations = locations.filter(
      (loc) => !usedLocations.has(loc.displayName)
    );

    if (availableLocations.length === 0) {
      setGameOver(true);
      toast.success(`Game Over! All ${gameMode} guessed!`);
      return;
    }

    const randomIndex = Math.floor(Math.random() * availableLocations.length);
    const selected = availableLocations[randomIndex];
    setCurrentLocation(selected);
    setLastGuess(null);
    setIsShowingResult(false);
  };

  const calculateDistance = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
    // Haversine formula for accurate great-circle distance
    const R = 6371; // Earth's radius in kilometers
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c;
    
    return Math.round(distance);
  };

  const calculatePoints = (distance: number, clickedCountryId?: string): number => {
    // For countries mode: hit or miss based on border detection
    if (gameMode === "countries" && clickedCountryId) {
      // If clicked country matches target country, full points
      const targetCountryName = currentLocation?.name || currentLocation?.displayName;
      if (clickedCountryId === targetCountryName) {
        return 1000; // Perfect hit
      } else {
        return 0; // Miss - clicked wrong country
      }
    }
    
    // For cities mode: distance-based scoring with radius multiplier
    // Adjust distances based on radius multiplier
    // Lower multiplier = harder (requires closer guesses for same points)
    const adjustedDistance = distance / radiusMultiplier;
    
    // Improved scoring system:
    // Perfect guess (0-50km): 1000 points
    // Very close (50-200km): 950-750 points
    // Close (200-500km): 750-500 points
    // Medium (500-1000km): 500-250 points
    // Far (1000-2000km): 250-100 points
    // Very far (2000+km): 100-0 points
    
    if (adjustedDistance < 50) return 1000;
    if (adjustedDistance < 200) return Math.round(1000 - (adjustedDistance - 50) * (250 / 150));
    if (adjustedDistance < 500) return Math.round(750 - (adjustedDistance - 200) * (250 / 300));
    if (adjustedDistance < 1000) return Math.round(500 - (adjustedDistance - 500) * (250 / 500));
    if (adjustedDistance < 2000) return Math.round(250 - (adjustedDistance - 1000) * (150 / 1000));
    if (adjustedDistance < 5000) return Math.round(100 - (adjustedDistance - 2000) * (100 / 3000));
    return 0;
  };

  const handleMapClick = (lat: number, lng: number, clickedCountryId?: string) => {
    if (!currentLocation || isShowingResult) return;

    const distance = calculateDistance(
      lat,
      lng,
      currentLocation.lat,
      currentLocation.lng
    );
    const points = calculatePoints(distance, clickedCountryId);

    const result: GuessResult = {
      location: currentLocation,
      guessLat: lat,
      guessLng: lng,
      distance,
      points,
    };

    setLastGuess(result);
    setIsShowingResult(true);

    // Update player score and distance
    const updatedPlayers = [...players];
    updatedPlayers[currentPlayerIndex].score += points;
    updatedPlayers[currentPlayerIndex].lastDistance = distance;
    setPlayers(updatedPlayers);

    // Show result toast with better feedback and progress bar
    let feedback = "";
    if (gameMode === "countries") {
      // For countries mode: hit or miss feedback
      if (points === 1000) feedback = "🎯 Perfect! Correct country!";
      else feedback = "❌ Wrong country!";
    } else {
      // For cities mode: distance-based feedback
      if (distance < 50) feedback = "🎯 Perfect!";
      else if (distance < 200) feedback = "🔥 Excellent!";
      else if (distance < 500) feedback = "👍 Very good!";
      else if (distance < 1000) feedback = "👌 Good!";
      else if (distance < 2000) feedback = "😐 Not bad!";
      else feedback = "😅 Keep trying!";
    }
    
    const duration = 4000;
    toast.custom(
      (t) => (
        <div className="relative bg-primary text-primary-foreground px-6 py-4 rounded-lg shadow-lg min-w-[300px]">
          {/* Progress bar */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-primary-foreground/20 rounded-t-lg overflow-hidden">
            <div 
              className="h-full bg-primary-foreground"
              style={{
                animation: 'shrink 4s linear forwards'
              }}
            />
          </div>
          <div className="flex items-center gap-3 mt-1">
            <div className="text-lg font-bold">{feedback}</div>
            {gameMode !== "countries" && (
              <div className="text-sm">
                {distance.toFixed(0)}km away - +{points} points
              </div>
            )}
            {gameMode === "countries" && (
              <div className="text-sm">
                +{points} points
              </div>
            )}
          </div>
        </div>
      ),
      { duration }
    );
  };

  const handlePopulationGuess = (points: number) => {
    // Update player score
    const updatedPlayers = [...players];
    updatedPlayers[currentPlayerIndex].score += points;
    setPlayers(updatedPlayers);
    setIsShowingResult(true);
  };

  const handleFlagGuess = (points: number, isCorrect: boolean) => {
    // Update player score
    const updatedPlayers = [...players];
    updatedPlayers[currentPlayerIndex].score += points;
    setPlayers(updatedPlayers);
    setIsShowingResult(true);

    // Show feedback in learning mode
    if (learningMode && !isCorrect && currentFlagCountry) {
      setTimeout(() => {
        toast.info(`The correct answer was ${currentFlagCountry.name}`);
      }, 500);
    }
  };

  const handleNextTurn = () => {
    // Mark location/country as used
    if (isPopulationMode && currentPopulationCountry) {
      setUsedLocations((prev) => new Set([...prev, currentPopulationCountry.country]));
    } else if (isFlagMode && currentFlagCountry) {
      setUsedLocations((prev) => new Set([...prev, currentFlagCountry.name]));
    } else if (currentLocation) {
      setUsedLocations((prev) => new Set([...prev, currentLocation.displayName]));
    }

    // Move to next player
    const nextPlayerIndex = (currentPlayerIndex + 1) % players.length;
    setCurrentPlayerIndex(nextPlayerIndex);
    
    // If we're back to player 0, it means a round is complete
    if (nextPlayerIndex === 0) {
      // Check if we've completed all rounds
      if (currentRound >= totalTurns) {
        setGameOver(true);
        toast.success("Game Over! All rounds completed!");
        return;
      }
      // Increment round counter
      setCurrentRound((prev) => prev + 1);
    }
    
    // Select new location or country
    if (isPopulationMode) {
      selectNewPopulationCountry();
    } else if (isFlagMode) {
      selectNewFlagCountry();
    } else {
      selectNewLocation();
    }
  };

  if (gameOver) {
    const winner = players.reduce((prev, current) =>
      prev.score > current.score ? prev : current
    );

    // Update statistics
    import("@/lib/statistics").then(({ updateStatistics }) => {
      const maxPossibleScore = totalTurns * players.length * 1000; // Maximum possible score
      updateStatistics(gameMode, winner.score, maxPossibleScore);
    });

    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-gradient-to-br from-primary via-secondary to-accent p-4">
        <div className="w-full max-w-lg space-y-6 rounded-xl bg-card p-6 text-center shadow-[var(--shadow-game)] sm:p-12">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent sm:text-5xl">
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
            {[...players]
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

  // For flag recognition mode
  if (isFlagMode && currentFlagCountry && !gameOver) {
    return (
      <div className="relative min-h-[100dvh]">
        <FlagGuess 
          key={currentFlagCountry.name} 
          country={currentFlagCountry} 
          onGuess={handleFlagGuess}
          learningMode={learningMode}
        />
        
        <GameStatusBar
          currentRound={currentRound}
          totalTurns={totalTurns}
          playerName={players[currentPlayerIndex].name}
          learningMode={learningMode}
          onRestart={onRestart}
        />

        {isShowingResult && (
          <div className="absolute bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-1/2 z-50 -translate-x-1/2">
            <Button
              onClick={handleNextTurn}
              size="lg"
              className="bg-gradient-to-r from-accent to-primary shadow-[var(--shadow-game)] text-lg px-8"
            >
              Next Turn →
            </Button>
          </div>
        )}

        {/* ScoreBoard at the bottom */}
        <div className="fixed inset-x-0 bottom-0 z-40">
          <ScoreBoard players={players} currentPlayerIndex={currentPlayerIndex} />
        </div>
      </div>
    );
  }

  // For population-based modes, show different UI
  if (isPopulationMode && currentPopulationCountry && !gameOver) {
    if (!isShowingResult) {
      return (
        <div className="relative min-h-[100dvh]">
          {gameMode === "population" ? (
            <PopulationGuess 
              key={currentPopulationCountry.country} 
              country={currentPopulationCountry} 
              onGuess={handlePopulationGuess}
              learningMode={learningMode}
            />
          ) : (
            <RankGuess 
              key={currentPopulationCountry.country} 
              country={currentPopulationCountry} 
              onGuess={handlePopulationGuess}
              learningMode={learningMode}
            />
          )}
          
          <GameStatusBar
            currentRound={currentRound}
            totalTurns={totalTurns}
            playerName={players[currentPlayerIndex].name}
            learningMode={learningMode}
            onRestart={onRestart}
          />

          {/* ScoreBoard at the bottom */}
          <div className="fixed inset-x-0 bottom-0 z-40">
            <ScoreBoard players={players} currentPlayerIndex={currentPlayerIndex} />
          </div>
        </div>
      );
    } else {
      // Show next turn button after guess
      return (
        <div className="relative min-h-[100dvh]">
          {gameMode === "population" ? (
            <PopulationGuess 
              key={currentPopulationCountry.country} 
              country={currentPopulationCountry} 
              onGuess={handlePopulationGuess}
              learningMode={learningMode}
            />
          ) : (
            <RankGuess 
              key={currentPopulationCountry.country} 
              country={currentPopulationCountry} 
              onGuess={handlePopulationGuess}
              learningMode={learningMode}
            />
          )}
          
          <GameStatusBar
            currentRound={currentRound}
            totalTurns={totalTurns}
            playerName={players[currentPlayerIndex].name}
            learningMode={learningMode}
            onRestart={onRestart}
          />

          <div className="absolute bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-1/2 z-50 -translate-x-1/2">
            <Button
              onClick={handleNextTurn}
              size="lg"
              className="bg-gradient-to-r from-accent to-primary shadow-[var(--shadow-game)] text-lg px-8"
            >
              Next Turn →
            </Button>
          </div>

          {/* ScoreBoard at the bottom */}
          <div className="fixed inset-x-0 bottom-0 z-40">
            <ScoreBoard players={players} currentPlayerIndex={currentPlayerIndex} />
          </div>
        </div>
      );
    }
  }

  // Original map-based gameplay
  return (
    <div className="flex h-[100dvh] min-h-0 flex-col overflow-hidden bg-map-bg">
      <header className="relative z-30 grid shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b bg-card/95 px-2 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] shadow-md backdrop-blur sm:gap-3 sm:p-2 lg:gap-4 lg:p-4">
        <div className="rounded-lg border border-primary/30 bg-primary/10 px-2 py-1 text-center sm:px-3 sm:py-1.5 lg:px-4 lg:py-2">
          <div className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground sm:text-xs">Round</div>
          <div className="text-base font-extrabold leading-tight text-primary sm:text-2xl">{currentRound}/{totalTurns}</div>
        </div>

        {currentLocation && (
          <div className="min-w-0 text-center">
            <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground sm:text-sm">
              Find this {gameMode === "cities" ? "city" : "country"}
            </div>
            <div className="break-words text-base font-black leading-tight text-primary sm:text-2xl lg:text-3xl">
              {gameMode === "cities" && hideCountryName && "name" in currentLocation
                ? currentLocation.name
                : currentLocation.displayName}
            </div>
            <div className="truncate text-[11px] font-semibold text-foreground/70 sm:text-sm">
              {players[currentPlayerIndex].name}&apos;s turn
            </div>
          </div>
        )}

        <Button variant="outline" size="icon" onClick={onRestart} className="h-10 w-10 shrink-0 sm:h-11 sm:w-auto sm:px-4" aria-label="Restart game">
          <span className="hidden sm:inline">Restart</span>
          <span className="text-lg sm:hidden" aria-hidden="true">↻</span>
        </Button>
      </header>

      <div className="relative min-h-0 flex-1">
        <MapView
          onMapClick={handleMapClick}
          lastGuess={lastGuess}
          showingResult={isShowingResult}
        />
        
        {isShowingResult && lastGuess && (
          <div className="absolute bottom-4 left-1/2 z-30 -translate-x-1/2 sm:bottom-8">
            <Button
              onClick={handleNextTurn}
              size="lg"
              className="bg-gradient-to-r from-accent to-primary shadow-[var(--shadow-game)] text-base md:text-lg px-6 md:px-8 h-12 md:h-auto"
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
