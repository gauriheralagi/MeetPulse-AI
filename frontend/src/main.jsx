import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";

const DEFAULT_SETTINGS = {
  theme: "light",
  accent: "purple",
};

function loadAppearance() {
  try {
    const user = JSON.parse(
      localStorage.getItem("meetpulse_current_user") || "{}"
    );
    const accountId = user.id || user.email || "guest";
    const storageKey = `meetpulse-settings-${String(accountId).toLowerCase()}`;
    const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");

    return {
      theme: saved.theme === "dark" ? "dark" : DEFAULT_SETTINGS.theme,
      accent: ["purple", "blue", "teal"].includes(saved.accent)
        ? saved.accent
        : DEFAULT_SETTINGS.accent,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

const appearance = loadAppearance();
document.documentElement.dataset.meetpulseTheme = appearance.theme;
document.documentElement.dataset.meetpulseAccent = appearance.accent;

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);