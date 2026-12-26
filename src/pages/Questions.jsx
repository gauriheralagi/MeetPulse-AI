import React, { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  Trash2,
  Copy,
  Check,
  CircleHelp,
  UserRound,
  CalendarDays,
  X,
  ArrowUpRight,
  MessageCircleQuestion,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import "./Questions.css";

const API_URL =
  "http://localhost/MeetPulse-AI/backend/api/questions.php";

const FILTERS = [
  { label: "Open", value: "Unanswered" },
  { label: "Answered", value: "Answered" },
  { label: "All", value: "All" },
];

export default function Questions() {
  const navigate = useNavigate();

  const [questions, setQuestions] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [answerDrafts, setAnswerDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("Unanswered");
  const [showModal, setShowModal] = useState(false);

  const [newQuestion, setNewQuestion] = useState({
    question: "",
    answer: "",
    askedBy: "",
    meetingId: "",
  });

  async function requestJson(url, options = {}) {
    const response = await fetch(url, {
      credentials: "include",
      ...options,
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Unable to complete this request.");
    }

    return result;
  }

  async function loadQuestions() {
    setLoading(true);
    setError("");

    try {
      // Synchronize any questions saved by the meeting analysis, then load
      // the user's saved question list from the same endpoint.
      const result = await requestJson(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync_analysis" }),
      });

      const loadedQuestions = Array.isArray(result.questions)
        ? result.questions
        : [];

      setQuestions(loadedQuestions);
      setMeetings(Array.isArray(result.meetings) ? result.meetings : []);
      setAnswerDrafts(
        Object.fromEntries(
          loadedQuestions.map((item) => [
            item.id,
            item.answer || "",
          ])
        )
      );
    } catch (loadError) {
      setError(loadError.message || "Unable to load questions.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadQuestions();
  }, []);

  const openCount = questions.filter(
    (item) => item.status === "Unanswered"
  ).length;

  const answeredCount = questions.filter(
    (item) => item.status === "Answered"
  ).length;

  const filteredQuestions = useMemo(() => {
    const query = search.trim().toLowerCase();

    return questions.filter((item) => {
      const matchesStatus =
        filter === "All" || item.status === filter;

      const searchableText = [
        item.question,
        item.answer,
        item.askedBy,
        item.meeting,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesStatus && searchableText.includes(query);
    });
  }, [questions, search, filter]);

  const groupedQuestions = useMemo(() => {
    const groups = new Map();

    filteredQuestions.forEach((item) => {
      const key = String(item.meeting_id || item.meeting || "meeting");

      if (!groups.has(key)) {
        groups.set(key, {
          meetingId: item.meeting_id,
          title: item.meeting || "Meeting",
          questions: [],
        });
      }

      groups.get(key).questions.push(item);
    });

    return Array.from(groups.values());
  }, [filteredQuestions]);

  function updateAnswerDraft(id, value) {
    setAnswerDrafts((current) => ({
      ...current,
      [id]: value,
    }));
  }

  async function saveAnswer(item) {
    setBusyId(item.id);
    setError("");
    setNotice("");

    try {
      const answer = (answerDrafts[item.id] ?? item.answer ?? "").trim();
      const currentStatus =
        item.status === "Answered" ? "answered" : "unanswered";

      const result = await requestJson(`${API_URL}?id=${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answer,
          status: answer ? "answered" : currentStatus,
        }),
      });

      setQuestions((current) =>
        current.map((question) =>
          question.id === item.id ? result.question : question
        )
      );
      updateAnswerDraft(item.id, result.question.answer || "");
      setNotice("Answer saved.");
    } catch (saveError) {
      setError(saveError.message || "Unable to save the answer.");
    } finally {
      setBusyId(null);
    }
  }

  async function toggleAnswered(item) {
    setBusyId(item.id);
    setError("");
    setNotice("");

    const nextStatus =
      item.status === "Answered" ? "unanswered" : "answered";
    const answer = (answerDrafts[item.id] ?? item.answer ?? "").trim();

    try {
      const result = await requestJson(`${API_URL}?id=${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          answer,
        }),
      });

      setQuestions((current) =>
        current.map((question) =>
          question.id === item.id ? result.question : question
        )
      );
      setNotice(
        nextStatus === "answered"
          ? "Question marked answered."
          : "Question moved back to open."
      );
    } catch (updateError) {
      setError(updateError.message || "Unable to update question.");
    } finally {
      setBusyId(null);
    }
  }

  async function deleteQuestion(id) {
    setBusyId(id);
    setError("");
    setNotice("");

    try {
      await requestJson(`${API_URL}?id=${id}`, {
        method: "DELETE",
      });

      setQuestions((current) =>
        current.filter((item) => item.id !== id)
      );
      setAnswerDrafts((current) => {
        const updated = { ...current };
        delete updated[id];
        return updated;
      });
      setNotice("Question deleted.");
    } catch (deleteError) {
      setError(deleteError.message || "Unable to delete question.");
    } finally {
      setBusyId(null);
    }
  }

  async function copyQuestion(item) {
    const text = [
      `Question: ${item.question}`,
      `Answer: ${item.answer || "Not answered"}`,
      `Meeting: ${item.meeting || "Meeting"}`,
      `Date: ${item.date || "Not specified"}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setNotice("Question copied.");
    } catch {
      setError("Could not copy the question.");
    }
  }

  function handleNewQuestionChange(event) {
    const { name, value } = event.target;

    setNewQuestion((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function addQuestion(event) {
    event.preventDefault();

    if (!newQuestion.question.trim()) {
      setError("Enter the question first.");
      return;
    }

    if (!newQuestion.meetingId) {
      setError("Choose the meeting this question belongs to.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const result = await requestJson(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: newQuestion.question.trim(),
          answer: newQuestion.answer.trim(),
          asked_by: newQuestion.askedBy.trim(),
          meeting_id: Number(newQuestion.meetingId),
        }),
      });

      const item = result.question;
      setQuestions((current) => [item, ...current]);
      setAnswerDrafts((current) => ({
        ...current,
        [item.id]: item.answer || "",
      }));
      setNewQuestion({
        question: "",
        answer: "",
        askedBy: "",
        meetingId: "",
      });
      setShowModal(false);
      setFilter("All");
      setNotice("Question added.");
    } catch (saveError) {
      setError(saveError.message || "Unable to add question.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="questions-page">
      <header className="questions-header">
        <div className="questions-header-left">
          <div className="questions-title-icon">
            <CircleHelp size={21} />
          </div>
          <div>
            <h1>Questions</h1>
            <p>Keep track of questions that need a follow-up.</p>
          </div>
        </div>

        <button
          type="button"
          className="add-question-button"
          onClick={() => {
            setError("");
            setNewQuestion((current) => ({
              ...current,
              meetingId:
                current.meetingId || String(meetings[0]?.id || ""),
            }));
            setShowModal(true);
          }}
        >
          <Plus size={16} />
          Add question
        </button>
      </header>

      {error && (
        <div className="question-error" role="alert">
          {error}
        </div>
      )}

      {notice && !error && (
        <div className="question-notice" role="status">
          <Check size={15} />
          {notice}
        </div>
      )}

      <section className="questions-summary">
        <div className="question-stat-card">
          <div className="question-stat-icon unanswered">
            <CircleHelp size={18} />
          </div>
          <div>
            <span>Open questions</span>
            <strong>{openCount}</strong>
          </div>
        </div>

        <div className="question-stat-card">
          <div className="question-stat-icon answered">
            <Check size={18} />
          </div>
          <div>
            <span>Answered</span>
            <strong>{answeredCount}</strong>
          </div>
        </div>

        <div className="question-stat-card">
          <div className="question-stat-icon total">
            <MessageCircleQuestion size={18} />
          </div>
          <div>
            <span>Total tracked</span>
            <strong>{questions.length}</strong>
          </div>
        </div>

        <p className="questions-summary-note">
          Questions detected in meeting analysis or added by you.
        </p>
      </section>

      <section className="questions-controls">
        <div className="questions-search">
          <Search size={17} />
          <input
            type="search"
            placeholder="Search questions or meetings..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search questions or meetings"
          />
        </div>

        <div className="question-filters" aria-label="Filter questions">
          {FILTERS.map((option) => (
            <button
              type="button"
              key={option.value}
              className={filter === option.value ? "question-filter-active" : ""}
              aria-pressed={filter === option.value}
              onClick={() => setFilter(option.value)}
            >
              {option.label}
              {option.value === "Unanswered" && (
                <span>{openCount}</span>
              )}
            </button>
          ))}
        </div>
      </section>

      <main className="questions-list">
        <div className="questions-list-header">
          <div>
            <h2>
              {filter === "Unanswered"
                ? "Needs an answer"
                : filter === "Answered"
                  ? "Answered questions"
                  : "All meeting questions"}
            </h2>
            <span>
              {filteredQuestions.length}{" "}
              {filteredQuestions.length === 1 ? "question" : "questions"}
            </span>
          </div>
        </div>

        {loading ? (
          <div className="questions-empty">
            <p>Loading your saved questions…</p>
          </div>
        ) : filteredQuestions.length === 0 ? (
          <div className="questions-empty">
            <CircleHelp size={34} />
            <h3>
              {search
                ? "No matching questions"
                : filter === "Answered"
                  ? "No answered questions yet"
                  : filter === "All"
                    ? "No meeting questions yet"
                    : "You’re all caught up"}
            </h3>
            <p>
              {search
                ? "Try a different search."
                : filter === "Unanswered"
                  ? "Questions detected in analyzed meetings will appear here. You can also add one yourself."
                  : "Questions detected in analyzed meetings or added by you will appear here."}
            </p>
          </div>
        ) : (
          <div className="questions-groups">
            {groupedQuestions.map((group) => (
              <section
                className="question-meeting-group"
                key={String(group.meetingId || group.title)}
              >
                <div className="question-group-heading">
                  <div>
                    <span className="question-group-label">MEETING</span>
                    <h3>{group.title}</h3>
                    <span>
                      {group.questions.length}{" "}
                      {group.questions.length === 1 ? "question" : "questions"}
                    </span>
                  </div>

                  {group.meetingId && (
                    <button
                      type="button"
                      className="question-meeting-link"
                      onClick={() =>
                        navigate(`/meetings/${group.meetingId}`)
                      }
                    >
                      Open meeting
                      <ArrowUpRight size={15} />
                    </button>
                  )}
                </div>

                {group.questions.map((item) => {
                  const draft = answerDrafts[item.id] ?? item.answer ?? "";
                  const isBusy = busyId === item.id;
                  const detected =
                    String(item.askedBy || "").toLowerCase().includes(
                      "detected"
                    );

                  return (
                    <article
                      className={`question-card ${
                        item.status === "Unanswered"
                          ? "unanswered-card"
                          : "answered-card"
                      }`}
                      key={item.id}
                    >
                      <div className="question-icon">
                        {item.status === "Answered" ? (
                          <Check size={18} />
                        ) : (
                          <CircleHelp size={18} />
                        )}
                      </div>

                      <div className="question-content">
                        <div className="question-title-row">
                          <h3>{item.question}</h3>
                          <span
                            className={`question-status ${
                              item.status === "Answered"
                                ? "answered-status"
                                : "unanswered-status"
                            }`}
                          >
                            {item.status === "Answered" ? (
                              <Check size={12} />
                            ) : (
                              <CircleHelp size={12} />
                            )}
                            {item.status}
                          </span>
                          {detected && (
                            <span className="question-source">
                              From meeting analysis
                            </span>
                          )}
                        </div>

                        <div className="question-answer">
                          <label htmlFor={`answer-${item.id}`}>
                            {item.answer ? "Answer" : "Add an answer"}
                          </label>
                          <textarea
                            id={`answer-${item.id}`}
                            value={draft}
                            onChange={(event) =>
                              updateAnswerDraft(item.id, event.target.value)
                            }
                            placeholder="Write the answer or follow-up here…"
                            rows={2}
                          />
                          <div className="question-answer-actions">
                            <span>
                              {item.answer
                                ? "Saved answer"
                                : "No answer saved yet"}
                            </span>
                            <button
                              type="button"
                              className="question-save-answer"
                              disabled={isBusy || draft.trim() === (item.answer || "").trim()}
                              onClick={() => saveAnswer(item)}
                            >
                              <Check size={14} />
                              {isBusy ? "Saving…" : "Save answer"}
                            </button>
                          </div>
                        </div>

                        <div className="question-meta">
                          <span>
                            <UserRound size={13} />
                            {item.askedBy || "Not specified"}
                          </span>
                          <span>
                            <CalendarDays size={13} />
                            {item.date || "Date not recorded"}
                          </span>
                        </div>
                      </div>

                      <div className="question-actions">
                        <button
                          type="button"
                          className="question-check"
                          disabled={isBusy}
                          onClick={() => toggleAnswered(item)}
                          title={
                            item.status === "Answered"
                              ? "Move back to open"
                              : "Mark answered"
                          }
                          aria-label={
                            item.status === "Answered"
                              ? "Move question back to open"
                              : "Mark question answered"
                          }
                        >
                          <Check size={16} />
                        </button>
                        <button
                          type="button"
                          className="question-copy"
                          onClick={() => copyQuestion(item)}
                          title="Copy question"
                          aria-label="Copy question"
                        >
                          <Copy size={16} />
                        </button>
                        <button
                          type="button"
                          className="question-delete"
                          disabled={isBusy}
                          onClick={() => deleteQuestion(item.id)}
                          title="Delete question"
                          aria-label="Delete question"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </section>
            ))}
          </div>
        )}
      </main>

      {showModal && (
        <div
          className="question-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowModal(false);
            }
          }}
        >
          <section
            className="question-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-question-title"
          >
            <div className="question-modal-header">
              <div>
                <h2 id="add-question-title">Add a meeting question</h2>
                <p>Save it with the meeting so you can follow it up later.</p>
              </div>
              <button
                type="button"
                className="question-modal-close"
                onClick={() => setShowModal(false)}
                aria-label="Close dialog"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={addQuestion}>
              <label htmlFor="question-text">Question</label>
              <textarea
                id="question-text"
                name="question"
                value={newQuestion.question}
                onChange={handleNewQuestionChange}
                placeholder="What needs an answer?"
                rows={3}
                required
              />

              <label htmlFor="question-answer">Answer (optional)</label>
              <textarea
                id="question-answer"
                name="answer"
                value={newQuestion.answer}
                onChange={handleNewQuestionChange}
                placeholder="Add an answer if you already have one"
                rows={2}
              />

              <label htmlFor="question-meeting">Meeting</label>
              <select
                id="question-meeting"
                name="meetingId"
                value={newQuestion.meetingId}
                onChange={handleNewQuestionChange}
                required
              >
                <option value="">Choose a meeting</option>
                {meetings.map((meeting) => (
                  <option key={meeting.id} value={meeting.id}>
                    {meeting.title}
                  </option>
                ))}
              </select>

              <label htmlFor="question-owner">Asked by (optional)</label>
              <input
                id="question-owner"
                name="askedBy"
                value={newQuestion.askedBy}
                onChange={handleNewQuestionChange}
                placeholder="Name"
              />

              {meetings.length === 0 && (
                <p className="question-modal-hint">
                  Add or process a meeting before saving a question.
                </p>
              )}

              <div className="question-modal-buttons">
                <button
                  type="button"
                  className="question-cancel"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="question-save"
                  disabled={saving || meetings.length === 0}
                >
                  <Plus size={15} />
                  {saving ? "Saving…" : "Save question"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}