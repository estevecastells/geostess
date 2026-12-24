import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { initSavedTheme } from "./components/ThemeAndSoundControls";
import "./index.css";

initSavedTheme();
createRoot(document.getElementById("root")!).render(<App />);
