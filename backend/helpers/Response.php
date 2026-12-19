<?php
declare(strict_types=1);

final class Response
{
    public static function json(int $statusCode, bool $success, string $message, mixed $data = null, array $errors = []): never
    {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=utf-8');

        $payload = [
            'success' => $success,
            'message' => $message,
        ];

        if ($success) {
            $payload['data'] = $data ?? (object)[];
        } else {
            $payload['errors'] = $errors;
        }

        echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function success(string $message, mixed $data = null, int $statusCode = 200): never
    {
        self::json($statusCode, true, $message, $data);
    }

    public static function error(string $message, int $statusCode = 400, array $errors = []): never
    {
        self::json($statusCode, false, $message, null, $errors);
    }

    public static function readJsonBody(): array
    {
        $rawBody = file_get_contents('php://input');
        if ($rawBody === false || trim($rawBody) === '') {
            return $_POST ?: [];
        }

        $decoded = json_decode($rawBody, true);
        if (!is_array($decoded)) {
            self::error('صيغة بيانات JSON المرسلة غير صالحة.', 400);
        }

        return $decoded;
    }
}
