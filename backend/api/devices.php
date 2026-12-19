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
    $deviceModel = new Device($pdo);

    if ($method === 'GET') {
        $id = Validator::nullablePositiveInt($_GET['id'] ?? null);
        if ($id !== null) {
            $device = $deviceModel->findById($id);
            if ($device === null) {
                Response::error('الجهاز المطلوب غير موجود.', 404);
            }
            Response::success('تم جلب بيانات الجهاز بنجاح.', $device);
        }

        $devices = $deviceModel->listAll([
            'search' => $_GET['search'] ?? '',
            'status' => $_GET['status'] ?? 'all',
            'category' => $_GET['category'] ?? 'all',
        ]);
        Response::success('تم جلب قائمة الأجهزة بنجاح.', $devices);
    }

    if ($method === 'POST') {
        $created = $deviceModel->create($body);
        Response::success('تمت إضافة الجهاز بنجاح.', $created, 201);
    }

    if ($method === 'PUT' || $method === 'PATCH') {
        $id = Validator::positiveInt($_GET['id'] ?? ($body['id'] ?? null));
        if ($id === null) {
            Response::error('معرف الجهاز غير صالح.', 400);
        }

        $updated = $deviceModel->update($id, $body);
        Response::success('تم تحديث بيانات الجهاز بنجاح.', $updated);
    }

    if ($method === 'DELETE') {
        $id = Validator::positiveInt($_GET['id'] ?? ($body['id'] ?? null));
        if ($id === null) {
            Response::error('معرف الجهاز غير صالح.', 400);
        }

        $deviceModel->softDelete($id);
        Response::success('تم حذف الجهاز بنجاح.', ['deleted' => true, 'id' => $id]);
    }

    Response::error('طريقة الطلب غير مدعومة.', 405);
} catch (InvalidArgumentException $e) {
    Response::error($e->getMessage(), 422);
} catch (RuntimeException $e) {
    $code = $e->getCode() === 404 ? 404 : 400;
    Response::error($e->getMessage(), $code);
} catch (Throwable $e) {
    error_log('Devices API error: ' . $e->getMessage());
    Response::error('حدث خطأ في الخادم أثناء معالجة بيانات الأجهزة.', 500);
}
