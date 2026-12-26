<?php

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
header("Access-Control-Allow-Headers: Content-Type");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Content-Type: application/json");

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(200);
    exit;
}

require_once "../config/database.php";

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    echo json_encode([
        "success" => false,
        "message" => "Only POST requests are allowed"
    ]);
    exit;
}

$input = json_decode(file_get_contents("php://input"), true);

$email = strtolower(trim($input["email"] ?? ""));
$newPassword = $input["newPassword"] ?? "";

if (!$email || !$newPassword) {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "message" => "Email and new password are required"
    ]);
    exit;
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "message" => "Enter a valid email address"
    ]);
    exit;
}

if (strlen($newPassword) < 6) {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "message" => "Password must contain at least 6 characters"
    ]);
    exit;
}

try {
    $findUser = $pdo->prepare(
        "SELECT id FROM users WHERE email = ? LIMIT 1"
    );

    $findUser->execute([$email]);
    $user = $findUser->fetch();

    if (!$user) {
        http_response_code(404);
        echo json_encode([
            "success" => false,
            "message" => "No account found with this email"
        ]);
        exit;
    }

    $hashedPassword = password_hash(
        $newPassword,
        PASSWORD_DEFAULT
    );

    $updatePassword = $pdo->prepare(
        "UPDATE users SET password = ? WHERE id = ?"
    );

    $updatePassword->execute([
        $hashedPassword,
        $user["id"]
    ]);

    echo json_encode([
        "success" => true,
        "message" => "Password changed successfully"
    ]);
} catch (PDOException $error) {
    http_response_code(500);

    echo json_encode([
        "success" => false,
        "message" => "Unable to change password"
    ]);
}