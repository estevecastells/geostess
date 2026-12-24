import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Calendar, Check, Flame, Share2, Trophy, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MapView } from "@/components/MapView";
import { FlagGuess } from "@/components/FlagGuess";
import { PopulationGuess } from "@/components/PopulationGuess";
import { ThemeAndSoundControls } from "@/components/ThemeAndSoundControls";
import {
  buildDailyShareText,
  getDailyRounds,
  getPuzzleNumber,
  getTodayDateKey,
  readDailyStorage,
  saveDailyCompletion,
  scoreToEmoji,
  type DailyCompletion,
} from "@/lib/daily";
import { calculateCityPoints, calculateCountryPoints, calculateDistance } from "@/lib/scoring";
import { playCorrectSound, playGoodSound, playVictorySound, playWrongSound } from "@/lib/sound";
import { toast } from "sonner";

interface DailyStats {
  plays: number;
  averageScore: number;
  bestScore: number;
  percentile?: number;
}

const ROUND_LABELS = ["Country", "City", "Flag", "Country", "Population"];

export default function Daily() {
  const dateKey = useMemo(() => getTodayDateKey(), []);
  const puzzleNumber = useMemo(() => getPuzzleNumber(dateKey), [dateKey]);
  const rounds = useMemo(() => getDailyRounds(dateKey), [dateKey]);

  const [storage, setStorage] = useState(readDailyStorage);
  const existingToday: DailyCompletion | undefined = storage.history[dateKey];

  const [roundIndex, setRoundIndex] = useState(0);
  const [scores, setScores] = useState<number[]>([]);
  const [showingResult, setShowingResult] = useState(false);
  const [mapResult, setMapResult] = useState<{
    location: { lat: number; lng: number };
    guessLat: number;
    guessLng: number;
    distance: number;
    points: number;
    clickedCountryId?: string;
    targetCountryName?: string;
    isExactCountryHit?: boolean;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [globalStats, setGlobalStats] = useState<DailyStats | null>(null);

  const completed = Boolean(existingToday);

  useEffect(() => {
    document.title = `GeoStess Daily #${puzzleNumber} · Daily Geography Challenge`;
  }, [puzzleNumber]);

  useEffect(() => {
    if (!existingToday) return;
    let active = true;
    fetch(`/api/daily/${encodeURIComponent(dateKey)}/stats?score=${existingToday.totalScore}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: DailyStats | null) => {
        if (active && data) setGlobalStats(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [dateKey, existingToday]);

  const finishDaily = useCallback((finalScores: number[]) => {
    const nextStorage = saveDailyCompletion(dateKey, finalScores);
    setStorage(nextStorage);
    playVictorySound();

    const totalScore = finalScores.reduce((a, b) => a + b, 0);
    fetch(`/api/daily/${encodeURIComponent(dateKey)}/score`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ score: totalScore, maxScore: 5000 }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: DailyStats | null) => {
        if (data) setGlobalStats(data);
      })
      .catch(() => {});
  }, [dateKey]);

  const currentRound = rounds[roundIndex];

  const handleMapClick = (lat: number, lng: number, clickedCountryId?: string) => {
    if (showingResult || !currentRound || (currentRound.kind !== "country" && currentRound.kind !== "city")) return;

    const targetLat = currentRound.kind === "country" ? currentRound.country.lat : currentRound.city.lat;
    const targetLng = currentRound.kind === "country" ? currentRound.country.lng : currentRound.city.lng;
    const distance = calculateDistance(lat, lng, targetLat, targetLng);
    const points = currentRound.kind === "country"
      ? calculateCountryPoints(clickedCountryId, currentRound.country.name)
      : calculateCityPoints(distance, 1);

    if (points === 1000) playCorrectSound();
    else if (points >= 500) playGoodSound();
    else playWrongSound();

    setScores((prev) => [...prev, points]);
    setMapResult({
      location: { lat: targetLat, lng: targetLng },
      guessLat: lat,
      guessLng: lng,
      distance,
      points,
      clickedCountryId,
      targetCountryName: currentRound.kind === "country" ? currentRound.country.name : undefined,
      isExactCountryHit: currentRound.kind === "country" && points === 1000,
    });
    setShowingResult(true);
  };

  const handleNonMapGuess = (points: number) => {
    if (showingResult) return;
    if (points >= 800) playCorrectSound();
    else if (points >= 400) playGoodSound();
    else playWrongSound();
    setScores((prev) => [...prev, points]);
    setShowingResult(true);
  };

  const handleAdvance = useCallback(() => {
    if (roundIndex + 1 >= rounds.length) {
      finishDaily(scores);
      return;
    }
    setRoundIndex((prev) => prev + 1);
    setShowingResult(false);
    setMapResult(null);
  }, [finishDaily, roundIndex, rounds.length, scores]);

  useEffect(() => {
    if (!showingResult || completed) return;
    let armed = false;
    const raf = requestAnimationFrame(() => {
      armed = true;
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (!armed || e.repeat || e.key !== "Enter") return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "BUTTON" || target.tagName === "INPUT" || target.tagName === "A")) return;
      e.preventDefault();
      handleAdvance();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [completed, handleAdvance, showingResult]);

  if (existingToday) {
    const shareText = buildDailyShareText(existingToday, storage.currentStreak, window.location.origin);
    return (
      <main className="geo-backdrop flex min-h-[100dvh] items-center justify-center p-4">
        <Card className="w-full max-w-lg overflow-hidden border-white/50 bg-card/95 shadow-[var(--shadow-game)] backdrop-blur-xl">
          <div className="flex items-center justify-between border-b bg-primary/5 px-5 py-3">
            <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Home
            </Link>
            <ThemeAndSoundControls />
          </div>
          <CardContent className="space-y-6 p-6 text-center sm:p-8">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-black uppercase tracking-wider text-primary">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" /> Daily #{existingToday.puzzleNumber} · {existingToday.dateKey}
              </div>
              <h1 className="text-4xl font-black tracking-tight text-foreground">
                {existingToday.totalScore.toLocaleString()} <span className="text-xl font-bold text-muted-foreground">/ 5,000</span>
              </h1>
              <div className="text-3xl tracking-widest" aria-label="Round results">
                {existingToday.scores.map(scoreToEmoji).join("")}
              </div>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {existingToday.scores.map((pts, idx) => (
                <div key={idx} className="rounded-xl border bg-muted/40 p-2 text-center">
                  <div className="text-[10px] font-bold uppercase text-muted-foreground">{ROUND_LABELS[idx]}</div>
                  <div className="mt-1 text-sm font-black tabular-nums text-primary">{pts}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border bg-accent/10 p-3">
                <div className="flex items-center justify-center gap-1 text-xs font-bold text-accent">
                  <Flame className="h-4 w-4" aria-hidden="true" /> Current streak
                </div>
                <div className="mt-1 text-2xl font-black tabular-nums">{storage.currentStreak}</div>
              </div>
              <div className="rounded-xl border bg-primary/10 p-3">
                <div className="flex items-center justify-center gap-1 text-xs font-bold text-primary">
                  <Trophy className="h-4 w-4" aria-hidden="true" /> Best streak
                </div>
                <div className="mt-1 text-2xl font-black tabular-nums">{storage.bestStreak}</div>
              </div>
            </div>

            {globalStats && globalStats.plays > 0 && (
              <div className="flex items-center justify-center gap-2 rounded-xl border bg-muted/50 px-4 py-3 text-xs font-semibold text-muted-foreground">
                <Users className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>
                  Today: <strong className="text-foreground">{globalStats.plays.toLocaleString()}</strong> {globalStats.plays === 1 ? "player" : "players"} · Avg{" "}
                  <strong className="text-foreground">{Math.round(globalStats.averageScore).toLocaleString()}</strong>
                  {typeof globalStats.percentile === "number" && (
                    <> · Better than <strong className="text-primary">{globalStats.percentile}%</strong></>
                  )}
                </span>
              </div>
            )}

            <div className="space-y-2.5">
              <Button
                size="lg"
                className="h-12 w-full gap-2 bg-gradient-to-r from-accent to-primary text-base font-black shadow-lg"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(shareText);
                    setCopied(true);
                    toast.success("Daily result copied to clipboard!");
                    window.setTimeout(() => setCopied(false), 2000);
                  } catch {
                    toast.error("Could not copy automatically.");
                  }
                }}
              >
                {copied ? <Check className="h-5 w-5" aria-hidden="true" /> : <Share2 className="h-5 w-5" aria-hidden="true" />}
                {copied ? "Copied!" : "Share result"}
              </Button>
              <Button asChild variant="outline" className="w-full">
                <Link to="/">Play free mode</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    );
  }

  const runningTotal = scores.reduce((a, b) => a + b, 0);

  if (currentRound.kind === "flag" || currentRound.kind === "population") {
    return (
      <div className="relative min-h-[100dvh]">
        <div className="fixed inset-x-0 top-0 z-50 border-b bg-card/95 px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] shadow-md backdrop-blur">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wide text-primary">
                Daily #{puzzleNumber} · Round {roundIndex + 1}/5 ({ROUND_LABELS[roundIndex]})
              </div>
              <div className="text-sm font-black tabular-nums">{runningTotal.toLocaleString()} pts</div>
            </div>
            <div className="flex items-center gap-2">
              <ThemeAndSoundControls className="hidden sm:inline-flex" />
              <Button asChild variant="outline" size="sm">
                <Link to="/">Exit</Link>
              </Button>
            </div>
          </div>
        </div>

        {currentRound.kind === "flag" ? (
          <FlagGuess
            key={`daily-flag-${roundIndex}`}
            country={currentRound.country}
            onGuess={(pts) => handleNonMapGuess(pts)}
          />
        ) : (
          <PopulationGuess
            key={`daily-pop-${roundIndex}`}
            country={currentRound.population}
            onGuess={(pts) => handleNonMapGuess(pts)}
          />
        )}

        {showingResult && (
          <div className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 z-50 -translate-x-1/2">
            <Button
              onClick={handleAdvance}
              size="lg"
              className="bg-gradient-to-r from-accent to-primary px-8 text-lg font-bold shadow-[var(--shadow-game)]"
            >
              {roundIndex + 1 >= rounds.length ? "Finish Daily →" : "Next Challenge →"}
            </Button>
          </div>
        )}
      </div>
    );
  }

  const promptTitle = currentRound.kind === "country"
    ? currentRound.country.name
    : `${currentRound.city.name}, ${currentRound.city.country}`;

  return (
    <div className="flex h-[100dvh] min-h-0 flex-col overflow-hidden bg-map-bg">
      <header className="relative z-30 grid shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b bg-card/95 px-2 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] shadow-md backdrop-blur sm:gap-3 sm:p-3">
        <div className="rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1 text-center">
          <div className="text-[9px] font-bold uppercase tracking-wide text-muted-foreground sm:text-xs">Daily #{puzzleNumber}</div>
          <div className="text-base font-extrabold leading-tight text-primary sm:text-xl">{roundIndex + 1}/5</div>
        </div>

        <div className="min-w-0 text-center">
          <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground sm:text-xs">
            Find this {currentRound.kind}
          </div>
          <div className="break-words text-base font-black leading-tight text-primary sm:text-2xl">{promptTitle}</div>
          <div className="text-[11px] font-bold tabular-nums text-foreground/70">{runningTotal.toLocaleString()} pts</div>
        </div>

        <div className="flex items-center gap-1.5">
          <ThemeAndSoundControls className="hidden sm:inline-flex" />
          <Button asChild variant="outline" size="sm">
            <Link to="/">Exit</Link>
          </Button>
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
        <MapView
          onMapClick={handleMapClick}
          lastGuess={mapResult}
          showingResult={showingResult}
          showMicrostates={currentRound.kind === "country"}
          isExactCountryHit={mapResult?.isExactCountryHit}
          resultPoints={mapResult?.points}
          targetCountryName={mapResult?.targetCountryName}
          clickedCountryName={mapResult?.clickedCountryId}
        />

        {showingResult && (
          <div className="absolute bottom-4 left-1/2 z-30 -translate-x-1/2 sm:bottom-8">
            <Button
              onClick={handleAdvance}
              size="lg"
              className="h-12 bg-gradient-to-r from-accent to-primary px-7 text-base font-bold shadow-[var(--shadow-game)]"
            >
              {roundIndex + 1 >= rounds.length ? "Finish Daily →" : "Next Challenge →"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
