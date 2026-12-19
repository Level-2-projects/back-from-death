<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/bootstrap.php';
requireAuthenticatedUser();

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
if ($method !== 'GET') {
    Response::error('طريقة الطلب غير مدعومة لهذا المسار.', 405);
}

try {
    $pdo = getDatabaseConnection();

    $deviceModel = new Device($pdo);
    $ticketModel = new Ticket($pdo);
    $userModel = new User($pdo);

    $data = [
        'stats' => [
            'devices' => $deviceModel->getStats(),
            'tickets' => $ticketModel->getStats(),
            'users' => $userModel->getStats(),
        ],
        'recentTickets' => $ticketModel->getRecent(5),
        'attentionDevices' => $deviceModel->getAttentionDevices(5),
        'usersPreview' => $userModel->getPreview(6),
    ];

    Response::success('تم جلب ملخص لوحة التحكم بنجاح.', $data);
} catch (Throwable $e) {
    error_log('Dashboard API error: ' . $e->getMessage());
    Response::error('تعذر تحميل إحصائيات لوحة التحكم.', 500);
}
