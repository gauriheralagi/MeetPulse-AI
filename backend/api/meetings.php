<?php
session_start();

header("Content-Type: application/json; charset=utf-8");

$origin = $_SERVER["HTTP_ORIGIN"] ?? "";

$allowedOrigins = [
    "http://localhost:5173",
    "http://localhost:5174"
];

if (in_array($origin, $allowedOrigins, true)) {
    header("Access-Control-Allow-Origin: " . $origin);
    header("Access-Control-Allow-Credentials: true");
}

header("Access-Control-Allow-Headers: Content-Type");
header("Access-Control-Allow-Methods: GET, PATCH, DELETE, OPTIONS");

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(204);
    exit;
}

require_once __DIR__ . "/../config/database.php";

function response_json(array $data, int $status = 200): void
{
    http_response_code($status);

    echo json_encode(
        $data,
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
    );

    exit;
}

function decode_json_value($value, $fallback = [])
{
    if ($value === null || $value === "") {
        return $fallback;
    }

    if (is_array($value)) {
        return $value;
    }

    $decoded = json_decode($value, true);

    return json_last_error() === JSON_ERROR_NONE
        ? $decoded
        : $fallback;
}

$userId = $_SESSION["user_id"] ?? null;

if (!$userId) {
    response_json([
        "success" => false,
        "message" => "Please login first"
    ], 401);
}

$method = $_SERVER["REQUEST_METHOD"];

