# 🧠 MeetPulse AI

> AI-powered meeting transcription and intelligent meeting management.

MeetPulse AI helps users record, upload, transcribe, and analyse meetings. It generates summaries, key points, decisions, and action items to make meeting information easy to review.

---

## ✨ Features

- 🔐 User registration and login
- 🎙️ Live audio recording
- 📁 Audio and video uploads
- 📝 AI-powered transcription
- 📋 Meeting summaries and key points
- ✅ Action items and decisions
- 🤖 Ask AI about meetings
- 📚 Meeting history and search
- ❓ Questions management
- 📊 Meeting analytics
- 🔔 Reminders and notifications
- 👤 User profile management
- 🌙 Dark and light modes
- 📄 PDF and DOCX exports

---

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| React | Frontend interface |
| Vite | Development server |
| CSS | Interface styling |
| PHP | Backend APIs |
| MySQL | Database management |
| Python | AI processing |
| FastAPI | Python API |
| Uvicorn | FastAPI server |
| Gemini AI | Transcription and analysis |
| Recharts | Analytics charts |
| Axios | API communication |

---

## 📂 Project Structure

```text
MeetPulse-AI/
│
├── frontend/
│   ├── public/
│   ├── src/
│   ├── package.json
│   └── vite.config.js
│
├── backend/
│   ├── api/
│   ├── config/
│   └── local-ai/
│       └── service.py
│
├── .gitignore
└── README.md
```

---

## ⚙️ System Workflow

1. User records or uploads a meeting.
2. React sends the recording to PHP.
3. PHP forwards it to the Python AI service.
4. Gemini generates the transcript and analysis.
5. PHP saves the results in MySQL.
6. React displays meeting results and analytics.

---

## 🚀 Installation

### 1. Start XAMPP

- Start Apache and MySQL.
- Create the `meetpulse_ai` database.
- Import the database schema.
- Configure the connection in `backend/config/database.php`.

### 2. Start the Python AI Service

Open PowerShell in the project folder.

```powershell
cd C:\xampp\htdocs\MeetPulse-AI\backend\local-ai
python -m venv .venv
```

Install the Python dependencies for your project.

Configure `GEMINI_API_KEY` and `GEMINI_MODEL` in your local `.env` file.

Start the service.

```powershell
.\.venv\Scripts\python.exe -m uvicorn service:app --host 127.0.0.1 --port 8000
```

Health check

http://127.0.0.1:8000/health

### 3. Start the Frontend

Open a second terminal.

```powershell
cd C:\xampp\htdocs\MeetPulse-AI\frontend
npm install
npm run dev -- --port 5174
```

Open the application at http://localhost:5174

---

## 📌 Requirements

- XAMPP
- Node.js and npm
- Python
- MySQL
- Gemini API key

---

## 🔒 Configuration

Keep these files and values private.

- Gemini API keys
- Database passwords
- `.env` files
- Private meeting recordings

---

## 🎯 Project Objective

MeetPulse AI was developed as a mini project to simplify meeting documentation and help users review discussions, decisions, and follow-up tasks.

---

## 👩‍💻 Author

**Gauri Heralagi**

---

⭐ If you find this project useful, consider giving it a star.
