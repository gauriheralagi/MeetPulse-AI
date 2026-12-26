<?php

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
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(200);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);

    echo json_encode([
        "success" => false,
        "message" => "Only POST requests are allowed"
    ]);

    exit;
}

require_once __DIR__ . "/../config/database.php";

$input = json_decode(
    file_get_contents("php://input"),
    true
);

$name = trim($input["name"] ?? "");
$email = strtolower(trim($input["email"] ?? ""));
$password = $input["password"] ?? "";

if ($name === "" || $email === "" || $password === "") {
    http_response_code(400);

    echo json_encode([
        "success" => false,
        "message" => "Name, email, and password are required"
    ]);

    exit;
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);

    echo json_encode([
        "success" => false,
        "message" => "Please enter a valid email address"
    ]);

    exit;
}

if (strlen($password) < 6) {
    http_response_code(400);

    echo json_encode([
        "success" => false,
        "message" => "Password must contain at least 6 characters"
    ]);

    exit;
}

$checkUser = $pdo->prepare(
    "SELECT id FROM users WHERE email = ? LIMIT 1"
);

$checkUser->execute([$email]);

if ($checkUser->fetch()) {
    http_response_code(409);

    echo json_encode([
        "success" => false,
        "message" => "An account with this email already exists"
    ]);

    exit;
}

$hashedPassword = password_hash(
    $password,
    PASSWORD_DEFAULT
);

$createUser = $pdo->prepare(
    "INSERT INTO users (name, email, password)
     VALUES (?, ?, ?)"
);

$createUser->execute([
    $name,
    $email,
    $hashedPassword
]);

echo json_encode([
    "success" => true,
    "message" => "Account created successfully",
    "user" => [
        "id" => $pdo->lastInsertId(),
        "name" => $name,
        "email" => $email
    ]
]);