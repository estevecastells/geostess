import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getStatistics, resetStatistics, GameStatistics } from "@/lib/statistics";
import { Trophy, Target, TrendingUp, Award, RotateCcw, Home, Play, Flame, Calendar } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ThemeAndSoundControls } from "@/components/ThemeAndSoundControls";
import { readDailyStorage } from "@/lib/daily";

const Statistics = () => {
  const [stats, setStats] = useState<GameStatistics>(getStatistics);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const dailyStorage = readDailyStorage();
  const navigate = useNavigate();

  useEffect(() => {
    setStats(getStatistics());
  }, []);

  const handleConfirmReset = () => {
    resetStatistics();
    setStats(getStatistics());
    setConfirmingReset(false);
    toast.success("Statistics reset successfully!");
  };

  const gameModeNames = {
    countries: "Countries",
    cities: "Cities",
    population: "Population Guess",
    rank: "Population Rank",
    flags: "Flag Recognition",
  };

  const averageScore = stats.gamesPlayed > 0
    ? Math.round(stats.totalScore / stats.gamesPlayed)
    : 0;

  return (
    <div className="geo-backdrop min-h-[100dvh] p-3 sm:p-5 md:p-8">
      <div className="container mx-auto max-w-5xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 sm:mb-8">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl md:text-5xl">
              Your Statistics
            </h1>
            <p className="mt-1 text-sm text-white/80 sm:text-base">Track your local geography mastery across all five modes</p>
          </div>
          <div className="flex items-center gap-2">
            <ThemeAndSoundControls />
            <Button
              onClick={() => navigate("/")}
              variant="secondary"
              className="gap-2 font-bold shadow-md"
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              Home
            </Button>
          </div>
        </div>

        {stats.gamesPlayed === 0 && (
          <Card className="mb-6 border-white/50 bg-card/95 text-center shadow-[var(--shadow-game)] backdrop-blur">
            <CardContent className="space-y-4 py-10">
              <Trophy className="mx-auto h-12 w-12 text-primary/70" aria-hidden="true" />
              <div>
                <h2 className="text-xl font-bold">No games recorded yet</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Finish a local game in any mode and your scores will appear here automatically.
                </p>
              </div>
              <Button onClick={() => navigate("/")} className="gap-2 bg-gradient-to-r from-primary to-secondary font-bold">
                <Play className="h-4 w-4" aria-hidden="true" /> Start playing
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Overall Stats */}
        <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <Card className="bg-card/95 backdrop-blur">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:text-sm">
                <Trophy className="h-4 w-4 text-primary" aria-hidden="true" />
                Games Played
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-black tabular-nums text-primary sm:text-3xl">{stats.gamesPlayed.toLocaleString()}</p>
            </CardContent>
          </Card>

          <Card className="bg-card/95 backdrop-blur">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:text-sm">
                <Target className="h-4 w-4 text-primary" aria-hidden="true" />
                Highest Score
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-black tabular-nums text-primary sm:text-3xl">{stats.highestScore.toLocaleString()}</p>
            </CardContent>
          </Card>

          <Card className="bg-card/95 backdrop-blur">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:text-sm">
                <TrendingUp className="h-4 w-4 text-primary" aria-hidden="true" />
                Average Score
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-black tabular-nums text-primary sm:text-3xl">{averageScore.toLocaleString()}</p>
            </CardContent>
          </Card>

          <Card className="bg-card/95 backdrop-blur">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:text-sm">
                <Award className="h-4 w-4 text-accent" aria-hidden="true" />
                Perfect Scores
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-black tabular-nums text-primary sm:text-3xl">{stats.perfectScores.toLocaleString()}</p>
            </CardContent>
          </Card>
        </div>

        {/* Streak Highlights */}
        <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4">
          <Card className="bg-card/95 backdrop-blur">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:text-sm">
                <Flame className="h-4 w-4 text-accent" aria-hidden="true" />
                Best Country Streak
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-black tabular-nums text-accent sm:text-3xl">{(stats.bestStreak ?? 0).toLocaleString()}</p>
            </CardContent>
          </Card>
          <Card className="bg-card/95 backdrop-blur">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:text-sm">
                <Calendar className="h-4 w-4 text-amber-500" aria-hidden="true" />
                Daily Best Streak
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-black tabular-nums text-amber-600 dark:text-amber-400 sm:text-3xl">{dailyStorage.bestStreak.toLocaleString()}</p>
            </CardContent>
          </Card>
        </div>

        {/* Stats by Game Mode */}
        <Card className="mb-6 bg-card/95 backdrop-blur">
          <CardHeader>
            <CardTitle>Performance by Game Mode</CardTitle>
            <CardDescription>See how you perform in each game type</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {Object.entries(gameModeNames).map(([mode, name]) => {
                const modeKey = mode as keyof typeof stats.gamesByMode;
                const gamesPlayed = stats.gamesByMode[modeKey];
                const avgScore = Math.round(stats.averageScoreByMode[modeKey]) || 0;

                return (
                  <div key={mode} className="border-b pb-4 last:border-b-0 last:pb-0">
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-base font-bold sm:text-lg">{name}</h3>
                      <span className="text-xs font-semibold text-muted-foreground sm:text-sm">
                        {gamesPlayed.toLocaleString()} {gamesPlayed === 1 ? "game" : "games"}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs text-muted-foreground">Average Score</p>
                        <p className="text-xl font-black tabular-nums text-primary sm:text-2xl">{avgScore.toLocaleString()}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Total Points</p>
                        <p className="text-xl font-black tabular-nums text-secondary sm:text-2xl">
                          {stats.totalScoreByMode[modeKey].toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Last Played */}
        {stats.lastPlayed && (
          <Card className="mb-6 bg-card/95 backdrop-blur">
            <CardContent className="py-4">
              <p className="text-sm text-muted-foreground">
                Last played: {new Date(stats.lastPlayed).toLocaleDateString()} at{" "}
                {new Date(stats.lastPlayed).toLocaleTimeString()}
              </p>
            </CardContent>
          </Card>
        )}

        {/* Reset Button with clean inline confirmation */}
        <div className="flex flex-wrap items-center justify-center gap-3 pb-4">
          {!confirmingReset ? (
            <Button
              onClick={() => setConfirmingReset(true)}
              variant="destructive"
              className="gap-2"
              disabled={stats.gamesPlayed === 0}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset All Statistics
            </Button>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl border border-destructive/30 bg-card/95 px-4 py-3 shadow-lg backdrop-blur">
              <span className="text-sm font-semibold text-foreground">Reset all local stats?</span>
              <Button size="sm" variant="destructive" onClick={handleConfirmReset}>
                Yes, reset
              </Button>
              <Button size="sm" variant="outline" onClick={() => setConfirmingReset(false)}>
                Cancel
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Statistics;
