import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  CalendarDays,
  Check,
  CheckCheck,
  Clock3,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";

import "./Notifications.css";

const API_URL =
  "http://localhost/MeetPulse-AI/backend/api/notifications.php";

async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    credentials: "include",
    ...options,
  });

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error("The server returned an invalid response.");
  }

  if (!response.ok || result.success === false) {
    throw new Error(
      result.message || `Request failed (${response.status}).`
    );
  }

  return result;
}

function getReminderDate(value) {
  if (!value) return null;

  const date = new Date(String(value).replace(" ", "T"));
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value) {
  const date = getReminderDate(value);
  if (!date) return "No scheduled time";

  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function normalizeNotification(item) {
  return {
    id: item.id,
    title: item.title || "Reminder",
    message: item.message || "",
    type: item.type || "reminder",
    remindAt: item.remind_at || "",
    createdAt: item.created_at || "",
    read: Boolean(Number(item.is_read ?? item.read ?? 0)),
  };
}

function getReminderAccountKey() {
  try {
    const user = JSON.parse(
      localStorage.getItem("meetpulse_current_user") || "null"
    );

    return String(user?.id || user?.email || "account").toLowerCase();
  } catch {
    return "account";
  }
}

function getFiredStorageKey(accountKey) {
  return `meetpulse-fired-reminders:${accountKey}`;
}

/*
 * This component is defined in this file and exported for DashboardLayout.
 * DashboardLayout must render <ReminderPopup /> for it to check reminders
 * while the user is on other signed-in pages.
 */
function ReminderPopup() {
  const navigate = useNavigate();
  const accountKey = getReminderAccountKey();
  const firedStorageKey = getFiredStorageKey(accountKey);

  const [dueReminders, setDueReminders] = useState([]);
  const inProgress = useRef(false);
  const firedIds = useRef(new Set());

  useEffect(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem(firedStorageKey) || "[]"
      );

      firedIds.current = new Set(
        Array.isArray(saved) ? saved.map(String) : []
      );
    } catch {
      firedIds.current = new Set();
    }
  }, [firedStorageKey]);

  const checkForDueReminders = useCallback(async () => {
    if (inProgress.current) return;

    inProgress.current = true;

    try {
      const result = await apiRequest(API_URL);
      const reminders = Array.isArray(result.notifications)
        ? result.notifications
        : [];

      const now = Date.now();
      const newlyDue = [];

      reminders.forEach((item) => {
        const id = String(item.id || "");
        const remindAt = getReminderDate(item.remind_at);
        const isRead = Boolean(Number(item.is_read ?? 0));

        if (
          !id ||
          !remindAt ||
          remindAt.getTime() > now ||
          isRead ||
          firedIds.current.has(id)
        ) {
          return;
        }

        firedIds.current.add(id);

        newlyDue.push({
          id,
          title: item.title || "Reminder",
          message: item.message || "",
          remindAt: item.remind_at,
        });
      });

      if (newlyDue.length > 0) {
        try {
          localStorage.setItem(
            firedStorageKey,
            JSON.stringify([...firedIds.current])
          );
        } catch {
          // The reminder still appears for the current app session.
        }

        setDueReminders((current) => [...current, ...newlyDue]);
      }
    } catch {
      // Do not interrupt the app if the API is temporarily unavailable.
    } finally {
      inProgress.current = false;
    }
  }, [firedStorageKey]);

  useEffect(() => {
    checkForDueReminders();

    const intervalId = window.setInterval(
      checkForDueReminders,
      15000
    );

    const handleFocus = () => checkForDueReminders();

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        checkForDueReminders();
      }
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );
    };
  }, [checkForDueReminders]);

  function dismissReminder(id) {
    setDueReminders((current) =>
      current.filter((reminder) => reminder.id !== id)
    );
  }

  function openReminders(id) {
    dismissReminder(id);
    navigate("/notifications");
  }

  if (dueReminders.length === 0) return null;

  return (
    <div
      className="reminder-popup-viewport"
      aria-live="polite"
      aria-label="Due reminders"
    >
      {dueReminders.map((reminder) => (
        <section
          className="reminder-popup"
          key={reminder.id}
          role="status"
        >
          <div className="reminder-popup-icon">
            <Bell size={19} />
          </div>

          <div className="reminder-popup-content">
            <strong>{reminder.title}</strong>

            {reminder.message && <p>{reminder.message}</p>}

            <span>
              <Clock3 size={13} />
              Due {formatDate(reminder.remindAt)}
            </span>

            <button
              type="button"
              onClick={() => openReminders(reminder.id)}
            >
              View reminders
            </button>
          </div>

          <button
            type="button"
            className="reminder-popup-close"
            onClick={() => dismissReminder(reminder.id)}
            aria-label="Dismiss reminder"
            title="Dismiss"
          >
            <X size={17} />
          </button>
        </section>
      ))}
    </div>
  );
}

function getReminderIcon(type) {
  if (type === "meeting") return CalendarDays;
  if (type === "task" || type === "action_item") return Check;
  return Bell;
}

