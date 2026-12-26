import json
import os
import re
import shutil
import subprocess
import tempfile
import time
from pathlib import Path
from typing import Any

from dotenv import dotenv_values
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import types
from pydantic import BaseModel


app = FastAPI(title="MeetPulse Gemini AI Service")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

ENV_FILE = Path(__file__).resolve().with_name(".env")
ENV_VALUES = dotenv_values(ENV_FILE)

GEMINI_API_KEY = (
    os.getenv("GEMINI_API_KEY")
    or ENV_VALUES.get("GEMINI_API_KEY")
    or ""
).strip()

GEMINI_MODEL = (
    os.getenv("GEMINI_MODEL")
    or ENV_VALUES.get("GEMINI_MODEL")
    or "gemini-3.1-flash-lite"
).strip()

client = (
    genai.Client(api_key=GEMINI_API_KEY)
    if GEMINI_API_KEY
    else None
)

CHUNK_SECONDS = 90
GEMINI_FALLBACK_MODEL = (
    os.getenv("GEMINI_FALLBACK_MODEL")
    or ENV_VALUES.get("GEMINI_FALLBACK_MODEL")
    or "gemini-3.5-flash-lite"
).strip()


class AskRequest(BaseModel):
    question: str
    transcript: Any = []


def clean_json(value: str) -> str:
    value = value.strip()
    value = re.sub(
        r"^```json\s*",
        "",
        value,
        flags=re.IGNORECASE,
    )
    value = re.sub(r"^```\s*", "", value)
    value = re.sub(r"\s*```$", "", value)
    return value.strip()


def generate_content_with_retry(*, model: str, **kwargs):
    """Retry temporary Gemini capacity/rate errors, then try a fallback model."""
    models = [model]
    if GEMINI_FALLBACK_MODEL and GEMINI_FALLBACK_MODEL != model:
        models.append(GEMINI_FALLBACK_MODEL)

    last_error = None
    retry_markers = (
        "503",
        "UNAVAILABLE",
        "429",
        "RESOURCE_EXHAUSTED",
        "500",
        "502",
        "504",
    )

    for model_name in models:
        for attempt in range(2):
            try:
                return client.models.generate_content(
                    model=model_name,
                    **kwargs,
                )
            except Exception as error:
                last_error = error
                message = str(error).upper()
                is_temporary = any(
                    marker in message for marker in retry_markers
                )

                if not is_temporary:
                    raise

                if attempt < 1:
                    delay = 2
                    print(
                        f"Gemini model {model_name} temporarily unavailable; "
                        f"retrying once in {delay}s.",
                        flush=True,
                    )
                    time.sleep(delay)
                else:
                    print(
                        f"Gemini model {model_name} stayed unavailable; "
                        "trying the fallback model if configured.",
                        flush=True,
                    )

    raise last_error


def empty_analysis() -> dict[str, Any]:
    return {
        "summary": "",
        "key_points": [],
        "decisions": [],
        "action_items": [],
        "open_questions": [],
        "keywords": [],
        "sentiment": "neutral",
    }


