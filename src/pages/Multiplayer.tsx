import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, Copy, Crown, Eye, Gamepad2, Hash, Loader2, LogOut, Play, Radio, Share2, Timer, Users, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { MapView, type MultiGuessMarker } from "@/components/MapView";
import { ScoreBoard } from "@/components/ScoreBoard";
import { FlagGuess } from "@/components/FlagGuess";
import { PopulationGuess } from "@/components/PopulationGuess";
import { RankGuess } from "@/components/RankGuess";
import { ThemeAndSoundControls } from "@/components/ThemeAndSoundControls";
import type { GameMode } from "@/data/locations";
import { REGION_OPTIONS, type RegionId } from "@/data/regions";
import {
  advanceMultiplayerRoom,
  createMultiplayerRoom,
  joinMultiplayerRoom,
  MultiplayerApiError,
  type MultiplayerRoom,
  type MultiplayerSession,
  pollMultiplayerRoom,
  revealMultiplayerRoom,
  startMultiplayerRoom,
  submitMultiplayerGuess,
  type TurnMode,
} from "@/lib/multiplayer";
import { playCorrectSound, playGoodSound, playVictorySound, playWrongSound } from "@/lib/sound";

const SESSION_KEY = "geostess-multiplayer-session";

const PIN_COLORS = [
  "#3b82f6", "#22c55e", "#a855f7", "#f97316", "#ec4899",
  "#14b8a6", "#ef4444", "#eab308", "#6366f1", "#06b6d4",
];

const MODE_LABELS: Record<GameMode, string> = {
  countries: "Countries",
  cities: "Cities",
  flags: "Flags",
  population: "Population",
  rank: "Rank",
};

function readSavedSession(): MultiplayerSession | null {
  try {
    const value = localStorage.getItem(SESSION_KEY);
    if (!value) return null;
    const session = JSON.parse(value) as MultiplayerSession;
    return session.code && session.playerId && session.token ? session : null;
  } catch {
    return null;
  }
}

