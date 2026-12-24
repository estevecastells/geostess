import { useState, useEffect, useRef, useCallback } from "react";
import { MapView } from "./MapView";
import { ScoreBoard } from "./ScoreBoard";
import { PopulationGuess } from "./PopulationGuess";
import { RankGuess } from "./RankGuess";
import { FlagGuess } from "./FlagGuess";
import { Button } from "@/components/ui/button";
import { getLocations, GameMode, Location } from "@/data/locations";
import { populationData, PopulationData } from "@/data/population";
import { countries, Country } from "@/data/countries";
import { calculateCityPoints, calculateCountryPoints, calculateDistance } from "@/lib/scoring";
import { updateStatistics } from "@/lib/statistics";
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
  soloPractice?: boolean;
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
  soloPractice: boolean;
  onRestart: () => void;
}

const GameStatusBar = ({ currentRound, totalTurns, playerName, learningMode, soloPractice, onRestart }: GameStatusBarProps) => (
  <div className="fixed inset-x-0 top-0 z-50 border-b bg-card/95 px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] shadow-md backdrop-blur">
    <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Round {currentRound} / {totalTurns}
        </div>
        <div className="truncate text-sm font-bold text-foreground">{soloPractice ? "Your turn" : <>{playerName}&apos;s turn</>}</div>
        {learningMode && <div className="text-[11px] font-semibold text-accent">🎓 Learning Mode</div>}
      </div>
      <Button variant="outline" size="sm" onClick={onRestart} className="shrink-0">
        Restart
      </Button>
    </div>
  </div>
);

