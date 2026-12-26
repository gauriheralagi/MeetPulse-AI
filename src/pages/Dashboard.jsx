import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Bell,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Search,
  Sparkles,
  Users,
  Video,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import "./Dashboard.css";

const API_URL =
  "http://localhost/MeetPulse-AI/backend/api/meetings.php";

function getGreetingName() {
  try {
    const user = JSON.parse(
      localStorage.getItem("meetpulse_current_user") || "{}"
    );
    const name = String(user.name || "").trim();

    if (name) return name.split(/\s+/)[0];

    const emailName = String(user.email || "").split("@")[0];
    return emailName || "there";
  } catch {
    return "there";
  }
}

const toList = (value) => {
  if (value === null || value === undefined || value === "") {
    return [];
  }

  if (Array.isArray(value)) {
    return value;
  }

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed)
        ? parsed
        : parsed
          ? [parsed]
          : [];
    } catch {
      return [value];
    }
  }

  return [value];
};

const parseMeetingDate = (value) => {
  if (!value) return null;

  const date = new Date(String(value).replace(" ", "T"));
  return Number.isNaN(date.getTime()) ? null : date;
};

const durationInSeconds = (value) => {
  if (typeof value === "number") return value;

  const text = String(value || "").trim();
  if (!text) return 0;

  if (text.includes(":")) {
    const parts = text.split(":").map(Number);

    if (parts.length === 2) {
      return parts[0] * 60 + parts[1];
    }

    if (parts.length === 3) {
      return parts[0] * 3600 + parts[1] * 60 + parts[2];
    }
  }

  const number = Number(text);
  return Number.isFinite(number) ? number : 0;
};

const formatRecentDate = (value) => {
  const date = parseMeetingDate(value);
  if (!date) return "Date unavailable";

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const meetingDay = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );
  const difference = Math.round((today - meetingDay) / 86400000);

  const time = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

  if (difference === 0) return `Today · ${time}`;
  if (difference === 1) return `Yesterday · ${time}`;

  return `${date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  })} · ${time}`;
};

const isCurrentWeek = (value) => {
  const date = parseMeetingDate(value);
  if (!date) return false;

  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysFromMonday = (start.getDay() + 6) % 7;

  start.setDate(start.getDate() - daysFromMonday);
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setDate(end.getDate() + 7);

  return date >= start && date < end;
};

const isDueThisWeek = (value) => isCurrentWeek(value);