function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({
    title: "",
    message: "",
    remindAt: "",
  });

  const loadReminders = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await apiRequest(API_URL);
      const rows = Array.isArray(result.notifications)
        ? result.notifications
        : [];

      setNotifications(rows.map(normalizeNotification));
    } catch (requestError) {
      setNotifications([]);
      setError(requestError.message || "Could not load reminders.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReminders();
  }, [loadReminders]);

  const unreadCount = notifications.filter(
    (item) => !item.read
  ).length;

  const readCount = notifications.length - unreadCount;

  const visibleReminders = useMemo(() => {
    const query = search.trim().toLowerCase();

    return notifications.filter((item) => {
      const matchesFilter =
        filter === "all" ||
        (filter === "unread" && !item.read) ||
        (filter === "read" && item.read);

      const matchesSearch =
        !query ||
        item.title.toLowerCase().includes(query) ||
        item.message.toLowerCase().includes(query) ||
        item.type.toLowerCase().includes(query);

      return matchesFilter && matchesSearch;
    });
  }, [notifications, search, filter]);

  async function createReminder(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    const remindAt = form.remindAt
      ? `${form.remindAt.replace("T", " ")}:00`
      : null;

    try {
      await apiRequest(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title.trim(),
          message: form.message.trim(),
          type: "reminder",
          remind_at: remindAt,
        }),
      });

      setForm({ title: "", message: "", remindAt: "" });
      setShowForm(false);
      setNotice("Reminder created.");
      await loadReminders();
    } catch (requestError) {
      setError(requestError.message || "Could not create the reminder.");
    } finally {
      setSaving(false);
    }
  }

  async function markAsRead(item) {
    if (item.read) return;

    setBusyId(item.id);
    setError("");
    setNotice("");

    try {
      await apiRequest(
        `${API_URL}?id=${encodeURIComponent(item.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: item.id,
            is_read: true,
          }),
        }
      );

      setNotifications((current) =>
        current.map((reminder) =>
          reminder.id === item.id
            ? { ...reminder, read: true }
            : reminder
        )
      );

      setNotice("Reminder marked as read.");
    } catch (requestError) {
      setError(requestError.message || "Could not update the reminder.");
    } finally {
      setBusyId(null);
    }
  }

  async function markAllAsRead() {
    const unreadItems = notifications.filter(
      (item) => !item.read
    );

    if (unreadItems.length === 0) return;

    setBusyId("all");
    setError("");
    setNotice("");

    try {
      await Promise.all(
        unreadItems.map((item) =>
          apiRequest(
            `${API_URL}?id=${encodeURIComponent(item.id)}`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                id: item.id,
                is_read: true,
              }),
            }
          )
        )
      );

      setNotifications((current) =>
        current.map((item) => ({ ...item, read: true }))
      );

      setNotice("All reminders marked as read.");
    } catch (requestError) {
      setError(
        requestError.message || "Could not mark all reminders as read."
      );
      await loadReminders();
    } finally {
      setBusyId(null);
    }
  }

  async function deleteReminder(item) {
    setBusyId(item.id);
    setError("");
    setNotice("");

    try {
      await apiRequest(
        `${API_URL}?id=${encodeURIComponent(item.id)}`,
        { method: "DELETE" }
      );

      setNotifications((current) =>
        current.filter((reminder) => reminder.id !== item.id)
      );

      setNotice("Reminder deleted.");
    } catch (requestError) {
      setError(requestError.message || "Could not delete the reminder.");
    } finally {
      setBusyId(null);
    }
  }

  async function clearReadReminders() {
    const readItems = notifications.filter((item) => item.read);

    if (readItems.length === 0) return;

    setBusyId("clear");
    setError("");
    setNotice("");

    try {
      await Promise.all(
        readItems.map((item) =>
          apiRequest(
            `${API_URL}?id=${encodeURIComponent(item.id)}`,
            { method: "DELETE" }
          )
        )
      );

      setNotifications((current) =>
        current.filter((item) => !item.read)
      );

      setNotice("Read reminders removed.");
    } catch (requestError) {
      setError(requestError.message || "Could not remove read reminders.");
      await loadReminders();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="notifications-page">
      <header className="notifications-header">
        <div>
          <span className="notifications-label">INSIGHTS</span>
          <h1>Reminders</h1>
          <p>Keep important meeting follow-ups in one place.</p>
        </div>

        <div className="notifications-header-actions">
          <button
            type="button"
            className="clear-read-button"
            onClick={loadReminders}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          <button
            type="button"
            className="mark-all-button"
            onClick={() => setShowForm((current) => !current)}
          >
            {showForm ? <X size={16} /> : <Plus size={16} />}
            {showForm ? "Close" : "New reminder"}
          </button>
        </div>
      </header>

      <main className="notifications-content">
        {error && (
          <div className="notification-error" role="alert">
            <span>{error}</span>
            <button type="button" onClick={loadReminders}>
              Try again
            </button>
          </div>
        )}

        {notice && (
          <div className="notification-notice" role="status">
            {notice}
          </div>
        )}

        {showForm && (
          <section className="notifications-list-card reminder-form-card">
            <div className="notifications-list-heading">
              <div>
                <h2>Create a reminder</h2>
                <p>Save a follow-up for your account.</p>
              </div>
              <Bell size={19} />
            </div>

            <form className="reminder-form" onSubmit={createReminder}>
              <label>
                Reminder title
                <input
                  type="text"
                  value={form.title}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                  placeholder="For example, Send meeting notes"
                  maxLength={150}
                  required
                />
              </label>

              <label>
                Details
                <textarea
                  value={form.message}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      message: event.target.value,
                    }))
                  }
                  placeholder="Add the details you want to remember"
                  rows={3}
                  required
                />
              </label>

              <label>
                Remind me at <span>(optional)</span>
                <input
                  type="datetime-local"
                  value={form.remindAt}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      remindAt: event.target.value,
                    }))
                  }
                />
              </label>

              <div className="reminder-form-actions">
                <button
                  type="button"
                  className="clear-read-button"
                  onClick={() => setShowForm(false)}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="mark-all-button"
                  disabled={saving}
                >
                  <Plus size={16} />
                  {saving ? "Saving..." : "Save reminder"}
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="notification-summary-card">
          <div className="notification-summary-icon">
            <Bell size={22} />
          </div>

          <div className="reminder-summary">
            <div>
              <strong>{notifications.length} total</strong>
              <span>Saved reminders</span>
            </div>
            <div>
              <strong>{unreadCount} unread</strong>
              <span>Need your attention</span>
            </div>
            <div>
              <strong>{readCount} read</strong>
              <span>Already reviewed</span>
            </div>
          </div>
        </section>

        <section className="notifications-list-card">
          <div className="notifications-list-heading">
            <div>
              <h2>Your reminders</h2>
              <p>Search, review, and manage your saved reminders.</p>
            </div>

            <button
              type="button"
              className="clear-read-button"
              onClick={clearReadReminders}
              disabled={readCount === 0 || busyId === "clear"}
            >
              <Trash2 size={15} />
              Clear read
            </button>
          </div>

          <div className="reminders-toolbar">
            <label className="reminders-search">
              <Search size={17} />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search reminders..."
                aria-label="Search reminders"
              />
            </label>

            <div className="reminders-filters" aria-label="Filter reminders">
              {[
                ["all", "All", notifications.length],
                ["unread", "Unread", unreadCount],
                ["read", "Read", readCount],
              ].map(([value, label, count]) => (
                <button
                  type="button"
                  key={value}
                  className={filter === value ? "active" : ""}
                  onClick={() => setFilter(value)}
                  aria-pressed={filter === value}
                >
                  {label} <span>{count}</span>
                </button>
              ))}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                className="mark-all-button"
                onClick={markAllAsRead}
                disabled={busyId === "all"}
              >
                <CheckCheck size={15} />
                {busyId === "all" ? "Updating..." : "Mark all read"}
              </button>
            )}
          </div>

          <div className="notifications-list">
            {loading ? (
              <div className="notifications-empty">
                <p>Loading your reminders...</p>
              </div>
            ) : error ? (
              <div className="notifications-empty">
                <Bell size={25} />
                <h3>Reminders could not be loaded</h3>
                <p>Check your connection and try again.</p>
              </div>
            ) : visibleReminders.length === 0 ? (
              <div className="notifications-empty">
                {notifications.length === 0 ? (
                  <>
                    <Bell size={25} />
                    <h3>No reminders yet</h3>
                    <p>
                      Create a reminder to keep a meeting follow-up handy.
                    </p>
                  </>
                ) : (
                  <>
                    <Search size={25} />
                    <h3>No matching reminders</h3>
                    <p>Try another search or filter.</p>
                  </>
                )}
              </div>
            ) : (
              visibleReminders.map((item) => {
                const Icon = getReminderIcon(item.type);

                return (
                  <article
                    className={`notification-item ${
                      item.read ? "read" : "unread"
                    }`}
                    key={item.id}
                  >
                    <div className="notification-item-icon">
                      <Icon size={18} />
                    </div>

                    <div className="notification-item-content">
                      <div className="reminder-title-row">
                        <h3>{item.title}</h3>
                        <span className="reminder-status">
                          {item.read ? "Read" : "Unread"}
                        </span>
                      </div>

                      <p>{item.message}</p>

                      <span className="reminder-time">
                        <Clock3 size={13} />
                        {formatDate(item.remindAt || item.createdAt)}
                      </span>
                    </div>

                    <div className="notification-item-actions">
                      {!item.read && (
                        <button
                          type="button"
                          onClick={() => markAsRead(item)}
                          disabled={busyId === item.id}
                        >
                          <Check size={15} />
                          {busyId === item.id ? "Updating..." : "Mark read"}
                        </button>
                      )}

                      <button
                        type="button"
                        className="delete-reminder-button"
                        onClick={() => deleteReminder(item)}
                        disabled={busyId === item.id}
                        aria-label={`Delete ${item.title}`}
                        title="Delete reminder"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

export { ReminderPopup };
export default Notifications;