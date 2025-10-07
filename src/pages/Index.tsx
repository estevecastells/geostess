import { useState } from "react";
import { PlayerSetup } from "@/components/PlayerSetup";
import { GameBoard } from "@/components/GameBoard";

const Index = () => {
  const [gameStarted, setGameStarted] = useState(false);
  const [playerCount, setPlayerCount] = useState(0);

  const handleStartGame = (count: number) => {
    setPlayerCount(count);
    setGameStarted(true);
  };

  const handleRestart = () => {
    setGameStarted(false);
    setPlayerCount(0);
  };

  if (!gameStarted) {
    return <PlayerSetup onStartGame={handleStartGame} />;
  }

  return <GameBoard playerCount={playerCount} onRestart={handleRestart} />;
};

export default Index;
