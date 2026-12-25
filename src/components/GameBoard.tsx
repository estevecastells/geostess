import { useState, useEffect, useRef, useCallback } from "react";
import { Flame, Timer } from "lucide-react";
import { MapView } from "./MapView";
import { ScoreBoard } from "./ScoreBoard";
import { PopulationGuess } from "./PopulationGuess";
import { RankGuess } from "./RankGuess";
import { FlagGuess } from "./FlagGuess";
import { ThemeAndSoundControls } from "./ThemeAndSoundControls";
import { Button } from "@/components/ui/button";
import { getLocations, GameMode, Location } from "@/data/locations";
import { populationData, PopulationData } from "@/data/population";
import { countries, Country } from "@/data/countries";
import { filterCountriesByRegion, filterLocationsByRegion, getCountryRegion, type RegionId } from "@/data/regions";
import { calculateCityPoints, calculateCountryPoints, calculateDistance } from "@/lib/scoring";
import { recordBestStreak, updateStatistics } from "@/lib/statistics";
import { playCorrectSound, playGoodSound, playTickSound, playVictorySound, playWrongSound } from "@/lib/sound";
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
  region?: RegionId;
  streakMode?: boolean;
  turnSeconds?: number;
  onRestart: () => void;
}

interface GuessResult {
  location: Location;
  guessLat: number;
  guessLng: number;
  distance: number;
  points: number;
  clickedCountryId?: string;
}

interface GameStatusBarProps {
  currentRound: number;
  totalTurns: number;
  playerName: string;
  learningMode: boolean;
  soloPractice: boolean;
  timeLeft: number | null;
  onRestart: () => void;
}

