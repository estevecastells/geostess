import { useEffect, useState } from "react";
import { Moon, Sun, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isSoundMuted, setSoundMuted } from "@/lib/sound";

const THEME_KEY = "geostess-theme";

function readInitialDark(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "dark") return true;
    if (saved === "light") return false;
  } catch {
    // Ignore storage failures
  }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

export function initSavedTheme() {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", readInitialDark());
}

export function ThemeAndSoundControls({ className = "" }: { className?: string }) {
  const [dark, setDark] = useState<boolean>(readInitialDark);
  const [muted, setMuted] = useState<boolean>(isSoundMuted);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
    } catch {
      // Ignore storage failures
    }
  }, [dark]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
  };

  return (
    <div className={`inline-flex items-center gap-0.5 rounded-full border border-border/70 bg-card/90 p-0.5 shadow-sm backdrop-blur ${className}`}>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        onClick={() => setDark((prev) => !prev)}
        className="h-8 w-8 rounded-full"
        aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
        title={dark ? "Light mode" : "Dark mode"}
      >
        {dark ? <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" /> : <Moon className="h-4 w-4 text-primary" aria-hidden="true" />}
      </Button>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        onClick={toggleMute}
        className="h-8 w-8 rounded-full"
        aria-label={muted ? "Unmute sound effects" : "Mute sound effects"}
        title={muted ? "Sound off" : "Sound on"}
      >
        {muted ? <VolumeX className="h-4 w-4 text-muted-foreground" aria-hidden="true" /> : <Volume2 className="h-4 w-4 text-primary" aria-hidden="true" />}
      </Button>
    </div>
  );
}
