import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  Plus,
  Search,
  CheckCircle2,
  Circle,
  Trash2,
  CalendarDays,
  UserRound,
  Flag,
  X,
  ListTodo,
  Sparkles,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import "./ActionItems.css";

const initialItems = [
  {
    id: 1,
    title: "Review dashboard design",
    description:
      "Review the new dashboard layout and suggest improvements.",
    owner: "Gauri",
    dueDate: "2026-08-27",
    priority: "High",
    status: "Pending",
    meeting: "Product Strategy Sync",
  },
  {
    id: 2,
    title: "Prepare onboarding analysis",
    description:
      "Analyze the current user onboarding flow and prepare a report.",
    owner: "Priya",
    dueDate: "2026-08-29",
    priority: "Medium",
    status: "Pending",
    meeting: "Product Strategy Sync",
  },
  {
    id: 3,
    title: "Create dashboard wireframes",
    description:
      "Prepare the first version of the dashboard wireframes.",
    owner: "Rahul",
    dueDate: "2026-08-25",
    priority: "High",
    status: "Completed",
    meeting: "Product Strategy Sync",
  },
  {
    id: 4,
    title: "Review retention metrics",
    description:
      "Review activation and retention metrics every Friday.",
    owner: "Amit",
    dueDate: "2026-09-01",
    priority: "Low",
    status: "Pending",
    meeting: "Weekly Product Meeting",
  },
];

