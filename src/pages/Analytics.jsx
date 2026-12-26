import React, { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  ListChecks,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import "./Analytics.css";

const API_URL =
  "http://localhost/MeetPulse-AI/backend/api/meetings.php";

function parseDate(value) {
  if (!value) return null;

  const text = String(value).trim();
  const sqlDate = text.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/
  );

  if (sqlDate) {
    const [, year, month, day, hours = "0", minutes = "0", seconds = "0"] =
      sqlDate;

    const date = new Date(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hours),
      Number(minutes),
      Number(seconds)
    );

    return Number.isNaN(date.getTime()) ? null : date;
  }

  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getMeetingDate(meeting) {
  return parseDate(meeting.meeting_date || meeting.created_at);
}

function dateKey(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function durationInSeconds(value) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? Math.max(0, value) : 0;
  }

  const text = String(value ?? "").trim();
  if (!text) return 0;

  // Supports saved strings such as "1h 4m 20s".
  if (/[hms]/i.test(text)) {
    const hours = Number(text.match(/([\d.]+)\s*h/i)?.[1] || 0);
    const minutes = Number(text.match(/([\d.]+)\s*m/i)?.[1] || 0);
    const seconds = Number(text.match(/([\d.]+)\s*s/i)?.[1] || 0);

    return Math.max(0, hours * 3600 + minutes * 60 + seconds);
  }

  // Supports MM:SS and HH:MM:SS.
  if (text.includes(":")) {
    const parts = text.split(":").map(Number);
    if (parts.some((part) => !Number.isFinite(part))) return 0;

    if (parts.length === 2) return Math.max(0, parts[0] * 60 + parts[1]);
    if (parts.length === 3) {
      return Math.max(0, parts[0] * 3600 + parts[1] * 60 + parts[2]);
    }
  }

  // Numeric durations from the API are stored as seconds.
  const numeric = Number(text);
  return Number.isFinite(numeric) ? Math.max(0, numeric) : 0;
}

function formatDuration(value) {
  const total = Math.max(0, Math.round(Number(value) || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;

  if (hours) return `${hours} hr ${minutes} min`;
  if (minutes) return seconds ? `${minutes} min ${seconds} sec` : `${minutes} min`;
  return `${seconds} sec`;
}

function formatAxisDuration(value) {
  const seconds = Math.max(0, Math.round(Number(value) || 0));
  if (seconds >= 3600) return `${Math.round(seconds / 3600)}h`;
  if (seconds >= 60) return `${Math.round(seconds / 60)}m`;
  return `${seconds}s`;
}

function toArray(value) {
  if (value === null || value === undefined || value === "") return [];
  if (Array.isArray(value)) return value;

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
      return parsed ? [parsed] : [];
    } catch {
      return [value];
    }
  }

  return [value];
}

function isCompleted(meeting) {
  return String(meeting.status || "").trim().toLowerCase() === "completed";
}

function actionIsCompleted(item) {
  if (!item || typeof item !== "object") return false;

  return (
    item.completed === true ||
    item.done === true ||
    ["completed", "done"].includes(
      String(item.status || "").trim().toLowerCase()
    )
  );
}

function getCategory(meeting) {
  return String(meeting.category || "").trim() || "Uncategorized";
}

