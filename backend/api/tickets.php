<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/bootstrap.php';
requireAuthenticatedUser();

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$body = $method === 'GET' ? [] : Response::readJsonBody();

if ($method === 'POST' && isset($body['_method'])) {
    $method = strtoupper((string) $body['_method']);
}

try {
    $pdo = getDatabaseConnection();
    $ticketModel = new Ticket($pdo);

    if ($method === 'GET') {
        $id = Validator::nullablePositiveInt($_GET['id'] ?? null);
        if ($id !== null) {
            $ticket = $ticketModel->findById($id);
            if ($ticket === null) {
                Response::error('التذكرة المطلوبة غير موجودة.', 404);
            }
            Response::success('تم جلب بيانات التذكرة بنجاح.', $ticket);
        }

        $tickets = $ticketModel->listAll([
            'search' => $_GET['search'] ?? '',
            'status' => $_GET['status'] ?? 'all',
            'device_id' => $_GET['device_id'] ?? '',
            'student_id' => $_GET['student_id'] ?? '',
            'assigned_technician_id' => $_GET['assigned_technician_id'] ?? '',
        ]);
        Response::success('تم جلب تذاكر الصيانة بنجاح.', $tickets);
    }

    if ($method === 'POST') {
        $created = $ticketModel->createFromPayload($body);
        Response::success('تم فتح تذكرة الصيانة بنجاح.', $created, 201);
    }

    if ($method === 'PUT' || $method === 'PATCH') {
        $id = Validator::positiveInt($_GET['id'] ?? ($body['id'] ?? null));
        if ($id === null) {
            Response::error('معرف التذكرة غير صالح.', 400);
        }

        $updated = $ticketModel->updateFromPayload($id, $body);
        Response::success('تم تحديث التذكرة بنجاح.', $updated);
    }

    Response::error('طريقة الطلب غير مدعومة.', 405);
} catch (InvalidArgumentException $e) {
    Response::error($e->getMessage(), 422);
} catch (RuntimeException $e) {
    $code = $e->getCode() === 404 ? 404 : 400;
    Response::error($e->getMessage(), $code);
} catch (Throwable $e) {
    error_log('Tickets API error: ' . $e->getMessage());
    Response::error('حدث خطأ في الخادم أثناء معالجة تذاكر الصيانة.', 500);
}
