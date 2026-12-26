import React, { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  FileText,
  Filter,
  Search,
  Star,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import "./Transcript.css";

const API_URL =
  "http://localhost/MeetPulse-AI/backend/api/meetings.php";

const demoMeetings = [
  {
    id: "demo-1",
    title: "Product Strategy Sync",
    date: "2026-08-24T10:30:00",
    duration: "45 min",
    category: "Planning",
    status: "Complete",
    favourite: false,
    summary:
      "The team discussed dashboard improvements and upcoming priorities.",
    tags: ["product"],
  },
  {
    id: "demo-2",
    title: "Frontend Sprint Review",
    date: "2026-08-23T15:00:00",
    duration: "52 min",
    category: "Development",
    status: "Complete",
    favourite: false,
    summary:
      "The team reviewed sprint progress and implementation tasks.",
    tags: ["frontend"],
  },
];

function normalizeMeeting(meeting, index) {
  return {
    ...meeting,
    id: meeting.id ?? `demo-${index}`,
    title: meeting.title || "Untitled Meeting",
    date:
      meeting.date ||
      meeting.meeting_date ||
      meeting.created_at ||
      new Date().toISOString(),
    duration: meeting.duration || "00:00",
    category: meeting.category || "Planning",
    status: meeting.status || "Complete",
    favourite: Boolean(meeting.favourite),
    summary:
      meeting.summary ||
      "Transcript available for this meeting.",
    tags: Array.isArray(meeting.tags)
      ? meeting.tags
      : [],
  };
}

function formatDate(value) {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}) {
  return (
    <div className="filter-field">
      <label>{label}</label>

      <div className="select-wrapper">
        <select
          value={value}
          onChange={(event) =>
            onChange(event.target.value)
          }
        >
          {options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>

        <ChevronDown size={15} />
      </div>
    </div>
  );
}

export default function Transcript() {
  const navigate = useNavigate();

  const [meetings, setMeetings] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("meetpulseMeetings") || "[]"
      );

      return (saved.length ? saved : demoMeetings).map(
        normalizeMeeting
      );
    } catch {
      return demoMeetings.map(normalizeMeeting);
    }
  });

  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [category, setCategory] = useState(
    "All categories"
  );
  const [tag, setTag] = useState("All tags");
  const [status, setStatus] = useState("Any status");
  const [favouritesOnly, setFavouritesOnly] =
    useState(false);

  useEffect(() => {
    const loadFromBackend = async () => {
      try {
       const response = await fetch(API_URL, {
  method: "GET",
  credentials: "include",
});

const result = await response.json();

if (!response.ok || !result.success) {
  throw new Error(
    result.message || "Unable to load meetings"
  );
}

const backendMeetings = (result.meetings || [])
  .map(normalizeMeeting)
  .sort(
    (a, b) =>
      new Date(b.date) - new Date(a.date)
  );

setMeetings(backendMeetings);
      } catch (error) {
        console.error(
          "Unable to load transcript history",
          error
        );
      }
    };

    loadFromBackend();
  }, []);

  const categories = [
    ...new Set(
      meetings.map((meeting) => meeting.category)
    ),
  ];

  const tags = [
    ...new Set(
      meetings.flatMap((meeting) => meeting.tags)
    ),
  ];

  const filteredMeetings = useMemo(() => {
    return meetings.filter((meeting) => {
      const searchableText = `
        ${meeting.title}
        ${meeting.summary}
        ${meeting.category}
        ${meeting.tags.join(" ")}
      `.toLowerCase();

      const meetingDate = new Date(meeting.date);

      return (
        (!search ||
          searchableText.includes(search.toLowerCase())) &&
        (!fromDate ||
          meetingDate >= new Date(`${fromDate}T00:00:00`)) &&
        (!toDate ||
          meetingDate <= new Date(`${toDate}T23:59:59`)) &&
        (category === "All categories" ||
          meeting.category === category) &&
        (tag === "All tags" ||
          meeting.tags.includes(tag)) &&
        (status === "Any status" ||
          meeting.status === status) &&
        (!favouritesOnly || meeting.favourite)
      );
    });
  }, [
    meetings,
    search,
    fromDate,
    toDate,
    category,
    tag,
    status,
    favouritesOnly,
  ]);

  const toggleFavourite = (event, meetingId) => {
    event.stopPropagation();

    setMeetings((current) => {
      const updated = current.map((meeting) =>
        meeting.id === meetingId
          ? {
              ...meeting,
              favourite: !meeting.favourite,
            }
          : meeting
      );

      localStorage.setItem(
        "meetpulseMeetings",
        JSON.stringify(updated)
      );

      return updated;
    });
  };

  return (
    <div className="transcript-history-page">
      <header className="history-header">
        <div>
          <span className="transcript-label">
            WORKSPACE
          </span>

          <h1>Transcripts</h1>

          <p>
            Every recording you&apos;ve processed, newest
            first.
          </p>
        </div>

        <button
          type="button"
          className="history-new-button"
          onClick={() => navigate("/meetings")}
        >
          + New meeting
        </button>
      </header>

      <section className="transcript-filters">
        <div className="filter-field">
          <label>From</label>

          <div>
            <CalendarDays size={15} />

            <input
              type="date"
              value={fromDate}
              onChange={(event) =>
                setFromDate(event.target.value)
              }
            />
          </div>
        </div>

        <div className="filter-field">
          <label>To</label>

          <div>
            <CalendarDays size={15} />

            <input
              type="date"
              value={toDate}
              onChange={(event) =>
                setToDate(event.target.value)
              }
            />
          </div>
        </div>

        <FilterSelect
          label="Category"
          value={category}
          options={["All categories", ...categories]}
          onChange={setCategory}
        />

        <FilterSelect
          label="Tag"
          value={tag}
          options={["All tags", ...tags]}
          onChange={setTag}
        />

        <FilterSelect
          label="Status"
          value={status}
          options={[
            "Any status",
            "Completed",
            "Complete",
            "Processing",
          ]}
          onChange={setStatus}
        />

        <button
          type="button"
          className={`favourite-filter ${
            favouritesOnly ? "active" : ""
          }`}
          onClick={() =>
            setFavouritesOnly((current) => !current)
          }
        >
          <Star size={17} />
          Favourites
        </button>
      </section>

      <div className="history-search">
        <Search size={17} />

        <input
          type="search"
          placeholder="Search transcripts..."
          value={search}
          onChange={(event) =>
            setSearch(event.target.value)
          }
        />

        <span>
          <Filter size={14} />
          {filteredMeetings.length} recordings
        </span>
      </div>

      <section className="transcript-history-list">
        {filteredMeetings.length === 0 ? (
          <div className="empty-transcripts">
            <FileText size={28} />
            <h2>No transcripts found</h2>
            <p>
              Upload or record a meeting to create a
              transcript.
            </p>
          </div>
        ) : (
          filteredMeetings.map((meeting) => (
            <article
              className="history-meeting-card"
              key={meeting.id}
              onClick={() =>
                navigate(`/meetings/${meeting.id}`)
              }
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  navigate(`/meetings/${meeting.id}`);
                }
              }}
            >
              <div className="history-card-main">
                <h2>{meeting.title}</h2>

                <p className="history-meta">
                  {formatDate(meeting.date)} ·{" "}
                  {meeting.duration} · {meeting.category}
                </p>

                <p className="history-summary">
                  {meeting.summary}
                </p>

                <div className="history-tags">
                  {meeting.tags.map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </div>
              </div>

              <div className="history-card-actions">
                <span className="complete-badge">
                  {meeting.status}
                </span>

                <button
                  type="button"
                  onClick={(event) =>
                    toggleFavourite(event, meeting.id)
                  }
                >
                  <Star
                    size={21}
                    fill={
                      meeting.favourite
                        ? "currentColor"
                        : "none"
                    }
                  />
                </button>
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
}