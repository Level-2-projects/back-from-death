<?php
declare(strict_types=1);

$projectRoot = dirname(__DIR__);

require_once $projectRoot . '/database/db.php';
require_once __DIR__ . '/helpers/Response.php';
require_once __DIR__ . '/helpers/Validator.php';
require_once __DIR__ . '/services/TicketStatusPolicy.php';
require_once __DIR__ . '/services/TicketTransitionStrategy.php';
require_once __DIR__ . '/services/TicketTransitionStrategyFactory.php';
require_once __DIR__ . '/services/TicketEvents.php';
require_once __DIR__ . '/services/DeviceEligibilityPolicy.php';
require_once __DIR__ . '/classes/User.php';
require_once __DIR__ . '/classes/Device.php';
require_once __DIR__ . '/classes/Ticket.php';

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Accept, X-Requested-With, X-CSRF-Token');

if (strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

function getDatabaseConnection(): PDO
{
    try {
        return Database::connect();
    } catch (Throwable $e) {
        error_log('Database connection error: ' . $e->getMessage());
        Response::error('تعذر الاتصال بقاعدة البيانات lab_equipment_management. تأكد من تشغيل MySQL واستيراد database/database.sql.', 500);
    }
}

function startAppSession(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    ini_set('session.use_strict_mode', '1');
    $isHttps = isset($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off';
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

function destroyAppSession(): void
{
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', [
            'expires' => time() - 42000,
            'path' => $params['path'],
            'domain' => $params['domain'],
            'secure' => $params['secure'],
            'httponly' => $params['httponly'],
            'samesite' => $params['samesite'] ?? 'Lax',
        ]);
    }
    if (session_status() === PHP_SESSION_ACTIVE) {
        session_destroy();
    }
}

/** Require a valid, active account for application data endpoints. */
function requireAuthenticatedUser(?string $unauthenticatedMessage = null): array
{
    startAppSession();
    $userId = (int) ($_SESSION['user_id'] ?? $_SESSION['user']['id'] ?? 0);
    if ($userId < 1) {
        if ($unauthenticatedMessage !== null) {
            Response::error($unauthenticatedMessage, 401);
        }
        Response::error('Authentication required. / يرجى تسجيل الدخول أولاً.', 401);
    }

    $user = (new User(getDatabaseConnection()))->findById($userId);
    if ($user === null || (int) $user['is_active'] !== 1) {
        destroyAppSession();
        if ($unauthenticatedMessage !== null) {
            Response::error($unauthenticatedMessage, 401);
        }
        Response::error('Your session is no longer valid. / انتهت صلاحية الجلسة.', 401);
    }

    $safeUser = [
        'id' => (int) $user['id'],
        'user_id' => (int) $user['id'],
        'name' => (string) $user['full_name'],
        'full_name' => (string) $user['full_name'],
        'email' => (string) $user['email'],
        'role' => (string) $user['role'],
        'is_active' => (int) $user['is_active'],
    ];
    $_SESSION['user_id'] = $safeUser['id'];
    $_SESSION['name'] = $safeUser['name'];
    $_SESSION['email'] = $safeUser['email'];
    $_SESSION['role'] = $safeUser['role'];
    $_SESSION['user'] = $safeUser;

    return $safeUser;
}