export const GameBoard = ({ players: initialPlayers, totalTurns, gameMode, radiusMultiplier, hideCountryName, learningMode, soloPractice = false, onRestart }: GameBoardProps) => {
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
  const statsRecordedRef = useRef(false);

  const isPopulationMode = gameMode === "population" || gameMode === "rank";
  const isFlagMode = gameMode === "flags";

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, []);

  const initializedRef = useRef(false);
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    if (isPopulationMode) {
      selectNewPopulationCountry();
    } else if (isFlagMode) {
      selectNewFlagCountry();
    } else {
      selectNewLocation();
    }
    // Initial round pick runs once on mount for the active gameMode
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!gameOver || statsRecordedRef.current) return;
    statsRecordedRef.current = true;
    const topScore = Math.max(...players.map((player) => player.score));
    const maxPossibleScore = totalTurns * 1000;
    updateStatistics(gameMode, topScore, maxPossibleScore);
  }, [gameMode, gameOver, players, totalTurns]);

  const pickNextItem = <T,>(items: T[], getKey: (item: T) => string, usedSet: Set<string>, lastKey?: string): { selected: T; nextUsed: Set<string> } | null => {
    if (items.length === 0) return null;
    const available = items.filter((item) => !usedSet.has(getKey(item)));
    if (available.length > 0) {
      const selected = available[Math.floor(Math.random() * available.length)];
      return { selected, nextUsed: usedSet };
    }
    // Pool exhausted (e.g. long multiplayer game): start a fresh cycle without repeating the just-played item when possible
    const freshPool = items.length > 1 && lastKey
      ? items.filter((item) => getKey(item) !== lastKey)
      : items;
    const selected = freshPool[Math.floor(Math.random() * freshPool.length)];
    return { selected, nextUsed: new Set<string>() };
  };

  const selectNewPopulationCountry = (usedSet: Set<string> = usedLocations, lastKey?: string) => {
    const picked = pickNextItem(populationCountries, (c) => c.country, usedSet, lastKey);
    if (!picked) {
      setGameOver(true);
      toast.success("Game Over! All countries used!");
      return;
    }
    if (picked.nextUsed !== usedSet) setUsedLocations(picked.nextUsed);
    setCurrentPopulationCountry(picked.selected);
    setIsShowingResult(false);
  };

  const selectNewFlagCountry = (usedSet: Set<string> = usedLocations, lastKey?: string) => {
    const picked = pickNextItem(flagCountries, (c) => c.name, usedSet, lastKey);
    if (!picked) {
      setGameOver(true);
      toast.success("Game Over! All flags guessed!");
      return;
    }
    if (picked.nextUsed !== usedSet) setUsedLocations(picked.nextUsed);
    setCurrentFlagCountry(picked.selected);
    setIsShowingResult(false);
  };

  const selectNewLocation = (usedSet: Set<string> = usedLocations, lastKey?: string) => {
    const picked = pickNextItem(locations, (loc) => loc.displayName, usedSet, lastKey);
    if (!picked) {
      setGameOver(true);
      toast.success(`Game Over! All ${gameMode} guessed!`);
      return;
    }
    if (picked.nextUsed !== usedSet) setUsedLocations(picked.nextUsed);
    setCurrentLocation(picked.selected);
    setLastGuess(null);
    setIsShowingResult(false);
  };

  const calculatePoints = (distance: number, clickedCountryId?: string): number => {
    if (gameMode === "countries") {
      const targetCountryName = currentLocation?.name || currentLocation?.displayName || "";
      return calculateCountryPoints(clickedCountryId, targetCountryName);
    }
    return calculateCityPoints(distance, radiusMultiplier);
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

    // Update player score and distance immutably
    setPlayers((prev) =>
      prev.map((player, index) =>
        index === currentPlayerIndex
          ? { ...player, score: player.score + points, lastDistance: distance }
          : player,
      ),
    );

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
    
    const duration = 3000;
    toast.custom(
      () => (
        <div className="relative w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-white/20 bg-slate-950/90 px-4 py-3 text-white shadow-2xl backdrop-blur">
          {/* Progress bar */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-primary-foreground/20 rounded-t-lg overflow-hidden">
            <div 
              className="h-full bg-primary-foreground"
              style={{
                animation: 'shrink 3s linear forwards'
              }}
            />
          </div>
          <div className="mt-1 flex items-center justify-between gap-3">
            <div className="text-sm font-black sm:text-base">{feedback}</div>
            {gameMode !== "countries" && (
              <div className="shrink-0 text-xs font-bold text-sky-100 sm:text-sm">
                {distance.toFixed(0)} km · +{points} pts
              </div>
            )}
            {gameMode === "countries" && (
              <div className="shrink-0 text-xs font-bold text-sky-100 sm:text-sm">
                +{points} pts
              </div>
            )}
          </div>
        </div>
      ),
      { duration, position: "top-center", unstyled: true, style: { marginTop: "6.25rem" } }
    );
  };

  const handlePopulationGuess = (points: number) => {
    setPlayers((prev) =>
      prev.map((player, index) =>
        index === currentPlayerIndex ? { ...player, score: player.score + points } : player,
      ),
    );
    setIsShowingResult(true);
  };

  const handleFlagGuess = (points: number, isCorrect: boolean) => {
    setPlayers((prev) =>
      prev.map((player, index) =>
        index === currentPlayerIndex ? { ...player, score: player.score + points } : player,
      ),
    );
    setIsShowingResult(true);

    // Show feedback in learning mode
    if (learningMode && !isCorrect && currentFlagCountry) {
      setTimeout(() => {
        toast.info(`The correct answer was ${currentFlagCountry.name}`);
      }, 500);
    }
  };

  const handleNextTurn = useCallback(() => {
    // Mark location/country as used and pass the updated set synchronously to avoid immediate repeats
    const nextUsed = new Set(usedLocations);
    let lastKey: string | undefined;
    if (isPopulationMode && currentPopulationCountry) {
      lastKey = currentPopulationCountry.country;
      nextUsed.add(lastKey);
    } else if (isFlagMode && currentFlagCountry) {
      lastKey = currentFlagCountry.name;
      nextUsed.add(lastKey);
    } else if (currentLocation) {
      lastKey = currentLocation.displayName;
      nextUsed.add(lastKey);
    }
    setUsedLocations(nextUsed);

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
      selectNewPopulationCountry(nextUsed, lastKey);
    } else if (isFlagMode) {
      selectNewFlagCountry(nextUsed, lastKey);
    } else {
      selectNewLocation(nextUsed, lastKey);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentFlagCountry, currentLocation, currentPlayerIndex, currentPopulationCountry, currentRound, isFlagMode, isPopulationMode, players.length, totalTurns, usedLocations]);

  // Allow pressing Enter to advance cleanly after a result is revealed (deferred one frame to ignore the submit Enter).
  useEffect(() => {
    if (!isShowingResult || gameOver) return;
    let armed = false;
    const rafId = requestAnimationFrame(() => {
      armed = true;
    });
    const onKeyDown = (event: KeyboardEvent) => {
      if (!armed || event.repeat || event.key !== "Enter") return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "BUTTON" || target.tagName === "INPUT" || target.tagName === "A")) return;
      event.preventDefault();
      handleNextTurn();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [gameOver, handleNextTurn, isShowingResult]);

  if (gameOver) {
    const topScore = Math.max(...players.map((player) => player.score));
    const winners = players.filter((player) => player.score === topScore);
    const winner = winners[0];

    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-gradient-to-br from-primary via-secondary to-accent p-4">
        <div className="w-full max-w-lg space-y-6 rounded-xl bg-card p-6 text-center shadow-[var(--shadow-game)] sm:p-12">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent sm:text-5xl">
            {soloPractice ? "Practice complete!" : "Game Over!"}
          </h1>
          <div className="space-y-4">
            {soloPractice ? (
              <p className="text-2xl">Your score: <span className="font-bold text-primary">{winner.score} points</span></p>
            ) : (
              <>
                <p className="text-2xl">
                  {winners.length > 1 ? "🤝 Tie: " : "🏆 Winner: "}
                  <span className="font-bold text-primary">{winners.map((player) => player.name).join(" & ")}</span>
                </p>
                <p className="text-xl text-muted-foreground">with {winner.score} points!</p>
              </>
            )}
          </div>
          {!soloPractice && <div className="space-y-2 pt-4">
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
          </div>}
          <Button
            onClick={onRestart}
            size="lg"
            className="mt-6 bg-gradient-to-r from-primary to-secondary"
          >
            {soloPractice ? "Back to start" : "Set up another game"}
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
          soloPractice={soloPractice}
          onRestart={onRestart}
        />

        {isShowingResult && (
          <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-1/2 z-50 -translate-x-1/2">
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
          soloPractice={soloPractice}
          onRestart={onRestart}
        />

        {isShowingResult && (
          <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-1/2 z-50 -translate-x-1/2">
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
              {soloPractice ? "Your turn" : <>{players[currentPlayerIndex].name}&apos;s turn</>}
            </div>
            {learningMode && <div className="text-[9px] font-bold uppercase tracking-wide text-accent sm:text-[11px]">🎓 Learning Mode</div>}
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
          showMicrostates={gameMode === "countries"}
          isExactCountryHit={gameMode === "countries" && lastGuess?.points === 1000}
          resultPoints={lastGuess?.points}
          instruction={learningMode ? "Place your guess · the answer appears after" : undefined}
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