function Dashboard() {
  const navigate = useNavigate();

  const [currentTime, setCurrentTime] = useState(() => new Date());
  const [meetings, setMeetings] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCurrentTime(new Date());
    }, 60_000);

    return () => window.clearInterval(timer);
  }, []);

  const todayLabel = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  })
    .format(currentTime)
    .toUpperCase();

  const hour = currentTime.getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const greetingName = getGreetingName();

  useEffect(() => {
    let active = true;

    const loadMeetings = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(API_URL, {
          credentials: "include",
        });
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Unable to load dashboard data"
          );
        }

        if (active) {
          setMeetings(
            Array.isArray(result.meetings) ? result.meetings : []
          );
        }
      } catch (loadError) {
        if (active) setError(loadError.message);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadMeetings();

    return () => {
      active = false;
    };
  }, []);

  const statistics = useMemo(() => {
    const meetingsThisWeek = meetings.filter((meeting) =>
      isCurrentWeek(meeting.meeting_date || meeting.created_at)
    ).length;

    const totalSeconds = meetings.reduce(
      (total, meeting) => total + durationInSeconds(meeting.duration),
      0
    );

    const actionItems = meetings.flatMap((meeting) =>
      toList(meeting.analysis?.action_items)
    );

    const decisions = meetings.flatMap((meeting) =>
      toList(meeting.analysis?.decisions)
    );

    const openQuestions = meetings.flatMap((meeting) =>
      toList(meeting.analysis?.open_questions)
    );

    const dueThisWeek = actionItems.filter(
      (item) =>
        item &&
        typeof item === "object" &&
        isDueThisWeek(item.due)
    ).length;

    // This is the sum of detected speaker labels per meeting.
    const participantCount = meetings.reduce(
      (total, meeting) =>
        total + Number(meeting.participant_count || 0),
      0
    );

    const completedMeetings = meetings.filter(
      (meeting) =>
        String(meeting.status || "").toLowerCase() === "completed"
    ).length;

    return {
      meetingsThisWeek,
      hoursCaptured: totalSeconds / 3600,
      actionItems: actionItems.length,
      dueThisWeek,
      participantCount,
      decisions: decisions.length,
      openQuestions: openQuestions.length,
      pulseScore: meetings.length
        ? Math.round((completedMeetings / meetings.length) * 100)
        : 0,
    };
  }, [meetings]);

  const filteredMeetings = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return meetings;

    return meetings.filter((meeting) =>
      `${meeting.title || ""} ${meeting.category || ""}`
        .toLowerCase()
        .includes(query)
    );
  }, [meetings, search]);

  const recentMeetings = filteredMeetings.slice(0, 3);

  return (
    <div className="dashboard-page">
      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <span className="dashboard-overline">{todayLabel}</span>
            <h1>{greeting}, {greetingName}.</h1>
            <p>Here&apos;s what&apos;s happening across your meetings.</p>
          </div>

          <div className="header-actions">
            <div className="dashboard-search">
              <Search size={17} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search meetings..."
              />
              <span>/</span>
            </div>

            <button
              type="button"
              className="notification-button"
              onClick={() => navigate("/notifications")}
              aria-label="Open notifications"
            >
              <Bell size={18} />
            </button>

            <button
              type="button"
              className="new-dashboard-button"
              onClick={() => navigate("/meetings")}
            >
              + New meeting
            </button>
          </div>
        </header>

        {error && (
          <p style={{ color: "#c53e4b", marginBottom: 20 }}>
            {error}
          </p>
        )}

        <section className="stats-grid">
          <article className="stat-card">
            <div className="stat-icon"><CalendarDays size={20} /></div>
            <span>Meetings this week</span>
            <strong>{statistics.meetingsThisWeek}</strong>
            <small><b>Recorded</b> during this week</small>
          </article>

          <article className="stat-card">
            <div className="stat-icon"><Clock3 size={20} /></div>
            <span>Hours captured</span>
            <strong>{statistics.hoursCaptured.toFixed(1)}</strong>
            <small><b>Total duration</b> of your meetings</small>
          </article>

          <article className="stat-card">
            <div className="stat-icon"><CheckCircle2 size={20} /></div>
            <span>Action items</span>
            <strong>{statistics.actionItems}</strong>
            <small><b>{statistics.dueThisWeek} due</b> this week</small>
          </article>

          <article className="stat-card">
            <div className="stat-icon"><Users size={20} /></div>
            <span>Participants</span>
            <strong>{statistics.participantCount}</strong>
            <small><b>Speakers identified</b> in transcripts</small>
          </article>
        </section>

        <section className="dashboard-columns">
          <article className="recent-meetings-card">
            <div className="section-top">
              <div>
                <span className="dashboard-overline">ACTIVITY</span>
                <h2>Recent meetings</h2>
              </div>

              <button
                type="button"
                className="view-all-button"
                onClick={() => navigate("/meetings")}
              >
                View all <ArrowUpRight size={15} />
              </button>
            </div>

            <div className="recent-meetings-list">
              {loading && <p>Loading meetings...</p>}

              {!loading && recentMeetings.length === 0 && (
                <p>No meetings found.</p>
              )}

              {!loading &&
                recentMeetings.map((meeting) => (
                  <button
                    type="button"
                    className="recent-meeting-row"
                    key={meeting.id}
                    onClick={() => navigate(`/meetings/${meeting.id}`)}
                  >
                    <div className="recent-meeting-icon">
                      <Video size={17} />
                    </div>

                    <div className="recent-meeting-info">
                      <strong>{meeting.title || "Untitled meeting"}</strong>
                      <span>
                        {formatRecentDate(
                          meeting.meeting_date || meeting.created_at
                        )}
                      </span>
                    </div>

                    <span className="meeting-people">
                      <Users size={14} />
                      {Number(meeting.participant_count || 0)} speakers
                    </span>

                    <span className="completed-status">
                      {meeting.status || "Processing"}
                    </span>
                  </button>
                ))}
            </div>
          </article>

          <article className="meeting-pulse-card">
            <div className="section-top">
              <div>
                <span className="dashboard-overline">MEETING INSIGHTS</span>
                <h2>Your meeting pulse</h2>
              </div>
              <div className="pulse-icon"><Sparkles size={18} /></div>
            </div>

            <div className="pulse-score">
              <div className="score-circle">
                <strong>{statistics.pulseScore}</strong>
                <span>/100</span>
              </div>

              <div>
                <h3>
                  {statistics.pulseScore >= 70
                    ? "Healthy momentum"
                    : "Room to improve"}
                </h3>
                <p>
                  Based on completed meetings and recorded follow-ups.
                </p>
              </div>
            </div>

            <div className="insight-item">
              <CheckCircle2 size={17} />
              <div>
                <strong>{statistics.decisions} decisions captured</strong>
                <span>Found in completed meeting analyses</span>
              </div>
            </div>

            <div className="insight-item warning">
              <Clock3 size={17} />
              <div>
                <strong>
                  {statistics.openQuestions} open questions
                </strong>
                <span>Raised in your meeting discussions</span>
              </div>
            </div>

            <div className="insight-item">
              <CheckCircle2 size={17} />
              <div>
                <strong>{statistics.actionItems} action items</strong>
                <span>Identified from your meeting recordings</span>
              </div>
            </div>
          </article>
        </section>
      </main>
    </div>
  );
}

export default Dashboard;
