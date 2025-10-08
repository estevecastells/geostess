import { useState, useEffect } from "react";
import { MapView } from "./MapView";
import { ScoreBoard } from "./ScoreBoard";
import { TurnIndicator } from "./TurnIndicator";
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

  // For flag recognition mode
  if (isFlagMode && currentFlagCountry && !gameOver) {
    return (
      <div className="relative min-h-screen">
        <FlagGuess 
          key={currentFlagCountry.name} 
          country={currentFlagCountry} 
          onGuess={handleFlagGuess}
          learningMode={learningMode}
        />
        
        {/* Overlay info */}
        <div className="fixed top-4 left-4 z-50 bg-card/95 backdrop-blur rounded-lg p-4 shadow-lg">
          <div className="text-xs text-muted-foreground mb-1">Round {currentRound} / {totalTurns}</div>
          <div className="text-sm font-bold">{players[currentPlayerIndex].name}'s turn</div>
          {learningMode && <div className="text-xs text-accent-foreground mt-1">🎓 Learning Mode</div>}
        </div>

        <div className="fixed top-4 right-4 z-50">
          <Button variant="outline" size="sm" onClick={onRestart}>
            Restart
          </Button>
        </div>

        {isShowingResult && (
          <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50">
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
        <div className="fixed bottom-0 left-0 right-0 z-40">
          <ScoreBoard players={players} currentPlayerIndex={currentPlayerIndex} />
        </div>
      </div>
    );
  }

  // For population-based modes, show different UI
  if (isPopulationMode && currentPopulationCountry && !gameOver) {
    if (!isShowingResult) {
      return (
        <div className="relative min-h-screen">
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
          
          {/* Overlay info */}
          <div className="fixed top-4 left-4 z-50 bg-card/95 backdrop-blur rounded-lg p-4 shadow-lg">
            <div className="text-xs text-muted-foreground mb-1">Round {currentRound} / {totalTurns}</div>
            <div className="text-sm font-bold">{players[currentPlayerIndex].name}'s turn</div>
            {learningMode && <div className="text-xs text-foreground mt-1">🎓 Learning Mode</div>}
          </div>

          <div className="fixed top-4 right-4 z-50">
            <Button variant="outline" size="sm" onClick={onRestart}>
              Restart
            </Button>
          </div>

          {/* ScoreBoard at the bottom */}
          <div className="fixed bottom-0 left-0 right-0 z-40">
            <ScoreBoard players={players} currentPlayerIndex={currentPlayerIndex} />
          </div>
        </div>
      );
    } else {
      // Show next turn button after guess
      return (
        <div className="relative min-h-screen">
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
          
          <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50">
            <Button
              onClick={handleNextTurn}
              size="lg"
              className="bg-gradient-to-r from-accent to-primary shadow-[var(--shadow-game)] text-lg px-8"
            >
              Next Turn →
            </Button>
          </div>

          {/* ScoreBoard at the bottom */}
          <div className="fixed bottom-0 left-0 right-0 z-40">
            <ScoreBoard players={players} currentPlayerIndex={currentPlayerIndex} />
          </div>
        </div>
      );
    }
  }

  // Original map-based gameplay
  return (
    <div className="h-screen flex flex-col bg-map-bg">
      <div className="flex items-center justify-between p-2 md:p-4 bg-card/95 backdrop-blur shadow-md">
        <div className="flex items-center gap-2 md:gap-4">
          <div className="px-2 md:px-4 py-1 md:py-2 bg-primary/10 rounded-lg border border-primary/30">
            <div className="text-[10px] md:text-xs text-muted-foreground font-medium">Round</div>
            <div className="text-lg md:text-2xl font-bold text-primary">{currentRound} / {totalTurns}</div>
          </div>
        </div>
        
        {currentLocation && (
          <div className="flex-1 text-center px-2">
            <div className="text-[10px] md:text-sm text-muted-foreground hidden md:block">Find:</div>
            <div className="font-bold text-primary text-xs md:text-lg truncate">
              {gameMode === "cities" && hideCountryName && 'name' in currentLocation
                ? currentLocation.name
                : currentLocation.displayName}
            </div>
          </div>
        )}
        
        <div className="flex items-center gap-2 md:gap-4">
          <div className="text-xs md:text-base text-right">
            <div className="text-[10px] md:text-xs text-muted-foreground hidden md:block">Current Turn:</div>
            <div className="font-bold text-primary truncate max-w-[80px] md:max-w-none">{players[currentPlayerIndex].name}</div>
          </div>
          <Button variant="outline" size="sm" onClick={onRestart} className="h-8 md:h-9 text-xs md:text-sm px-2 md:px-4">
            <span className="hidden sm:inline">Restart</span>
            <span className="sm:hidden">↻</span>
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
          <div className="absolute bottom-6 md:bottom-8 left-1/2 -translate-x-1/2 z-10">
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