const GameStatusBar = ({ currentRound, totalTurns, playerName, learningMode, soloPractice, timeLeft, onRestart }: GameStatusBarProps) => (
  <div className="fixed inset-x-0 top-0 z-50 border-b bg-card/95 px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] shadow-md backdrop-blur">
    <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Round {currentRound} / {totalTurns}
        </div>
        <div className="truncate text-sm font-bold text-foreground">{soloPractice ? "Your turn" : <>{playerName}&apos;s turn</>}</div>
        {learningMode && <div className="text-[11px] font-semibold text-accent">🎓 Learning Mode</div>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {timeLeft !== null && (
          <div
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-black tabular-nums ${
              timeLeft <= 5 ? "animate-pulse border-destructive/40 bg-destructive/15 text-destructive" : "border-primary/30 bg-primary/10 text-primary"
            }`}
            aria-label={`${timeLeft} seconds remaining`}
          >
            <Timer className="h-3.5 w-3.5" aria-hidden="true" />
            {timeLeft}s
          </div>
        )}
        <ThemeAndSoundControls className="hidden sm:inline-flex" />
        <Button variant="outline" size="sm" onClick={onRestart} className="shrink-0">
          Restart
        </Button>
      </div>
    </div>
  </div>
);

export const GameBoard = ({
  players: initialPlayers,
  totalTurns,
  gameMode,
  radiusMultiplier,
  hideCountryName,
  learningMode,
  soloPractice = false,
  region = "all",
  streakMode = false,
  turnSeconds = 0,
  onRestart,
}: GameBoardProps) => {
  const [players, setPlayers] = useState<Player[]>(initialPlayers.map((p) => ({ ...p, score: 0 })));
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [currentLocation, setCurrentLocation] = useState<Location | null>(null);
  const [currentPopulationCountry, setCurrentPopulationCountry] = useState<PopulationData | null>(null);
  const [currentFlagCountry, setCurrentFlagCountry] = useState<Country | null>(null);
  const [usedLocations, setUsedLocations] = useState<Set<string>>(new Set());
  const [lastGuess, setLastGuess] = useState<GuessResult | null>(null);
  const [isShowingResult, setIsShowingResult] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [currentRound, setCurrentRound] = useState(1);
  const [currentStreak, setCurrentStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [streakEnded, setStreakEnded] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number | null>(turnSeconds > 0 ? turnSeconds : null);
  const [locations] = useState<Location[]>(() => filterLocationsByRegion(getLocations(gameMode), region));
  const [populationCountries] = useState<PopulationData[]>(() => {
    if (region === "all") return populationData;
    const filtered = populationData.filter((c) => getCountryRegion(c.country) === region);
    return filtered.length > 0 ? filtered : populationData;
  });
  const [flagCountries] = useState<Country[]>(() => filterCountriesByRegion(countries, region));
  const statsRecordedRef = useRef(false);

  const isPopulationMode = gameMode === "population" || gameMode === "rank";
  const isFlagMode = gameMode === "flags";

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, []);

  const pickNextItem = <T,>(items: T[], getKey: (item: T) => string, usedSet: Set<string>, lastKey?: string): { selected: T; nextUsed: Set<string> } | null => {
    if (items.length === 0) return null;
    const available = items.filter((item) => !usedSet.has(getKey(item)));
    if (available.length > 0) {
      const selected = available[Math.floor(Math.random() * available.length)];
      return { selected, nextUsed: usedSet };
    }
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
    setTimedOut(false);
    setTimeLeft(turnSeconds > 0 ? turnSeconds : null);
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
    setTimedOut(false);
    setTimeLeft(turnSeconds > 0 ? turnSeconds : null);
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
    setTimedOut(false);
    setTimeLeft(turnSeconds > 0 ? turnSeconds : null);
  };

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!gameOver || statsRecordedRef.current) return;
    statsRecordedRef.current = true;
    playVictorySound();
    if (streakMode) {
      setBestStreak(recordBestStreak(currentStreak));
    }
    const topScore = Math.max(...players.map((player) => player.score));
    const maxPossibleScore = streakMode ? Math.max(1000, currentRound * 1000) : totalTurns * 1000;
    updateStatistics(gameMode, topScore, maxPossibleScore);
  }, [currentRound, currentStreak, gameMode, gameOver, players, streakMode, totalTurns]);

  // Optional per-turn countdown timer
  useEffect(() => {
    if (turnSeconds <= 0 || isShowingResult || gameOver || timeLeft === null) return;
    if (timeLeft <= 0) {
      playWrongSound();
      if (!isPopulationMode && !isFlagMode && currentLocation) {
        setLastGuess({
          location: currentLocation,
          guessLat: currentLocation.lat,
          guessLng: currentLocation.lng,
          distance: 0,
          points: 0,
        });
      }
      if (streakMode) setStreakEnded(true);
      setTimedOut(true);
      setIsShowingResult(true);
      toast.info("⏱ Time's up! +0 pts");
      return;
    }
    if (timeLeft <= 5) playTickSound();
    const timer = window.setTimeout(() => setTimeLeft((prev) => (prev !== null ? prev - 1 : null)), 1000);
    return () => window.clearTimeout(timer);
  }, [currentLocation, gameOver, isFlagMode, isPopulationMode, isShowingResult, streakMode, timeLeft, turnSeconds]);

  const calculatePoints = (distance: number, clickedCountryId?: string): number => {
    if (gameMode === "countries") {
      const targetCountryName = currentLocation?.name || currentLocation?.displayName || "";
      return calculateCountryPoints(clickedCountryId, targetCountryName);
    }
    return calculateCityPoints(distance, radiusMultiplier);
  };

  const handleMapClick = (lat: number, lng: number, clickedCountryId?: string) => {
    if (!currentLocation || isShowingResult) return;

    const distance = calculateDistance(lat, lng, currentLocation.lat, currentLocation.lng);
    const points = calculatePoints(distance, clickedCountryId);

    const result: GuessResult = {
      location: currentLocation,
      guessLat: lat,
      guessLng: lng,
      distance,
      points,
      clickedCountryId,
    };

    setLastGuess(result);
    setIsShowingResult(true);

    if (points === 1000) playCorrectSound();
    else if (points >= 500) playGoodSound();
    else playWrongSound();

    if (streakMode) {
      if (points === 1000) {
        const nextStreak = currentStreak + 1;
        setCurrentStreak(nextStreak);
        setBestStreak(recordBestStreak(nextStreak));
      } else {
        setStreakEnded(true);
      }
    }

    setPlayers((prev) =>
      prev.map((player, index) =>
        index === currentPlayerIndex
          ? { ...player, score: player.score + points, lastDistance: distance }
          : player,
      ),
    );

    let feedback = "";
    if (gameMode === "countries") {
      if (points === 1000) feedback = "🎯 Perfect! Correct country!";
      else if (clickedCountryId) feedback = `❌ That was ${clickedCountryId}`;
      else feedback = "❌ Wrong country!";
    } else {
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
          <div className="absolute left-0 right-0 top-0 h-1 overflow-hidden rounded-t-lg bg-primary-foreground/20">
            <div className="h-full bg-primary-foreground" style={{ animation: "shrink 3s linear forwards" }} />
          </div>
          <div className="mt-1 flex items-center justify-between gap-3">
            <div className="truncate text-sm font-black sm:text-base">{feedback}</div>
            {gameMode !== "countries" ? (
              <div className="shrink-0 text-xs font-bold text-sky-100 sm:text-sm">
                {distance.toFixed(0)} km · +{points} pts
              </div>
            ) : (
              <div className="shrink-0 text-xs font-bold text-sky-100 sm:text-sm">
                +{points} pts
              </div>
            )}
          </div>
        </div>
      ),
      { duration, position: "top-center", unstyled: true, style: { marginTop: "6.25rem" } },
    );
  };

  const handlePopulationGuess = (points: number) => {
    if (isShowingResult) return;
    if (points >= 800) playCorrectSound();
    else if (points >= 400) playGoodSound();
    else playWrongSound();

    setPlayers((prev) =>
      prev.map((player, index) =>
        index === currentPlayerIndex ? { ...player, score: player.score + points } : player,
      ),
    );
    setIsShowingResult(true);
  };

  const handleFlagGuess = (points: number, isCorrect: boolean) => {
    if (isShowingResult) return;
    if (isCorrect) playCorrectSound();
    else playWrongSound();

    setPlayers((prev) =>
      prev.map((player, index) =>
        index === currentPlayerIndex ? { ...player, score: player.score + points } : player,
      ),
    );
    setIsShowingResult(true);

    if (learningMode && !isCorrect && currentFlagCountry) {
      setTimeout(() => {
        toast.info(`The correct answer was ${currentFlagCountry.name}`);
      }, 500);
    }
  };

  const handleNextTurn = useCallback(() => {
    if (streakMode && streakEnded) {
      setGameOver(true);
      return;
    }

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

    const nextPlayerIndex = (currentPlayerIndex + 1) % players.length;
    setCurrentPlayerIndex(nextPlayerIndex);

    if (nextPlayerIndex === 0) {
      if (!streakMode && currentRound >= totalTurns) {
        setGameOver(true);
        toast.success("Game Over! All rounds completed!");
        return;
      }
      setCurrentRound((prev) => prev + 1);
    }

    if (isPopulationMode) {
      selectNewPopulationCountry(nextUsed, lastKey);
    } else if (isFlagMode) {
      selectNewFlagCountry(nextUsed, lastKey);
    } else {
      selectNewLocation(nextUsed, lastKey);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentFlagCountry, currentLocation, currentPlayerIndex, currentPopulationCountry, currentRound, isFlagMode, isPopulationMode, players.length, streakEnded, streakMode, totalTurns, usedLocations]);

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
          <h1 className="bg-gradient-to-r from-primary to-accent bg-clip-text text-4xl font-bold text-transparent sm:text-5xl">
            {streakMode ? "Streak ended!" : soloPractice ? "Practice complete!" : "Game Over!"}
          </h1>
          <div className="space-y-4">
            {streakMode ? (
              <>
                <p className="text-3xl font-black text-accent">🔥 {currentStreak} in a row</p>
                <p className="text-base text-muted-foreground">
                  Personal best: <span className="font-bold text-foreground">{Math.max(bestStreak, currentStreak)}</span>
                </p>
              </>
            ) : soloPractice ? (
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
          {!soloPractice && !streakMode && (
            <div className="space-y-2 pt-4">
              <p className="font-semibold">Final Scores:</p>
              {[...players]
                .sort((a, b) => b.score - a.score)
                .map((player, index) => (
                  <div key={player.name} className="flex justify-between px-8">
                    <span>{index + 1}. {player.name}</span>
                    <span className="font-bold">{player.score}</span>
                  </div>
                ))}
            </div>
          )}
          <Button onClick={onRestart} size="lg" className="mt-6 bg-gradient-to-r from-primary to-secondary">
            {soloPractice || streakMode ? "Back to start" : "Set up another game"}
          </Button>
        </div>
      </div>
    );
  }

  if (isFlagMode && currentFlagCountry && !gameOver) {
    return (
      <div className="relative min-h-[100dvh]">
        {timedOut ? (
          <div className="flex min-h-[100dvh] items-center justify-center bg-gradient-to-br from-primary via-secondary to-accent px-3 pb-36 pt-24 sm:p-4 sm:py-24">
            <div className="w-full max-w-lg space-y-4 rounded-xl bg-card p-6 text-center shadow-[var(--shadow-game)] sm:p-8">
              <p className="text-sm font-black uppercase tracking-widest text-destructive">Time&apos;s up</p>
              <p className="inline-flex rounded-full bg-destructive/10 px-3 py-1 text-sm font-bold tabular-nums text-destructive">+0 pts</p>
              <p className="text-lg text-muted-foreground">
                The correct answer was: <span className="font-bold text-primary">{currentFlagCountry.name}</span>
              </p>
            </div>
          </div>
        ) : (
          <FlagGuess
            key={`${currentRound}-${currentPlayerIndex}-${currentFlagCountry.name}`}
            country={currentFlagCountry}
            onGuess={handleFlagGuess}
            learningMode={learningMode}
          />
        )}

        <GameStatusBar
          currentRound={currentRound}
          totalTurns={totalTurns}
          playerName={players[currentPlayerIndex].name}
          learningMode={learningMode}
          soloPractice={soloPractice}
          timeLeft={timeLeft}
          onRestart={onRestart}
        />

        {isShowingResult && (
          <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-1/2 z-50 -translate-x-1/2">
            <Button
              onClick={handleNextTurn}
              size="lg"
              className="bg-gradient-to-r from-accent to-primary px-8 text-lg shadow-[var(--shadow-game)]"
            >
              Next Turn →
            </Button>
          </div>
        )}

        <div className="fixed inset-x-0 bottom-0 z-40">
          <ScoreBoard players={players} currentPlayerIndex={currentPlayerIndex} />
        </div>
      </div>
    );
  }

  if (isPopulationMode && currentPopulationCountry && !gameOver) {
    return (
      <div className="relative min-h-[100dvh]">
        {timedOut ? (
          <div className="flex min-h-[100dvh] items-center justify-center bg-gradient-to-br from-primary via-secondary to-accent px-3 pb-36 pt-24 sm:p-4 sm:py-24">
            <div className="w-full max-w-lg space-y-4 rounded-xl bg-card p-6 text-center shadow-[var(--shadow-game)] sm:p-8">
              <p className="text-sm font-black uppercase tracking-widest text-destructive">Time&apos;s up</p>
              <p className="inline-flex rounded-full bg-destructive/10 px-3 py-1 text-sm font-bold tabular-nums text-destructive">+0 pts</p>
              <h2 className="text-2xl font-bold text-foreground">{currentPopulationCountry.country}</h2>
              <p className="text-lg text-muted-foreground">
                {gameMode === "population"
                  ? <>Actual population: <span className="font-bold text-primary">{currentPopulationCountry.population2024.toLocaleString()}</span></>
                  : <>Actual world rank: <span className="font-bold text-primary">#{currentPopulationCountry.worldRank}</span></>}
              </p>
            </div>
          </div>
        ) : gameMode === "population" ? (
          <PopulationGuess
            key={`${currentRound}-${currentPlayerIndex}-${currentPopulationCountry.country}`}
            country={currentPopulationCountry}
            onGuess={handlePopulationGuess}
            learningMode={learningMode}
          />
        ) : (
          <RankGuess
            key={`${currentRound}-${currentPlayerIndex}-${currentPopulationCountry.country}`}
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
          timeLeft={timeLeft}
          onRestart={onRestart}
        />

        {isShowingResult && (
          <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-1/2 z-50 -translate-x-1/2">
            <Button
              onClick={handleNextTurn}
              size="lg"
              className="bg-gradient-to-r from-accent to-primary px-8 text-lg shadow-[var(--shadow-game)]"
            >
              Next Turn →
            </Button>
          </div>
        )}

        <div className="fixed inset-x-0 bottom-0 z-40">
          <ScoreBoard players={players} currentPlayerIndex={currentPlayerIndex} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[100dvh] min-h-0 flex-col overflow-hidden bg-map-bg">
      <header className="relative z-30 grid shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b bg-card/95 px-2 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] shadow-md backdrop-blur sm:gap-3 sm:p-2 lg:gap-4 lg:p-4">
        <div className="flex items-center gap-1.5">
          {streakMode ? (
            <div className="rounded-lg border border-accent/40 bg-accent/15 px-2.5 py-1 text-center sm:px-3.5 sm:py-1.5">
              <div className="flex items-center justify-center gap-1 text-[9px] font-bold uppercase tracking-wide text-accent sm:text-xs">
                <Flame className="h-3 w-3" aria-hidden="true" /> Streak
              </div>
              <div className="text-base font-extrabold leading-tight text-accent sm:text-2xl tabular-nums">{currentStreak}</div>
            </div>
          ) : (
            <div className="rounded-lg border border-primary/30 bg-primary/10 px-2 py-1 text-center sm:px-3 sm:py-1.5 lg:px-4 lg:py-2">
              <div className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground sm:text-xs">Round</div>
              <div className="text-base font-extrabold leading-tight text-primary sm:text-2xl">{currentRound}/{totalTurns}</div>
            </div>
          )}
          {timeLeft !== null && (
            <div
              className={`rounded-lg border px-2 py-1 text-center tabular-nums sm:px-2.5 sm:py-1.5 ${
                timeLeft <= 5 ? "animate-pulse border-destructive/40 bg-destructive/15 text-destructive" : "border-primary/30 bg-primary/10 text-primary"
              }`}
              aria-label={`${timeLeft} seconds remaining`}
            >
              <div className="text-[9px] font-semibold uppercase tracking-wide sm:text-xs">Time</div>
              <div className="text-base font-extrabold leading-tight sm:text-xl">{timeLeft}s</div>
            </div>
          )}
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
              {streakMode ? "Survival mode · 1 miss ends the run" : soloPractice ? "Your turn" : <>{players[currentPlayerIndex].name}&apos;s turn</>}
            </div>
            {learningMode && <div className="text-[9px] font-bold uppercase tracking-wide text-accent sm:text-[11px]">🎓 Learning Mode</div>}
          </div>
        )}

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <ThemeAndSoundControls className="hidden md:inline-flex" />
          <Button variant="outline" size="icon" onClick={onRestart} className="h-10 w-10 shrink-0 sm:h-11 sm:w-auto sm:px-4" aria-label="Restart game">
            <span className="hidden sm:inline">Restart</span>
            <span className="text-lg sm:hidden" aria-hidden="true">↻</span>
          </Button>
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
        <MapView
          onMapClick={handleMapClick}
          lastGuess={lastGuess}
          showingResult={isShowingResult}
          timedOut={timedOut}
          showMicrostates={gameMode === "countries"}
          isExactCountryHit={gameMode === "countries" && lastGuess?.points === 1000}
          resultPoints={lastGuess?.points}
          targetCountryName={gameMode === "countries" ? currentLocation?.name : undefined}
          clickedCountryName={gameMode === "countries" ? lastGuess?.clickedCountryId : undefined}
          instruction={learningMode ? "Place your guess · the answer appears after" : undefined}
        />

        {isShowingResult && lastGuess && (
          <div className="absolute bottom-4 left-1/2 z-30 -translate-x-1/2 sm:bottom-8">
            <Button
              onClick={handleNextTurn}
              size="lg"
              className="h-12 bg-gradient-to-r from-accent to-primary px-6 text-base shadow-[var(--shadow-game)] md:h-auto md:px-8 md:text-lg"
            >
              {streakMode && streakEnded ? "See streak result →" : "Next Turn →"}
            </Button>
          </div>
        )}
      </div>

      <ScoreBoard players={players} currentPlayerIndex={currentPlayerIndex} />
    </div>
  );
};
