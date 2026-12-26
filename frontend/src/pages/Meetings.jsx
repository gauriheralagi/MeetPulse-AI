import React, { useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  Mic,
  MicOff,
  Pause,
  Play,
  Plus,
  Search,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Video,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import "./Meetings.css";

const API_URL =
  "http://localhost/MeetPulse-AI/backend/api/meetings.php";

const PROCESS_API_URL =
  "http://localhost/MeetPulse-AI/backend/api/process-meeting.php";

function formatDuration(value) {
  const minutes = Math.floor(value / 60)
    .toString()
    .padStart(2, "0");

  const seconds = (value % 60)
    .toString()
    .padStart(2, "0");

  return `${minutes}:${seconds}`;
}

function formatDate(value) {
  if (!value) return "Unknown date";

  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

async function loadBackendMeetings() {
  const response = await fetch(API_URL, {
    credentials: "include",
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Unable to load meetings");
  }

  return result.meetings || [];
}

async function processMeetingFile({
  file,
  title,
  category,
  source,
}) {
  const formData = new FormData();

  formData.append("file", file);
  formData.append("title", title);
  formData.append("category", category);
  formData.append("source", source);

  const response = await fetch(PROCESS_API_URL, {
    method: "POST",
    credentials: "include",
    body: formData,
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.message || "Meeting processing failed"
    );
  }

  return result;
}

export default function Meetings() {
  const navigate = useNavigate();

  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const chunksRef = useRef([]);

  const [meetings, setMeetings] = useState([]);
  const [title, setTitle] = useState("");
  const [participants, setParticipants] = useState("");
  const [tags, setTags] = useState("");
  const [category, setCategory] = useState("Planning");
  const [selectedFile, setSelectedFile] = useState(null);
  const [recordingStatus, setRecordingStatus] =
    useState("ready");
  const [seconds, setSeconds] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const loadMeetings = async () => {
      try {
        const backendMeetings =
          await loadBackendMeetings();

        setMeetings(
          backendMeetings.map((meeting) => ({
            ...meeting,
            id: meeting.id,
            date:
              meeting.meeting_date ||
              meeting.created_at,
            status: meeting.status || "Completed",
            transcript: [],
            participants: [],
            tags: [],
          }))
        );
      } catch (loadError) {
        setError(loadError.message);
      }
    };

    loadMeetings();
  }, []);

  useEffect(() => {
    if (recordingStatus !== "recording") {
      return undefined;
    }

    timerRef.current = setInterval(() => {
      setSeconds((current) => current + 1);
    }, 1000);

    return () => clearInterval(timerRef.current);
  }, [recordingStatus]);

  useEffect(() => {
    return () => {
      clearInterval(timerRef.current);

      streamRef.current?.getTracks().forEach((track) => {
        track.stop();
      });
    };
  }, []);

  const startRecording = async () => {
    setError("");

    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Microphone recording is not supported.");
      return;
    }

    try {
      const stream =
        await navigator.mediaDevices.getUserMedia({
          audio: true,
        });

      streamRef.current = stream;
      chunksRef.current = [];

      const recorder = new MediaRecorder(stream);

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const audioBlob = new Blob(
          chunksRef.current,
          { type: "audio/webm" }
        );

        const recordedFile = new File(
          [audioBlob],
          `live-meeting-${Date.now()}.webm`,
          { type: "audio/webm" }
        );

        setSelectedFile(recordedFile);
        setRecordingStatus("stopped");
      };

      recorderRef.current = recorder;
      recorder.start();

      setSelectedFile(null);
      setSeconds(0);
      setRecordingStatus("recording");
    } catch {
      setError(
        "Microphone access is needed. Please allow permission."
      );
    }
  };

  const pauseRecording = () => {
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.pause();
      setRecordingStatus("paused");
    }
  };

  const resumeRecording = () => {
    if (recorderRef.current?.state === "paused") {
      recorderRef.current.resume();
      setRecordingStatus("recording");
    }
  };

  const stopRecording = () => {
    if (
      recorderRef.current &&
      recorderRef.current.state !== "inactive"
    ) {
      recorderRef.current.stop();
    }

    streamRef.current?.getTracks().forEach((track) => {
      track.stop();
    });

    streamRef.current = null;
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setSelectedFile(file);
    setRecordingStatus("stopped");
    setSeconds(0);

    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^/.]+$/, ""));
    }
  };

  const transcribeAndAnalyse = async () => {
    if (!selectedFile) {
      setError(
        "Upload a recording or complete a live recording first."
      );
      return;
    }

    if (
      recordingStatus === "recording" ||
      recordingStatus === "paused"
    ) {
      setError("Stop recording before analysing it.");
      return;
    }

    setProcessing(true);
    setRecordingStatus("transcribing");
    setError("");

    const meetingTitle =
      title.trim() ||
      selectedFile.name.replace(/\.[^/.]+$/, "") ||
      "Untitled meeting";

    const source =
      selectedFile.name.startsWith("live-meeting-")
        ? "Live recording"
        : "Uploaded recording";

    try {
      const result = await processMeetingFile({
        file: selectedFile,
        title: meetingTitle,
        category,
        source,
      });

      const newMeeting = {
        id: result.meeting_id,
        title: meetingTitle,
        date: new Date().toISOString(),
        duration:
          result.duration ||
          formatDuration(seconds),
        category,
        participants: participants
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        tags: tags
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        source,
        status: "Completed",
        sentiment: "analyzed",
        summary:
          result.analysis?.summary ||
          "Meeting analysis completed.",
        transcript: result.transcript || [],
      };

      setMeetings((current) => [
        newMeeting,
        ...current,
      ]);

      setProcessing(false);
      setRecordingStatus("completed");

      navigate(`/meetings/${result.meeting_id}`);
    } catch (processingError) {
      setProcessing(false);
      setRecordingStatus("stopped");
      setError(processingError.message);
    }
  };

  const deleteMeeting = async (id) => {
  try {
    const response = await fetch(
      `${API_URL}?id=${id}`,
      {
        method: "DELETE",
        credentials: "include",
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.message || "Unable to delete meeting"
      );
    }

    setMeetings((current) =>
      current.filter((meeting) => meeting.id !== id)
    );
  } catch (deleteError) {
    setError(deleteError.message);
  }
};

  const visibleMeetings = meetings.filter((meeting) =>
    meeting.title
      ?.toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="meetings-page">
      <header className="meetings-header">
        <div>
          <span className="meetings-label">WORKSPACE</span>

          <h1>Meetings</h1>

          <p>
            Upload a recording or capture one live.
            MeetPulse will transcribe and analyse it.
          </p>
        </div>

        <button
          type="button"
          className="new-meeting-button"
          onClick={() =>
            document
              .getElementById("new-meeting-section")
              ?.scrollIntoView({
                behavior: "smooth",
              })
          }
        >
          <Plus size={17} />
          New meeting
        </button>
      </header>

      {error && (
        <div className="meeting-error">
          <MicOff size={17} />

          <span>{error}</span>

          <button
            type="button"
            onClick={() => setError("")}
          >
            <X size={15} />
          </button>
        </div>
      )}

      <section
        id="new-meeting-section"
        className="new-meeting-section"
      >
        <div className="recording-panel">
          <div className="panel-heading">
            <div>
              <span>RECORDING</span>
              <h2>Capture your meeting</h2>
            </div>

            <div className="meeting-timer">
              <Clock3 size={15} />
              {formatDuration(seconds)}
            </div>
          </div>

          <label
            htmlFor="meeting-file"
            className="upload-area"
          >
            {selectedFile ? (
              <>
                <FileText size={30} />
                <strong>{selectedFile.name}</strong>
                <small>Ready for transcription</small>
              </>
            ) : (
              <>
                <Upload size={30} />

                <strong>
                  Drag & drop, or choose an audio or video file
                </strong>

                <small>
                  MP3, WAV, M4A, WEBM, MP4
                </small>
              </>
            )}
          </label>

          <input
            id="meeting-file"
            className="hidden-file-input"
            type="file"
            accept="audio/*,video/*"
            onChange={handleFileChange}
          />

          <div className="recording-bar">
            <button
              type="button"
              className="record-live-button"
              disabled={Boolean(selectedFile) || processing}
              onClick={
                recordingStatus === "recording"
                  ? stopRecording
                  : startRecording
              }
            >
              {recordingStatus === "recording" ? (
                <>
                  <Square size={14} />
                  Stop recording
                </>
              ) : (
                <>
                  <Mic size={15} />
                  Record live
                </>
              )}
            </button>

            <span>{recordingStatus}</span>
          </div>

          {(recordingStatus === "recording" ||
            recordingStatus === "paused") && (
            <div className="recording-actions">
              {recordingStatus === "recording" ? (
                <button
                  type="button"
                  onClick={pauseRecording}
                >
                  <Pause size={14} />
                  Pause
                </button>
              ) : (
                <button
                  type="button"
                  onClick={resumeRecording}
                >
                  <Play size={14} />
                  Resume
                </button>
              )}

              <button
                type="button"
                onClick={stopRecording}
              >
                <Square size={13} />
                Stop
              </button>
            </div>
          )}
        </div>

        <div className="details-panel">
          <div className="panel-heading">
            <div>
              <span>DETAILS</span>
              <h2>Meeting details</h2>
            </div>
          </div>

          <label className="field-label">
            Meeting title
          </label>

          <input
            className="meeting-title-input"
            value={title}
            onChange={(event) =>
              setTitle(event.target.value)
            }
            placeholder="Weekly product sync"
          />

          <label className="field-label">
            Participants
          </label>

          <input
            className="meeting-title-input"
            value={participants}
            onChange={(event) =>
              setParticipants(event.target.value)
            }
            placeholder="Gauri, Rahul, Priya"
          />

          <label className="field-label">
            Category
          </label>

          <select
            className="meeting-title-input"
            value={category}
            onChange={(event) =>
              setCategory(event.target.value)
            }
          >
            <option>Planning</option>
            <option>Development</option>
            <option>Design</option>
            <option>Marketing</option>
            <option>General</option>
          </select>

          <label className="field-label">
            Tags
          </label>

          <input
            className="meeting-title-input"
            value={tags}
            onChange={(event) =>
              setTags(event.target.value)
            }
            placeholder="product, dashboard"
          />

          <button
            type="button"
            className="transcribe-button"
            disabled={processing}
            onClick={transcribeAndAnalyse}
          >
            {processing ? (
              "Transcribing & analysing..."
            ) : (
              <>
                <Sparkles size={16} />
                Transcribe & analyse
              </>
            )}
          </button>
        </div>
      </section>

      <section className="meeting-history">
        <div className="history-heading">
          <div>
            <span>HISTORY</span>
            <h2>Previous meetings</h2>
          </div>

          <strong>
            {visibleMeetings.length} meetings
          </strong>
        </div>

        <div className="meetings-toolbar">
          <div className="search-box">
            <Search size={16} />

            <input
              placeholder="Search meetings..."
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />
          </div>
        </div>

        <div className="meeting-list">
          {visibleMeetings.map((meeting) => (
            <article
              className="meeting-card"
              key={meeting.id}
            >
              <div className="meeting-icon">
                <Video size={20} />
              </div>

              <div className="meeting-main">
                <div className="meeting-title-row">
                  <h3>{meeting.title}</h3>

                  <span className="status completed">
                    <CheckCircle2 size={12} />
                    {meeting.status}
                  </span>
                </div>

                <div className="meeting-meta">
                  <span>
                    <CalendarDays size={13} />
                    {formatDate(
                      meeting.date ||
                      meeting.meeting_date
                    )}
                  </span>

                  <span>
                    <Clock3 size={13} />
                    {meeting.duration || "00:00"}
                  </span>

                  <span>{meeting.category}</span>
                </div>
              </div>

              <div className="meeting-actions">
                <button
                  type="button"
                  className="small-action"
                  onClick={() =>
                    navigate(
                      `/meetings/${meeting.id}`
                    )
                  }
                >
                  <FileText size={14} />
                  Details
                </button>

                <button
                  type="button"
                  className="menu-button"
                  onClick={() =>
                    deleteMeeting(meeting.id)
                  }
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
