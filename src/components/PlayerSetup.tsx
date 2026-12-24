import { useState, useEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Building2,
  Calendar,
  Check,
  Flag,
  Flame,
  Gamepad2,
  Globe2,
  GraduationCap,
  MapPinned,
  Radio,
  Sparkles,
  Timer,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { ThemeAndSoundControls } from "@/components/ThemeAndSoundControls";
import { GameMode } from "@/data/locations";
import { REGION_OPTIONS, type RegionId } from "@/data/regions";
import { getPuzzleNumber, getTodayDateKey, readDailyStorage } from "@/lib/daily";

export interface GameStartOptions {
  region?: RegionId;
  streakMode?: boolean;
  turnSeconds?: number;
}

interface PlayerSetupProps {
  onStartGame: (
    players: { name: string }[],
    totalTurns: number,
    mode: GameMode,
    radiusMultiplier: number,
    hideCountryName: boolean,
    learningMode: boolean,
    soloPractice?: boolean,
    options?: GameStartOptions,
  ) => void;
}

type SetupStep = "count" | "mode" | "turns" | "names";

const setupSteps: { id: SetupStep; label: string }[] = [
  { id: "count", label: "Players" },
  { id: "mode", label: "Mode" },
  { id: "turns", label: "Rounds" },
  { id: "names", label: "Names" },
];

const modeOptions: { id: GameMode; title: string; description: string; icon: LucideIcon; tone: string }[] = [
  { id: "countries", title: "Countries", description: "Place countries on the world map", icon: Globe2, tone: "bg-sky-500/15 text-sky-700" },
  { id: "cities", title: "Cities", description: "Find major cities around the globe", icon: Building2, tone: "bg-violet-500/15 text-violet-700" },
  { id: "population", title: "Population Guess", description: "Estimate how many people live there", icon: Users, tone: "bg-emerald-500/15 text-emerald-700" },
  { id: "rank", title: "Population Rank", description: "Guess each country's global rank", icon: BarChart3, tone: "bg-amber-500/15 text-amber-700" },
  { id: "flags", title: "Flag Recognition", description: "Identify countries from their flags", icon: Flag, tone: "bg-rose-500/15 text-rose-700" },
];

const SetupShell = ({
  step,
  title,
  description,
  children,
  wide = false,
}: {
  step: SetupStep;
  title: string;
  description: string;
  children: ReactNode;
  wide?: boolean;
}) => {
  const currentStep = setupSteps.findIndex((item) => item.id === step);

  return (
    <div className="geo-backdrop flex min-h-[100dvh] items-center justify-center px-3 py-5 sm:px-6 sm:py-8">
      <Card className={`w-full ${wide ? "max-w-4xl" : "max-w-xl"} overflow-hidden border-white/50 bg-card/95 shadow-[var(--shadow-game)] backdrop-blur-xl`}>
        <div className="border-b bg-muted/35 px-4 py-3 sm:px-7 sm:py-4">
          <nav className="mx-auto grid max-w-2xl grid-cols-4 gap-1" aria-label="Game setup progress">
            {setupSteps.map((item, index) => {
              const isCurrent = index === currentStep;
              const isComplete = index < currentStep;
              return (
                <div
                  key={item.id}
                  className="flex min-w-0 items-center gap-1.5 sm:gap-2"
                  aria-current={isCurrent ? "step" : undefined}
                  aria-label={`${item.label}: ${isCurrent ? "current step" : isComplete ? "complete" : "not started"}`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-black transition-colors sm:h-8 sm:w-8 ${
                      isCurrent
                        ? "border-primary bg-primary text-primary-foreground"
                        : isComplete
                          ? "border-success bg-success text-success-foreground"
                          : "border-border bg-card text-muted-foreground"
                    }`}
                  >
                    {isComplete ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : index + 1}
                  </span>
                  <span className={`hidden truncate text-xs font-bold sm:block ${isCurrent ? "text-foreground" : "text-muted-foreground"}`}>{item.label}</span>
                </div>
              );
            })}
          </nav>
        </div>
        <div className="p-5 sm:p-8">
          <header className="mb-6 text-center sm:mb-8">
            <p className="mb-2 text-xs font-black uppercase tracking-[0.18em] text-primary">Step {currentStep + 1} of 4</p>
            <h2 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">{title}</h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">{description}</p>
          </header>
          {children}
        </div>
      </Card>
    </div>
  );
};

const VALID_MODES = new Set<GameMode>(["countries", "cities", "population", "rank", "flags"]);

function readInitialModeFromUrl(): GameMode {
  if (typeof window === "undefined") return "countries";
  const param = new URLSearchParams(window.location.search).get("mode") as GameMode | null;
  return param && VALID_MODES.has(param) ? param : "countries";
}

export const PlayerSetup = ({ onStartGame }: PlayerSetupProps) => {
  const [step, setStep] = useState<SetupStep>("count");
  const [playerCount, setPlayerCount] = useState<string>("2");
  const [playerNames, setPlayerNames] = useState<string[]>([]);
  const [totalTurns, setTotalTurns] = useState<string>("5");
  const [gameMode, setGameMode] = useState<GameMode>(readInitialModeFromUrl);
  const [radiusMultiplier, setRadiusMultiplier] = useState<number>(1);
  const [hideCountryName, setHideCountryName] = useState<boolean>(false);
  const [learningMode, setLearningMode] = useState<boolean>(false);
  const [region, setRegion] = useState<RegionId>("all");
  const [turnSeconds, setTurnSeconds] = useState<number>(0);
  const [showSeoContent, setShowSeoContent] = useState<boolean>(false);
  const seoContentRef = useRef<HTMLElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const parsedRounds = parseInt(totalTurns);
  const roundsValid = Number.isInteger(parsedRounds) && parsedRounds >= 1 && parsedRounds <= 50;
  const todayKey = getTodayDateKey();
  const dailyPuzzleNumber = getPuzzleNumber(todayKey);
  const dailyStorage = readDailyStorage();
  const todayDone = Boolean(dailyStorage.history[todayKey]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [step]);

  const handleCountSubmit = () => {
    const count = parseInt(playerCount);
    if (count >= 1 && count <= 10) {
      // Try to load saved names
      const savedNames = localStorage.getItem("geostess-player-names");
      let defaultNames = Array.from({ length: count }, (_, i) => `Player ${i + 1}`);

      if (savedNames) {
        try {
          const parsed = JSON.parse(savedNames);
          if (Array.isArray(parsed)) {
            // Use saved names for the number of players, fill rest with defaults
            defaultNames = Array.from({ length: count }, (_, i) => parsed[i] || `Player ${i + 1}`);
          }
        } catch (e) {
          // Invalid data, use defaults
        }
      }

      setPlayerNames(defaultNames);
      setStep("mode");
    }
  };

  const handleSoloPractice = () => {
    onStartGame([{ name: "You" }], 10, "countries", 1, false, true, true);
  };

  const handleCountryStreak = () => {
    onStartGame([{ name: "You" }], 203, "countries", 1, false, false, true, { streakMode: true });
  };

  const handleModeSubmit = () => {
    setStep("turns");
  };

  const handleTurnsSubmit = () => {
    const turns = parseInt(totalTurns);
    if (turns >= 1 && turns <= 50) {
      setStep("names");
    }
  };

  const handleNameChange = (index: number, name: string) => {
    const updated = [...playerNames];
    updated[index] = name;
    setPlayerNames(updated);
  };

  const handleStart = () => {
    const players = playerNames.map((name, index) => ({ name: name.trim() || `Player ${index + 1}` }));
    const turns = parseInt(totalTurns);

    // Save player names to localStorage for future games
    try {
      localStorage.setItem("geostess-player-names", JSON.stringify(playerNames.map((n) => n.trim())));
    } catch {
      // Ignore storage quota / private mode failures
    }

    if (region !== "all" || turnSeconds > 0) {
      onStartGame(players, turns, gameMode, radiusMultiplier, hideCountryName, learningMode, false, {
        region,
        turnSeconds,
      });
    } else {
      onStartGame(players, turns, gameMode, radiusMultiplier, hideCountryName, learningMode);
    }
  };

  const handleToggleSeoContent = () => {
    if (!showSeoContent) {
      setShowSeoContent(true);
      setTimeout(() => {
        seoContentRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    } else {
      setShowSeoContent(false);
      heroRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  // Add FAQ structured data for SEO - must be before any conditional returns
  useEffect(() => {
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.text = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "What is GeoStess?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "GeoStess is a free online geography game where players compete to find countries and cities on an interactive world map. Test your geographical knowledge and compete with friends!",
          },
        },
        {
          "@type": "Question",
          name: "How do you play GeoStess?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "To play GeoStess: select the players, choose one of five game modes, set the rounds, and follow the prompt. In map modes, click or tap once to place your guess. Points reward correct or close answers.",
          },
        },
        {
          "@type": "Question",
          name: "Is GeoStess free to play?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes! GeoStess is completely free to play. No registration, no downloads, and no hidden costs. Just start playing and test your geography knowledge!",
          },
        },
        {
          "@type": "Question",
          name: "Can I play GeoStess with friends?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Absolutely! GeoStess supports multiplayer mode with up to 10 players. Perfect for parties, classrooms, or friendly competitions to see who knows geography best!",
          },
        },
        {
          "@type": "Question",
          name: "What game modes are available in GeoStess?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "GeoStess offers five game modes: Countries, Cities, Population Guess, Population Rank, and Flag Recognition. Learning Mode can add hints and educational feedback to any challenge.",
          },
        },
        {
          "@type": "Question",
          name: "Who created GeoStess?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "GeoStess was created by Jessie and Esteve (Stess for short), two data enthusiasts passionate about geography and interactive learning. They built this game to make learning geography fun and engaging for everyone.",
          },
        },
      ],
    });
    document.head.appendChild(script);

    return () => {
      document.head.removeChild(script);
    };
  }, []);

  if (step === "names") {
    return (
      <SetupShell
        step="names"
        title="Name your players"
        description="These names appear on the turn banner and scoreboard."
        wide={playerNames.length > 4}
      >
        <div className="mb-5 flex flex-wrap items-center justify-center gap-2 text-xs font-bold text-muted-foreground">
          <span className="rounded-full bg-primary/10 px-3 py-1.5 text-primary">{modeOptions.find((option) => option.id === gameMode)?.title}</span>
          <span className="rounded-full bg-muted px-3 py-1.5">{parsedRounds} {parsedRounds === 1 ? "round" : "rounds"}</span>
          {learningMode && <span className="rounded-full bg-accent/10 px-3 py-1.5 text-accent">Learning mode</span>}
        </div>

        <div className="grid max-h-[45dvh] gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
              {playerNames.map((name, index) => (
                <div key={index} className="space-y-1.5 rounded-xl border bg-background/65 p-3">
                  <label htmlFor={`player-${index}`} className="text-sm font-bold">
                    Player {index + 1}
                  </label>
                  <Input
                    id={`player-${index}`}
                    type="text"
                    value={name}
                    onChange={(e) => handleNameChange(index, e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleStart()}
                    placeholder={`Player ${index + 1}`}
                    className="h-11 bg-card"
                  />
                </div>
              ))}
        </div>

        <div className="mt-6 flex gap-3 border-t pt-5">
          <Button onClick={() => setStep("turns")} variant="outline" className="h-12 flex-1 gap-2">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
          </Button>
          <Button onClick={handleStart} className="h-12 flex-[1.35] gap-2 bg-gradient-to-r from-primary to-secondary font-bold">
            Start game <Gamepad2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </SetupShell>
    );
  }

  if (step === "mode") {
    return (
      <SetupShell step="mode" title="Select Game Mode" description="Pick one challenge for this game. You can change it next time." wide>
        <RadioGroup value={gameMode} onValueChange={(value) => setGameMode(value as GameMode)}>
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-3 lg:gap-3">
            {modeOptions.map((option) => {
              const Icon = option.icon;
              const selected = gameMode === option.id;
              return (
                <Label
                  key={option.id}
                  htmlFor={`mode-${option.id}`}
                  className={`relative flex min-h-32 cursor-pointer flex-col items-start gap-2 rounded-2xl border-2 p-3 text-left transition-all focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 sm:min-h-28 sm:flex-row sm:gap-3 sm:p-4 ${
                    selected ? "border-primary bg-primary/10 shadow-md" : "border-border bg-background/60 hover:border-primary/50 hover:bg-background"
                  }`}
                >
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${option.tone}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 pr-3 sm:pr-5">
                    <span className="block text-sm font-black leading-tight text-foreground sm:text-base">{option.title}</span>
                    <span className="mt-1 line-clamp-2 block text-[11px] font-medium leading-snug text-muted-foreground sm:text-xs sm:leading-relaxed">{option.description}</span>
                  </span>
                  <RadioGroupItem id={`mode-${option.id}`} value={option.id} className="absolute right-3 top-3" />
                </Label>
              );
            })}
          </div>
        </RadioGroup>

        <div className="mt-4 rounded-2xl border bg-muted/25 p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="text-sm font-black text-foreground">Region filter</span>
            <span className="text-xs font-semibold text-muted-foreground">Optional</span>
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Region filter">
            {REGION_OPTIONS.map((opt) => (
              <Button
                key={opt.id}
                type="button"
                size="sm"
                variant={region === opt.id ? "secondary" : "outline"}
                aria-pressed={region === opt.id}
                onClick={() => setRegion(opt.id)}
                className="h-8 rounded-full px-3 text-xs font-bold"
              >
                {opt.label}
              </Button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-4 rounded-2xl border border-accent/30 bg-accent/10 p-4">
          <div className="flex min-w-0 gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <Label htmlFor="learning-mode" className="cursor-pointer font-black">Learning Mode</Label>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">Add hints and educational feedback while you practise.</p>
            </div>
          </div>
          <Switch id="learning-mode" checked={learningMode} onCheckedChange={setLearningMode} />
        </div>

        {gameMode === "cities" && (
          <div className="mt-4 grid gap-4 rounded-2xl border bg-muted/30 p-4 sm:grid-cols-2">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <Label className="font-black">Scoring difficulty</Label>
                <span className="rounded-full bg-card px-2.5 py-1 text-xs font-bold text-primary shadow-sm">
                  {radiusMultiplier === 1 ? "Normal" : radiusMultiplier < 1 ? "Hard" : "Easy"}
                </span>
              </div>
              <Slider value={[radiusMultiplier]} onValueChange={(value) => setRadiusMultiplier(value[0])} min={0.5} max={2} step={0.1} aria-label="City scoring difficulty" />
              <p className="text-xs text-muted-foreground">Smaller scoring radius means your guess must be more precise.</p>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-xl border bg-card/70 p-3">
              <div>
                <Label htmlFor="hide-country" className="cursor-pointer font-black">Hide country name</Label>
                <p className="mt-0.5 text-xs text-muted-foreground">Show only the city for an expert challenge.</p>
              </div>
              <Switch id="hide-country" checked={hideCountryName} onCheckedChange={setHideCountryName} />
            </div>
          </div>
        )}

        <div className="mt-6 flex gap-3 border-t pt-5">
          <Button onClick={() => setStep("count")} variant="outline" className="h-12 flex-1 gap-2">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
          </Button>
          <Button onClick={handleModeSubmit} className="h-12 flex-[1.35] gap-2 bg-gradient-to-r from-primary to-secondary font-bold">
            Choose rounds <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </SetupShell>
    );
  }

  if (step === "turns") {
    return (
      <SetupShell step="turns" title="Set Game Length" description="One round gives every player one turn.">
        <div className="mx-auto max-w-sm space-y-4">
          <label htmlFor="turns" className="block text-center text-sm font-black">Number of Rounds</label>
          <Input
            id="turns"
            type="number"
            min="1"
            max="50"
            value={totalTurns}
            onChange={(e) => setTotalTurns(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && roundsValid && handleTurnsSubmit()}
            aria-invalid={!roundsValid}
            aria-describedby="rounds-help"
            className="h-20 bg-background/70 text-center text-4xl font-black tabular-nums"
          />
          <div className="grid grid-cols-3 gap-2" aria-label="Suggested round counts">
            {[3, 5, 10].map((value) => (
              <Button key={value} type="button" variant={totalTurns === String(value) ? "secondary" : "outline"} onClick={() => setTotalTurns(String(value))}>
                {value} rounds
              </Button>
            ))}
          </div>
          <div className="rounded-2xl border bg-muted/25 p-3.5">
            <div className="mb-2 flex items-center justify-center gap-1.5 text-xs font-black uppercase tracking-wide text-muted-foreground">
              <Timer className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> Turn timer (optional)
            </div>
            <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Turn timer">
              {[0, 15, 30, 60].map((sec) => (
                <Button
                  key={sec}
                  type="button"
                  size="sm"
                  variant={turnSeconds === sec ? "secondary" : "outline"}
                  aria-pressed={turnSeconds === sec}
                  onClick={() => setTurnSeconds(sec)}
                  className="text-xs font-bold"
                >
                  {sec === 0 ? "Off" : `${sec}s`}
                </Button>
              ))}
            </div>
          </div>

          <div id="rounds-help" className={`rounded-2xl border p-4 text-center ${roundsValid ? "bg-primary/5" : "border-destructive/30 bg-destructive/10"}`}>
            {roundsValid ? (
              <>
                <p className="text-sm font-bold text-foreground">
                  {playerCount} player{parseInt(playerCount) === 1 ? "" : "s"} × {parsedRounds} round{parsedRounds === 1 ? "" : "s"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{(parseInt(playerCount) || 0) * parsedRounds} total guesses</p>
              </>
            ) : (
              <p className="text-sm font-bold text-destructive">Enter a number from 1 to 50.</p>
            )}
          </div>
        </div>

        <div className="mt-6 flex gap-3 border-t pt-5">
          <Button onClick={() => setStep("mode")} variant="outline" className="h-12 flex-1 gap-2">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
          </Button>
          <Button onClick={handleTurnsSubmit} disabled={!roundsValid} className="h-12 flex-[1.35] gap-2 bg-gradient-to-r from-primary to-secondary font-bold">
            Name players <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </SetupShell>
    );
  }

  return (
    <div className="geo-backdrop min-h-[100dvh]">
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="mb-2 flex justify-end">
          <ThemeAndSoundControls />
        </div>
        <section ref={heroRef} className="grid min-h-[calc(100dvh-5rem)] items-center gap-8 py-2 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
          <div className="text-white">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-black uppercase tracking-[0.16em] backdrop-blur">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" /> Free geography game
            </div>
            <h1 className="text-5xl font-black tracking-[-0.05em] sm:text-6xl lg:text-7xl">GeoStess</h1>
            <p className="mt-4 max-w-xl text-2xl font-black leading-tight text-white sm:text-3xl">Explore the world. Make your guess. Learn every round.</p>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-sky-100/85 sm:text-lg">Five quick challenges for solo play, one-device groups, classrooms, and online rooms.</p>

            <p className="mt-4 text-xs font-bold text-sky-100/75 lg:hidden">5 modes · 1–10 local players · optional learning support</p>
            <div className="mt-7 hidden max-w-xl gap-3 lg:grid lg:grid-cols-3">
              {[
                { icon: MapPinned, title: "5 game modes", detail: "Maps, flags and population" },
                { icon: Users, title: "1–10 local players", detail: "Take turns on one device" },
                { icon: GraduationCap, title: "Learning support", detail: "Optional hints and feedback" },
              ].map(({ icon: Icon, title, detail }) => (
                <div key={title} className="rounded-2xl border border-white/15 bg-slate-950/20 p-3.5 backdrop-blur-sm">
                  <Icon className="h-5 w-5 text-sky-300" aria-hidden="true" />
                  <p className="mt-2 text-sm font-black">{title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-sky-100/70">{detail}</p>
                </div>
              ))}
            </div>
          </div>

          <Card className="overflow-hidden border-white/55 bg-card/95 shadow-[0_28px_80px_-28px_hsl(220_55%_5%/0.65)] backdrop-blur-xl">
            <div className="border-b bg-primary/5 p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
                  <Gamepad2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.16em] text-primary">Local play</p>
                  <h2 className="mt-1 text-2xl font-black tracking-tight">Start on this device</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Works offline after your first visit.</p>
                </div>
              </div>
            </div>

            <div className="space-y-5 p-5 sm:p-6">
              <Link
                to="/daily"
                className="flex items-center justify-between gap-3 rounded-2xl border-2 border-amber-500/35 bg-gradient-to-r from-amber-500/15 via-accent/10 to-primary/10 px-4 py-3 transition-all hover:border-amber-500/60 hover:shadow-md"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow">
                    <Calendar className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-black uppercase tracking-[0.16em] text-amber-600 dark:text-amber-400">
                      Daily #{dailyPuzzleNumber} {dailyStorage.currentStreak > 0 && `· 🔥 ${dailyStorage.currentStreak} streak`}
                    </p>
                    <p className="truncate text-sm font-black text-foreground">
                      {todayDone ? "View today's Daily score" : "Play today's 5-round Daily"}
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              </Link>

              <div className="rounded-2xl border-2 border-primary/25 bg-gradient-to-br from-primary/10 via-background/80 to-accent/10 p-4 shadow-sm sm:p-5">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground shadow-md">
                    <GraduationCap className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-black uppercase tracking-[0.16em] text-primary">Quick start</p>
                    <h3 className="mt-0.5 text-lg font-black tracking-tight text-foreground">Practice countries</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Play 10 guided rounds with hints and feedback—no setup required.</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-bold text-muted-foreground" aria-label="Solo practice settings">
                  <span className="rounded-full border bg-card px-2.5 py-1">Countries</span>
                  <span className="rounded-full border bg-card px-2.5 py-1">10 rounds</span>
                  <span className="rounded-full border border-accent/25 bg-accent/10 px-2.5 py-1 text-accent">Learning mode</span>
                </div>
                <Button
                  onClick={handleSoloPractice}
                  size="lg"
                  className="mt-4 h-14 w-full gap-2 bg-gradient-to-r from-accent to-primary text-base font-black shadow-lg"
                  aria-label="Start solo practice: 10-round Countries game in Learning Mode as You"
                >
                  Start solo practice <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  onClick={handleCountryStreak}
                  variant="outline"
                  className="mt-2.5 h-10 w-full gap-2 border-accent/35 text-xs font-black text-accent hover:bg-accent/10"
                >
                  <Flame className="h-4 w-4" aria-hidden="true" /> Country Streak (endless survival)
                </Button>
              </div>

              <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground" aria-hidden="true">
                <span className="h-px flex-1 bg-border" /> custom game <span className="h-px flex-1 bg-border" />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="players" className="text-sm font-black text-foreground">Players on this device</label>
                  <span className="text-xs font-semibold text-muted-foreground">1–10</span>
                </div>
                <Input
                  id="players"
                  type="number"
                  min="1"
                  max="10"
                  value={playerCount}
                  onChange={(e) => setPlayerCount(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleCountSubmit()}
                  aria-describedby="players-help"
                  className="h-16 border-2 border-primary/25 bg-background/70 text-center text-3xl font-black tabular-nums focus-visible:border-primary"
                />
                <p id="players-help" className="text-xs text-muted-foreground">Everyone takes a turn before the next round begins.</p>
              </div>

              <Button
                onClick={handleCountSubmit}
                disabled={parseInt(playerCount) < 1 || parseInt(playerCount) > 10 || !Number.isFinite(parseInt(playerCount))}
                size="lg"
                className="h-14 w-full gap-2 bg-gradient-to-r from-accent to-primary text-base font-black shadow-lg"
              >
                Choose game mode <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>

              <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground" aria-hidden="true">
                <span className="h-px flex-1 bg-border" /> online <span className="h-px flex-1 bg-border" />
              </div>

              <Button asChild variant="outline" size="lg" className="h-14 w-full gap-2 border-2 text-base font-black">
                <Link to="/multiplayer"><Radio className="h-4 w-4 text-accent" aria-hidden="true" /> Play online with friends</Link>
              </Button>
              <p className="text-center text-xs text-muted-foreground">Online rooms let everyone play from their own device.</p>

              <Button asChild variant="ghost" className="w-full gap-2 text-muted-foreground">
                <Link to="/statistics"><Trophy className="h-4 w-4" aria-hidden="true" /> View local statistics</Link>
              </Button>
            </div>
          </Card>

          <div className="flex justify-center lg:col-span-2">
            <Button onClick={handleToggleSeoContent} variant="ghost" className="gap-2 text-white/80 hover:bg-white/10 hover:text-white" aria-label="Show more information">
              <Globe2 className="h-4 w-4" aria-hidden="true" /> Learn more about GeoStess
            </Button>
          </div>
        </section>

        {/* SEO Content Section */}
        {showSeoContent && (
          <section ref={seoContentRef} className="max-w-4xl mx-auto py-16 space-y-12 animate-fade-in">
            <article className="bg-card/80 backdrop-blur rounded-lg p-8 shadow-lg">
              <h2 className="text-3xl font-bold mb-4 text-foreground">Master World Geography with GeoStess</h2>
              <p className="text-muted-foreground mb-4">
                GeoStess is the ultimate free online geography quiz game that challenges your knowledge of world
                locations. Whether you are a geography enthusiast, student, or teacher, our interactive game provides
                multiple engaging ways to learn and test your skills.
              </p>
              <p className="text-muted-foreground mb-4">
                Play solo or compete with friends in this educational geography challenge. Choose from five
                exciting game modes:
              </p>
              <ul className="space-y-2 text-muted-foreground ml-4">
                <li>
                  <strong>🗺️ Countries:</strong> Locate over 200 countries and territories on the world map
                </li>
                <li>
                  <strong>🏙️ Cities:</strong> Find major metropolitan areas from every continent with adjustable
                  difficulty
                </li>
                <li>
                  <strong>📊 Population Guess:</strong> Test your knowledge by estimating country populations
                </li>
                <li>
                  <strong>🏆 Population Rank:</strong> Challenge yourself to guess where countries rank in global
                  population
                </li>
                <li>
                  <strong>🚩 Flag Recognition:</strong> Identify countries from their flags
                </li>
              </ul>
            </article>

            {/* FAQ Section */}
            <article className="bg-card/80 backdrop-blur rounded-lg p-8 shadow-lg">
              <h2 className="text-3xl font-bold mb-6 text-foreground">Frequently Asked Questions</h2>

              <Accordion type="single" collapsible className="space-y-4">
                <AccordionItem value="item-1" className="border rounded-lg px-6 bg-card/50">
                  <AccordionTrigger className="text-lg font-semibold text-foreground hover:no-underline">
                    What is GeoStess?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground pt-2">
                    GeoStess is a free online geography game where players compete to find countries and cities on an
                    interactive world map. Test your geographical knowledge and compete with friends!
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-2" className="border rounded-lg px-6 bg-card/50">
                  <AccordionTrigger className="text-lg font-semibold text-foreground hover:no-underline">
                    How do you play GeoStess?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground pt-2">
                    To play GeoStess: 1) Select the number of players (1-10), 2) Choose between countries or cities
                    mode, 3) Set the number of rounds, 4) Follow the prompt and click or tap once to place map guesses.
                    Points are awarded based on accuracy - closer guesses earn more points!
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-3" className="border rounded-lg px-6 bg-card/50">
                  <AccordionTrigger className="text-lg font-semibold text-foreground hover:no-underline">
                    Is GeoStess free to play?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground pt-2">
                    Yes! GeoStess is completely free to play. No registration, no downloads, and no hidden costs. Just
                    start playing and test your geography knowledge!
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-4" className="border rounded-lg px-6 bg-card/50">
                  <AccordionTrigger className="text-lg font-semibold text-foreground hover:no-underline">
                    Can I play GeoStess with friends?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground pt-2">
                    Absolutely! GeoStess supports multiplayer mode with up to 10 players. Perfect for parties,
                    classrooms, or friendly competitions to see who knows geography best!
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-5" className="border rounded-lg px-6 bg-card/50">
                  <AccordionTrigger className="text-lg font-semibold text-foreground hover:no-underline">
                    What game modes are available in GeoStess?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground pt-2">
                    GeoStess offers five game modes: <strong>Countries</strong> mode where you locate countries
                    on the world map, <strong>Cities</strong> mode where you find major cities around the globe with
                    adjustable difficulty, <strong>Population Guess</strong> where you estimate country populations, and{" "}
                    <strong>Population Rank</strong> where you guess where countries rank globally by population, and{" "}
                    <strong>Flag Recognition</strong> where you identify countries from their flags.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-6" className="border rounded-lg px-6 bg-card/50">
                  <AccordionTrigger className="text-lg font-semibold text-foreground hover:no-underline">
                    Who created GeoStess?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground pt-2">
                    GeoStess was created by <strong>Jessie and Esteve</strong> (Stess for short), two data enthusiasts
                    passionate about geography and interactive learning. They built this game to make learning geography
                    fun and engaging for everyone.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-7" className="border rounded-lg px-6 bg-card/50">
                  <AccordionTrigger className="text-lg font-semibold text-foreground hover:no-underline">
                    How is scoring calculated?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground pt-2">
                    Your score is based on how close your guess is to the actual location. The closer you are, the more
                    points you earn! Distance is measured in kilometers, and perfect guesses within the target radius
                    earn maximum points.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-8" className="border rounded-lg px-6 bg-card/50">
                  <AccordionTrigger className="text-lg font-semibold text-foreground hover:no-underline">
                    Can GeoStess be used in classrooms?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground pt-2">
                    Yes! GeoStess is perfect for educational settings. Teachers can use it to make geography lessons
                    interactive and engaging. The multiplayer mode encourages friendly competition and helps students
                    learn world geography in a fun way.
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </article>

            {/* Benefits Section */}
            <article className="bg-card/80 backdrop-blur rounded-lg p-8 shadow-lg">
              <h2 className="text-3xl font-bold mb-4 text-foreground">Why Play GeoStess?</h2>
              <ul className="space-y-3 text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>Free Forever:</strong> No registration, subscriptions, or hidden fees
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>Educational:</strong> Learn geography while having fun
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>Multiplayer Fun:</strong> Play with friends and family
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>Five Game Modes:</strong> Map, population, and flag challenges for varied gameplay
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>Interactive Learning:</strong> Engaging way to improve world knowledge
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary font-bold">✓</span>
                  <span>
                    <strong>Classroom Ready:</strong> Perfect for teachers and students
                  </span>
                </li>
              </ul>
            </article>

            {/* Quiz Links Section */}
            <article className="bg-card/80 backdrop-blur rounded-lg p-8">
              <h2 className="text-2xl font-bold mb-4 text-foreground text-center">Explore Our Quiz Modes</h2>
              <div className="grid md:grid-cols-2 gap-4">
                <a
                  href="/countries-quiz"
                  className="block p-4 border-2 border-primary/30 rounded-lg hover:border-primary hover:bg-primary/5 transition-all"
                >
                  <h3 className="font-bold text-lg mb-1">🌍 Countries Quiz</h3>
                  <p className="text-sm text-muted-foreground">Locate 230+ countries on the world map</p>
                </a>
                <a
                  href="/cities-quiz"
                  className="block p-4 border-2 border-primary/30 rounded-lg hover:border-primary hover:bg-primary/5 transition-all"
                >
                  <h3 className="font-bold text-lg mb-1">🏙️ Cities Quiz</h3>
                  <p className="text-sm text-muted-foreground">Find major cities with adjustable difficulty</p>
                </a>
                <a
                  href="/population-quiz"
                  className="block p-4 border-2 border-primary/30 rounded-lg hover:border-primary hover:bg-primary/5 transition-all"
                >
                  <h3 className="font-bold text-lg mb-1">📊 Population Quiz</h3>
                  <p className="text-sm text-muted-foreground">Guess country populations accurately</p>
                </a>
                <a
                  href="/rank-quiz"
                  className="block p-4 border-2 border-primary/30 rounded-lg hover:border-primary hover:bg-primary/5 transition-all"
                >
                  <h3 className="font-bold text-lg mb-1">🏆 Rank Quiz</h3>
                  <p className="text-sm text-muted-foreground">Guess global population rankings</p>
                </a>
              </div>
            </article>
          </section>
        )}
      </main>
    </div>
  );
};
