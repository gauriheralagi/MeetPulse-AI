import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import "./MeetingDetails.css";

const API_URL =
  "http://localhost/MeetPulse-AI/backend/api/meetings.php";

const PROCESS_URL =
  "http://localhost/MeetPulse-AI/backend/api/process-meeting.php";

const AI_URL = "http://127.0.0.1:8000";

const parseValue = (value, fallback = "") => {
  if (value === null || value === undefined) {
    return fallback;
  }

  if (typeof value !== "string") {
    return value;
  }

  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

const displayText = (value) => {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }

  if (Array.isArray(value)) {
    return value.map(displayText).filter(Boolean).join(", ");
  }

  if (typeof value === "object") {
    if (value.text) return displayText(value.text);
    if (value.label) return displayText(value.label);
    if (value.name) return displayText(value.name);

    return Object.values(value)
      .map(displayText)
      .filter(Boolean)
      .join(" • ");
  }

  return String(value);
};

const toList = (value) => {
  const parsed = parseValue(value, []);

  if (Array.isArray(parsed)) {
    return parsed;
  }

  if (!parsed) {
    return [];
  }

  return [parsed];
};

const formatTime = (seconds) => {
  const value = Number(seconds || 0);

  if (!Number.isFinite(value)) {
    return "00:00";
  }

  const minutes = Math.floor(value / 60);
  const remainingSeconds = Math.floor(value % 60);

  return `${String(minutes).padStart(2, "0")}:${String(
    remainingSeconds
  ).padStart(2, "0")}`;
};

const formatDate = (value) => {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
};

