import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import CountriesQuiz from "./pages/CountriesQuiz";
import CitiesQuiz from "./pages/CitiesQuiz";
import PopulationQuiz from "./pages/PopulationQuiz";
import RankQuiz from "./pages/RankQuiz";
import Statistics from "./pages/Statistics";
import Multiplayer from "./pages/Multiplayer";
import { OfflineStatus } from "./components/OfflineStatus";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <OfflineStatus />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/statistics" element={<Statistics />} />
          <Route path="/multiplayer" element={<Multiplayer />} />
          <Route path="/countries-quiz" element={<CountriesQuiz />} />
          <Route path="/cities-quiz" element={<CitiesQuiz />} />
          <Route path="/population-quiz" element={<PopulationQuiz />} />
          <Route path="/rank-quiz" element={<RankQuiz />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
