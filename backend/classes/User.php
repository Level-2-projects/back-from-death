<?php
declare(strict_types=1);

final class User
{
    public const ALLOWED_ROLES = ['student', 'technician', 'admin'];
    private const MIN_NAME_LENGTH = 2;
    private const MAX_NAME_LENGTH = 150;
    private const ACTIVE_FLAG = 1;
    private const INACTIVE_FLAG = 0;
    private const ROLE_ADMIN = 'admin';
    private const ROLE_STUDENT = 'student';
    private const HTTP_NOT_FOUND = 404;

    public function __construct(private readonly PDO $pdo)
    {
    }

    public function listAll(array $filters = []): array
    {
        $sql = 'SELECT id, full_name, email, role, is_active, created_at, updated_at
                FROM users
                WHERE 1=1';
        $params = [];

        $role = Validator::sanitizeString(isset($filters['role']) ? (string) $filters['role'] : '');
        if ($role !== '' && $role !== 'all') {
            if (!in_array($role, self::ALLOWED_ROLES, true)) {
                throw new InvalidArgumentException('الدور الوظيفي المحدد غير صالح.');
            }
            $sql .= ' AND role = :role';
            $params['role'] = $role;
        }

        $status = Validator::sanitizeString(isset($filters['status']) ? (string) $filters['status'] : '');
        if ($status === 'active') {
            $sql .= ' AND is_active = ' . self::ACTIVE_FLAG;
        } elseif ($status === 'inactive') {
            $sql .= ' AND is_active = ' . self::INACTIVE_FLAG;
        }

        $search = Validator::sanitizeString(isset($filters['search']) ? (string) $filters['search'] : '');
        if ($search !== '') {
            $sql .= ' AND (full_name LIKE :search_name OR email LIKE :search_email)';
            $like = '%' . $search . '%';
            $params['search_name'] = $like;
            $params['search_email'] = $like;
        }

        $sql .= ' ORDER BY id ASC';

        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params);

