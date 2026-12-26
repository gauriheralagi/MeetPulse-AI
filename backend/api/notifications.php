<?php

session_start();

header("Content-Type: application/json; charset=utf-8");

$allowedOrigins = [
    "http://localhost:5173",
    "http://localhost:5174",
];

$requestOrigin = $_SERVER["HTTP_ORIGIN"] ?? "";

if (in_array($requestOrigin, $allowedOrigins, true)) {
    header("Access-Control-Allow-Origin: " . $requestOrigin);
    header("Vary: Origin");
}

header("Access-Control-Allow-Credentials: true");
header("Access-Control-Allow-Headers: Content-Type");
header("Access-Control-Allow-Methods: GET, POST, PATCH, DELETE, OPTIONS");

function sendJson(int $status, array $payload): void
{
    http_response_code($status);
    echo json_encode($payload);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(204);
    exit;
}

require_once __DIR__ . "/../config/database.php";

$userId = (int)($_SESSION["user_id"] ?? 0);

if ($userId <= 0) {
    sendJson(401, [
        "success" => false,
        "message" => "Please sign in again to manage reminders.",
    ]);
}

$method = $_SERVER["REQUEST_METHOD"];

try {
    if ($method === "GET") {
        $query = $pdo->prepare(
            "SELECT
                id,
                meeting_id,
                type,
                title,
                message,
                remind_at,
                is_read,
                read_at,
                created_at
             FROM notifications
             WHERE user_id = ?
             ORDER BY created_at DESC, id DESC"
        );

        $query->execute([$userId]);

        sendJson(200, [
            "success" => true,
            "notifications" => $query->fetchAll(PDO::FETCH_ASSOC),
        ]);
    }

    if ($method === "POST") {
        $input = json_decode(
            file_get_contents("php://input"),
            true
        );

        if (!is_array($input)) {
            sendJson(400, [
                "success" => false,
                "message" => "Invalid request data.",
            ]);
        }

        $title = trim((string)($input["title"] ?? ""));
        $message = trim((string)($input["message"] ?? ""));
        $type = trim((string)($input["type"] ?? "reminder"));
        $remindAt = trim((string)($input["remind_at"] ?? ""));

        if ($title === "" || $message === "") {
            sendJson(400, [
                "success" => false,
                "message" => "A title and details are required.",
            ]);
        }

        if (mb_strlen($title) > 150) {
            sendJson(400, [
                "success" => false,
                "message" => "The title must be 150 characters or fewer.",
            ]);
        }

        $allowedTypes = [
            "reminder",
            "meeting",
            "task",
            "action_item",
            "transcript",
        ];

        if (!in_array($type, $allowedTypes, true)) {
            $type = "reminder";
        }

        $formattedRemindAt = null;

        if ($remindAt !== "") {
            $remindAt = str_replace("T", " ", $remindAt);

            if (strlen($remindAt) === 16) {
                $remindAt .= ":00";
            }

            $date = DateTime::createFromFormat(
                "Y-m-d H:i:s",
                $remindAt
            );

            if (!$date || $date->format("Y-m-d H:i:s") !== $remindAt) {
                sendJson(400, [
                    "success" => false,
                    "message" => "Please choose a valid reminder date and time.",
                ]);
            }

            $formattedRemindAt = $remindAt;
        }

        $insert = $pdo->prepare(
            "INSERT INTO notifications
                (user_id, type, title, message, remind_at, is_read)
             VALUES
                (?, ?, ?, ?, ?, 0)"
        );

        $insert->execute([
            $userId,
            $type,
            $title,
            $message,
            $formattedRemindAt,
        ]);

        sendJson(201, [
            "success" => true,
            "message" => "Reminder created.",
            "notification_id" => (int)$pdo->lastInsertId(),
        ]);
    }

    if ($method === "PATCH") {
        $input = json_decode(
            file_get_contents("php://input"),
            true
        );

        if (!is_array($input)) {
            sendJson(400, [
                "success" => false,
                "message" => "Invalid request data.",
            ]);
        }

        $notificationId = (int)(
            $_GET["id"] ?? $input["id"] ?? 0
        );

        if ($notificationId <= 0 || !array_key_exists("is_read", $input)) {
            sendJson(400, [
                "success" => false,
                "message" => "A valid reminder ID and read status are required.",
            ]);
        }

        $isRead = filter_var(
            $input["is_read"],
            FILTER_VALIDATE_BOOLEAN,
            FILTER_NULL_ON_FAILURE
        );

        if ($isRead === null) {
            sendJson(400, [
                "success" => false,
                "message" => "Read status must be true or false.",
            ]);
        }

        $update = $pdo->prepare(
            "UPDATE notifications
             SET is_read = ?, read_at = ?
             WHERE id = ? AND user_id = ?"
        );

        $update->execute([
            $isRead ? 1 : 0,
            $isRead ? date("Y-m-d H:i:s") : null,
            $notificationId,
            $userId,
        ]);

        $exists = $pdo->prepare(
            "SELECT id
             FROM notifications
             WHERE id = ? AND user_id = ?
             LIMIT 1"
        );
        $exists->execute([$notificationId, $userId]);

        if (!$exists->fetchColumn()) {
            sendJson(404, [
                "success" => false,
                "message" => "Reminder not found.",
            ]);
        }

        sendJson(200, [
            "success" => true,
            "message" => "Reminder updated.",
        ]);
    }

    if ($method === "DELETE") {
        $notificationId = (int)($_GET["id"] ?? 0);

        if ($notificationId <= 0) {
            sendJson(400, [
                "success" => false,
                "message" => "A valid reminder ID is required.",
            ]);
        }

        $delete = $pdo->prepare(
            "DELETE FROM notifications
             WHERE id = ? AND user_id = ?"
        );

        $delete->execute([$notificationId, $userId]);

        if ($delete->rowCount() === 0) {
            sendJson(404, [
                "success" => false,
                "message" => "Reminder not found.",
            ]);
        }

        sendJson(200, [
            "success" => true,
            "message" => "Reminder deleted.",
        ]);
    }

    sendJson(405, [
        "success" => false,
        "message" => "This request method is not supported.",
    ]);
} catch (PDOException $error) {
    error_log("Notifications API error: " . $error->getMessage());

    sendJson(500, [
        "success" => false,
        "message" => "The reminder could not be saved. Check the database connection and table.",
    ]);
}