export default function Multiplayer() {
  const [session, setSession] = useState<MultiplayerSession | null>(readSavedSession);
  const [room, setRoom] = useState<MultiplayerRoom | null>(null);
  const [createName, setCreateName] = useState("");
  const [joinName, setJoinName] = useState("");
  const [joinCode, setJoinCode] = useState(() => new URLSearchParams(window.location.search).get("room")?.toUpperCase() || "");
  const [mode, setMode] = useState<GameMode>("countries");
  const [turnMode, setTurnMode] = useState<TurnMode>("simultaneous");
  const [region, setRegion] = useState<RegionId>("all");
  const [turnSeconds, setTurnSeconds] = useState<number>(0);
  const [rounds, setRounds] = useState("5");
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const etagRef = useRef<string | null>(null);
  const lastPhaseRef = useRef<string>("");

  const saveSession = (nextSession: MultiplayerSession, nextRoom: MultiplayerRoom) => {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
    } catch {
      // Ignore storage failures
    }
    etagRef.current = null;
    setSession(nextSession);
    setRoom(nextRoom);
    setError(null);
  };

  const leaveRoom = useCallback(() => {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage failures
    }
    etagRef.current = null;
    setSession(null);
    setRoom(null);
    setError(null);
  }, []);

  useEffect(() => {
    if (!session) return;
    let active = true;
    let inFlight = false;

    const refresh = async () => {
      if (!active || inFlight || document.hidden) return;
      inFlight = true;
      try {
        const response = await pollMultiplayerRoom(session, etagRef.current);
        if (!active) return;
        etagRef.current = response.etag;
        if (!response.notModified && response.room) {
          setRoom((previous) => (previous?.revision === response.room.revision ? previous : response.room));
        }
        setError(null);
      } catch (refreshError) {
        if (!active) return;
        if (refreshError instanceof MultiplayerApiError && (refreshError.status === 401 || refreshError.status === 404)) {
          try {
            localStorage.removeItem(SESSION_KEY);
          } catch {
            // Ignore storage failures
          }
          etagRef.current = null;
          setSession(null);
          setRoom(null);
          setError(refreshError.message);
          return;
        }
        setError(refreshError instanceof Error ? refreshError.message : "Could not refresh the room.");
      } finally {
        inFlight = false;
      }
    };

    const onVisibilityChange = () => {
      if (!document.hidden) void refresh();
    };

    void refresh();
    const timer = window.setInterval(() => void refresh(), 1_250);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [session]);

  // Sound cues when transitioning to result or finished
  useEffect(() => {
    if (!room) return;
    const key = `${room.status}:${room.phase}:${room.currentRound}:${room.revision}`;
    if (lastPhaseRef.current === key) return;
    const prevPhase = lastPhaseRef.current.split(":")[1];
    lastPhaseRef.current = key;
    if (room.status === "finished" && prevPhase !== "finished") {
      playVictorySound();
    } else if (room.phase === "result" && prevPhase === "question" && room.result) {
      const myRes = room.result.playerResults?.find((p) => p.playerId === room.you.id);
      const pts = myRes ? myRes.points : room.result.points;
      if (pts >= 800) playCorrectSound();
      else if (pts >= 400) playGoodSound();
      else playWrongSound();
    }
  }, [room]);

  // Live countdown ticker when turnSeconds > 0
  useEffect(() => {
    if (!room || room.status !== "playing" || room.phase !== "question" || !room.turnSeconds || !room.questionStartedAt) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [room]);

  const createRoom = async (event: FormEvent) => {
    event.preventDefault();
    setPendingAction("create");
    setError(null);
    try {
      const response = await createMultiplayerRoom({
        name: createName,
        mode,
        turnMode,
        region,
        turnSeconds,
        totalRounds: Math.min(20, Math.max(1, Number(rounds) || 5)),
      });
      saveSession(response.session, response.room);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Could not create the room.");
    } finally {
      setPendingAction(null);
    }
  };

  const joinRoom = async (event: FormEvent) => {
    event.preventDefault();
    setPendingAction("join");
    setError(null);
    try {
      const response = await joinMultiplayerRoom(joinCode.trim().toUpperCase(), joinName);
      saveSession(response.session, response.room);
    } catch (joinError) {
      setError(joinError instanceof Error ? joinError.message : "Could not join the room.");
    } finally {
      setPendingAction(null);
    }
  };

  const startGame = async () => {
    if (!session) return;
    setPendingAction("start");
    setError(null);
    try {
      const response = await startMultiplayerRoom(session);
      setRoom(response.room);
    } catch (startError) {
      setError(startError instanceof Error ? startError.message : "Could not start the game.");
    } finally {
      setPendingAction(null);
    }
  };

  const sendGuess = async (payload: Parameters<typeof submitMultiplayerGuess>[1]) => {
    if (!session || !room?.you.isCurrentPlayer || room.phase !== "question") return;
    setPendingAction("guess");
    setError(null);
    try {
      const response = await submitMultiplayerGuess(session, payload);
      setRoom(response.room);
    } catch (guessError) {
      setError(guessError instanceof Error ? guessError.message : "Could not submit the guess.");
    } finally {
      setPendingAction(null);
    }
  };

  const placeGuess = (lat: number, lng: number, clickedCountryId?: string) => {
    void sendGuess({ lat, lng, clickedCountryId });
  };

  const revealRound = async () => {
    if (!session) return;
    setPendingAction("reveal");
    setError(null);
    try {
      const response = await revealMultiplayerRoom(session);
      setRoom(response.room);
    } catch (revealError) {
      setError(revealError instanceof Error ? revealError.message : "Could not reveal the round.");
    } finally {
      setPendingAction(null);
    }
  };

  const nextTurn = useCallback(async () => {
    if (!session) return;
    setPendingAction("advance");
    setError(null);
    try {
      const response = await advanceMultiplayerRoom(session);
      setRoom(response.room);
    } catch (advanceError) {
      setError(advanceError instanceof Error ? advanceError.message : "Could not advance the game.");
    } finally {
      setPendingAction(null);
    }
  }, [session]);

  useEffect(() => {
    if (room?.status !== "playing" || room.phase !== "result" || !room.you.isHost || pendingAction !== null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.key !== "Enter") return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "BUTTON" || target.tagName === "INPUT" || target.tagName === "A")) return;
      event.preventDefault();
      void nextTurn();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [nextTurn, pendingAction, room?.phase, room?.status, room?.you.isHost]);

  if (!session) {
    return (
      <main className="geo-backdrop min-h-[100dvh] px-3 py-5 sm:px-6 sm:py-8">
        <div className="mx-auto w-full max-w-5xl space-y-5">
          <div className="flex items-center justify-between gap-2">
            <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-white/90 hover:text-white">
              <ArrowLeft className="h-4 w-4" />
              Back to local play
            </Link>
            <ThemeAndSoundControls />
          </div>

          {error && <div role="alert" className="rounded-xl border border-destructive/30 bg-card px-4 py-3 text-sm font-semibold text-destructive shadow-lg">{error}</div>}

          <Card className="overflow-hidden border-white/50 bg-card/95 shadow-[var(--shadow-game)] backdrop-blur-xl">
            <CardHeader className="border-b bg-primary/5 p-5 sm:p-7">
              <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-secondary text-white shadow-lg">
                  <Users className="h-7 w-7" aria-hidden="true" />
                </div>
                <div>
                  <Badge className="mb-2 gap-1.5"><Radio className="h-3.5 w-3.5" aria-hidden="true" /> Live multiplayer</Badge>
                  <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Play GeoStess together</h1>
                  <CardDescription className="mt-1.5 text-sm sm:text-base">
                    All 5 modes online · play everyone at once or take turns with a 6-character code.
                  </CardDescription>
                </div>
              </div>
              <ol className="mt-5 grid grid-cols-3 gap-2 text-center text-xs font-bold text-muted-foreground" aria-label="How online rooms work">
                <li className="rounded-xl border bg-card/70 px-2 py-2.5"><span className="text-primary">1.</span> Create</li>
                <li className="rounded-xl border bg-card/70 px-2 py-2.5"><span className="text-primary">2.</span> Share code</li>
                <li className="rounded-xl border bg-card/70 px-2 py-2.5"><span className="text-primary">3.</span> Compete live</li>
              </ol>
            </CardHeader>

            <CardContent className="grid gap-4 p-3 sm:p-6 md:grid-cols-2 md:p-7">
              <form onSubmit={createRoom} className={`${joinCode ? "order-2 md:order-1" : ""} space-y-4 rounded-2xl border-2 border-primary/25 bg-primary/5 p-4 sm:p-5`}>
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.16em] text-primary">Host</p>
                  <h2 className="mt-1 flex items-center gap-2 text-xl font-black"><Gamepad2 className="h-5 w-5 text-primary" aria-hidden="true" /> Create a room</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Choose the mode, style, and share the room code.</p>
                </div>
                <div>
                  <label htmlFor="create-name" className="mb-1.5 block text-sm font-black">Your nickname</label>
                  <Input id="create-name" value={createName} onChange={(event) => setCreateName(event.target.value)} placeholder="e.g. Atlas" aria-label="Nickname for a new room" maxLength={24} required />
                </div>

                <fieldset className="space-y-1.5">
                  <legend className="text-sm font-black">Game mode</legend>
                  <div className="flex flex-wrap gap-1.5">
                    {(["countries", "cities", "flags", "population", "rank"] as GameMode[]).map((m) => (
                      <Button
                        key={m}
                        type="button"
                        size="sm"
                        variant={mode === m ? "secondary" : "outline"}
                        aria-pressed={mode === m}
                        onClick={() => setMode(m)}
                        className="gap-1 text-xs font-bold"
                      >
                        {mode === m && <Check className="h-3.5 w-3.5" aria-hidden="true" />} {MODE_LABELS[m]}
                      </Button>
                    ))}
                  </div>
                </fieldset>

                <fieldset className="space-y-1.5">
                  <legend className="text-sm font-black">Play style</legend>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={turnMode === "simultaneous" ? "secondary" : "outline"}
                      aria-pressed={turnMode === "simultaneous"}
                      onClick={() => setTurnMode("simultaneous")}
                      className="gap-1.5 text-xs font-bold"
                    >
                      <Zap className="h-3.5 w-3.5" aria-hidden="true" /> Everyone at once
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={turnMode === "turns" ? "secondary" : "outline"}
                      aria-pressed={turnMode === "turns"}
                      onClick={() => setTurnMode("turns")}
                      className="gap-1.5 text-xs font-bold"
                    >
                      Take turns
                    </Button>
                  </div>
                </fieldset>

                <fieldset className="space-y-1.5">
                  <legend className="text-sm font-black">Region</legend>
                  <div className="flex flex-wrap gap-1.5">
                    {REGION_OPTIONS.map((opt) => (
                      <Button
                        key={opt.id}
                        type="button"
                        size="sm"
                        variant={region === opt.id ? "secondary" : "outline"}
                        aria-pressed={region === opt.id}
                        onClick={() => setRegion(opt.id)}
                        className="h-7 rounded-full px-2.5 text-[11px] font-bold"
                      >
                        {opt.label}
                      </Button>
                    ))}
                  </div>
                </fieldset>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="create-rounds" className="mb-1.5 block text-sm font-black">Rounds <span className="font-medium text-muted-foreground">· 1–20</span></label>
                    <Input id="create-rounds" type="number" min="1" max="20" value={rounds} onChange={(event) => setRounds(event.target.value)} aria-label="Rounds for the new room" />
                  </div>
                  <div>
                    <span className="mb-1.5 block text-sm font-black">Timer</span>
                    <div className="grid grid-cols-4 gap-1">
                      {[0, 15, 30, 60].map((sec) => (
                        <Button
                          key={sec}
                          type="button"
                          size="sm"
                          variant={turnSeconds === sec ? "secondary" : "outline"}
                          onClick={() => setTurnSeconds(sec)}
                          className="h-10 px-1 text-[11px] font-bold"
                        >
                          {sec === 0 ? "Off" : `${sec}s`}
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>

                <Button disabled={pendingAction !== null} className="h-12 w-full bg-gradient-to-r from-primary to-secondary text-base font-bold">
                  {pendingAction === "create" ? <Loader2 className="h-5 w-5 animate-spin" /> : "Create room"}
                </Button>
              </form>

              <form onSubmit={joinRoom} className={`${joinCode ? "order-1 md:order-2" : ""} space-y-4 rounded-2xl border-2 border-accent/30 bg-accent/5 p-4 sm:p-5`}>
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.16em] text-accent">Guest</p>
                  <h2 className="mt-1 flex items-center gap-2 text-xl font-black"><Share2 className="h-5 w-5 text-accent" aria-hidden="true" /> Join a room</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Use the code shown on your host&apos;s screen.</p>
                </div>
                <label htmlFor="join-name" className="block text-sm font-black">Your nickname</label>
                <Input id="join-name" value={joinName} onChange={(event) => setJoinName(event.target.value)} placeholder="e.g. Voyager" aria-label="Nickname for joining a room" maxLength={24} autoFocus={Boolean(joinCode)} required />
                <label htmlFor="join-code" className="block text-sm font-black">Six-character room code</label>
                <div className="relative">
                  <Hash className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input id="join-code" value={joinCode} onChange={(event) => setJoinCode(event.target.value.toUpperCase())} placeholder="ABC123" className="pl-9 text-center font-mono text-xl uppercase tracking-[0.2em]" aria-label="Room code" maxLength={6} required />
                </div>
                <Button disabled={pendingAction !== null} className="h-12 w-full bg-gradient-to-r from-accent to-primary text-base font-bold">
                  {pendingAction === "join" ? <Loader2 className="h-5 w-5 animate-spin" /> : "Join room"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>
    );
  }

  if (!room) {
    return (
      <main className="flex min-h-[100dvh] items-center justify-center bg-gradient-to-br from-primary via-secondary to-accent p-4">
        <Card className="space-y-4 p-8 text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
          <p className="font-semibold">Reconnecting to room {session.code}…</p>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button variant="outline" onClick={leaveRoom}>Leave room</Button>
        </Card>
      </main>
    );
  }

  if (room.status === "lobby") {
    const shareUrl = `${window.location.origin}/multiplayer?room=${room.code}`;
    const isSimultaneous = room.turnMode === "simultaneous";
    return (
      <main className="min-h-[100dvh] bg-gradient-to-br from-primary via-secondary to-accent p-3 py-5 sm:p-6">
        <Card className="mx-auto w-full max-w-2xl overflow-hidden bg-card/95 shadow-[var(--shadow-game)]">
          <CardHeader className="space-y-4 p-5 text-center sm:p-8">
            <Badge className="mx-auto gap-1.5"><Radio className="h-3.5 w-3.5" /> Room ready</Badge>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">Share this code</p>
              <CardTitle className="mt-1 font-mono text-5xl tracking-[0.12em] text-primary sm:text-6xl">{room.code}</CardTitle>
            </div>
            <Button
              variant="outline"
              className="mx-auto gap-2"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(shareUrl);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1800);
                } catch {
                  setError("Could not copy the link automatically.");
                }
              }}
            >
              <Copy className="h-4 w-4" /> {copied ? "Link copied" : "Copy invite link"}
            </Button>
            <CardDescription>
              {MODE_LABELS[room.mode]} · {room.totalRounds} {room.totalRounds === 1 ? "round" : "rounds"} ·{" "}
              {isSimultaneous ? "Everyone at once" : "Take turns"}
              {room.turnSeconds ? ` · ${room.turnSeconds}s timer` : ""}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 p-5 pt-0 sm:p-8 sm:pt-0">
            {error && <div role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm font-semibold text-destructive">{error}</div>}
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="font-bold">Players</h2>
                <span className="text-sm text-muted-foreground">{room.players.length}/10</span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {room.players.map((player) => (
                  <div key={player.id} className="flex items-center gap-3 rounded-lg border bg-background/70 p-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 font-bold text-primary">{player.seat + 1}</div>
                    <span className="min-w-0 flex-1 truncate font-semibold">{player.name}</span>
                    {player.isHost && <Crown className="h-4 w-4 text-accent" aria-label="Host" />}
                  </div>
                ))}
              </div>
            </section>
            {room.you.isHost ? (
              <Button onClick={startGame} disabled={pendingAction !== null} className="h-14 w-full gap-2 bg-gradient-to-r from-accent to-primary text-lg font-bold">
                {pendingAction === "start" ? <Loader2 className="h-5 w-5 animate-spin" /> : <><Play className="h-5 w-5" /> Start game</>}
              </Button>
            ) : (
              <div className="rounded-lg bg-primary/10 p-4 text-center text-sm font-semibold text-primary">Waiting for the host to start…</div>
            )}
            <Button variant="ghost" onClick={leaveRoom} className="w-full gap-2 text-muted-foreground"><LogOut className="h-4 w-4" /> Leave room</Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  if (room.status === "finished") {
    const ranking = [...room.players].sort((a, b) => b.score - a.score);
    const winners = ranking.filter((player) => player.score === (ranking[0]?.score ?? 0));
    return (
      <main className="flex min-h-[100dvh] items-center justify-center bg-gradient-to-br from-primary via-secondary to-accent p-4">
        <Card className="w-full max-w-lg space-y-6 p-6 text-center shadow-[var(--shadow-game)] sm:p-10">
          <div className="text-5xl">🏆</div>
          <div>
            <h1 className="text-4xl font-black text-primary">Game over!</h1>
            <p className="mt-2 text-muted-foreground">
              {winners.length > 1
                ? `${winners.map((player) => player.name).join(" & ")} tie with ${ranking[0]?.score ?? 0} points.`
                : `${ranking[0]?.name} wins with ${ranking[0]?.score ?? 0} points.`}
            </p>
          </div>
          <div className="space-y-2 text-left">
            {ranking.map((player, index) => (
              <div key={player.id} className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3">
                <span className="font-semibold">{index + 1}. {player.name}</span>
                <span className="font-black text-primary">{player.score.toLocaleString()} pts</span>
              </div>
            ))}
          </div>
          <Button onClick={leaveRoom} className="h-12 w-full">Back to rooms</Button>
        </Card>
      </main>
    );
  }

  const isSimultaneous = room.turnMode === "simultaneous";
  const answeredCount = room.answeredPlayerIds?.length ?? 0;
  const secondsRemaining =
    room.turnSeconds && room.questionStartedAt && room.phase === "question"
      ? Math.max(0, Math.ceil((room.questionStartedAt + room.turnSeconds * 1000 - nowMs) / 1000))
      : null;

  const currentPlayer = room.players.find((player) => player.id === room.currentPlayerId);
  const playerColorMap = new Map(room.players.map((p, idx) => [p.id, PIN_COLORS[idx % PIN_COLORS.length]]));

  const multiGuesses: MultiGuessMarker[] | undefined =
    isSimultaneous && room.phase === "result" && room.result?.playerResults
      ? room.result.playerResults
          .filter((r) => r.guessLat !== null && r.guessLng !== null)
          .map((r) => ({
            playerId: r.playerId,
            playerName: r.playerName,
            lat: r.guessLat as number,
            lng: r.guessLng as number,
            points: r.points,
            distance: r.distance,
            color: playerColorMap.get(r.playerId) ?? "#f97316",
          }))
      : undefined;

  const mySimultaneousResult = isSimultaneous
    ? room.result?.playerResults?.find((r) => r.playerId === room.you.id)
    : undefined;

  const resultGuess = room.result ? {
    location: { lat: room.result.targetLat, lng: room.result.targetLng },
    guessLat: mySimultaneousResult?.guessLat ?? room.result.guessLat,
    guessLng: mySimultaneousResult?.guessLng ?? room.result.guessLng,
    distance: mySimultaneousResult?.distance ?? room.result.distance,
  } : null;

  const waitingText = isSimultaneous
    ? room.you.hasAnswered
      ? `Answer locked in · ${answeredCount}/${room.players.length} answered`
      : "Place your guess before everyone else!"
    : currentPlayer
      ? `Waiting for ${currentPlayer.name}…`
      : "Waiting for the next player…";

  const turnStatus =
    room.phase === "result" && room.result
      ? isSimultaneous
        ? `Answer: ${room.result.answer}`
        : `${room.result.playerName} · +${room.result.points} pts · Answer: ${room.result.answer}`
      : isSimultaneous
        ? `${answeredCount}/${room.players.length} answered`
        : `${currentPlayer?.name ?? "Next player"}'s turn`;

  const isNonMapMode = room.question && room.question.kind !== "map";

  // Non-map online modes (Flags, Population, Rank)
  if (isNonMapMode && room.question) {
    return (
      <main className="relative flex min-h-[100dvh] flex-col bg-gradient-to-br from-primary via-secondary to-accent">
        <header className="fixed inset-x-0 top-0 z-50 border-b bg-card/95 px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] shadow-md backdrop-blur">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                Round {room.currentRound}/{room.totalRounds} · {MODE_LABELS[room.mode]}
              </div>
              <div className="text-sm font-black text-foreground">{turnStatus}</div>
            </div>
            <div className="flex items-center gap-1.5">
              {secondsRemaining !== null && (
                <Badge variant={secondsRemaining <= 5 ? "destructive" : "secondary"} className="gap-1 tabular-nums">
                  <Timer className="h-3.5 w-3.5" aria-hidden="true" /> {secondsRemaining}s
                </Badge>
              )}
              <Badge variant="outline" className="font-mono">{room.code}</Badge>
              <ThemeAndSoundControls className="hidden sm:inline-flex" />
              <Button variant="ghost" size="icon" onClick={leaveRoom} className="h-9 w-9 text-muted-foreground hover:text-destructive" aria-label="Leave room">
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </header>

        {error && <div role="alert" className="fixed inset-x-3 top-20 z-50 mx-auto max-w-md rounded-lg bg-destructive px-3 py-2 text-center text-sm font-semibold text-destructive-foreground shadow-lg">{error}</div>}

        {room.phase === "question" && room.you.isCurrentPlayer ? (
          room.question.kind === "flag" && room.question.flag && room.question.choices && room.question.hint ? (
            <FlagGuess
              key={`mp-flag-${room.currentRound}-${room.currentPlayerId ?? "sim"}-${room.questionStartedAt ?? 0}`}
              prompt={{ flag: room.question.flag, choices: room.question.choices, hint: room.question.hint }}
              disabled={pendingAction !== null}
              onSubmitDetail={(meta) => void sendGuess({ answer: meta.answer, usedHint: meta.usedHint, mode: meta.mode })}
            />
          ) : room.question.kind === "population" && room.question.populationPrompt ? (
            <PopulationGuess
              key={`mp-pop-${room.currentRound}-${room.currentPlayerId ?? "sim"}-${room.questionStartedAt ?? 0}`}
              prompt={room.question.populationPrompt}
              disabled={pendingAction !== null}
              onSubmitValue={(populationGuess) => void sendGuess({ populationGuess })}
            />
          ) : room.question.kind === "rank" && room.question.rankPrompt ? (
            <RankGuess
              key={`mp-rank-${room.currentRound}-${room.currentPlayerId ?? "sim"}-${room.questionStartedAt ?? 0}`}
              prompt={room.question.rankPrompt}
              disabled={pendingAction !== null}
              onSubmitValue={(rankGuess) => void sendGuess({ rankGuess })}
            />
          ) : null
        ) : (
          <div className="flex flex-1 items-center justify-center px-4 pb-28 pt-24">
            <Card className="w-full max-w-lg space-y-5 p-6 text-center shadow-[var(--shadow-game)]">
              {room.phase === "question" ? (
                <>
                  {room.question.kind === "flag" && room.question.flag && (
                    <div className="text-7xl">{room.question.flag}</div>
                  )}
                  <h2 className="text-xl font-black">{waitingText}</h2>
                  {isSimultaneous && room.you.isHost && (
                    <Button onClick={revealRound} disabled={pendingAction !== null} variant="secondary" className="gap-2 font-bold">
                      <Eye className="h-4 w-4" aria-hidden="true" /> Reveal round now
                    </Button>
                  )}
                </>
              ) : (
                <>
                  <p className="text-xs font-black uppercase tracking-widest text-primary">Round {room.currentRound} result</p>
                  <h2 className="text-2xl font-black text-foreground">{room.result?.answer}</h2>
                  {room.result?.playerResults ? (
                    <div className="space-y-2 text-left">
                      {[...room.result.playerResults].sort((a, b) => b.points - a.points).map((r) => (
                        <div key={r.playerId} className="flex items-center justify-between rounded-lg border bg-muted/40 px-3.5 py-2.5 text-sm">
                          <span className="font-bold">{r.playerName} {r.guessText ? <span className="font-normal text-muted-foreground">({r.guessText})</span> : null}</span>
                          <span className="font-black text-primary">+{r.points} pts</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-base font-bold text-primary">
                      {room.result?.playerName}: +{room.result?.points} pts
                    </p>
                  )}
                  {room.you.isHost ? (
                    <Button onClick={nextTurn} disabled={pendingAction !== null} size="lg" className="w-full bg-gradient-to-r from-accent to-primary font-bold">
                      {pendingAction === "advance" ? <Loader2 className="h-5 w-5 animate-spin" /> : "Next turn →"}
                    </Button>
                  ) : (
                    <p className="text-xs font-semibold text-muted-foreground">Waiting for the host to continue…</p>
                  )}
                </>
              )}
            </Card>
          </div>
        )}

        <div className="fixed inset-x-0 bottom-0 z-40">
          <ScoreBoard players={room.players} currentPlayerIndex={Math.max(0, room.players.findIndex((player) => player.id === room.currentPlayerId))} />
        </div>
      </main>
    );
  }

  // Map online modes (Countries & Cities)
  const activeResultPoints = mySimultaneousResult?.points ?? room.result?.points;
  const activeClickedCountry = mySimultaneousResult?.clickedCountryId ?? room.result?.clickedCountryId ?? undefined;

  return (
    <main className="flex h-[100dvh] min-h-0 flex-col overflow-hidden bg-map-bg">
      <header className="relative z-30 grid shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b bg-card/95 px-2 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] shadow-md backdrop-blur sm:p-2 lg:p-4">
        <div className="flex items-center gap-1.5">
          <div className="rounded-lg border border-primary/30 bg-primary/10 px-2 py-1 text-center sm:px-3 sm:py-1.5">
            <div className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground sm:text-xs">Round</div>
            <div className="text-base font-extrabold leading-tight text-primary sm:text-2xl">{room.currentRound}/{room.totalRounds}</div>
          </div>
          {secondsRemaining !== null && (
            <div className={`rounded-lg border px-2 py-1 text-center tabular-nums ${secondsRemaining <= 5 ? "animate-pulse border-destructive/40 bg-destructive/15 text-destructive" : "border-primary/30 bg-primary/10 text-primary"}`}>
              <div className="text-[9px] font-semibold uppercase sm:text-xs">Time</div>
              <div className="text-base font-extrabold leading-tight sm:text-xl">{secondsRemaining}s</div>
            </div>
          )}
        </div>
        <div className="min-w-0 text-center">
          <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground sm:text-sm">Find this {room.mode === "cities" ? "city" : "country"}</div>
          <div className="break-words text-base font-black leading-tight text-primary sm:text-2xl lg:text-3xl">{room.question?.label}</div>
          <div className="truncate text-[11px] font-semibold text-foreground/70 sm:text-sm">{turnStatus}</div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <ThemeAndSoundControls className="hidden md:inline-flex" />
          <Badge variant="outline" className="shrink-0 gap-1 font-mono" aria-label={`Room code ${room.code}`}><span className="hidden font-sans sm:inline">Room</span> {room.code}</Badge>
          <Button variant="ghost" size="icon" onClick={leaveRoom} className="h-9 w-9 text-muted-foreground hover:text-destructive" aria-label="Leave room" title="Leave room">
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </header>

      {error && <div role="alert" className="absolute inset-x-3 top-24 z-50 rounded-lg bg-destructive px-3 py-2 text-center text-sm font-semibold text-destructive-foreground shadow-lg">{error}</div>}

      <div className="relative min-h-0 flex-1">
        <MapView
          onMapClick={placeGuess}
          lastGuess={resultGuess}
          showingResult={room.phase === "result"}
          disabled={!room.you.isCurrentPlayer || pendingAction !== null}
          showMicrostates={room.mode === "countries"}
          isExactCountryHit={room.mode === "countries" && activeResultPoints === 1000}
          resultPoints={activeResultPoints}
          targetCountryName={room.mode === "countries" ? room.result?.answer : undefined}
          clickedCountryName={room.mode === "countries" ? activeClickedCountry : undefined}
          multiGuesses={multiGuesses}
          instruction={room.you.isCurrentPlayer ? undefined : waitingText}
        />

        {pendingAction === "guess" && <div className="absolute inset-0 z-40 flex items-center justify-center bg-map-bg/30"><Loader2 className="h-9 w-9 animate-spin text-white" /></div>}

        {isSimultaneous && room.phase === "question" && room.you.isHost && answeredCount > 0 && (
          <Button
            onClick={revealRound}
            disabled={pendingAction !== null}
            variant="secondary"
            className="absolute bottom-4 left-1/2 z-40 h-11 -translate-x-1/2 gap-2 font-bold shadow-xl sm:bottom-8"
          >
            <Eye className="h-4 w-4" aria-hidden="true" /> Reveal round ({answeredCount}/{room.players.length})
          </Button>
        )}

        {isSimultaneous && room.phase === "result" && room.result?.playerResults && room.result.playerResults.length > 0 && (
          <div className="pointer-events-none absolute right-3 top-16 z-30 hidden w-56 rounded-2xl border border-white/20 bg-slate-950/85 p-3 text-white shadow-2xl backdrop-blur-md sm:block md:right-4">
            <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-sky-200/80">Round results</div>
            <div className="space-y-1.5">
              {[...room.result.playerResults]
                .sort((a, b) => b.points - a.points)
                .map((r) => (
                  <div key={r.playerId} className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex min-w-0 items-center gap-1.5 truncate font-semibold">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: playerColorMap.get(r.playerId) ?? "#f97316" }} />
                      <span className="truncate">{r.playerName}</span>
                    </span>
                    <span className="shrink-0 font-black tabular-nums text-sky-200">+{r.points}</span>
                  </div>
                ))}
            </div>
          </div>
        )}

        {room.phase === "result" && room.you.isHost && (
          <Button onClick={nextTurn} disabled={pendingAction !== null} className="absolute bottom-4 left-1/2 z-40 h-12 -translate-x-1/2 bg-gradient-to-r from-accent to-primary px-6 text-base font-bold shadow-[var(--shadow-game)] sm:bottom-8">
            {pendingAction === "advance" ? <Loader2 className="h-5 w-5 animate-spin" /> : "Next turn →"}
          </Button>
        )}
        {room.phase === "result" && !room.you.isHost && (
          <div className="absolute bottom-4 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-full bg-card/95 px-4 py-2 text-xs font-semibold shadow-lg sm:bottom-8">Waiting for the host to continue…</div>
        )}
      </div>

      <ScoreBoard players={room.players} currentPlayerIndex={Math.max(0, room.players.findIndex((player) => player.id === room.currentPlayerId))} />
    </main>
  );
}
