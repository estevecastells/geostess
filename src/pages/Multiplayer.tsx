import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Copy, Crown, Gamepad2, Loader2, LogOut, Play, Radio, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { MapView } from "@/components/MapView";
import { ScoreBoard } from "@/components/ScoreBoard";
import {
  advanceMultiplayerRoom,
  createMultiplayerRoom,
  getMultiplayerRoom,
  joinMultiplayerRoom,
  type MultiplayerRoom,
  type MultiplayerSession,
  startMultiplayerRoom,
  submitMultiplayerGuess,
} from "@/lib/multiplayer";

const SESSION_KEY = "geostess-multiplayer-session";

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
  const [mode, setMode] = useState<"countries" | "cities">("countries");
  const [rounds, setRounds] = useState("5");
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const saveSession = (nextSession: MultiplayerSession, nextRoom: MultiplayerRoom) => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
    setSession(nextSession);
    setRoom(nextRoom);
    setError(null);
  };

  const leaveRoom = () => {
    localStorage.removeItem(SESSION_KEY);
    setSession(null);
    setRoom(null);
    setError(null);
  };

  useEffect(() => {
    if (!session) return;
    let active = true;

    const refresh = async () => {
      try {
        const response = await getMultiplayerRoom(session);
        if (active) {
          setRoom((previous) => previous?.revision === response.room.revision ? previous : response.room);
          setError(null);
        }
      } catch (refreshError) {
        if (active) setError(refreshError instanceof Error ? refreshError.message : "Could not refresh the room.");
      }
    };

    void refresh();
    const timer = window.setInterval(() => void refresh(), 1_250);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [session]);

  const createRoom = async (event: FormEvent) => {
    event.preventDefault();
    setPendingAction("create");
    setError(null);
    try {
      const response = await createMultiplayerRoom({
        name: createName,
        mode,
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

  const placeGuess = async (lat: number, lng: number, clickedCountryId?: string) => {
    if (!session || !room?.you.isCurrentPlayer || room.phase !== "question") return;
    setPendingAction("guess");
    setError(null);
    try {
      const response = await submitMultiplayerGuess(session, { lat, lng, clickedCountryId });
      setRoom(response.room);
    } catch (guessError) {
      setError(guessError instanceof Error ? guessError.message : "Could not submit the guess.");
    } finally {
      setPendingAction(null);
    }
  };

  const nextTurn = async () => {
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
  };

  if (!session) {
    return (
      <main className="min-h-[100dvh] bg-gradient-to-br from-primary via-secondary to-accent px-3 py-5 sm:p-4 sm:py-10">
        <div className="mx-auto w-full max-w-4xl space-y-5 sm:space-y-6">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-white/90 hover:text-white">
            <ArrowLeft className="h-4 w-4" />
            Back to local play
          </Link>

          {error && <div role="alert" className="rounded-xl border border-destructive/30 bg-card px-4 py-3 text-sm font-semibold text-destructive shadow-lg">{error}</div>}

          <Card className="overflow-hidden border-2 border-white/20 bg-card/95 shadow-[var(--shadow-game)] backdrop-blur">
            <CardHeader className="space-y-4 p-5 text-center sm:p-6">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-secondary text-white shadow-lg sm:h-16 sm:w-16">
                <Users className="h-8 w-8" />
              </div>
              <div className="space-y-2">
                <Badge className="gap-1.5"><Radio className="h-3.5 w-3.5" /> Live multiplayer</Badge>
                <CardTitle className="text-3xl sm:text-4xl">Play GeoStess together</CardTitle>
                <CardDescription className="text-base">Create a room, share the short code, and compete from separate devices.</CardDescription>
              </div>
            </CardHeader>

            <CardContent className="grid gap-4 p-3 pt-0 sm:p-6 sm:pt-0 md:grid-cols-2 md:p-8 md:pt-2">
              <form onSubmit={createRoom} className="space-y-4 rounded-xl border-2 border-primary/20 bg-primary/5 p-4 sm:p-5">
                <div>
                  <h2 className="flex items-center gap-2 text-xl font-bold"><Gamepad2 className="h-5 w-5 text-primary" /> Create a room</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Choose the game and invite up to nine friends.</p>
                </div>
                <Input value={createName} onChange={(event) => setCreateName(event.target.value)} placeholder="Your nickname" aria-label="Nickname for a new room" maxLength={24} required />
                <div className="grid grid-cols-2 gap-2">
                  <Button type="button" variant={mode === "countries" ? "secondary" : "outline"} onClick={() => setMode("countries")}>Countries</Button>
                  <Button type="button" variant={mode === "cities" ? "secondary" : "outline"} onClick={() => setMode("cities")}>Cities</Button>
                </div>
                <label className="block space-y-1 text-sm font-semibold">
                  Rounds
                  <Input type="number" min="1" max="20" value={rounds} onChange={(event) => setRounds(event.target.value)} className="mt-1" aria-label="Rounds for the new room" />
                </label>
                <Button disabled={pendingAction !== null} className="h-12 w-full bg-gradient-to-r from-primary to-secondary text-base font-bold">
                  {pendingAction === "create" ? <Loader2 className="h-5 w-5 animate-spin" /> : "Create room"}
                </Button>
              </form>

              <form onSubmit={joinRoom} className="space-y-4 rounded-xl border-2 border-accent/30 bg-accent/5 p-4 sm:p-5">
                <div>
                  <h2 className="flex items-center gap-2 text-xl font-bold"><Users className="h-5 w-5 text-accent" /> Join friends</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Enter the room code your host shared.</p>
                </div>
                <Input value={joinName} onChange={(event) => setJoinName(event.target.value)} placeholder="Your nickname" aria-label="Nickname for joining a room" maxLength={24} required />
                <Input value={joinCode} onChange={(event) => setJoinCode(event.target.value.toUpperCase())} placeholder="ROOM CODE" className="text-center font-mono text-xl uppercase tracking-[0.2em]" aria-label="Room code" maxLength={6} required />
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
                await navigator.clipboard.writeText(shareUrl);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1800);
              }}
            >
              <Copy className="h-4 w-4" /> {copied ? "Link copied" : "Copy invite link"}
            </Button>
            <CardDescription>{room.mode === "countries" ? "Countries" : "Cities"} · {room.totalRounds} rounds</CardDescription>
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
    return (
      <main className="flex min-h-[100dvh] items-center justify-center bg-gradient-to-br from-primary via-secondary to-accent p-4">
        <Card className="w-full max-w-lg space-y-6 p-6 text-center shadow-[var(--shadow-game)] sm:p-10">
          <div className="text-5xl">🏆</div>
          <div>
            <h1 className="text-4xl font-black text-primary">Game over!</h1>
            <p className="mt-2 text-muted-foreground">{ranking[0]?.name} wins with {ranking[0]?.score ?? 0} points.</p>
          </div>
          <div className="space-y-2 text-left">
            {ranking.map((player, index) => (
              <div key={player.id} className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3">
                <span className="font-semibold">{index + 1}. {player.name}</span>
                <span className="font-black text-primary">{player.score} pts</span>
              </div>
            ))}
          </div>
          <Button onClick={leaveRoom} className="h-12 w-full">Create or join another room</Button>
        </Card>
      </main>
    );
  }

  const currentPlayer = room.players.find((player) => player.id === room.currentPlayerId);
  const resultGuess = room.result ? {
    location: { lat: room.result.targetLat, lng: room.result.targetLng },
    guessLat: room.result.guessLat,
    guessLng: room.result.guessLng,
    distance: room.result.distance,
  } : null;
  const waitingText = currentPlayer ? `Waiting for ${currentPlayer.name}…` : "Waiting for the next player…";

  return (
    <main className="flex h-[100dvh] min-h-0 flex-col overflow-hidden bg-map-bg">
      <header className="relative z-30 grid shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b bg-card/95 px-2 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] shadow-md backdrop-blur sm:p-2 lg:p-4">
        <div className="rounded-lg border border-primary/30 bg-primary/10 px-2 py-1 text-center sm:px-3 sm:py-1.5">
          <div className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground sm:text-xs">Round</div>
          <div className="text-base font-extrabold leading-tight text-primary sm:text-2xl">{room.currentRound}/{room.totalRounds}</div>
        </div>
        <div className="min-w-0 text-center">
          <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground sm:text-sm">Find this {room.mode === "cities" ? "city" : "country"}</div>
          <div className="break-words text-base font-black leading-tight text-primary sm:text-2xl lg:text-3xl">{room.question?.label}</div>
          <div className="truncate text-[11px] font-semibold text-foreground/70 sm:text-sm">{currentPlayer?.name}&apos;s turn</div>
        </div>
        <Badge variant="outline" className="shrink-0 font-mono">{room.code}</Badge>
      </header>

      {error && <div role="alert" className="absolute inset-x-3 top-24 z-50 rounded-lg bg-destructive px-3 py-2 text-center text-sm font-semibold text-destructive-foreground shadow-lg">{error}</div>}

      <div className="relative min-h-0 flex-1">
        <MapView
          onMapClick={placeGuess}
          lastGuess={resultGuess}
          showingResult={room.phase === "result"}
          disabled={!room.you.isCurrentPlayer || pendingAction !== null}
          instruction={room.you.isCurrentPlayer ? undefined : waitingText}
        />
        {pendingAction === "guess" && <div className="absolute inset-0 z-40 flex items-center justify-center bg-map-bg/30"><Loader2 className="h-9 w-9 animate-spin text-white" /></div>}
        {room.phase === "result" && room.result && (
          <div className="absolute left-2 top-2 z-30 rounded-lg border bg-card/95 px-3 py-2 text-xs font-semibold shadow-lg sm:left-4 sm:top-4 sm:text-sm">
            {room.result.playerName}: +{room.result.points} pts · {room.result.answer}
          </div>
        )}
        {room.phase === "result" && room.you.isHost && (
          <Button onClick={nextTurn} disabled={pendingAction !== null} className="absolute bottom-4 left-1/2 z-40 h-12 -translate-x-1/2 bg-gradient-to-r from-accent to-primary px-6 text-base font-bold shadow-[var(--shadow-game)] sm:bottom-8">
            {pendingAction === "advance" ? <Loader2 className="h-5 w-5 animate-spin" /> : "Next turn →"}
          </Button>
        )}
        {room.phase === "result" && !room.you.isHost && (
          <div className="absolute bottom-4 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-full bg-card/95 px-4 py-2 text-xs font-semibold shadow-lg sm:bottom-8">Host is advancing the game…</div>
        )}
      </div>

      <ScoreBoard players={room.players} currentPlayerIndex={Math.max(0, room.players.findIndex((player) => player.id === room.currentPlayerId))} />
    </main>
  );
}
