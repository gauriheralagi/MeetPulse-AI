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
header("Access-Control-Allow-Methods: GET, POST, PATCH, DELETE, OPTIONS");

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(204);
    exit;
}

require_once __DIR__ . "/../config/database.php";

function question_response(array $data, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function question_row(array $row): array
{
    return [
        "id" => (int) $row["id"],
        "meeting_id" => (int) $row["meeting_id"],
        "question" => $row["question"],
        "answer" => $row["answer"] ?? "",
        "askedBy" => $row["asked_by"] ?: "Not specified",
        "date" => !empty($row["created_at"])
            ? substr($row["created_at"], 0, 10)
            : "",
        "status" => strtolower($row["status"] ?? "unanswered") === "answered"
            ? "Answered"
            : "Unanswered",
        "meeting" => $row["meeting_title"] ?? "Meeting",
    ];
}

function question_list(PDO $pdo, int $userId): array
{
    $query = $pdo->prepare(
        "SELECT
            q.id,
            q.meeting_id,
            q.question,
            q.answer,
            q.asked_by,
            q.status,
            q.created_at,
            m.title AS meeting_title
         FROM questions q
         INNER JOIN meetings m ON m.id = q.meeting_id
         WHERE q.user_id = ? AND m.user_id = ?
         ORDER BY q.created_at DESC, q.id DESC"
    );
    $query->execute([$userId, $userId]);

    return array_map("question_row", $query->fetchAll(PDO::FETCH_ASSOC));
}

function meeting_list(PDO $pdo, int $userId): array
{
    $query = $pdo->prepare(
        "SELECT id, title, meeting_date, created_at
         FROM meetings
         WHERE user_id = ?
         ORDER BY COALESCE(meeting_date, created_at) DESC, id DESC"
    );
    $query->execute([$userId]);

    return array_map(
        static fn(array $meeting): array => [
            "id" => (int) $meeting["id"],
            "title" => $meeting["title"] ?: "Untitled meeting",
        ],
        $query->fetchAll(PDO::FETCH_ASSOC)
    );
}

$userId = (int) ($_SESSION["user_id"] ?? 0);

if ($userId < 1) {
    question_response([
        "success" => false,
        "message" => "Please login first"
    ], 401);
}

$method = $_SERVER["REQUEST_METHOD"];

try {
    if ($method === "GET") {
        question_response([
            "success" => true,
            "questions" => question_list($pdo, $userId),
            "meetings" => meeting_list($pdo, $userId),
        ]);
    }

    if ($method === "POST") {
        $body = json_decode(file_get_contents("php://input"), true);
        $body = is_array($body) ? $body : [];

        if (($body["action"] ?? "") === "sync_analysis") {
            $analysisQuery = $pdo->prepare(
                "SELECT m.id AS meeting_id, ma.open_questions
                 FROM meetings m
                 INNER JOIN meeting_analysis ma ON ma.meeting_id = m.id
                 WHERE m.user_id = ? AND ma.open_questions IS NOT NULL"
            );
            $analysisQuery->execute([$userId]);
            $existingQuery = $pdo->prepare(
                "SELECT id FROM questions
                 WHERE meeting_id = ? AND user_id = ? AND question = ?
                 LIMIT 1"
            );
            $insertQuery = $pdo->prepare(
                "INSERT INTO questions
                    (meeting_id, user_id, question, answer, asked_by, status)
                 VALUES (?, ?, ?, NULL, ?, 'unanswered')"
            );

            $pdo->beginTransaction();

            foreach ($analysisQuery->fetchAll(PDO::FETCH_ASSOC) as $meeting) {
                $openQuestions = json_decode(
                    $meeting["open_questions"] ?? "[]",
                    true
                );

                if (!is_array($openQuestions)) {
                    continue;
                }

                foreach ($openQuestions as $openQuestion) {
                    if (is_array($openQuestion)) {
                        $text = trim((string) (
                            $openQuestion["question"] ??
                            $openQuestion["text"] ??
                            ""
                        ));
                    } elseif (is_scalar($openQuestion)) {
                        $text = trim((string) $openQuestion);
                    } else {
                        continue;
                    }

                    if ($text === "") {
                        continue;
                    }

                    $meetingId = (int) $meeting["meeting_id"];
                    $existingQuery->execute([
                        $meetingId,
                        $userId,
                        $text,
                    ]);

                    if ($existingQuery->fetchColumn()) {
                        continue;
                    }

                    $insertQuery->execute([
                        $meetingId,
                        $userId,
                        $text,
                        "Detected from transcript",
                    ]);
                }
            }

            $pdo->commit();

            question_response([
                "success" => true,
                "questions" => question_list($pdo, $userId),
                "meetings" => meeting_list($pdo, $userId),
            ]);
        }

        $meetingId = filter_var(
            $body["meeting_id"] ?? null,
            FILTER_VALIDATE_INT
        );
        $text = trim((string) ($body["question"] ?? ""));
        $answer = trim((string) ($body["answer"] ?? ""));
        $askedBy = trim((string) ($body["asked_by"] ?? ""));

        if (!$meetingId || $text === "") {
            question_response([
                "success" => false,
                "message" => "Choose a meeting and enter a question"
            ], 400);
        }

        $ownerQuery = $pdo->prepare(
            "SELECT id FROM meetings WHERE id = ? AND user_id = ? LIMIT 1"
        );
        $ownerQuery->execute([$meetingId, $userId]);

        if (!$ownerQuery->fetch()) {
            question_response([
                "success" => false,
                "message" => "Meeting not found"
            ], 404);
        }

        $insertQuestion = $pdo->prepare(
            "INSERT INTO questions
                (meeting_id, user_id, question, answer, asked_by, status)
             VALUES (?, ?, ?, ?, ?, ?)"
        );
        $insertQuestion->execute([
            $meetingId,
            $userId,
            $text,
            $answer !== "" ? $answer : null,
            $askedBy !== "" ? $askedBy : null,
            $answer !== "" ? "answered" : "unanswered",
        ]);

        $newId = (int) $pdo->lastInsertId();
        $selectQuestion = $pdo->prepare(
            "SELECT q.id, q.meeting_id, q.question, q.answer, q.asked_by,
                    q.status, q.created_at, m.title AS meeting_title
             FROM questions q
             INNER JOIN meetings m ON m.id = q.meeting_id
             WHERE q.id = ? AND q.user_id = ?"
        );
        $selectQuestion->execute([$newId, $userId]);

        question_response([
            "success" => true,
            "question" => question_row($selectQuestion->fetch(PDO::FETCH_ASSOC)),
        ], 201);
    }

    if ($method === "PATCH") {
        $questionId = filter_input(INPUT_GET, "id", FILTER_VALIDATE_INT);
        $body = json_decode(file_get_contents("php://input"), true);
        $body = is_array($body) ? $body : [];
        $status = strtolower(trim((string) ($body["status"] ?? "")));
        $answer = trim((string) ($body["answer"] ?? ""));

        if (!$questionId || !in_array($status, ["answered", "unanswered"], true)) {
            question_response([
                "success" => false,
                "message" => "A valid question id and status are required"
            ], 400);
        }

        $update = $pdo->prepare(
            "UPDATE questions
             SET answer = ?, status = ?
             WHERE id = ? AND user_id = ?"
        );
        $update->execute([
            $answer !== "" ? $answer : null,
            $status,
            $questionId,
            $userId,
        ]);

        $select = $pdo->prepare(
            "SELECT q.id, q.meeting_id, q.question, q.answer, q.asked_by,
                    q.status, q.created_at, m.title AS meeting_title
             FROM questions q
             INNER JOIN meetings m ON m.id = q.meeting_id
             WHERE q.id = ? AND q.user_id = ?"
        );
        $select->execute([$questionId, $userId]);
        $row = $select->fetch(PDO::FETCH_ASSOC);

        if (!$row) {
            question_response([
                "success" => false,
                "message" => "Question not found"
            ], 404);
        }

        question_response([
            "success" => true,
            "question" => question_row($row),
        ]);
    }

    if ($method === "DELETE") {
        $questionId = filter_input(INPUT_GET, "id", FILTER_VALIDATE_INT);

        if (!$questionId) {
            question_response([
                "success" => false,
                "message" => "Question id is required"
            ], 400);
        }

        $delete = $pdo->prepare(
            "DELETE FROM questions WHERE id = ? AND user_id = ?"
        );
        $delete->execute([$questionId, $userId]);

        if ($delete->rowCount() < 1) {
            question_response([
                "success" => false,
                "message" => "Question not found"
            ], 404);
        }

        question_response([
            "success" => true,
            "message" => "Question deleted"
        ]);
    }

    question_response([
        "success" => false,
        "message" => "Method not allowed"
    ], 405);
} catch (Throwable $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    error_log("QUESTIONS API ERROR: " . $error->getMessage());
    question_response([
        "success" => false,
        "message" => "Unable to process questions right now"
    ], 500);
}
