interface Player {
  name: string;
  score: number;
}

interface TurnIndicatorProps {
  currentPlayer?: Player;
  totalPlayers: number;
}

export const TurnIndicator = ({ currentPlayer }: TurnIndicatorProps) => {
  if (!currentPlayer) {
    return null;
  }
  return (
    <div className="flex items-center gap-3 bg-gradient-to-r from-primary/10 to-secondary/10 px-4 py-2 rounded-lg border border-primary/20">
      <div className="flex items-center gap-2">
        <div className="w-2 h-2 bg-primary rounded-full animate-pulse" />
        <span className="text-sm font-medium text-muted-foreground">Current Turn:</span>
      </div>
      <span className="font-bold text-lg text-primary">{currentPlayer.name}</span>
    </div>
  );
};
