<?php

set_time_limit(0);
ini_set("max_execution_time", "0");

session_start();

header("Content-Type: application/json; charset=utf-8");

$origin = $_SERVER["HTTP_ORIGIN"] ?? "";
$allowedOrigins = [
    "http://localhost:5173",
    "http://localhost:5174",
];

if (in_array($origin, $allowedOrigins, true)) {
    header("Access-Control-Allow-Origin: " . $origin);
    header("Access-Control-Allow-Credentials: true");
    header("Vary: Origin");
}

header("Access-Control-Allow-Headers: Content-Type");
header("Access-Control-Allow-Methods: POST, OPTIONS");

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(204);
    exit;
}

function sendJson(int $status, array $data): void
{
    http_response_code($status);
    echo json_encode(
        $data,
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
    );
    exit;
}

function connectDatabase(): PDO
{
    $pdo = null;
    require __DIR__ . "/../config/database.php";

    if (!$pdo instanceof PDO) {
        throw new RuntimeException("Could not connect to the database.");
    }

    return $pdo;
}

function getTableColumns(PDO $pdo, string $table): array
{
    $allowedTables = [
        "transcripts",
        "meeting_analysis",
    ];

    if (!in_array($table, $allowedTables, true)) {
        throw new InvalidArgumentException("Invalid table name.");
    }

    $columns = [];
    $query = $pdo->query("SHOW COLUMNS FROM `$table`");

    foreach ($query->fetchAll(PDO::FETCH_ASSOC) as $column) {
        $columns[] = $column["Field"];
    }

    return $columns;
}

function saveTranscript(PDO $pdo, int $meetingId, array $transcript): void
{
    $columns = getTableColumns($pdo, "transcripts");

    $pdo->prepare(
        "DELETE FROM transcripts WHERE meeting_id = ?"
    )->execute([$meetingId]);

    foreach ($transcript as $index => $line) {
        if (is_string($line)) {
            $line = [
                "speaker" => "Speaker " . ($index + 1),
                "text" => $line,
            ];
        }

        if (!is_array($line)) {
            continue;
        }

        $start = $line["start"] ?? $line["start_time"] ?? null;
        $end = $line["end"] ?? $line["end_time"] ?? null;
        $text = trim((string) ($line["text"] ?? $line["transcript_text"] ?? ""));

        if ($text === "") {
            continue;
        }

        $valuesByColumn = [
            "meeting_id" => $meetingId,
            "speaker" => trim((string) ($line["speaker"] ?? "Speaker 1")),
            "start_time" => $start,
            "end_time" => $end,
            "start" => $start,
            "end" => $end,
            "time" => $line["time"] ?? null,
            "timestamp" => $line["time"] ?? null,
            "text" => $text,
            "transcript_text" => $text,
            "content" => $text,
        ];

        $insertColumns = [];
        $insertValues = [];

        foreach ($valuesByColumn as $column => $value) {
            if (in_array($column, $columns, true)) {
                $insertColumns[] = "`$column`";
                $insertValues[] = $value;
            }
        }

        if (!in_array("meeting_id", $columns, true)) {
            throw new RuntimeException(
                "The transcripts table needs a meeting_id column."
            );
        }

        if (
            !in_array("text", $columns, true) &&
            !in_array("transcript_text", $columns, true) &&
            !in_array("content", $columns, true)
        ) {
            throw new RuntimeException(
                "Could not find a transcript text column in the transcripts table."
            );
        }

        $placeholders = implode(
            ", ",
            array_fill(0, count($insertColumns), "?")
        );

        $sql = "INSERT INTO transcripts (" .
            implode(", ", $insertColumns) .
            ") VALUES ($placeholders)";

        $pdo->prepare($sql)->execute($insertValues);
    }
}

function saveAnalysis(PDO $pdo, int $meetingId, array $analysis): void
{
    $columns = getTableColumns($pdo, "meeting_analysis");

    $pdo->prepare(
        "DELETE FROM meeting_analysis WHERE meeting_id = ?"
    )->execute([$meetingId]);

    $valuesByColumn = [
        "meeting_id" => $meetingId,
        "summary" => (string) ($analysis["summary"] ?? ""),
        "key_points" => json_encode(
            $analysis["key_points"] ?? [],
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
        ),
        "decisions" => json_encode(
            $analysis["decisions"] ?? [],
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
        ),
        "action_items" => json_encode(
            $analysis["action_items"] ?? [],
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
        ),
        "open_questions" => json_encode(
            $analysis["open_questions"] ?? [],
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
        ),
        "keywords" => json_encode(
            $analysis["keywords"] ?? [],
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
        ),
        "sentiment" => (string) ($analysis["sentiment"] ?? "neutral"),
    ];

    $insertColumns = [];
    $insertValues = [];

    foreach ($valuesByColumn as $column => $value) {
        if (in_array($column, $columns, true)) {
            $insertColumns[] = "`$column`";
            $insertValues[] = $value;
        }
    }

    if (!in_array("meeting_id", $columns, true)) {
        throw new RuntimeException(
            "The meeting_analysis table needs a meeting_id column."
        );
    }

    $placeholders = implode(
        ", ",
        array_fill(0, count($insertColumns), "?")
    );

    $sql = "INSERT INTO meeting_analysis (" .
        implode(", ", $insertColumns) .
        ") VALUES ($placeholders)";

    $pdo->prepare($sql)->execute($insertValues);
}