def normalize_analysis(value: Any) -> dict[str, Any]:
    result = empty_analysis()

    if not isinstance(value, dict):
        return result

    result["summary"] = str(
        value.get("summary", "")
    ).strip()

    for field in [
        "key_points",
        "open_questions",
        "keywords",
    ]:
        items = value.get(field, [])

        if isinstance(items, list):
            result[field] = [
                str(item).strip()
                for item in items
                if str(item).strip()
            ]

    decisions = value.get("decisions", [])

    if isinstance(decisions, list):
        for item in decisions:
            if isinstance(item, dict):
                try:
                    confidence = float(
                        item.get("confidence", 1) or 1
                    )
                except (TypeError, ValueError):
                    confidence = 1

                result["decisions"].append({
                    "text": str(
                        item.get("text", "")
                    ).strip(),
                    "confidence": confidence,
                })

            elif str(item).strip():
                result["decisions"].append({
                    "text": str(item).strip(),
                    "confidence": 1,
                })

    action_items = value.get(
        "action_items",
        [],
    )

    if isinstance(action_items, list):
        for item in action_items:
            if isinstance(item, dict):
                result["action_items"].append({
                    "text": str(
                        item.get("text")
                        or item.get("action")
                        or item.get("description")
                        or ""
                    ).strip(),
                    "owner": item.get("owner"),
                    "due": item.get("due"),
                    "risk": item.get("risk"),
                })

            elif str(item).strip():
                result["action_items"].append({
                    "text": str(item).strip(),
                    "owner": None,
                    "due": None,
                    "risk": None,
                })

    sentiment = str(
        value.get("sentiment", "neutral")
    ).lower()

    if sentiment not in [
        "positive",
        "neutral",
        "mixed",
        "negative",
    ]:
        sentiment = "neutral"

    result["sentiment"] = sentiment

    return result


