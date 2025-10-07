import { useState } from "react";
import { PlayerSetup } from "@/components/PlayerSetup";
import { GameBoard } from "@/components/GameBoard";

const Index = () => {
  const [gameStarted, setGameStarted] = useState(false);
  const [players, setPlayers] = useState<{ name: string }[]>([]);

  const handleStartGame = (playersList: { name: string }[]) => {
    setPlayers(playersList);
    setGameStarted(true);
  };

  const handleRestart = () => {
    setGameStarted(false);
    setPlayers([]);
  };

  if (!gameStarted) {
    return <PlayerSetup onStartGame={handleStartGame} />;
  }

  return <GameBoard players={players} onRestart={handleRestart} />;
};

export default Index;
