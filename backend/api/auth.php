<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/bootstrap.php';

header('Cache-Control: no-store, private');
header('Pragma: no-cache');

function startAuthSession(): void
{
    startAppSession();
}

function destroyAuthSession(): void
{
    destroyAppSession();
}

function safeAuthUser(array $user): array
{
    return [
        'id' => (int) $user['id'],
        'user_id' => (int) $user['id'],
        'name' => (string) $user['full_name'],
        'full_name' => (string) $user['full_name'],
        'email' => (string) $user['email'],
        'role' => (string) $user['role'],
        'is_active' => (int) ($user['is_active'] ?? 1),
    ];
}

function createAuthSession(array $user): array
{
    session_regenerate_id(true);
    $safeUser = safeAuthUser($user);

    $_SESSION['user_id'] = $safeUser['id'];
    $_SESSION['name'] = $safeUser['name'];
    $_SESSION['email'] = $safeUser['email'];
    $_SESSION['role'] = $safeUser['role'];
    // Keep the existing session shape available to any current callers.
    $_SESSION['user'] = $safeUser;

    return $safeUser;
}

startAuthSession();
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$action = Validator::sanitizeString((string) ($_GET['action'] ?? 'me'));

if ($method === 'GET' && $action === 'me' && empty($_SESSION['user_id']) && empty($_SESSION['user']['id'])) {
    Response::error('You are not signed in. / يرجى تسجيل الدخول أولاً.', 401);
}

if ($method === 'POST' && $action === 'logout') {
    destroyAuthSession();
    Response::success('You have signed out. / تم تسجيل الخروج بنجاح.', ['user' => null]);
}

try {
    $pdo = getDatabaseConnection();
    $userModel = new User($pdo);

    if ($method === 'GET' && $action === 'me') {
        $userId = (int) ($_SESSION['user_id'] ?? $_SESSION['user']['id'] ?? 0);
        $user = $userModel->findById($userId);
        if ($user === null || (int) $user['is_active'] !== 1) {
            destroyAuthSession();
            Response::error('Your session is no longer valid. / انتهت صلاحية الجلسة.', 401);
        }

        $safeUser = safeAuthUser($user);
        $_SESSION['user_id'] = $safeUser['id'];
        $_SESSION['name'] = $safeUser['name'];
        $_SESSION['email'] = $safeUser['email'];
        $_SESSION['role'] = $safeUser['role'];
        $_SESSION['user'] = $safeUser;
        Response::success('Session is active. / الجلسة نشطة.', ['user' => $safeUser]);
    }

    if ($method === 'POST' && $action === 'register') {
        $body = Response::readJsonBody();
        $fullName = Validator::sanitizeString((string) ($body['full_name'] ?? $body['name'] ?? ''));
        $email = mb_strtolower(Validator::sanitizeString((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');

        if (mb_strlen($fullName) < 2 || mb_strlen($fullName) > 150) {
            Response::error('Name must contain 2 to 150 characters. / يجب أن يكون الاسم بين حرفين و150 حرفاً.', 422);
        }
        if (!Validator::isValidEmail($email)) {
            Response::error('Enter a valid email address. / يرجى إدخال بريد إلكتروني صحيح.', 422);
        }
        if (!Validator::isStrongEnoughPassword($password)) {
            Response::error('Password must contain at least 8 characters. / يجب ألا تقل كلمة المرور عن 8 أحرف.', 422);
        }
        if ($userModel->findByEmail($email) !== null) {
            Response::error('This email is already registered. / هذا البريد مسجل بالفعل.', 409);
        }

        try {
            $userModel->create([
                'full_name' => $fullName,
                'email' => $email,
                'password' => $password,
                'role' => 'student',
                'is_active' => 1,
            ]);
        } catch (PDOException $exception) {
            if ((string) $exception->getCode() === '23000') {
                Response::error('This email is already registered. / هذا البريد مسجل بالفعل.', 409);
            }
            throw $exception;
        }

        $createdUser = $userModel->findByEmail($email);
        if ($createdUser === null) {
            throw new RuntimeException('The account was created but could not be loaded.');
        }
        $safeUser = createAuthSession($createdUser);
        Response::success('Account created. / تم إنشاء الحساب بنجاح.', ['user' => $safeUser], 201);
    }

    if ($method === 'POST' && $action === 'login') {
        $body = Response::readJsonBody();
        $email = mb_strtolower(Validator::sanitizeString((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');

        if (!Validator::isValidEmail($email) || $password === '') {
            Response::error('Enter a valid email and password. / يرجى إدخال بريد إلكتروني وكلمة مرور صحيحين.', 422);
        }

        $user = $userModel->findAuthByEmail($email);
        if ($user === null || empty($user['password_hash']) || !password_verify($password, (string) $user['password_hash'])) {
            Response::error('Email or password is incorrect. / البريد الإلكتروني أو كلمة المرور غير صحيحة.', 401);
        }
        if ((int) $user['is_active'] !== 1) {
            Response::error('This account is inactive. / هذا الحساب غير نشط.', 403);
        }

        $safeUser = createAuthSession($user);
        Response::success('Signed in. / تم تسجيل الدخول بنجاح.', ['user' => $safeUser]);
    }

    if ($method !== 'GET' && $method !== 'POST') {
        header('Allow: GET, POST');
        Response::error('Method not allowed. / طريقة الطلب غير مدعومة.', 405);
    }
    Response::error('Unsupported authentication action. / إجراء المصادقة غير مدعوم.', 400);
} catch (InvalidArgumentException $exception) {
    Response::error($exception->getMessage(), 422);
} catch (Throwable $exception) {
    error_log('Auth API error: ' . $exception->getMessage());
    Response::error('Authentication service is temporarily unavailable. / خدمة المصادقة غير متاحة حالياً.', 500);
}
