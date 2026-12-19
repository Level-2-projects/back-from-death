<?php
declare(strict_types=1);

final class Ticket
{
    public const ROLES = ['admin', 'technician'];
    public const STATUSES = ['Pending', 'In Progress', 'Resolved', 'Closed'];
    private const STATUS_PENDING = 'Pending';
    private const STATUS_IN_PROGRESS = 'In Progress';
    private const STATUS_RESOLVED = 'Resolved';
    private const STATUS_CLOSED = 'Closed';
    private const MAX_DESCRIPTION_LENGTH = 10000;
    private const DEFAULT_RECENT_LIMIT = 5;
    private const HTTP_NOT_FOUND = 404;

    private const BASE_JOIN_SELECT_SQL = 'SELECT
                    t.id,
                    t.student_id,
                    requester.full_name AS student_name,
                    requester.email AS student_email,
                    t.device_id,
                    d.asset_tag,
                    d.name AS device_name,
                    d.location AS device_location,
                    d.status AS device_status,
                    t.assigned_technician_id,
                    technician.full_name AS technician_name,
                    t.issue_description,
                    t.status,
                    t.created_at,
                    t.updated_at,
                    t.resolved_at
                FROM tickets AS t
                INNER JOIN users AS requester ON requester.id = t.student_id
                INNER JOIN devices AS d ON d.id = t.device_id
                LEFT JOIN users AS technician ON technician.id = t.assigned_technician_id';

    private readonly TicketEventDispatcher $events;
    private readonly TicketTransitionStrategyFactory $transitionStrategies;

    public function __construct(
        private readonly PDO $pdo,
        ?TicketEventDispatcher $events = null,
        ?TicketTransitionStrategyFactory $transitionStrategies = null
    ) {
        $this->events = $events ?? new TicketEventDispatcher([new TicketAuditLogObserver()]);
        $this->transitionStrategies = $transitionStrategies ?? new TicketTransitionStrategyFactory();
    }

    /** Create a ticket for an active student and a non-retired, non-deleted device. */
    public function create(int $studentId, int $deviceId, string $issueDescription): int
    {
        if ($studentId < 1 || $deviceId < 1) {
            throw new InvalidArgumentException('Student and device IDs must be positive integers.');
        }

        $issueDescription = trim($issueDescription);
        $this->assertValidDescription($issueDescription, 'Issue description must contain 1 to 10000 characters.');

        $statement = $this->pdo->prepare(
            "INSERT INTO tickets (student_id, device_id, issue_description, status)
             SELECT u.id, d.id, :description, 'Pending'
             FROM users AS u
             CROSS JOIN devices AS d
             WHERE u.id = :student_id
               AND u.role = 'student'
               AND u.is_active = 1
               AND d.id = :device_id
               AND d.deleted_at IS NULL
               AND d.status <> 'retired'"
        );
        $statement->execute([
            'description' => $issueDescription,
            'student_id' => $studentId,
            'device_id' => $deviceId,
        ]);

        if ($statement->rowCount() !== 1) {
            throw new RuntimeException('No ticket was created. Verify the student and device are eligible.');
        }

        return (int) $this->pdo->lastInsertId();
    }

    /** Return all tickets for admins, or only assigned tickets for technicians. */
    public function getAll(string $actorRole, int $actorId): array
    {
        $this->assertAuthorizedRole($actorRole, $actorId);

        $sql = self::BASE_JOIN_SELECT_SQL;
        if ($actorRole === 'technician') {
            $sql .= ' WHERE t.assigned_technician_id = :actor_id';
        }
        $sql .= ' ORDER BY t.created_at DESC, t.id DESC';

        $statement = $this->pdo->prepare($sql);
        $statement->execute($actorRole === 'technician' ? ['actor_id' => $actorId] : []);

        return $statement->fetchAll();
    }