        return $stmt->fetchAll();
    }

    public function findById(int $id): ?array
    {
        $stmt = $this->pdo->prepare(
            'SELECT id, full_name, email, role, is_active, created_at, updated_at
             FROM users
             WHERE id = :id
             LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch();
        return $row !== false ? $row : null;
    }

    public function findByEmail(string $email): ?array
    {
        $stmt = $this->pdo->prepare(
            'SELECT id, full_name, email, role, is_active, created_at, updated_at
             FROM users
             WHERE email = :email
             LIMIT 1'
        );
        $stmt->execute(['email' => $email]);
        $row = $stmt->fetch();
        return $row !== false ? $row : null;
    }

    public function findAuthByEmail(string $email): ?array
    {
        $stmt = $this->pdo->prepare(
            'SELECT id, full_name, email, password_hash, role, is_active, created_at, updated_at
             FROM users
             WHERE email = :email
             LIMIT 1'
        );
        $stmt->execute(['email' => $email]);
        $row = $stmt->fetch();
        return $row !== false ? $row : null;
    }

    public function create(array $input): array
    {
        $fullName = Validator::sanitizeString(isset($input['full_name']) ? (string) $input['full_name'] : ($input['name'] ?? ''));
        $email = mb_strtolower(Validator::sanitizeString(isset($input['email']) ? (string) $input['email'] : ''));
        $password = (string) ($input['password'] ?? '');
        $role = Validator::sanitizeString(isset($input['role']) ? (string) $input['role'] : self::ROLE_STUDENT);
        $isActive = $this->parseIsActive($input, self::ACTIVE_FLAG);

        $this->assertValidUserFields($fullName, $email, $role);
        if (!Validator::isStrongEnoughPassword($password)) {
            throw new InvalidArgumentException('كلمة المرور إلزامية ويجب أن لا تقل عن 8 أحرف.');
        }

        $passwordHash = password_hash($password, PASSWORD_DEFAULT);

        $stmt = $this->pdo->prepare(
            'INSERT INTO users (full_name, email, password_hash, role, is_active)
             VALUES (:full_name, :email, :password_hash, :role, :is_active)'
        );
        $stmt->execute([
            'full_name' => $fullName,
            'email' => $email,
            'password_hash' => $passwordHash,
            'role' => $role,
            'is_active' => $isActive,
        ]);

        return $this->findById((int) $this->pdo->lastInsertId()) ?? [];
    }

    public function update(int $id, array $input): array
    {
        $existing = $this->findById($id);
        if ($existing === null) {
            throw new RuntimeException('المستخدم المطلوب غير موجود.', self::HTTP_NOT_FOUND);
        }

        $fullName = array_key_exists('full_name', $input) || array_key_exists('name', $input)
            ? Validator::sanitizeString((string) ($input['full_name'] ?? $input['name']))
            : (string) $existing['full_name'];

        $email = array_key_exists('email', $input)
            ? mb_strtolower(Validator::sanitizeString((string) $input['email']))
            : (string) $existing['email'];

        $role = array_key_exists('role', $input)
            ? Validator::sanitizeString((string) $input['role'])
            : (string) $existing['role'];

        $isActive = $this->parseIsActive($input, (int) $existing['is_active']);

        $this->assertValidUserFields($fullName, $email, $role, $id);

        if ((string) $existing['role'] === self::ROLE_ADMIN && ($role !== self::ROLE_ADMIN || $isActive !== self::ACTIVE_FLAG)) {
            $this->assertAnotherActiveAdminExists($id, 'لا يمكن تعطيل أو تغيير دور آخر مدير نظام نشط.');
        }

        $newPassword = isset($input['password']) ? (string) $input['password'] : '';
        if ($newPassword !== '') {
            if (!Validator::isStrongEnoughPassword($newPassword)) {
                throw new InvalidArgumentException('في حال تغيير كلمة المرور، يجب أن لا تقل عن 8 أحرف.');
            }
            $stmt = $this->pdo->prepare(
                'UPDATE users
                 SET full_name = :full_name,
                     email = :email,
                     role = :role,
                     is_active = :is_active,
                     password_hash = :password_hash
                 WHERE id = :id'
            );
            $stmt->execute([
                'id' => $id,
                'full_name' => $fullName,
                'email' => $email,
                'role' => $role,
                'is_active' => $isActive,
                'password_hash' => password_hash($newPassword, PASSWORD_DEFAULT),
            ]);
        } else {
            $stmt = $this->pdo->prepare(
                'UPDATE users
                 SET full_name = :full_name,
                     email = :email,
                     role = :role,
                     is_active = :is_active
                 WHERE id = :id'
            );
            $stmt->execute([
                'id' => $id,
                'full_name' => $fullName,
                'email' => $email,
                'role' => $role,
                'is_active' => $isActive,
            ]);
        }

        return $this->findById($id) ?? [];
    }

    public function delete(int $id): bool
    {
        $existing = $this->findById($id);
        if ($existing === null) {
            throw new RuntimeException('المستخدم المطلوب غير موجود.', self::HTTP_NOT_FOUND);
        }

        if ((string) $existing['role'] === self::ROLE_ADMIN && (int) $existing['is_active'] === self::ACTIVE_FLAG) {
            $this->assertAnotherActiveAdminExists($id, 'لا يمكن حذف آخر مدير نظام نشط.');
        }

        $refStmt = $this->pdo->prepare('SELECT 1 FROM tickets WHERE student_id = :id LIMIT 1');
        $refStmt->execute(['id' => $id]);
        if ($refStmt->fetchColumn() !== false) {
            throw new InvalidArgumentException('لا يمكن حذف مستخدم مرتبط بتذاكر صيانة؛ يمكنك تعطيل الحساب بدلاً من الحذف.');
        }

        $stmt = $this->pdo->prepare('DELETE FROM users WHERE id = :id');
        $stmt->execute(['id' => $id]);
        return $stmt->rowCount() === 1;
    }

    public function getStats(): array
    {
        $stmt = $this->pdo->query(
            "SELECT
                COUNT(*) AS total,
                COALESCE(SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END), 0) AS active,
                COALESCE(SUM(CASE WHEN role = 'technician' AND is_active = 1 THEN 1 ELSE 0 END), 0) AS technicians,
                COALESCE(SUM(CASE WHEN role = 'student' THEN 1 ELSE 0 END), 0) AS students,
                COALESCE(SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END), 0) AS admins
             FROM users"
        );
        $row = $stmt->fetch() ?: [];

        return [
            'total' => (int) ($row['total'] ?? 0),
            'active' => (int) ($row['active'] ?? 0),
            'technicians' => (int) ($row['technicians'] ?? 0),
            'students' => (int) ($row['students'] ?? 0),
            'admins' => (int) ($row['admins'] ?? 0),
        ];
    }

    public function getPreview(int $limit = 6): array
    {
        $stmt = $this->pdo->prepare(
            'SELECT id, full_name, email, role, is_active, created_at, updated_at
             FROM users
             ORDER BY id ASC
             LIMIT :limit'
        );
        $stmt->bindValue(':limit', max(1, $limit), PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll();
    }

    private function parseIsActive(array $input, int $default): int
    {
        if (array_key_exists('is_active', $input)) {
            return (int) ((bool) $input['is_active']);
        }
        if (array_key_exists('status', $input)) {
            return $input['status'] === 'inactive' ? self::INACTIVE_FLAG : self::ACTIVE_FLAG;
        }
        return $default;
    }

    private function assertValidUserFields(string $fullName, string $email, string $role, ?int $excludeUserId = null): void
    {
        if (mb_strlen($fullName) < self::MIN_NAME_LENGTH || mb_strlen($fullName) > self::MAX_NAME_LENGTH) {
            throw new InvalidArgumentException('الاسم الكامل يجب أن يكون بين 2 و150 حرفاً.');
        }
        if ($email === '' || !Validator::isValidEmail($email)) {
            throw new InvalidArgumentException('صيغة البريد الإلكتروني غير صحيحة.');
        }

        $owner = $this->findByEmail($email);
        if ($owner !== null && ($excludeUserId === null || (int) $owner['id'] !== $excludeUserId)) {
            throw new InvalidArgumentException('البريد الإلكتروني مستخدم بالفعل لحساب آخر.');
        }

        if (!in_array($role, self::ALLOWED_ROLES, true)) {
            throw new InvalidArgumentException('الدور الوظيفي يجب أن يكون student أو technician أو admin.');
        }
    }

    private function assertAnotherActiveAdminExists(int $excludedUserId, string $errorMessage): void
    {
        $stmt = $this->pdo->prepare(
            "SELECT COUNT(*) FROM users WHERE role = 'admin' AND is_active = 1 AND id <> :id"
        );
        $stmt->execute(['id' => $excludedUserId]);
        if ((int) $stmt->fetchColumn() === 0) {
            throw new InvalidArgumentException($errorMessage);
        }
    }
}
