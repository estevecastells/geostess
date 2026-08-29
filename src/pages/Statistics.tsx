import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getStatistics, resetStatistics, GameStatistics } from "@/lib/statistics";
import { Trophy, Target, TrendingUp, Award, RotateCcw, Home } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

const Statistics = () => {
  const [stats, setStats] = useState<GameStatistics>(getStatistics());
  const navigate = useNavigate();

  useEffect(() => {
    setStats(getStatistics());
  }, []);

  const handleReset = () => {
    if (confirm("Are you sure you want to reset all statistics? This cannot be undone.")) {
      resetStatistics();
      setStats(getStatistics());
      toast.success("Statistics reset successfully!");
    }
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
    <div className="min-h-[100dvh] bg-gradient-to-br from-primary via-secondary to-accent p-3 sm:p-4 md:p-8">
      <div className="container mx-auto max-w-6xl">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-2">
              📊 Your Statistics
            </h1>
            <p className="text-white/80">Track your geography mastery</p>
          </div>
          <Button
            onClick={() => navigate("/")}
            variant="secondary"
            className="gap-2"
          >
            <Home className="w-4 h-4" />
            Home
          </Button>
        </div>

        {/* Overall Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <Card className="bg-card/95 backdrop-blur">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Trophy className="w-4 h-4" />
                Games Played
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-primary">{stats.gamesPlayed}</p>
            </CardContent>
          </Card>

          <Card className="bg-card/95 backdrop-blur">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Target className="w-4 h-4" />
                Highest Score
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-primary">{stats.highestScore}</p>
            </CardContent>
          </Card>

          <Card className="bg-card/95 backdrop-blur">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <TrendingUp className="w-4 h-4" />
                Average Score
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-primary">{averageScore}</p>
            </CardContent>
          </Card>

          <Card className="bg-card/95 backdrop-blur">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Award className="w-4 h-4" />
                Perfect Scores
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-primary">{stats.perfectScores}</p>
            </CardContent>
          </Card>
        </div>

        {/* Stats by Game Mode */}
        <Card className="bg-card/95 backdrop-blur mb-6">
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
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold text-lg">{name}</h3>
                      <span className="text-sm text-muted-foreground">
                        {gamesPlayed} {gamesPlayed === 1 ? 'game' : 'games'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs text-muted-foreground">Average Score</p>
                        <p className="text-2xl font-bold text-primary">{avgScore}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Total Points</p>
                        <p className="text-2xl font-bold text-secondary">
                          {stats.totalScoreByMode[modeKey]}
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
          <Card className="bg-card/95 backdrop-blur mb-6">
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">
                Last played: {new Date(stats.lastPlayed).toLocaleDateString()} at{' '}
                {new Date(stats.lastPlayed).toLocaleTimeString()}
              </p>
            </CardContent>
          </Card>
        )}

        {/* Reset Button */}
        <div className="flex justify-center">
          <Button
            onClick={handleReset}
            variant="destructive"
            className="gap-2"
            disabled={stats.gamesPlayed === 0}
          >
            <RotateCcw className="w-4 h-4" />
            Reset All Statistics
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Statistics;
