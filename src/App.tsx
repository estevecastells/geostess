import { lazy, Suspense } from "react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Loader2 } from "lucide-react";
import Index from "./pages/Index";
import { OfflineStatus } from "./components/OfflineStatus";

const Statistics = lazy(() => import("./pages/Statistics"));
const Multiplayer = lazy(() => import("./pages/Multiplayer"));
const Daily = lazy(() => import("./pages/Daily"));
const CountriesQuiz = lazy(() => import("./pages/CountriesQuiz"));
const CitiesQuiz = lazy(() => import("./pages/CitiesQuiz"));
const PopulationQuiz = lazy(() => import("./pages/PopulationQuiz"));
const RankQuiz = lazy(() => import("./pages/RankQuiz"));
const NotFound = lazy(() => import("./pages/NotFound"));

const RouteFallback = () => (
  <div className="geo-backdrop flex min-h-[100dvh] items-center justify-center">
    <Loader2 className="h-9 w-9 animate-spin text-white" aria-label="Loading page" />
  </div>
);

const App = () => (
  <TooltipProvider>
    <Sonner />
    <OfflineStatus />
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/daily" element={<Daily />} />
          <Route path="/statistics" element={<Statistics />} />
          <Route path="/multiplayer" element={<Multiplayer />} />
          <Route path="/countries-quiz" element={<CountriesQuiz />} />
          <Route path="/cities-quiz" element={<CitiesQuiz />} />
          <Route path="/population-quiz" element={<PopulationQuiz />} />
          <Route path="/rank-quiz" element={<RankQuiz />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  </TooltipProvider>
);

export default App;