try {
    /*
     * RENAME MEETING
     */
    if ($method === "PATCH") {
        $meetingId = filter_input(
            INPUT_GET,
            "id",
            FILTER_VALIDATE_INT
        );

        $body = json_decode(
            file_get_contents("php://input"),
            true
        );

        $title = trim($body["title"] ?? "");

        if (!$meetingId || $title === "") {
            response_json([
                "success" => false,
                "message" => "Meeting id and title are required"
            ], 400);
        }

        $query = $pdo->prepare(
            "UPDATE meetings
             SET title = ?
             WHERE id = ? AND user_id = ?"
        );

        $query->execute([
            $title,
            $meetingId,
            $userId
        ]);

        response_json([
            "success" => true,
            "message" => "Meeting renamed successfully"
        ]);
    }

    /*
     * DELETE MEETING
     */
    if ($method === "DELETE") {
        $meetingId = filter_input(
            INPUT_GET,
            "id",
            FILTER_VALIDATE_INT
        );

        if (!$meetingId) {
            response_json([
                "success" => false,
                "message" => "Meeting id is required"
            ], 400);
        }

        $checkQuery = $pdo->prepare(
            "SELECT id
             FROM meetings
             WHERE id = ? AND user_id = ?
             LIMIT 1"
        );

        $checkQuery->execute([
            $meetingId,
            $userId
        ]);

        if (!$checkQuery->fetch()) {
            response_json([
                "success" => false,
                "message" => "Meeting not found"
            ], 404);
        }

        $pdo->beginTransaction();

        $deleteTags = $pdo->prepare(
            "DELETE FROM meeting_tags
             WHERE meeting_id = ?"
        );
        $deleteTags->execute([$meetingId]);

        $deleteAnalysis = $pdo->prepare(
            "DELETE FROM meeting_analysis
             WHERE meeting_id = ?"
        );
        $deleteAnalysis->execute([$meetingId]);

        $deleteTranscripts = $pdo->prepare(
            "DELETE FROM transcripts
             WHERE meeting_id = ?"
        );
        $deleteTranscripts->execute([$meetingId]);

        $deleteFiles = $pdo->prepare(
            "DELETE FROM meeting_files
             WHERE meeting_id = ?"
        );
        $deleteFiles->execute([$meetingId]);

        $deleteMeeting = $pdo->prepare(
            "DELETE FROM meetings
             WHERE id = ? AND user_id = ?"
        );
        $deleteMeeting->execute([
            $meetingId,
            $userId
        ]);

        $pdo->commit();

        response_json([
            "success" => true,
            "message" => "Meeting deleted successfully"
        ]);
    }

    /*
     * GET ONE MEETING
     */
    if ($method === "GET" && isset($_GET["id"])) {
        $meetingId = filter_input(
            INPUT_GET,
            "id",
            FILTER_VALIDATE_INT
        );

        if (!$meetingId) {
            response_json([
                "success" => false,
                "message" => "Invalid meeting id"
            ], 400);
        }
        $meetingQuery = $pdo->prepare(
            "SELECT
                m.*,
                (
                    SELECT COUNT(DISTINCT NULLIF(TRIM(tr.speaker), ''))
                    FROM transcripts tr
                    WHERE tr.meeting_id = m.id
                ) AS participant_count,
                ma.summary AS analysis_summary,
                ma.key_points AS analysis_key_points,
                ma.decisions AS analysis_decisions,
                ma.action_items AS analysis_action_items,
                ma.open_questions AS analysis_open_questions,
                ma.keywords AS analysis_keywords,
                ma.sentiment AS analysis_sentiment
             FROM meetings m
             LEFT JOIN meeting_analysis ma
                ON ma.meeting_id = m.id
             WHERE m.id = ? AND m.user_id = ?
             LIMIT 1"
        );

        $meetingQuery->execute([
            $meetingId,
            $userId
        ]);

        $meeting = $meetingQuery->fetch();

        if (!$meeting) {
            response_json([
                "success" => false,
                "message" => "Meeting not found"
            ], 404);
        }

        $meeting["analysis"] = [
            "summary" =>
                $meeting["analysis_summary"]
                ?? $meeting["summary"]
                ?? "",

            "key_points" => decode_json_value(
                $meeting["analysis_key_points"] ?? null
            ),

            "decisions" => decode_json_value(
                $meeting["analysis_decisions"] ?? null
            ),

            "action_items" => decode_json_value(
                $meeting["analysis_action_items"] ?? null
            ),

            "open_questions" => decode_json_value(
                $meeting["analysis_open_questions"] ?? null
            ),

            "keywords" => decode_json_value(
                $meeting["analysis_keywords"] ?? null
            ),

            "sentiment" =>
                $meeting["analysis_sentiment"]
                ?? $meeting["sentiment"]
                ?? "neutral"
        ];

        $fileQuery = $pdo->prepare(
            "SELECT
                original_name,
                stored_name,
                mime_type,
                file_size,
                processing_status
             FROM meeting_files
             WHERE meeting_id = ?
             ORDER BY id DESC
             LIMIT 1"
        );

        $fileQuery->execute([$meetingId]);

        $file = $fileQuery->fetch();

        if ($file) {
            $meeting["file"] = $file;

            $meeting["audio_url"] =
                "http://localhost/MeetPulse-AI/backend/uploads/meetings/"
                . rawurlencode($file["stored_name"]);
        } else {
            $meeting["file"] = null;
            $meeting["audio_url"] = null;
        }

        $transcriptQuery = $pdo->prepare(
            "SELECT *
             FROM transcripts
             WHERE meeting_id = ?
             ORDER BY id ASC"
        );

        $transcriptQuery->execute([$meetingId]);

        $meeting["transcript"] =
            $transcriptQuery->fetchAll();

        $tagsQuery = $pdo->prepare(
            "SELECT *
             FROM meeting_tags
             WHERE meeting_id = ?"
        );

        $tagsQuery->execute([$meetingId]);

        $meeting["tags"] =
            $tagsQuery->fetchAll();

        unset(
            $meeting["analysis_summary"],
            $meeting["analysis_key_points"],
            $meeting["analysis_decisions"],
            $meeting["analysis_action_items"],
            $meeting["analysis_open_questions"],
            $meeting["analysis_keywords"],
            $meeting["analysis_sentiment"]
        );

        response_json([
            "success" => true,
            "meeting" => $meeting,
            "data" => $meeting
        ]);
    }

    /*
     * GET ALL MEETINGS
     */
    if ($method === "GET") {
        $meetingQuery = $pdo->prepare(
            "SELECT
                m.*,
                (
    SELECT COUNT(DISTINCT NULLIF(TRIM(tr.speaker), ''))
    FROM transcripts tr
    WHERE tr.meeting_id = m.id
) AS participant_count,
                ma.summary AS analysis_summary,
                ma.key_points AS analysis_key_points,
                ma.decisions AS analysis_decisions,
                ma.action_items AS analysis_action_items,
                ma.open_questions AS analysis_open_questions,
                ma.keywords AS analysis_keywords,
                ma.sentiment AS analysis_sentiment
             FROM meetings m
             LEFT JOIN meeting_analysis ma
                ON ma.meeting_id = m.id
             WHERE m.user_id = ?
             ORDER BY m.id DESC"
        );

        $meetingQuery->execute([$userId]);

        $meetings = $meetingQuery->fetchAll();

        foreach ($meetings as &$meeting) {
            $meeting["analysis"] = [
                "summary" =>
                    $meeting["analysis_summary"]
                    ?? $meeting["summary"]
                    ?? "",

                "key_points" => decode_json_value(
                    $meeting["analysis_key_points"] ?? null
                ),

                "decisions" => decode_json_value(
                    $meeting["analysis_decisions"] ?? null
                ),

                "action_items" => decode_json_value(
                    $meeting["analysis_action_items"] ?? null
                ),

                "open_questions" => decode_json_value(
                    $meeting["analysis_open_questions"] ?? null
                ),

                "keywords" => decode_json_value(
                    $meeting["analysis_keywords"] ?? null
                ),

                "sentiment" =>
                    $meeting["analysis_sentiment"]
                    ?? $meeting["sentiment"]
                    ?? "neutral"
            ];

            $meeting["summary"] =
                $meeting["analysis"]["summary"];

            unset(
                $meeting["analysis_summary"],
                $meeting["analysis_key_points"],
                $meeting["analysis_decisions"],
                $meeting["analysis_action_items"],
                $meeting["analysis_open_questions"],
                $meeting["analysis_keywords"],
                $meeting["analysis_sentiment"]
            );
        }

        response_json([
            "success" => true,
            "meetings" => $meetings,
            "data" => $meetings
        ]);
    }

    response_json([
        "success" => false,
        "message" => "Method not allowed"
    ], 405);

} catch (Throwable $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    response_json([
        "success" => false,
        "message" => $error->getMessage()
    ], 500);
}
