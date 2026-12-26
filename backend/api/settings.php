<?php

session_start();

header("Content-Type: application/json");
$allowedOrigins = [
    "http://localhost:5173",
    "http://localhost:5174"
];

$requestOrigin = $_SERVER["HTTP_ORIGIN"] ?? "";

if (in_array($requestOrigin, $allowedOrigins, true)) {
    header(
        "Access-Control-Allow-Origin: " . $requestOrigin
    );
}

header("Access-Control-Allow-Credentials: true");
header("Access-Control-Allow-Credentials: true");
header("Access-Control-Allow-Headers: Content-Type");
header("Access-Control-Allow-Methods: GET, PUT, OPTIONS");

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(200);
    exit;
}

require_once __DIR__ . "/../config/database.php";

$userId = $_SESSION["user_id"] ?? null;

if (!$userId) {
    http_response_code(401);

    echo json_encode([
        "success" => false,
        "message" => "Please login first"
    ]);

    exit;
}

try {
    if ($_SERVER["REQUEST_METHOD"] === "GET") {
        $query = $pdo->prepare(
            "SELECT
                notifications,
                email_updates,
                dark_mode,
                sound,
                language
             FROM user_settings
             WHERE user_id = ?
             LIMIT 1"
        );

        $query->execute([$userId]);
        $settings = $query->fetch();

        if (!$settings) {
            $settings = [
                "notifications" => 1,
                "email_updates" => 1,
                "dark_mode" => 0,
                "sound" => 1,
                "language" => "English"
            ];
        }

        $settings["notifications"] =
            (bool) $settings["notifications"];

        $settings["email_updates"] =
            (bool) $settings["email_updates"];

        $settings["dark_mode"] =
            (bool) $settings["dark_mode"];

        $settings["sound"] =
            (bool) $settings["sound"];

        echo json_encode([
            "success" => true,
            "settings" => $settings
        ]);

        exit;
    }

    if ($_SERVER["REQUEST_METHOD"] === "PUT") {
        $input = json_decode(
            file_get_contents("php://input"),
            true
        );

        $notifications =
            !empty($input["notifications"]) ? 1 : 0;

        $emailUpdates =
            !empty($input["emailUpdates"]) ? 1 : 0;

        $darkMode =
            !empty($input["darkMode"]) ? 1 : 0;

        $sound =
            !empty($input["sound"]) ? 1 : 0;

        $language = trim(
            $input["language"] ?? "English"
        );

        if ($language === "") {
            $language = "English";
        }

        $query = $pdo->prepare(
            "INSERT INTO user_settings
            (
                user_id,
                notifications,
                email_updates,
                dark_mode,
                sound,
                language
            )
            VALUES (?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                notifications = VALUES(notifications),
                email_updates = VALUES(email_updates),
                dark_mode = VALUES(dark_mode),
                sound = VALUES(sound),
                language = VALUES(language)"
        );

        $query->execute([
            $userId,
            $notifications,
            $emailUpdates,
            $darkMode,
            $sound,
            $language
        ]);

        echo json_encode([
            "success" => true,
            "message" => "Settings saved successfully"
        ]);

        exit;
    }

    http_response_code(405);

    echo json_encode([
        "success" => false,
        "message" => "Method not allowed"
    ]);
} catch (PDOException $error) {
    http_response_code(500);

    echo json_encode([
        "success" => false,
        "message" => "Unable to process settings"
    ]);
}