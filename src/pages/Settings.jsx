import React, { useEffect, useState } from "react";
import { Check, Moon, RotateCcw, Save, Sun, Tags, Gauge } from "lucide-react";
import "./Settings.css";

const DEFAULT_SETTINGS = {
  theme: "light",
  defaultCategory: "General",
  playbackSpeed: "1",
};

function getStorageKey() {
  try {
    const user = JSON.parse(
      localStorage.getItem("meetpulse_current_user") || "{}"
    );
    const accountId = user.id || user.email || "guest";
    return `meetpulse-settings-${String(accountId).toLowerCase()}`;
  } catch {
    return "meetpulse-settings-guest";
  }
}

function applyTheme(theme) {
  document.documentElement.dataset.meetpulseTheme =
    theme === "dark" ? "dark" : "light";
}

export default function Settings() {
  const [storageKey] = useState(getStorageKey);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) || "{}");
      const loaded = { ...DEFAULT_SETTINGS, ...stored };

      // Remove any previously saved accent preference.
      delete loaded.accent;

      setSettings(loaded);
      applyTheme(loaded.theme);
    } catch {
      setSettings(DEFAULT_SETTINGS);
      applyTheme(DEFAULT_SETTINGS.theme);
      setMessage("Could not load saved preferences.");
    }
  }, [storageKey]);

  function updateSetting(name, value) {
    setSettings((current) => {
      const updated = { ...current, [name]: value };
      if (name === "theme") applyTheme(value);
      return updated;
    });

    setSaved(false);
    setMessage("");
  }

  function saveSettings() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(settings));
      applyTheme(settings.theme);
      setSaved(true);
      setMessage("Your preferences have been saved.");
    } catch {
      setSaved(false);
      setMessage("Could not save preferences in this browser.");
    }
  }

  function resetSettings() {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify(DEFAULT_SETTINGS)
      );
      setSettings(DEFAULT_SETTINGS);
      applyTheme(DEFAULT_SETTINGS.theme);
      setSaved(true);
      setMessage("Preferences restored to their defaults.");
    } catch {
      setSaved(false);
      setMessage("Could not reset preferences in this browser.");
    }
  }

  return (
    <div className="settings-page">
      <header className="settings-header">
        <div>
          <span className="settings-eyebrow">PREFERENCES</span>
          <h1>Settings</h1>
          <p>Set your appearance and meeting defaults.</p>
        </div>

        <div className="settings-header-actions">
          <button
            type="button"
            className="settings-reset"
            onClick={resetSettings}
          >
            <RotateCcw size={16} />
            Reset defaults
          </button>

          <button
            type="button"
            className="settings-save"
            onClick={saveSettings}
          >
            {saved ? <Check size={16} /> : <Save size={16} />}
            {saved ? "Saved" : "Save changes"}
          </button>
        </div>
      </header>

      {message && (
        <p className="settings-message" role="status">
          {message}
        </p>
      )}

      <main className="settings-content">
        <section className="settings-card">
          <div className="settings-card-heading">
            <span className="settings-icon">
              {settings.theme === "dark" ? (
                <Moon size={19} />
              ) : (
                <Sun size={19} />
              )}
            </span>
            <div>
              <h2>Appearance</h2>
              <p>Choose light or dark mode for the app.</p>
            </div>
          </div>

          <div className="settings-control">
            <div className="settings-control-copy">
              <strong>Color mode</strong>
              <span>Your selection previews immediately.</span>
            </div>

            <div
              className="settings-segmented"
              role="group"
              aria-label="Color mode"
            >
              <button
                type="button"
                className={settings.theme === "light" ? "selected" : ""}
                aria-pressed={settings.theme === "light"}
                onClick={() => updateSetting("theme", "light")}
              >
                <Sun size={16} />
                Light
              </button>
              <button
                type="button"
                className={settings.theme === "dark" ? "selected" : ""}
                aria-pressed={settings.theme === "dark"}
                onClick={() => updateSetting("theme", "dark")}
              >
                <Moon size={16} />
                Dark
              </button>
            </div>
          </div>
        </section>

        <section className="settings-card">
          <div className="settings-card-heading">
            <span className="settings-icon">
              <Tags size={19} />
            </span>
            <div>
              <h2>Meeting defaults</h2>
              <p>Choose the starting options for your meetings.</p>
            </div>
          </div>

          <label className="settings-control" htmlFor="default-category">
            <span className="settings-control-copy">
              <strong>Default category</strong>
              <span>Preselect this category when creating a meeting.</span>
            </span>

            <select
              id="default-category"
              value={settings.defaultCategory}
              onChange={(event) =>
                updateSetting("defaultCategory", event.target.value)
              }
            >
              <option value="General">General</option>
              <option value="Planning">Planning</option>
              <option value="Project">Project</option>
              <option value="Review">Review</option>
              <option value="Client">Client</option>
              <option value="Team">Team</option>
              <option value="Development">Development</option>
              <option value="Design">Design</option>
              <option value="Marketing">Marketing</option>
            </select>
          </label>

          <label
            className="settings-control"
            htmlFor="default-playback-speed"
          >
            <span className="settings-control-copy">
              <strong>Default playback speed</strong>
              <span>Choose the starting speed in the meeting player.</span>
            </span>

            <span className="settings-select-with-icon">
              <Gauge size={17} />
              <select
                id="default-playback-speed"
                value={settings.playbackSpeed}
                onChange={(event) =>
                  updateSetting("playbackSpeed", event.target.value)
                }
              >
                <option value="0.75">0.75×</option>
                <option value="1">1×</option>
                <option value="1.25">1.25×</option>
                <option value="1.5">1.5×</option>
                <option value="2">2×</option>
              </select>
            </span>
          </label>
        </section>

        <p className="settings-storage-note">
          Preferences are stored in this browser for the signed-in account.
        </p>
      </main>
    </div>
  );
}