import { useState } from "react";
import { PlayerSetup } from "@/components/PlayerSetup";
import { GameBoard } from "@/components/GameBoard";
import { GameMode } from "@/data/locations";

const Index = () => {
  const [gameStarted, setGameStarted] = useState(false);
  const [players, setPlayers] = useState<{ name: string }[]>([]);
  const [totalTurns, setTotalTurns] = useState(10);
  const [gameMode, setGameMode] = useState<GameMode>("countries");
  const [radiusMultiplier, setRadiusMultiplier] = useState(1);

  const handleStartGame = (playersList: { name: string }[], turns: number, mode: GameMode, radius: number) => {
    setPlayers(playersList);
    setTotalTurns(turns);
    setGameMode(mode);
    setRadiusMultiplier(radius);
    setGameStarted(true);
  };

  const handleRestart = () => {
    setGameStarted(false);
    setPlayers([]);
  };

  if (!gameStarted) {
    return <PlayerSetup onStartGame={handleStartGame} />;
  }

  return <GameBoard players={players} totalTurns={totalTurns} gameMode={gameMode} radiusMultiplier={radiusMultiplier} onRestart={handleRestart} />;
};

export default Index;
