import { useEffect, useState } from "react";
import { CloudDownload, Wifi, WifiOff } from "lucide-react";
import { registerSW } from "virtual:pwa-register";

export function OfflineStatus() {
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [isOfflineReady, setIsOfflineReady] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const updateConnection = () => setIsOnline(navigator.onLine);

    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);

    const updateSW = registerSW({
      immediate: true,
      onOfflineReady: () => setIsOfflineReady(true),
      onNeedRefresh: () => void updateSW(true),
      onRegisteredSW: async (_url, registration) => {
        if (registration) {
          await navigator.serviceWorker.ready;
          setIsOfflineReady(true);
        }
      },
    });

    if (navigator.serviceWorker?.controller) {
      setIsOfflineReady(true);
    }

    return () => {
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
    };
  }, []);

  useEffect(() => {
    setDismissed(false);
    if (!isOnline) return;

    const timer = window.setTimeout(() => setDismissed(true), 4000);
    return () => window.clearTimeout(timer);
  }, [isOnline, isOfflineReady]);

  const label = !isOnline ? "Offline · Ready to play" : isOfflineReady ? "Offline play ready" : "Preparing offline play";
  const Icon = !isOnline ? WifiOff : isOfflineReady ? Wifi : CloudDownload;

  if (dismissed) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] right-3 z-[70] flex max-w-[calc(100vw-1.5rem)] items-center gap-2 rounded-full border border-white/30 bg-card/95 px-3 py-2 text-xs font-semibold text-foreground shadow-lg backdrop-blur sm:bottom-4 sm:right-4"
      role="status"
      aria-live="polite"
      title="After the first visit, every local GeoStess game mode works without an internet connection."
    >
      <Icon className={`h-4 w-4 ${!isOnline ? "text-accent" : "text-success"}`} aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