def normalize_transcript(
    value: Any,
) -> list[dict[str, Any]]:

    if not isinstance(value, list):
        return []

    transcript = []

    for index, item in enumerate(value):
        if isinstance(item, str):
            text = item.strip()
            speaker = "SPEAKER_00"
            start = float(index * 10)
            end = start + 10

        elif isinstance(item, dict):
            text = str(
                item.get("text", "")
            ).strip()

            speaker = str(
                item.get("speaker")
                or item.get("speaker_label")
                or "SPEAKER_00"
            )

            try:
                start = float(
                    item.get("start", index * 10)
                )
            except (TypeError, ValueError):
                start = float(index * 10)

            try:
                end = float(
                    item.get("end", start + 10)
                )
            except (TypeError, ValueError):
                end = start + 10

        else:
            continue

        if not text:
            continue

        minutes = int(start // 60)
        seconds = int(start % 60)

        transcript.append({
            "time": (
                f"{minutes:02d}:"
                f"{seconds:02d}"
            ),
            "start": start,
            "end": end,
            "speaker": speaker,
            "text": text,
        })

    return transcript


def get_media_duration(file_path: str) -> float:
    ffprobe = shutil.which("ffprobe")

    if not ffprobe:
        return 0.0

    result = subprocess.run(
        [
            ffprobe,
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            file_path,
        ],
        capture_output=True,
        text=True,
    )

    try:
        return float(
            result.stdout.strip()
        )
    except (TypeError, ValueError):
        return 0.0


def split_into_chunks(
    file_path: str,
):
    ffmpeg = shutil.which("ffmpeg")

    if not ffmpeg:
        raise RuntimeError(
            "FFmpeg was not found"
        )

    chunk_directory = tempfile.mkdtemp(
        prefix="meetpulse_chunks_"
    )

    output_pattern = str(
        Path(chunk_directory)
        / "chunk_%03d.wav"
    )

    result = subprocess.run(
        [
            ffmpeg,
            "-y",
            "-i",
            file_path,
            "-vn",
            "-ac",
            "1",
            "-ar",
            "16000",
            "-c:a",
            "pcm_s16le",
            "-f",
            "segment",
            "-segment_time",
            str(CHUNK_SECONDS),
            "-reset_timestamps",
            "1",
            output_pattern,
        ],
        capture_output=True,
        text=True,
    )

    if result.returncode != 0:
        shutil.rmtree(
            chunk_directory,
            ignore_errors=True,
        )
        raise RuntimeError(
            "FFmpeg could not split the file"
        )

    chunks = sorted(
        str(path)
        for path in Path(
            chunk_directory
        ).glob("chunk_*.wav")
    )

    if not chunks:
        shutil.rmtree(
            chunk_directory,
            ignore_errors=True,
        )
        raise RuntimeError(
            "No audio chunks were created"
        )

    return chunk_directory, chunks


def transcribe_chunk(
    chunk_path: str,
) -> tuple[str, list[dict[str, Any]]]:
    with open(chunk_path, "rb") as audio_file:
        audio_bytes = audio_file.read()

    if not audio_bytes:
        raise RuntimeError("The converted audio chunk is empty")

    prompt = """
Transcribe all speech in this audio chunk.
Return only valid JSON:
{
  "language": "language code",
  "transcript": [
    {
      "start": 0,
      "end": 3,
      "speaker": "SPEAKER_00",
      "text": "Words spoken"
    }
  ]
}
Include every clearly audible spoken word.
Use timestamps in seconds relative to the beginning of this chunk.
Do not summarize.
"""

    response = generate_content_with_retry(
        model=GEMINI_MODEL,
        contents=[
            types.Part.from_bytes(
                data=audio_bytes,
                mime_type="audio/wav",
            ),
            prompt,
        ],
        config=types.GenerateContentConfig(
            temperature=0,
            response_mime_type="application/json",
            max_output_tokens=8192,
        ),
    )

    raw_text = (response.text or "").strip()

    if not raw_text:
        for candidate in response.candidates or []:
            content = getattr(candidate, "content", None)
            parts = getattr(content, "parts", None) or []
            raw_text = "\n".join(
                part.text
                for part in parts
                if getattr(part, "text", None)
            ).strip()

            if raw_text:
                break

    if not raw_text:
        details = []

        for candidate in response.candidates or []:
            reason = getattr(candidate, "finish_reason", None)
            message = getattr(candidate, "finish_message", None)

            if reason:
                details.append(str(reason))
            if message:
                details.append(str(message))

        detail = "; ".join(details) or "No candidate details from Gemini"
        raise RuntimeError(f"Gemini returned no transcript text. {detail}")

    try:
        parsed = json.loads(clean_json(raw_text))
    except json.JSONDecodeError as error:
        raise RuntimeError(
            f"Gemini returned invalid transcript JSON: {error}"
        ) from error

    if isinstance(parsed, list):
        language = "unknown"
        transcript_data = parsed
    elif isinstance(parsed, dict):
        language = parsed.get("language", "unknown")
        transcript_data = parsed.get("transcript", [])
    else:
        raise RuntimeError("Gemini returned an unexpected transcript format")

    transcript = normalize_transcript(transcript_data)

    if not transcript:
        raise RuntimeError("Gemini returned no transcript lines")

    return language, transcript
def analyze_complete_transcript(
    title: str,
    transcript: list[dict[str, Any]],
) -> dict[str, Any]:

    transcript_text = "\n".join(
        (
            f'{line["speaker"]} '
            f'[{line["time"]}]: '
            f'{line["text"]}'
        )
        for line in transcript
    )

    prompt = f"""
Analyze this complete meeting transcript.

Meeting title:
{title}

Transcript:
{transcript_text}

Return ONLY valid JSON:

{{
  "summary": "Detailed actual meeting summary",
  "key_points": [],
  "decisions": [],
  "action_items": [
    {{
      "text": "Actual task",
      "owner": "Person if known",
      "due": "Due date if mentioned",
      "risk": "low"
    }}
  ],
  "open_questions": [],
  "keywords": [],
  "sentiment": "neutral"
}}

Use only facts from the transcript.
Do not invent information.
"""

    response = generate_content_with_retry(
        model=GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            temperature=0.1,
            response_mime_type="application/json",
        ),
    )

    raw_text = response.text or ""

    if not raw_text.strip():
        return empty_analysis()

    parsed = json.loads(
        clean_json(raw_text)
    )

    return normalize_analysis(parsed)


