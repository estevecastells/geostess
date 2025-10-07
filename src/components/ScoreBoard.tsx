interface Player {
  name: string;
  score: number;
  lastDistance?: number;
}

interface ScoreBoardProps {
  players: Player[];
  currentPlayerIndex: number;
}

export const ScoreBoard = ({ players, currentPlayerIndex }: ScoreBoardProps) => {
  return (
    <div className="bg-card/95 backdrop-blur border-t p-3">
      <div className="flex items-center justify-center gap-6 flex-wrap">
        {players.map((player, index) => (
          <div
            key={player.name}
            className={`flex items-center gap-3 px-4 py-2 rounded-lg transition-all ${
              index === currentPlayerIndex
                ? "bg-gradient-to-r from-primary/20 to-secondary/20 border-2 border-primary shadow-lg scale-105"
                : "bg-muted/50"
            }`}
          >
            <div
              className={`w-3 h-3 rounded-full ${
                index === currentPlayerIndex ? "bg-primary animate-pulse" : "bg-muted-foreground/30"
              }`}
            />
            <div className="flex items-baseline gap-2">
              <span className="font-semibold">{player.name}</span>
              <span className="text-sm text-muted-foreground">·</span>
              <span className="text-lg font-bold text-primary">{player.score}</span>
              <span className="text-xs text-muted-foreground">pts</span>
              {player.lastDistance !== undefined && (
                <>
                  <span className="text-sm text-muted-foreground">·</span>
                  <span className="text-sm text-muted-foreground">
                    {player.lastDistance.toFixed(0)}km
                  </span>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
