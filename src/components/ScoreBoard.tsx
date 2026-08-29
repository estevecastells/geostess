import { useEffect, useRef } from "react";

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
  const activePlayerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    activePlayerRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [currentPlayerIndex]);

  // Color palette for players
  const playerColors = [
    { bg: "bg-blue-500/20", border: "border-blue-500", dot: "bg-blue-500", text: "text-blue-600" },
    { bg: "bg-green-500/20", border: "border-green-500", dot: "bg-green-500", text: "text-green-600" },
    { bg: "bg-purple-500/20", border: "border-purple-500", dot: "bg-purple-500", text: "text-purple-600" },
    { bg: "bg-orange-500/20", border: "border-orange-500", dot: "bg-orange-500", text: "text-orange-600" },
    { bg: "bg-pink-500/20", border: "border-pink-500", dot: "bg-pink-500", text: "text-pink-600" },
    { bg: "bg-teal-500/20", border: "border-teal-500", dot: "bg-teal-500", text: "text-teal-600" },
    { bg: "bg-red-500/20", border: "border-red-500", dot: "bg-red-500", text: "text-red-600" },
    { bg: "bg-yellow-500/20", border: "border-yellow-500", dot: "bg-yellow-500", text: "text-yellow-600" },
    { bg: "bg-indigo-500/20", border: "border-indigo-500", dot: "bg-indigo-500", text: "text-indigo-600" },
    { bg: "bg-cyan-500/20", border: "border-cyan-500", dot: "bg-cyan-500", text: "text-cyan-600" },
  ];

  return (
    <div className="shrink-0 border-t bg-card/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur md:p-3" aria-label="Scoreboard">
      <div className="flex items-center justify-start gap-2 overflow-x-auto pb-0.5 sm:justify-center md:gap-6">
        {players.map((player, index) => {
          const color = playerColors[index % playerColors.length];
          return (
            <div
              key={`${player.name}-${index}`}
              ref={index === currentPlayerIndex ? activePlayerRef : undefined}
              aria-current={index === currentPlayerIndex ? "true" : undefined}
              className={`flex shrink-0 items-center gap-2 rounded-lg border-2 px-2 py-1.5 transition-all md:gap-3 md:px-4 md:py-2 ${color.bg} ${color.border} ${
                index === currentPlayerIndex
                  ? "shadow-lg scale-105"
                  : "opacity-70"
              }`}
            >
              <div
                className={`w-2 h-2 md:w-3 md:h-3 rounded-full ${color.dot} ${
                  index === currentPlayerIndex ? "animate-pulse" : ""
                }`}
              />
              <div className="flex items-baseline gap-1 md:gap-2">
                <span className="font-semibold text-sm md:text-base truncate max-w-[80px] md:max-w-none">{player.name}</span>
                {index === currentPlayerIndex && <span className="rounded-full bg-card/75 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-foreground">Turn</span>}
                <span className="text-xs md:text-sm text-muted-foreground hidden sm:inline">·</span>
                <span className={`text-base md:text-lg font-bold ${color.text}`}>{player.score}</span>
                <span className="text-[10px] md:text-xs text-muted-foreground">pts</span>
                {player.lastDistance !== undefined && (
                  <>
                    <span className="text-xs md:text-sm text-muted-foreground hidden md:inline">·</span>
                    <span className="text-xs md:text-sm text-muted-foreground hidden md:inline">
                      {player.lastDistance.toFixed(0)}km
                    </span>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
