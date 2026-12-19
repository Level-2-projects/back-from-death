<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/bootstrap.php';
$currentUser = requireAuthenticatedUser('يجب تسجيل الدخول أولاً');
if (($currentUser['role'] ?? null) !== 'admin') {
    Response::error('غير مصرح لك: هذه العملية متاحة لمدير النظام فقط', 403);
}

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$body = $method === 'GET' ? [] : Response::readJsonBody();

if ($method === 'POST' && isset($body['_method'])) {
    $method = strtoupper((string) $body['_method']);
}

try {
    $pdo = getDatabaseConnection();
    $userModel = new User($pdo);

    if ($method === 'GET') {
        $id = Validator::nullablePositiveInt($_GET['id'] ?? null);
        if ($id !== null) {
            $user = $userModel->findById($id);
            if ($user === null) {
                Response::error('المستخدم المطلوب غير موجود.', 404);
            }
            Response::success('تم جلب بيانات المستخدم بنجاح.', $user);
        }

        $users = $userModel->listAll([
            'search' => $_GET['search'] ?? '',
            'role' => $_GET['role'] ?? 'all',
            'status' => $_GET['status'] ?? 'all',
        ]);
        Response::success('تم جلب قائمة المستخدمين بنجاح.', $users);
    }

    if ($method === 'POST') {
        $created = $userModel->create($body);
        Response::success('تم إنشاء حساب المستخدم بنجاح.', $created, 201);
    }

    if ($method === 'PUT' || $method === 'PATCH') {
        $id = Validator::positiveInt($_GET['id'] ?? ($body['id'] ?? null));
        if ($id === null) {
            Response::error('معرف المستخدم غير صالح.', 400);
        }

        $updated = $userModel->update($id, $body);
        Response::success('تم تحديث بيانات المستخدم بنجاح.', $updated);
    }

    if ($method === 'DELETE') {
        $id = Validator::positiveInt($_GET['id'] ?? ($body['id'] ?? null));
        if ($id === null) {
            Response::error('معرف المستخدم غير صالح.', 400);
        }

        $userModel->delete($id);
        Response::success('تم حذف المستخدم بنجاح.', ['deleted' => true, 'id' => $id]);
    }

    Response::error('طريقة الطلب غير مدعومة.', 405);
} catch (InvalidArgumentException $e) {
    Response::error($e->getMessage(), 422);
} catch (RuntimeException $e) {
    $code = $e->getCode() === 404 ? 404 : 400;
    Response::error($e->getMessage(), $code);
} catch (Throwable $e) {
    error_log('Users API error: ' . $e->getMessage());
    Response::error('حدث خطأ في الخادم أثناء معالجة بيانات المستخدمين.', 500);
}