$pdo = null;
$meetingId = null;
$filePath = null;
$uploadedFilePath = null;

try {
    $pdo = connectDatabase();

    if ($_SERVER["REQUEST_METHOD"] !== "POST") {
        sendJson(405, [
            "success" => false,
            "message" => "Only POST requests are allowed.",
        ]);
    }

    $userId =
        $_SESSION["user_id"] ??
        ($_SESSION["user"]["id"] ?? null);

    if (!$userId) {
        sendJson(401, [
            "success" => false,
            "message" => "Please sign in again.",
        ]);
    }

    $isReanalyse = ($_GET["action"] ?? "") === "reanalyse";

    if ($isReanalyse) {
        $meetingId = filter_input(
            INPUT_GET,
            "id",
            FILTER_VALIDATE_INT
        );

        if (!$meetingId) {
            sendJson(400, [
                "success" => false,
                "message" => "A valid meeting id is required.",
            ]);
        }

        $query = $pdo->prepare(
            "SELECT
                mf.original_name,
                mf.stored_name,
                mf.stored_path,
                mf.file_path,
                mf.mime_type,
                m.title
             FROM meeting_files mf
             INNER JOIN meetings m ON m.id = mf.meeting_id
             WHERE mf.meeting_id = ? AND mf.user_id = ? AND m.user_id = ?
             ORDER BY mf.id DESC
             LIMIT 1"
        );

        $query->execute([$meetingId, $userId, $userId]);
        $savedFile = $query->fetch(PDO::FETCH_ASSOC);

        if (!$savedFile) {
            sendJson(404, [
                "success" => false,
                "message" => "The original meeting file was not found.",
            ]);
        }

        $filePath = $savedFile["file_path"]
            ?: $savedFile["stored_path"];

        if (!$filePath || !is_file($filePath)) {
            $filePath =
                __DIR__ .
                "/../uploads/meetings/" .
                basename($savedFile["stored_name"]);
        }

        if (!is_file($filePath)) {
            sendJson(404, [
                "success" => false,
                "message" => "The saved recording file does not exist.",
            ]);
        }

        $title = $savedFile["title"] ?: "Meeting";
        $originalName =
            $savedFile["original_name"] ?: basename($filePath);
        $mimeType =
            $savedFile["mime_type"] ?: "application/octet-stream";

        $pdo->prepare(
            "UPDATE meetings SET status = 'Processing'
             WHERE id = ? AND user_id = ?"
        )->execute([$meetingId, $userId]);

        $pdo->prepare(
            "UPDATE meeting_files SET processing_status = 'Processing'
             WHERE meeting_id = ? AND user_id = ?"
        )->execute([$meetingId, $userId]);
    } else {
        if (!isset($_FILES["file"])) {
            sendJson(400, [
                "success" => false,
                "message" => "No meeting file was uploaded.",
            ]);
        }

        if ($_FILES["file"]["error"] !== UPLOAD_ERR_OK) {
            sendJson(400, [
                "success" => false,
                "message" => "The file upload failed. Please try again.",
            ]);
        }

        $title = trim($_POST["title"] ?? "Untitled meeting");
        $category = trim($_POST["category"] ?? "General");
        $originalName = basename($_FILES["file"]["name"]);
        $mimeType =
            $_FILES["file"]["type"] ?: "application/octet-stream";
        $fileSize = (int) $_FILES["file"]["size"];

        $uploadDirectory = __DIR__ . "/../uploads/meetings";

        if (
            !is_dir($uploadDirectory) &&
            !mkdir($uploadDirectory, 0777, true) &&
            !is_dir($uploadDirectory)
        ) {
            throw new RuntimeException(
                "Could not create the meetings upload folder."
            );
        }

        $extension = pathinfo(
            $originalName,
            PATHINFO_EXTENSION
        );

        $storedName =
            uniqid("meeting_", true) .
            ($extension ? "." . $extension : "");

        $filePath = $uploadDirectory . "/" . $storedName;

        if (!move_uploaded_file(
            $_FILES["file"]["tmp_name"],
            $filePath
        )) {
            sendJson(500, [
                "success" => false,
                "message" => "Could not save the uploaded recording.",
            ]);
        }

        $uploadedFilePath = $filePath;

        $pdo->beginTransaction();

        $meetingQuery = $pdo->prepare(
            "INSERT INTO meetings
                (user_id, title, meeting_date, duration, category, source, status, sentiment, summary)
             VALUES (?, ?, NOW(), 0, ?, 'upload', 'Processing', 'neutral', '')"
        );

        $meetingQuery->execute([
            $userId,
            $title,
            $category,
        ]);

        $meetingId = (int) $pdo->lastInsertId();

        $fileQuery = $pdo->prepare(
            "INSERT INTO meeting_files
                (meeting_id, user_id, original_name, stored_name, stored_path, mime_type, file_path, file_size, processing_status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Processing')"
        );

        $fileQuery->execute([
            $meetingId,
            $userId,
            $originalName,
            $storedName,
            $filePath,
            $mimeType,
            $filePath,
            $fileSize,
        ]);

        $pdo->commit();
    }

    if (!function_exists("curl_init")) {
        throw new RuntimeException(
            "PHP cURL is not enabled. Enable the cURL extension in XAMPP."
        );
    }

    $curlFile = new CURLFile(
        $filePath,
        $mimeType,
        $originalName
    );

    $curl = curl_init("http://127.0.0.1:8000/process");

    curl_setopt_array($curl, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => [
            "file" => $curlFile,
            "title" => $title,
        ],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 15,
        CURLOPT_TIMEOUT => 0,
    ]);

    $serviceResponse = curl_exec($curl);
    $curlError = curl_error($curl);
    $serviceStatus = (int) curl_getinfo(
        $curl,
        CURLINFO_HTTP_CODE
    );

    curl_close($curl);

    if ($serviceResponse === false) {
        throw new RuntimeException(
            "Could not connect to the AI service at 127.0.0.1:8000. " .
            ($curlError ?: "Start the AI service and try again.")
        );
    }

    $result = json_decode($serviceResponse, true);

    if (!is_array($result)) {
        throw new RuntimeException(
            "The AI service returned an invalid response."
        );
    }

    if ($serviceStatus < 200 || $serviceStatus >= 300) {
        $detail = $result["detail"] ?? $result["message"] ?? null;

        if (is_array($detail)) {
            $detail = json_encode($detail);
        }

        throw new RuntimeException(
            $detail ?: "AI processing failed with HTTP " . $serviceStatus
        );
    }

    if (empty($result["success"])) {
        throw new RuntimeException(
            $result["message"] ?? "AI processing did not complete."
        );
    }

    $transcript = $result["transcript"] ?? [];
    $analysis = $result["analysis"] ?? [];

    if (!is_array($transcript) || count($transcript) === 0) {
        throw new RuntimeException(
            "The AI service did not return any transcript lines."
        );
    }

    if (!is_array($analysis)) {
        $analysis = [];
    }

    // Reconnect after the longer AI request in case MySQL closed the old connection.
    $pdo = connectDatabase();
    $pdo->beginTransaction();

    saveTranscript($pdo, (int) $meetingId, $transcript);
    saveAnalysis($pdo, (int) $meetingId, $analysis);

    $duration = (float) ($result["duration"] ?? 0);
    $sentiment = (string) ($analysis["sentiment"] ?? "neutral");
    $summary = (string) ($analysis["summary"] ?? "");

    $updateMeeting = $pdo->prepare(
        "UPDATE meetings
         SET duration = ?, status = 'Completed', sentiment = ?, summary = ?
         WHERE id = ? AND user_id = ?"
    );

    $updateMeeting->execute([
        $duration,
        $sentiment,
        $summary,
        $meetingId,
        $userId,
    ]);

    $pdo->prepare(
        "UPDATE meeting_files
         SET processing_status = 'Completed'
         WHERE meeting_id = ? AND user_id = ?"
    )->execute([$meetingId, $userId]);

    $pdo->commit();

    sendJson(200, [
        "success" => true,
        "message" => "Meeting transcribed and analysed successfully.",
        "meeting_id" => (int) $meetingId,
        "duration" => $duration,
        "transcript" => $transcript,
        "analysis" => $analysis,
    ]);
} catch (Throwable $error) {
    if ($pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }

    if ($meetingId && $userId ?? false) {
        try {
            $pdo = connectDatabase();

            $pdo->prepare(
                "UPDATE meetings
                 SET status = 'Failed'
                 WHERE id = ? AND user_id = ?"
            )->execute([$meetingId, $userId]);

            $pdo->prepare(
                "UPDATE meeting_files
                 SET processing_status = 'Failed'
                 WHERE meeting_id = ? AND user_id = ?"
            )->execute([$meetingId, $userId]);
        } catch (Throwable $ignored) {
            // Keep the original processing error for the response.
        }
    }

    sendJson(500, [
        "success" => false,
        "message" => $error->getMessage(),
    ]);
}