function ActionItems() {
  const navigate = useNavigate();

  const [items, setItems] = useState(initialItems);

  const [search, setSearch] = useState("");

  const [filter, setFilter] = useState("All");

  const [showModal, setShowModal] = useState(false);

  const [newItem, setNewItem] = useState({
    title: "",
    description: "",
    owner: "",
    dueDate: "",
    priority: "Medium",
  });

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesSearch =
        item.title
          .toLowerCase()
          .includes(search.toLowerCase()) ||
        item.owner
          .toLowerCase()
          .includes(search.toLowerCase());

      const matchesFilter =
        filter === "All" || item.status === filter;

      return matchesSearch && matchesFilter;
    });
  }, [items, search, filter]);

  const completedCount = items.filter(
    (item) => item.status === "Completed"
  ).length;

  const pendingCount = items.filter(
    (item) => item.status === "Pending"
  ).length;

  const progress =
    items.length === 0
      ? 0
      : Math.round(
          (completedCount / items.length) * 100
        );

  const toggleItem = (id) => {
    setItems((current) =>
      current.map((item) =>
        item.id === id
          ? {
              ...item,
              status:
                item.status === "Completed"
                  ? "Pending"
                  : "Completed",
            }
          : item
      )
    );
  };

  const deleteItem = (id) => {
    const confirmed = window.confirm(
      "Delete this action item?"
    );

    if (!confirmed) return;

    setItems((current) =>
      current.filter((item) => item.id !== id)
    );
  };

  const handleInput = (e) => {
    const { name, value } = e.target;

    setNewItem((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const addItem = (e) => {
    e.preventDefault();

    if (!newItem.title.trim()) {
      alert("Please enter a task title.");
      return;
    }

    const item = {
      id: Date.now(),
      title: newItem.title,
      description:
        newItem.description ||
        "No description added.",
      owner: newItem.owner || "Unassigned",
      dueDate: newItem.dueDate || "No due date",
      priority: newItem.priority,
      status: "Pending",
      meeting: "Manual task",
    };

    setItems((current) => [item, ...current]);

    setNewItem({
      title: "",
      description: "",
      owner: "",
      dueDate: "",
      priority: "Medium",
    });

    setShowModal(false);
  };

  const getPriorityClass = (priority) => {
    return priority.toLowerCase();
  };

  return (
    <div className="action-page">

      {/* HEADER */}

      <header className="action-header">

        <div className="action-header-left">

          <button
            className="action-back"
            onClick={() => navigate("/meetings")}
          >
            <ArrowLeft size={17} />
          </button>

          <div className="action-title-icon">
            <ListTodo size={21} />
          </div>

          <div>
            <h1>Action Items</h1>

            <p>
              Manage tasks generated from your meetings
            </p>
          </div>

        </div>

        <button
          className="add-action-button"
          onClick={() => setShowModal(true)}
        >
          <Plus size={17} />
          Add action item
        </button>

      </header>

      {/* STATS */}

      <section className="action-stats">

        <div className="action-stat-card">

          <div className="stat-icon total">
            <ListTodo size={18} />
          </div>

          <div>
            <span>Total tasks</span>
            <strong>{items.length}</strong>
          </div>

        </div>

        <div className="action-stat-card">

          <div className="stat-icon pending">
            <Circle size={18} />
          </div>

          <div>
            <span>Pending</span>
            <strong>{pendingCount}</strong>
          </div>

        </div>

        <div className="action-stat-card">

          <div className="stat-icon completed">
            <CheckCircle2 size={18} />
          </div>

          <div>
            <span>Completed</span>
            <strong>{completedCount}</strong>
          </div>

        </div>

        <div className="action-progress-card">

          <div className="progress-header">

            <span>Completion</span>

            <strong>{progress}%</strong>

          </div>

          <div className="progress-bar">

            <div
              style={{
                width: `${progress}%`,
              }}
            />

          </div>

        </div>

      </section>

      {/* AI MESSAGE */}

      <div className="action-ai-banner">

        <div className="action-ai-icon">
          <Sparkles size={17} />
        </div>

        <div>

          <strong>MeetPulse AI</strong>

          <p>
            These action items can be automatically
            extracted from your meeting transcripts.
          </p>

        </div>

      </div>

      {/* CONTROLS */}

      <section className="action-controls">

        <div className="action-search">

          <Search size={16} />

          <input
            type="text"
            placeholder="Search tasks or people..."
            value={search}
            onChange={(e) =>
              setSearch(e.target.value)
            }
          />

        </div>

        <div className="action-filters">

          {["All", "Pending", "Completed"].map(
            (option) => (
              <button
                key={option}
                className={
                  filter === option
                    ? "active-filter"
                    : ""
                }
                onClick={() =>
                  setFilter(option)
                }
              >
                {option}
              </button>
            )
          )}

        </div>

      </section>

      {/* TASK LIST */}

      <main className="action-list">

        <div className="action-list-heading">

          <div>
            <h2>Tasks</h2>

            <span>
              {filteredItems.length} action items
            </span>
          </div>

        </div>

        {filteredItems.length === 0 ? (
          <div className="no-actions">

            <ListTodo size={35} />

            <h3>No action items found</h3>

            <p>
              Try changing your search or add a new task.
            </p>

          </div>
        ) : (
          filteredItems.map((item) => (
            <article
              className={`action-item ${
                item.status === "Completed"
                  ? "completed-item"
                  : ""
              }`}
              key={item.id}
            >

              <button
                className="complete-button"
                onClick={() =>
                  toggleItem(item.id)
                }
              >
                {item.status === "Completed" ? (
                  <CheckCircle2 size={21} />
                ) : (
                  <Circle size={21} />
                )}
              </button>

              <div className="action-item-main">

                <div className="action-item-top">

                  <h3>{item.title}</h3>

                  <span
                    className={`priority-badge ${getPriorityClass(
                      item.priority
                    )}`}
                  >
                    <Flag size={10} />
                    {item.priority}
                  </span>

                </div>

                <p className="action-description">
                  {item.description}
                </p>

                <div className="action-meta">

                  <span>
                    <UserRound size={12} />
                    {item.owner}
                  </span>

                  <span>
                    <CalendarDays size={12} />
                    {item.dueDate}
                  </span>

                  <span className="meeting-name">
                    {item.meeting}
                  </span>

                </div>

              </div>

              <button
                className="delete-action"
                onClick={() =>
                  deleteItem(item.id)
                }
                title="Delete task"
              >
                <Trash2 size={16} />
              </button>

            </article>
          ))
        )}

      </main>

      {/* ADD MODAL */}

      {showModal && (
        <div className="modal-overlay">

          <div className="action-modal">

            <div className="modal-header">

              <div>
                <h2>Add action item</h2>
                <p>Create a task manually.</p>
              </div>

              <button
                className="modal-close"
                onClick={() =>
                  setShowModal(false)
                }
              >
                <X size={18} />
              </button>

            </div>

            <form onSubmit={addItem}>

              <label>
                Task title
              </label>

              <input
                name="title"
                value={newItem.title}
                onChange={handleInput}
                placeholder="e.g. Prepare project report"
              />

              <label>
                Description
              </label>

              <textarea
                name="description"
                value={newItem.description}
                onChange={handleInput}
                placeholder="Add a short description..."
                rows="3"
              />

              <div className="modal-two-columns">

                <div>
                  <label>
                    Assign to
                  </label>

                  <input
                    name="owner"
                    value={newItem.owner}
                    onChange={handleInput}
                    placeholder="Person name"
                  />
                </div>

                <div>
                  <label>
                    Due date
                  </label>

                  <input
                    type="date"
                    name="dueDate"
                    value={newItem.dueDate}
                    onChange={handleInput}
                  />
                </div>

              </div>

              <label>
                Priority
              </label>

              <select
                name="priority"
                value={newItem.priority}
                onChange={handleInput}
              >
                <option>High</option>
                <option>Medium</option>
                <option>Low</option>
              </select>

              <div className="modal-buttons">

                <button
                  type="button"
                  className="cancel-button"
                  onClick={() =>
                    setShowModal(false)
                  }
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="save-action-button"
                >
                  <Plus size={15} />
                  Add task
                </button>

              </div>

            </form>

          </div>

        </div>
      )}

    </div>
  );
}

export default ActionItems;