    /** Update a ticket status; technicians may update only their assigned tickets. */
    public function updateStatus(int $ticketId, string $newStatus, int $actorId, string $actorRole): bool
    {
        $this->assertAuthorizedRole($actorRole, $actorId);

        if ($ticketId < 1) {
            throw new InvalidArgumentException('Ticket ID or status is invalid.');
        }
        $existing = $this->findById($ticketId);
        if ($existing === null) {
            throw new RuntimeException('التذكرة المطلوبة غير موجودة.', self::HTTP_NOT_FOUND);
        }
        $this->transitionStrategies->forRole($actorRole)
            ->assertCanTransition((string) $existing['status'], $newStatus);

        $sql = 'UPDATE tickets SET status = :status, '
            . "resolved_at = CASE WHEN :resolved_status IN ('Resolved', 'Closed') THEN COALESCE(resolved_at, CURRENT_TIMESTAMP) ELSE NULL END "
            . 'WHERE id = :ticket_id';
        $parameters = [
            'status' => $newStatus,
            'resolved_status' => $newStatus,
            'ticket_id' => $ticketId,
        ];

        if ($actorRole === 'technician') {
            $sql .= ' AND assigned_technician_id = :actor_id';
            $parameters['actor_id'] = $actorId;
        }

        $statement = $this->pdo->prepare($sql);
        $statement->execute($parameters);

        $changed = $statement->rowCount() === 1;
        if ($changed) {
            $this->events->dispatch('ticket.status_updated', [
                'id' => $ticketId,
                'status' => $newStatus,
                'assigned_technician_id' => $existing['assigned_technician_id'] ?? null,
            ]);
        }
        return $changed;
    }

    public function listAll(array $filters = []): array
    {
        $sql = self::BASE_JOIN_SELECT_SQL . ' WHERE 1=1';
        $params = [];

        $status = Validator::sanitizeString(isset($filters['status']) ? (string) $filters['status'] : '');
        if ($status !== '' && $status !== 'all') {
            if (!in_array($status, self::STATUSES, true)) {
                throw new InvalidArgumentException('حالة التذكرة المحددة غير صالحة.');
            }
            $sql .= ' AND t.status = :status';
            $params['status'] = $status;
        }

        $deviceId = Validator::nullablePositiveInt($filters['device_id'] ?? null);
        if ($deviceId !== null) {
            $sql .= ' AND t.device_id = :device_id';
            $params['device_id'] = $deviceId;
        }

        $studentId = Validator::nullablePositiveInt($filters['student_id'] ?? null);
        if ($studentId !== null) {
            $sql .= ' AND t.student_id = :student_id';
            $params['student_id'] = $studentId;
        }

        $technicianId = Validator::nullablePositiveInt($filters['assigned_technician_id'] ?? null);
        if ($technicianId !== null) {
            $sql .= ' AND t.assigned_technician_id = :technician_id';
            $params['technician_id'] = $technicianId;
        }

        $search = Validator::sanitizeString(isset($filters['search']) ? (string) $filters['search'] : '');
        if ($search !== '') {
            $sql .= ' AND (
                CAST(t.id AS CHAR) LIKE :q_id
                OR t.issue_description LIKE :q_desc
                OR d.name LIKE :q_dev
                OR d.asset_tag LIKE :q_tag
                OR requester.full_name LIKE :q_req
                OR technician.full_name LIKE :q_tech
            )';
            $like = '%' . $search . '%';
            $params['q_id'] = $like;
            $params['q_desc'] = $like;
            $params['q_dev'] = $like;
            $params['q_tag'] = $like;
            $params['q_req'] = $like;
            $params['q_tech'] = $like;
        }

        $sql .= ' ORDER BY t.updated_at DESC, t.id DESC';

        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    public function findById(int $id): ?array
    {
        $stmt = $this->pdo->prepare(self::BASE_JOIN_SELECT_SQL . ' WHERE t.id = :id LIMIT 1');
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch();
        return $row !== false ? $row : null;
    }

    public function createFromPayload(array $input): array
    {
        $studentId = Validator::positiveInt($input['student_id'] ?? null);
        $deviceId = Validator::positiveInt($input['device_id'] ?? null);
        $technicianId = Validator::nullablePositiveInt($input['assigned_technician_id'] ?? null);
        $issueDescription = Validator::sanitizeText(isset($input['issue_description']) ? (string) $input['issue_description'] : '');
        $setDeviceStatus = Validator::sanitizeString(isset($input['set_device_status']) ? (string) $input['set_device_status'] : '');

        if ($studentId === null) {
            throw new InvalidArgumentException('يرجى تحديد مُقدّم البلاغ.');
        }
        if ($deviceId === null) {
            throw new InvalidArgumentException('يرجى اختيار جهاز صالح.');
        }
        $this->assertValidDescription($issueDescription, 'وصف المشكلة مطلوب ويجب ألا يتجاوز 10000 حرف.');

        $this->pdo->beginTransaction();
        try {
            $this->assertActiveRequesterExists($studentId);
            $this->assertEligibleDeviceExists($deviceId);
            $this->assertValidAssignee($technicianId);

            $insertStmt = $this->pdo->prepare(
                "INSERT INTO tickets (student_id, device_id, assigned_technician_id, issue_description, status)
                 VALUES (:student_id, :device_id, :assigned_technician_id, :issue_description, 'Pending')"
            );
            $insertStmt->execute([
                'student_id' => $studentId,
                'device_id' => $deviceId,
                'assigned_technician_id' => $technicianId,
                'issue_description' => $issueDescription,
            ]);
            $ticketId = (int) $this->pdo->lastInsertId();

            if (in_array($setDeviceStatus, ['maintenance', 'out_of_service'], true)) {
                $updDevice = $this->pdo->prepare('UPDATE devices SET status = :status WHERE id = :id AND deleted_at IS NULL');
                $updDevice->execute(['status' => $setDeviceStatus, 'id' => $deviceId]);
            }

            $this->pdo->commit();
            $created = $this->findById($ticketId) ?? [];
            $this->events->dispatch('ticket.created', $created);
            return $created;
        } catch (Throwable $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $e;
        }
    }