def process_with_gemini(
    file_path: str,
    title: str,
) -> dict[str, Any]:

    if not GEMINI_API_KEY or client is None:
        raise HTTPException(
            status_code=500,
            detail="GEMINI_API_KEY is not configured",
        )

    chunk_directory = None

    try:
        real_duration = get_media_duration(
            file_path
        )

        if real_duration > CHUNK_SECONDS:
            (
                chunk_directory,
                chunks,
            ) = split_into_chunks(file_path)
        else:
            chunks = [file_path]

        complete_transcript = []
        detected_language = "unknown"

        for index, chunk_path in enumerate(chunks):
            (
                language,
                chunk_transcript,
            ) = transcribe_chunk(chunk_path)

            if language != "unknown":
                detected_language = language

            offset = index * CHUNK_SECONDS

            for line in chunk_transcript:
                start = float(
                    line.get("start", 0)
                ) + offset

                end = float(
                    line.get("end", start)
                ) + offset

                minutes = int(start // 60)
                seconds = int(start % 60)

                complete_transcript.append({
                    "time": (
                        f"{minutes:02d}:"
                        f"{seconds:02d}"
                    ),
                    "start": start,
                    "end": end,
                    "speaker": line.get(
                        "speaker",
                        "SPEAKER_00",
                    ),
                    "text": line.get(
                        "text",
                        "",
                    ),
                })

        if not complete_transcript:
            raise HTTPException(
                status_code=422,
                detail="No speech was detected",
            )

        analysis = analyze_complete_transcript(
            title,
            complete_transcript,
        )

        transcript_duration = max(
            float(line["end"])
            for line in complete_transcript
        )

        return {
            "success": True,
            "duration": round(
                max(
                    real_duration,
                    transcript_duration,
                ),
                3,
            ),
            "language": detected_language,
            "transcript": complete_transcript,
            "analysis": analysis,
        }

    except HTTPException:
        raise

    except Exception as error:
        print(
            "GEMINI ERROR:",
            repr(error),
            flush=True,
        )

        raise HTTPException(
            status_code=502,
            detail=str(error),
        )

    finally:
        if chunk_directory:
            shutil.rmtree(
                chunk_directory,
                ignore_errors=True,
            )


@app.get("/health")
def health():
    return {
        "success": True,
        "service": "MeetPulse Gemini AI Service",
        "gemini_configured": bool(
            GEMINI_API_KEY
        ),
        "gemini_model": GEMINI_MODEL,
    }


@app.post("/process")
async def process_meeting(
    file: UploadFile = File(...),
    title: str = Form("Meeting"),
):
    extension = Path(
        file.filename or "meeting.wav"
    ).suffix or ".wav"

    temporary_path = None

    try:
        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=extension,
        ) as temporary_file:
            temporary_path = temporary_file.name
            temporary_file.write(
                await file.read()
            )

        return process_with_gemini(
            temporary_path,
            title,
        )

    finally:
        if (
            temporary_path
            and Path(temporary_path).exists()
        ):
            Path(temporary_path).unlink()


@app.post("/ask")
def ask_about_meeting(
    request: AskRequest,
):
    if not GEMINI_API_KEY or client is None:
        raise HTTPException(
            status_code=500,
            detail="GEMINI_API_KEY is not configured",
        )

    transcript = request.transcript

    if isinstance(transcript, list):
        transcript_text = "\n".join(
            (
                f'{line.get("speaker", "Unknown")}: '
                f'{line.get("text", "")}'
            )
            for line in transcript
            if isinstance(line, dict)
        )
    else:
        transcript_text = str(transcript)

    if not transcript_text.strip():
        raise HTTPException(
            status_code=400,
            detail="Transcript is empty",
        )

    prompt = f"""
Answer this question using the meeting transcript.

Transcript:
{transcript_text}

Question:
{request.question}

Use only information from the transcript.
If the answer is not available, say so clearly.
"""

    try:
        response = generate_content_with_retry(
            model=GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=0.2,
            ),
        )

        return {
            "success": True,
            "answer": (
                response.text
                or "No answer was generated."
            ).strip(),
        }

    except Exception as error:
        print(
            "GEMINI ASK ERROR:",
            repr(error),
            flush=True,
        )

        raise HTTPException(
            status_code=502,
            detail=str(error),
        )