export default function MeetingDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const audioRef = useRef(null);

  const [meeting, setMeeting] = useState(null);
  const [activeTab, setActiveTab] = useState("summary");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [asking, setAsking] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const showNotice = (message) => {
    setNotice(message);

    window.setTimeout(() => {
      setNotice("");
    }, 3000);
  };

  const loadMeeting = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API_URL}?id=${id}`, {
        credentials: "include",
      });

      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(
          result.message || "Unable to load meeting"
        );
      }

      const raw = result.meeting || result.data || result;

      const analysis = raw.analysis || {
        summary: raw.summary || "",
        key_points: raw.key_points || [],
        decisions: raw.decisions || [],
        action_items: raw.action_items || [],
        open_questions: raw.open_questions || [],
        keywords: raw.keywords || [],
        sentiment: raw.sentiment || "neutral",
      };

      setMeeting({
        ...raw,
        analysis,
        transcript: toList(
          raw.transcript || raw.transcripts || []
        ),
      });

      setTitleInput(raw.title || "");
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMeeting();
  }, [id]);

  const saveTitle = async () => {
    const title = titleInput.trim();

    if (!title) {
      showNotice("Meeting title cannot be empty");
      return;
    }

    try {
      const response = await fetch(`${API_URL}?id=${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ title }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to rename meeting"
        );
      }

      setMeeting((current) => ({
        ...current,
        title,
      }));

      setEditingTitle(false);
      showNotice("Meeting renamed successfully");
    } catch (renameError) {
      showNotice(renameError.message);
    }
  };

  const deleteMeeting = async () => {
    try {
      const response = await fetch(`${API_URL}?id=${id}`, {
        method: "DELETE",
        credentials: "include",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to delete meeting"
        );
      }

      navigate("/meetings");
    } catch (deleteError) {
      setConfirmDelete(false);
      showNotice(deleteError.message);
    }
  };

  const shareMeeting = async () => {
    try {
      await navigator.clipboard.writeText(
        window.location.href
      );

      showNotice("Meeting link copied");
    } catch {
      showNotice("Unable to copy meeting link");
    }
  };

  const toggleAudio = () => {
    if (!audioRef.current) {
      showNotice("Audio file is not available");
      return;
    }

    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
    } else {
      audioRef.current.play();
      setPlaying(true);
    }
  };

  const changeSpeed = (value) => {
    setSpeed(value);

    if (audioRef.current) {
      audioRef.current.playbackRate = value;
    }
  };

  const buildReportHtml = () => {
    const analysis = meeting.analysis || {};
    const transcript = toList(meeting.transcript);

    const renderList = (items) => {
      const values = toList(items);

      if (!values.length) {
        return "<li>No data available.</li>";
      }

      return values
        .map((item) => `<li>${displayText(item)}</li>`)
        .join("");
    };

    const transcriptHtml = transcript
      .map(
        (line) => `
          <p>
            <strong>${displayText(
              line.speaker || "Speaker"
            )}</strong>
            [${formatTime(
              line.start_time ?? line.start
            )} - ${formatTime(
              line.end_time ?? line.end
            )}]
            <br />
            ${displayText(line.text)}
          </p>
        `
      )
      .join("");

    return `
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>${displayText(meeting.title)}</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              padding: 35px;
              color: #202945;
              line-height: 1.6;
            }
            h1 {
              border-bottom: 2px solid #10a89f;
              padding-bottom: 12px;
            }
            h2 {
              color: #4f48c8;
              margin-top: 28px;
            }
            .transcript {
              padding: 15px;
              background: #f5f5ff;
              border-left: 4px solid #675ce7;
            }
          </style>
        </head>
        <body>
          <h1>${displayText(
            meeting.title || "Meeting"
          )}</h1>

          <p>
            ${formatDate(meeting.created_at)}
            · ${formatTime(meeting.duration)}
            · ${displayText(meeting.category || "Planning")}
          </p>

          <h2>Summary</h2>
          <p>${displayText(
            analysis.summary || meeting.summary
          )}</p>

          <h2>Key points</h2>
          <ul>${renderList(analysis.key_points)}</ul>

          <h2>Decisions</h2>
          <ul>${renderList(analysis.decisions)}</ul>

          <h2>Action items</h2>
          <ul>${renderList(analysis.action_items)}</ul>

          <h2>Open questions</h2>
          <ul>${renderList(analysis.open_questions)}</ul>

          <h2>Transcript</h2>
          <div class="transcript">
            ${transcriptHtml || "No transcript available."}
          </div>
        </body>
      </html>
    `;
  };

  const downloadWord = () => {
    const blob = new Blob([buildReportHtml()], {
      type: "application/msword",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `${displayText(
      meeting.title || "meeting"
    )}.doc`;

    link.click();
    URL.revokeObjectURL(url);

    showNotice("Word report downloaded");
  };

  const printPdf = () => {
    const printWindow = window.open(
      "",
      "_blank",
      "width=900,height=700"
    );

    if (!printWindow) {
      showNotice("Allow pop-ups to create the PDF");
      return;
    }

    printWindow.document.write(buildReportHtml());
    printWindow.document.close();

    setTimeout(() => {
      printWindow.focus();
      printWindow.print();
    }, 400);
  };

  const askAI = async () => {
    const text = question.trim();

    if (!text) {
      showNotice("Enter a question first");
      return;
    }

    try {
      setAsking(true);
      setAnswer("");

      const transcriptText = toList(meeting.transcript)
        .map(
          (line) =>
            `${displayText(line.speaker)}: ${displayText(
              line.text
            )}`
        )
        .join("\n");

      const response = await fetch(`${AI_URL}/ask`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question: text,
          transcript: transcriptText,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Ask AI failed"
        );
      }

      setAnswer(
        result.answer ||
          result.response ||
          "No answer returned"
      );
    } catch (askError) {
      showNotice(askError.message);
    } finally {
      setAsking(false);
    }
  };

  const reanalyse = async () => {
    try {
      showNotice("Re-analysis started");

      const response = await fetch(
        `${PROCESS_URL}?action=reanalyse&id=${id}`,
        {
          method: "POST",
          credentials: "include",
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Re-analysis failed"
        );
      }

      showNotice("Re-analysis completed");
      await loadMeeting();
    } catch (reanalyseError) {
      showNotice(reanalyseError.message);
    }
  };

  if (loading) {
    return (
      <main className="meeting-details-page">
        <p>Loading meeting...</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="meeting-details-page">
        <div className="details-error">{error}</div>
      </main>
    );
  }

  if (!meeting) {
    return (
      <main className="meeting-details-page">
        <p>Meeting not found.</p>
      </main>
    );
  }

  const analysis = meeting.analysis || {};
  const actionItems = toList(analysis.action_items);
  const transcript = toList(meeting.transcript);

  const renderList = (items) => {
    const values = toList(items);

    if (!values.length) {
      return <li>No data available.</li>;
    }

    return values.map((item, index) => (
      <li key={index}>{displayText(item)}</li>
    ));
  };

  return (
    <main className="meeting-details-page">
      {notice && (
        <div className="inline-notice">
          {notice}
        </div>
      )}

      <header className="details-topbar">
        <div>
          {editingTitle ? (
            <div className="title-editor">
              <input
                value={titleInput}
                onChange={(event) =>
                  setTitleInput(event.target.value)
                }
              />

              <button onClick={saveTitle}>
                Save
              </button>

              <button
                onClick={() => setEditingTitle(false)}
              >
                Cancel
              </button>
            </div>
          ) : (
            <h1>{displayText(meeting.title)}</h1>
          )}

          <p className="details-meta">
            {formatDate(meeting.created_at)} ·{" "}
            {formatTime(meeting.duration)} ·{" "}
            {displayText(meeting.category || "Planning")}
          </p>
        </div>

        <div className="details-actions">
          <button onClick={() => navigate("/meetings")}>
            ← Back
          </button>

          <button
            onClick={() => setEditingTitle(true)}
          >
            ✎ Rename
          </button>

          <button onClick={shareMeeting}>
            ⌯ Share
          </button>

          <button onClick={printPdf}>
            ↓ PDF
          </button>

          <button onClick={downloadWord}>
            ▤ DOCX
          </button>

          <button onClick={reanalyse}>
            ⟳ Re-analyse
          </button>

          {!confirmDelete ? (
            <button
              className="danger-button"
              onClick={() => setConfirmDelete(true)}
            >
              Delete
            </button>
          ) : (
            <span className="delete-confirm">
              <button onClick={deleteMeeting}>
                Yes
              </button>

              <button
                onClick={() => setConfirmDelete(false)}
              >
                No
              </button>
            </span>
          )}
        </div>
      </header>

      <div className="status-row">
        <span className="status-badge">
          ✓ {displayText(meeting.status || "Completed")}
        </span>

        <span className="sentiment-badge">
          Sentiment:{" "}
          {displayText(analysis.sentiment || "neutral")}
        </span>
      </div>

      <section className="details-card audio-card">
        <button
          className="play-button"
          onClick={toggleAudio}
        >
          {playing ? "Ⅱ" : "▶"}
        </button>

        <span>0s</span>

        <input
          className="audio-progress"
          type="range"
          min="0"
          max="100"
          value={progress}
          onChange={(event) => {
            const value = Number(event.target.value);
            setProgress(value);

            if (
              audioRef.current &&
              audioRef.current.duration
            ) {
              audioRef.current.currentTime =
                (value / 100) *
                audioRef.current.duration;
            }
          }}
        />

        <span>{formatTime(meeting.duration)}</span>

        <div className="speed-options">
          {[1, 1.25, 1.5, 2].map((value) => (
            <button
              key={value}
              className={
                speed === value ? "active-speed" : ""
              }
              onClick={() => changeSpeed(value)}
            >
              {value}x
            </button>
          ))}
        </div>

        <audio
          ref={audioRef}
          src={meeting.audio_url || ""}
          onTimeUpdate={(event) => {
            const audio = event.currentTarget;

            if (audio.duration) {
              setProgress(
                (audio.currentTime / audio.duration) * 100
              );
            }
          }}
          onEnded={() => setPlaying(false)}
          hidden
        />
      </section>

      <section className="details-card ask-ai-card">
        <h2>Ask AI</h2>

        <div className="ask-ai-row">
          <input
            value={question}
            onChange={(event) =>
              setQuestion(event.target.value)
            }
            placeholder="Ask something about this meeting..."
          />

          <button onClick={askAI} disabled={asking}>
            {asking ? "Asking..." : "Ask"}
          </button>
        </div>

        {answer && (
          <p className="ai-answer">{answer}</p>
        )}
      </section>

      <nav className="details-tabs">
        <button
          className={
            activeTab === "summary" ? "active-tab" : ""
          }
          onClick={() => setActiveTab("summary")}
        >
          Summary
        </button>

        <button
          className={
            activeTab === "actions" ? "active-tab" : ""
          }
          onClick={() => setActiveTab("actions")}
        >
          Action items ({actionItems.length})
        </button>

        <button
          className={
            activeTab === "transcript" ? "active-tab" : ""
          }
          onClick={() => setActiveTab("transcript")}
        >
          Transcript
        </button>
      </nav>

      <section className="details-card content-card">
        {activeTab === "summary" && (
          <>
            <h2>Summary</h2>

            <p>
              {displayText(
                analysis.summary || meeting.summary
              ) || "No summary available."}
            </p>

            <h2>Key points</h2>
            <ul>{renderList(analysis.key_points)}</ul>

            <h2>Decisions</h2>
            <ul>{renderList(analysis.decisions)}</ul>
          </>
        )}

        {activeTab === "actions" && (
          <>
            <h2>Action items</h2>
            <ul>{renderList(analysis.action_items)}</ul>

            <h2>Open questions</h2>
            <ul>{renderList(analysis.open_questions)}</ul>
          </>
        )}

        {activeTab === "transcript" && (
          <>
            <h2>Transcript</h2>

            <div className="transcript-list">
              {transcript.length === 0 ? (
                <p>No transcript available.</p>
              ) : (
                transcript.map((line, index) => (
                  <div
                    className="transcript-line"
                    key={index}
                  >
                    <strong>
                      {displayText(
                        line.speaker || "Speaker"
                      )}
                    </strong>

                    <small>
                      {formatTime(
                        line.start_time ?? line.start
                      )}{" "}
                      -{" "}
                      {formatTime(
                        line.end_time ?? line.end
                      )}
                    </small>

                    <p>{displayText(line.text)}</p>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </section>
    </main>
  );
}