    public function updateFromPayload(int $id, array $input): array
    {
        $existing = $this->findById($id);
        if ($existing === null) {
            throw new RuntimeException('التذكرة المطلوبة غير موجودة.', self::HTTP_NOT_FOUND);
        }

        $nextStatus = array_key_exists('status', $input)
            ? Validator::sanitizeString((string) $input['status'])
            : (string) $existing['status'];

        if (!in_array($nextStatus, self::STATUSES, true)) {
            throw new InvalidArgumentException('حالة التذكرة يجب أن تكون Pending أو In Progress أو Resolved أو Closed.');
        }
        $this->transitionStrategies->forRole('admin')
            ->assertCanTransition((string) $existing['status'], $nextStatus);

        $nextTechnicianId = array_key_exists('assigned_technician_id', $input)
            ? Validator::nullablePositiveInt($input['assigned_technician_id'])
            : ($existing['assigned_technician_id'] !== null ? (int) $existing['assigned_technician_id'] : null);

        $nextDescription = array_key_exists('issue_description', $input)
            ? Validator::sanitizeText((string) $input['issue_description'])
            : (string) $existing['issue_description'];

        $this->assertValidDescription($nextDescription, 'وصف المشكلة مطلوب ويجب ألا يتجاوز 10000 حرف.');

        $markDeviceAvailable = !empty($input['mark_device_available']);

        $this->pdo->beginTransaction();
        try {
            $this->assertValidAssignee($nextTechnicianId);

            $isResolvedOrClosed = in_array($nextStatus, [self::STATUS_RESOLVED, self::STATUS_CLOSED], true);

            $stmt = $this->pdo->prepare(
                'UPDATE tickets
                 SET status = :status,
                     assigned_technician_id = :assigned_technician_id,
                     issue_description = :issue_description,
                     resolved_at = CASE WHEN :is_done = 1 THEN COALESCE(resolved_at, CURRENT_TIMESTAMP) ELSE NULL END
                 WHERE id = :id'
            );
            $stmt->execute([
                'id' => $id,
                'status' => $nextStatus,
                'assigned_technician_id' => $nextTechnicianId,
                'issue_description' => $nextDescription,
                'is_done' => $isResolvedOrClosed ? 1 : 0,
            ]);

            $this->syncDeviceStatusAfterTicketUpdate(
                (int) $existing['device_id'],
                $nextStatus,
                $markDeviceAvailable && $isResolvedOrClosed
            );

            $this->pdo->commit();
            $updated = $this->findById($id) ?? [];
            if ((string) $existing['status'] !== $nextStatus) {
                $this->events->dispatch('ticket.status_updated', $updated);
            }
            if (($existing['assigned_technician_id'] ?? null) != $nextTechnicianId) {
                $this->events->dispatch('ticket.assigned', $updated);
            }
            return $updated;
        } catch (Throwable $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $e;
        }
    }