function Analytics() {
  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [period, setPeriod] = useState("7");

  async function loadMeetings() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(API_URL, {
        method: "GET",
        credentials: "include",
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Could not load meeting data.");
      }

      setMeetings(Array.isArray(result.meetings) ? result.meetings : []);
    } catch (loadError) {
      setError(loadError.message || "Could not load meeting data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMeetings();
  }, []);

  const selectedMeetings = useMemo(() => {
    if (period === "all") return meetings;

    const days = Number(period);
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - (days - 1));

    const end = new Date();
    end.setHours(0, 0, 0, 0);
    end.setDate(end.getDate() + 1);

    return meetings.filter((meeting) => {
      const date = getMeetingDate(meeting);
      return date && date >= start && date < end;
    });
  }, [meetings, period]);

  const statistics = useMemo(() => {
    const actionItems = selectedMeetings.flatMap((meeting) =>
      toArray(meeting.analysis?.action_items)
    );

    const trackableActions = actionItems.filter(
      (item) => item && typeof item === "object" &&
        ("completed" in item || "done" in item || "status" in item)
    );

    const totalSeconds = selectedMeetings.reduce(
      (sum, meeting) => sum + durationInSeconds(meeting.duration),
      0
    );

    const completedMeetings = selectedMeetings.filter(isCompleted).length;

    return {
      totalMeetings: selectedMeetings.length,
      totalSeconds,
      completedMeetings,
      completionRate: selectedMeetings.length
        ? Math.round((completedMeetings / selectedMeetings.length) * 100)
        : 0,
      actionItems: actionItems.length,
      completedActions: actionItems.filter(actionIsCompleted).length,
      trackableActions: trackableActions.length,
    };
  }, [selectedMeetings]);

  const activityData = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (period === "all") {
      // Keep the chart readable by showing the latest 12 months.
      const buckets = [];

      for (let offset = 11; offset >= 0; offset -= 1) {
        const month = new Date(
          today.getFullYear(),
          today.getMonth() - offset,
          1
        );

        buckets.push({
          key: `${month.getFullYear()}-${month.getMonth()}`,
          label: month.toLocaleDateString(undefined, { month: "short" }),
          seconds: 0,
        });
      }

      selectedMeetings.forEach((meeting) => {
        const date = getMeetingDate(meeting);
        if (!date) return;

        const key = `${date.getFullYear()}-${date.getMonth()}`;
        const bucket = buckets.find((item) => item.key === key);
        if (bucket) bucket.seconds += durationInSeconds(meeting.duration);
      });

      return buckets;
    }

    const days = Number(period);
    const buckets = [];

    for (let offset = days - 1; offset >= 0; offset -= 1) {
      const day = new Date(today);
      day.setDate(today.getDate() - offset);

      buckets.push({
        key: dateKey(day),
        label:
          days === 7
            ? day.toLocaleDateString(undefined, { weekday: "short" })
            : day.toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              }),
        seconds: 0,
      });
    }

    selectedMeetings.forEach((meeting) => {
      const date = getMeetingDate(meeting);
      if (!date) return;

      const bucket = buckets.find((item) => item.key === dateKey(date));
      if (bucket) bucket.seconds += durationInSeconds(meeting.duration);
    });

    return buckets;
  }, [selectedMeetings, period]);

  const activityMax = useMemo(() => {
    const largest = Math.max(0, ...activityData.map((item) => item.seconds));
    return Math.max(30, Math.ceil(largest / 30) * 30);
  }, [activityData]);

  const categoryData = useMemo(() => {
    const counts = new Map();

    selectedMeetings.forEach((meeting) => {
      const category = getCategory(meeting);
      counts.set(category, (counts.get(category) || 0) + 1);
    });

    return Array.from(counts, ([category, count]) => ({
      category,
      count,
    })).sort((a, b) => b.count - a.count);
  }, [selectedMeetings]);

  const insights = useMemo(() => {
    if (!selectedMeetings.length) return [];

    const busiest = [...activityData].sort(
      (a, b) => b.seconds - a.seconds
    )[0];
    const topCategory = categoryData[0];
    const items = [];

    if (busiest?.seconds > 0) {
      items.push({
        title: `${busiest.label} had the most meeting time`,
        description: formatDuration(busiest.seconds),
      });
    }

    if (topCategory) {
      items.push({
        title: `${topCategory.category} was your most common category`,
        description: `${topCategory.count} ${
          topCategory.count === 1 ? "meeting" : "meetings"
        } in this period.`,
      });
    }

    if (statistics.actionItems > 0) {
      items.push({
        title: `${statistics.actionItems} action items were found`,
        description:
          statistics.trackableActions > 0
            ? `${statistics.completedActions} of ${statistics.trackableActions} items have a completed status.`
            : "Completion status is not stored for these action items.",
      });
    }

    return items;
  }, [selectedMeetings, activityData, categoryData, statistics]);

  const periodLabel =
    period === "7"
      ? "Last 7 days"
      : period === "30"
        ? "Last 30 days"
        : period === "90"
          ? "Last 90 days"
          : "All time";

  const noData = !loading && selectedMeetings.length === 0;

  return (
    <div className="analytics-page">
      <header className="analytics-header">
        <div>
          <span className="analytics-eyebrow">MEETING INSIGHTS</span>
          <h1>Analytics</h1>
          <p>Activity and follow-ups from your saved meetings.</p>
        </div>

        <div className="analytics-header-actions">
          <select
            className="analytics-period"
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
            aria-label="Analytics date range"
          >
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="all">All time</option>
          </select>

          <button
            type="button"
            className="analytics-refresh"
            onClick={loadMeetings}
            disabled={loading}
            aria-label="Refresh analytics"
            title="Refresh"
          >
            <RefreshCw size={16} className={loading ? "is-loading" : ""} />
          </button>
        </div>
      </header>

      <main className="analytics-content">
        {error && (
          <div className="analytics-error" role="alert">
            <span>{error}</span>
            <button type="button" onClick={loadMeetings}>
              Try again
            </button>
          </div>
        )}

        <section className="analytics-stats">
          <article className="analytics-stat-card">
            <div className="analytics-stat-icon meetings">
              <CalendarDays size={19} />
            </div>
            <div>
              <span>Meetings</span>
              <strong>{loading ? "—" : statistics.totalMeetings}</strong>
              <small>{periodLabel}</small>
            </div>
          </article>

          <article className="analytics-stat-card">
            <div className="analytics-stat-icon time">
              <Clock3 size={19} />
            </div>
            <div>
              <span>Meeting time</span>
              <strong>
                {loading ? "—" : formatDuration(statistics.totalSeconds)}
              </strong>
              <small>Total saved duration</small>
            </div>
          </article>

          <article className="analytics-stat-card">
            <div className="analytics-stat-icon completed">
              <CheckCircle2 size={19} />
            </div>
            <div>
              <span>Completed</span>
              <strong>
                {loading ? "—" : statistics.completedMeetings}
              </strong>
              <small>{statistics.completionRate}% of selected meetings</small>
            </div>
          </article>

          <article className="analytics-stat-card">
            <div className="analytics-stat-icon actions">
              <ListChecks size={19} />
            </div>
            <div>
              <span>Action items</span>
              <strong>{loading ? "—" : statistics.actionItems}</strong>
              <small>
                {statistics.trackableActions
                  ? `${statistics.completedActions} of ${statistics.trackableActions} tracked as completed`
                  : "Completion status not tracked"}
              </small>
            </div>
          </article>
        </section>

        {noData ? (
          <section className="analytics-empty">
            <CalendarDays size={30} />
            <h2>No meetings in this date range</h2>
            <p>Choose a wider date range or process a meeting to see your analytics.</p>
          </section>
        ) : (
          <>
            <section className="analytics-chart-grid">
              <article className="analytics-card">
                <div className="analytics-card-header">
                  <div>
                    <h2>Meeting activity</h2>
                    <p>
                      Daily meeting time · {period === "all" ? "latest 12 months" : periodLabel}
                    </p>
                  </div>
                  <Clock3 size={18} />
                </div>

                <div className="chart-wrapper">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={activityData}
                      margin={{ top: 12, right: 10, bottom: 2, left: 4 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="var(--analytics-grid, #e6e8ef)"
                      />
                      <XAxis
                        dataKey="label"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: "var(--analytics-muted, #777b91)" }}
                        interval={period === "90" ? 6 : 0}
                      />
                      <YAxis
                        domain={[0, activityMax]}
                        allowDecimals={false}
                        tickCount={5}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: "var(--analytics-muted, #777b91)" }}
                        tickFormatter={formatAxisDuration}
                        width={45}
                      />
                      <Tooltip
                        cursor={{ fill: "var(--analytics-hover, #f1f0fb)" }}
                        formatter={(value) => [
                          formatDuration(value),
                          "Meeting time",
                        ]}
                        contentStyle={{
                          backgroundColor: "var(--analytics-surface, #fff)",
                          color: "var(--analytics-text, #20213a)",
                          border: "1px solid var(--analytics-border, #e5e7f0)",
                          borderRadius: 10,
                          boxShadow: "0 8px 24px rgba(20, 24, 50, 0.12)",
                        }}
                      />
                      <Bar
                        dataKey="seconds"
                        name="Meeting time"
                        fill="var(--mp-accent, #6558e8)"
                        barSize={period === "7" ? 28 : 18}
                        radius={[5, 5, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </article>

              <article className="analytics-card">
                <div className="analytics-card-header">
                  <div>
                    <h2>Meeting categories</h2>
                    <p>Number of saved meetings by category</p>
                  </div>
                  <CalendarDays size={18} />
                </div>

                <div className="chart-wrapper">
                  {categoryData.length === 0 ? (
                    <div className="analytics-chart-empty">
                      No categories recorded for this period.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={categoryData}
                        layout="vertical"
                        margin={{ top: 8, right: 18, bottom: 8, left: 8 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          horizontal={false}
                          stroke="var(--analytics-grid, #e6e8ef)"
                        />
                        <XAxis
                          type="number"
                          allowDecimals={false}
                          domain={[0, "dataMax"]}
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 10, fill: "var(--analytics-muted, #777b91)" }}
                        />
                        <YAxis
                          type="category"
                          dataKey="category"
                          width={110}
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 11, fill: "var(--analytics-muted, #777b91)" }}
                        />
                        <Tooltip
                          cursor={{ fill: "var(--analytics-hover, #f1f0fb)" }}
                          formatter={(value) => [
                            `${value} ${value === 1 ? "meeting" : "meetings"}`,
                            "Category",
                          ]}
                          contentStyle={{
                            backgroundColor: "var(--analytics-surface, #fff)",
                            color: "var(--analytics-text, #20213a)",
                            border: "1px solid var(--analytics-border, #e5e7f0)",
                            borderRadius: 10,
                            boxShadow: "0 8px 24px rgba(20, 24, 50, 0.12)",
                          }}
                        />
                        <Bar
                          dataKey="count"
                          name="Meetings"
                          fill="var(--mp-accent, #6558e8)"
                          barSize={22}
                          radius={[0, 6, 6, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </article>
            </section>

            <section className="analytics-insights">
              <div className="analytics-insight-heading">
                <div className="analytics-ai-icon">
                  <Sparkles size={18} />
                </div>
                <div>
                  <h2>Insights from your meetings</h2>
                  <p>Based on the selected period and saved meeting data.</p>
                </div>
              </div>

              {insights.length > 0 ? (
                <div className="insight-grid">
                  {insights.map((insight, index) => (
                    <article className="insight-item" key={insight.title}>
                      <span className="insight-number">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <div>
                        <strong>{insight.title}</strong>
                        <p>{insight.description}</p>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="analytics-no-insights">
                  There isn’t enough meeting data in this period to make an insight yet.
                </p>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default Analytics;