import { lazy, Suspense, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { PlayerSetup } from "@/components/PlayerSetup";
import { GameMode } from "@/data/locations";

const loadGameBoard = () => import("@/components/GameBoard").then((mod) => ({ default: mod.GameBoard }));
const GameBoard = lazy(loadGameBoard);

const Index = () => {
  const [gameStarted, setGameStarted] = useState(false);
  const [players, setPlayers] = useState<{ name: string }[]>([]);
  const [totalTurns, setTotalTurns] = useState(10);
  const [gameMode, setGameMode] = useState<GameMode>("countries");
  const [radiusMultiplier, setRadiusMultiplier] = useState(1);
  const [hideCountryName, setHideCountryName] = useState(false);
  const [learningMode, setLearningMode] = useState(false);
  const [soloPractice, setSoloPractice] = useState(false);

  // Warm the game + map chunk in idle time after initial landing render for instant start.
  useEffect(() => {
    if (gameStarted) return;
    const warm = () => void loadGameBoard();
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(warm, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = window.setTimeout(warm, 600);
    return () => window.clearTimeout(timer);
  }, [gameStarted]);

  const handleStartGame = (playersList: { name: string }[], turns: number, mode: GameMode, radius: number, hideCountry: boolean, learning: boolean, solo = false) => {
    setPlayers(playersList);
    setTotalTurns(turns);
    setGameMode(mode);
    setRadiusMultiplier(radius);
    setHideCountryName(hideCountry);
    setLearningMode(learning);
    setSoloPractice(solo);
    setGameStarted(true);
  };

  const handleRestart = () => {
    setGameStarted(false);
    setPlayers([]);
    setSoloPractice(false);
  };

  if (!gameStarted) {
    return <PlayerSetup onStartGame={handleStartGame} />;
  }

  return (
    <Suspense
      fallback={
        <div className="geo-backdrop flex min-h-[100dvh] items-center justify-center">
          <Loader2 className="h-9 w-9 animate-spin text-white" aria-label="Loading game" />
        </div>
      }
    >
      <GameBoard
        players={players}
        totalTurns={totalTurns}
        gameMode={gameMode}
        radiusMultiplier={radiusMultiplier}
        hideCountryName={hideCountryName}
        learningMode={learningMode}
        soloPractice={soloPractice}
        onRestart={handleRestart}
      />
    </Suspense>
  );
};

export default Index;