    public function getStats(): array
    {
        $stmt = $this->pdo->query(
            "SELECT
                COUNT(*) AS total,
                COALESCE(SUM(CASE WHEN status IN ('Pending', 'In Progress') THEN 1 ELSE 0 END), 0) AS active,
                COALESCE(SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END), 0) AS pending,
                COALESCE(SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END), 0) AS in_progress,
                COALESCE(SUM(CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END), 0) AS resolved,
                COALESCE(SUM(CASE WHEN status = 'Closed' THEN 1 ELSE 0 END), 0) AS closed
             FROM tickets"
        );
        $row = $stmt->fetch() ?: [];

        return [
            'total' => (int) ($row['total'] ?? 0),
            'active' => (int) ($row['active'] ?? 0),
            'pending' => (int) ($row['pending'] ?? 0),
            'in_progress' => (int) ($row['in_progress'] ?? 0),
            'resolved' => (int) ($row['resolved'] ?? 0),
            'closed' => (int) ($row['closed'] ?? 0),
        ];
    }

    public function getRecent(int $limit = self::DEFAULT_RECENT_LIMIT): array
    {
        $stmt = $this->pdo->prepare(self::BASE_JOIN_SELECT_SQL . ' ORDER BY t.created_at DESC, t.id DESC LIMIT :limit');
        $stmt->bindValue(':limit', max(1, $limit), PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll();
    }

    private function assertValidDescription(string $description, string $message): void
    {
        if ($description === '' || mb_strlen($description) > self::MAX_DESCRIPTION_LENGTH) {
            throw new InvalidArgumentException($message);
        }
    }

    private function assertActiveRequesterExists(int $studentId): void
    {
        $userStmt = $this->pdo->prepare(
            "SELECT role, is_active FROM users WHERE id = :id LIMIT 1"
        );
        $userStmt->execute(['id' => $studentId]);
        $requester = $userStmt->fetch();
        if ($requester === false) {
            throw new InvalidArgumentException('المستخدم المحدد غير موجود أو معطل.');
        }
        (new DeviceEligibilityPolicy())->assertRequesterEligible(
            (string) $requester['role'],
            (int) $requester['is_active'] === 1
        );
    }

    private function assertEligibleDeviceExists(int $deviceId): void
    {
        $deviceStmt = $this->pdo->prepare(
            "SELECT status, deleted_at FROM devices WHERE id = :id LIMIT 1"
        );
        $deviceStmt->execute(['id' => $deviceId]);
        $device = $deviceStmt->fetch();
        if ($device === false) {
            throw new InvalidArgumentException('الجهاز المحدد غير موجود أو خارج الخدمة.');
        }
        (new DeviceEligibilityPolicy())->assertDeviceEligible(
            (string) $device['status'],
            $device['deleted_at'] !== null
        );
    }

    private function assertValidAssignee(?int $technicianId): void
    {
        if ($technicianId === null) {
            return;
        }
        $techStmt = $this->pdo->prepare(
            "SELECT id FROM users WHERE id = :id AND is_active = 1 AND role IN ('technician', 'admin') LIMIT 1"
        );
        $techStmt->execute(['id' => $technicianId]);
        if ($techStmt->fetchColumn() === false) {
            throw new InvalidArgumentException('الفني المحدد غير صالح أو غير نشط.');
        }
    }

    private function syncDeviceStatusAfterTicketUpdate(int $deviceId, string $nextStatus, bool $restoreIfClear): void
    {
        if ($nextStatus === self::STATUS_IN_PROGRESS) {
            $devStmt = $this->pdo->prepare(
                "UPDATE devices SET status = 'maintenance' WHERE id = :device_id AND deleted_at IS NULL AND status = 'available'"
            );
            $devStmt->execute(['device_id' => $deviceId]);
            return;
        }

        if (!$restoreIfClear) {
            return;
        }

        $activeCheck = $this->pdo->prepare(
            "SELECT 1 FROM tickets WHERE device_id = :device_id AND status IN ('Pending', 'In Progress') LIMIT 1"
        );
        $activeCheck->execute(['device_id' => $deviceId]);
        if ($activeCheck->fetchColumn() === false) {
            $devStmt = $this->pdo->prepare(
                "UPDATE devices SET status = 'available' WHERE id = :device_id AND deleted_at IS NULL AND status <> 'retired'"
            );
            $devStmt->execute(['device_id' => $deviceId]);
        }
    }

    private function assertAuthorizedRole(string $actorRole, int $actorId): void
    {
        if ($actorId < 1 || !in_array($actorRole, self::ROLES, true)) {
            throw new InvalidArgumentException('Only an administrator or technician may access tickets.');
        }

        $statement = $this->pdo->prepare(
            'SELECT role FROM users WHERE id = :actor_id AND is_active = 1'
        );
        $statement->execute(['actor_id' => $actorId]);
        $storedRole = $statement->fetchColumn();

        if ($storedRole !== $actorRole) {
            throw new InvalidArgumentException('The active user role does not permit this ticket operation.');
        }
    }
}
