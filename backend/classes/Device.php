<?php
declare(strict_types=1);

final class Device
{
    public const ALLOWED_STATUSES = ['available', 'maintenance', 'out_of_service', 'retired'];
    private const STATUS_AVAILABLE = 'available';
    private const MAX_NAME_LENGTH = 150;
    private const MAX_CATEGORY_LENGTH = 100;
    private const MAX_LOCATION_LENGTH = 150;
    private const MAX_ASSET_TAG_LENGTH = 64;
    private const ASSET_TAG_PREFIX = 'LAB-DEV-';
    private const DEFAULT_ATTENTION_LIMIT = 5;
    private const HTTP_NOT_FOUND = 404;

    private const BASE_SELECT_SQL = "SELECT
                    d.id,
                    d.asset_tag,
                    d.name,
                    d.category,
                    d.location,
                    d.manufacturer,
                    d.model,
                    d.serial_number,
                    d.status,
                    d.deleted_at,
                    d.created_at,
                    d.updated_at,
                    (
                        SELECT COUNT(*)
                        FROM tickets AS t
                        WHERE t.device_id = d.id
                          AND t.status IN ('Pending', 'In Progress')
                    ) AS open_tickets_count
                FROM devices AS d
                WHERE d.deleted_at IS NULL";

    public function __construct(private readonly PDO $pdo)
    {
    }

    public function listAll(array $filters = []): array
    {
        $sql = self::BASE_SELECT_SQL;
        $params = [];

        $status = Validator::sanitizeString(isset($filters['status']) ? (string) $filters['status'] : '');
        if ($status !== '' && $status !== 'all') {
            if (!in_array($status, self::ALLOWED_STATUSES, true)) {
                throw new InvalidArgumentException('حالة الجهاز المحددة غير صالحة.');
            }
            $sql .= ' AND d.status = :status';
            $params['status'] = $status;
        }

        $category = Validator::sanitizeString(isset($filters['category']) ? (string) $filters['category'] : '');
        if ($category !== '' && $category !== 'all') {
            $sql .= ' AND d.category = :category';
            $params['category'] = $category;
        }

        $search = Validator::sanitizeString(isset($filters['search']) ? (string) $filters['search'] : '');
        if ($search !== '') {
            $sql .= ' AND (
                d.name LIKE :q_name
                OR d.asset_tag LIKE :q_tag
                OR d.serial_number LIKE :q_serial
                OR d.location LIKE :q_loc
                OR d.category LIKE :q_cat
                OR d.manufacturer LIKE :q_mfg
                OR d.model LIKE :q_model
            )';
            $like = '%' . $search . '%';
            $params['q_name'] = $like;
            $params['q_tag'] = $like;
            $params['q_serial'] = $like;
            $params['q_loc'] = $like;
            $params['q_cat'] = $like;
            $params['q_mfg'] = $like;
            $params['q_model'] = $like;
        }

        $sql .= ' ORDER BY d.id DESC';

        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    public function findById(int $id): ?array
    {
        $stmt = $this->pdo->prepare(self::BASE_SELECT_SQL . ' AND d.id = :id LIMIT 1');
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch();
        return $row !== false ? $row : null;
    }

    public function create(array $input): array
    {
        $name = Validator::sanitizeString(isset($input['name']) ? (string) $input['name'] : '');
        $assetTag = Validator::sanitizeString(isset($input['asset_tag']) ? (string) $input['asset_tag'] : '');
        $category = Validator::sanitizeString(isset($input['category']) ? (string) $input['category'] : '');
        $location = Validator::sanitizeString(isset($input['location']) ? (string) $input['location'] : '');
        $manufacturer = Validator::sanitizeString(isset($input['manufacturer']) ? (string) $input['manufacturer'] : '');
        $model = Validator::sanitizeString(isset($input['model']) ? (string) $input['model'] : '');
        $serialNumber = Validator::sanitizeString(isset($input['serial_number']) ? (string) $input['serial_number'] : '');
        $status = Validator::sanitizeString(isset($input['status']) ? (string) $input['status'] : self::STATUS_AVAILABLE);

        $this->assertValidDeviceFields($name, $category, $location, $status, $serialNumber);

        if ($assetTag === '') {
            $assetTag = $this->generateUniqueAssetTag();
        } else {
            $this->assertValidAssetTag($assetTag);
        }

        $stmt = $this->pdo->prepare(
            'INSERT INTO devices (asset_tag, name, category, location, manufacturer, model, serial_number, status)
             VALUES (:asset_tag, :name, :category, :location, :manufacturer, :model, :serial_number, :status)'
        );
        $stmt->execute([
            'asset_tag' => $assetTag,
            'name' => $name,
            'category' => $category,
            'location' => $location,
            'manufacturer' => $manufacturer !== '' ? $manufacturer : null,
            'model' => $model !== '' ? $model : null,
            'serial_number' => $serialNumber !== '' ? $serialNumber : null,
            'status' => $status,
        ]);

        return $this->findById((int) $this->pdo->lastInsertId()) ?? [];
    }

    public function update(int $id, array $input): array
    {
        $existing = $this->findById($id);
        if ($existing === null) {
            throw new RuntimeException('الجهاز المطلوب غير موجود.', self::HTTP_NOT_FOUND);
        }

        $assetTag = array_key_exists('asset_tag', $input)
            ? Validator::sanitizeString((string) $input['asset_tag'])
            : (string) $existing['asset_tag'];

        $name = array_key_exists('name', $input)
            ? Validator::sanitizeString((string) $input['name'])
            : (string) $existing['name'];

        $category = array_key_exists('category', $input)
            ? Validator::sanitizeString((string) $input['category'])
            : (string) $existing['category'];

        $location = array_key_exists('location', $input)
            ? Validator::sanitizeString((string) $input['location'])
            : (string) $existing['location'];

        $manufacturer = array_key_exists('manufacturer', $input)
            ? Validator::sanitizeString((string) ($input['manufacturer'] ?? ''))
            : (string) ($existing['manufacturer'] ?? '');

        $model = array_key_exists('model', $input)
            ? Validator::sanitizeString((string) ($input['model'] ?? ''))
            : (string) ($existing['model'] ?? '');

        $serialNumber = array_key_exists('serial_number', $input)
            ? Validator::sanitizeString((string) ($input['serial_number'] ?? ''))
            : (string) ($existing['serial_number'] ?? '');

        $status = array_key_exists('status', $input)
            ? Validator::sanitizeString((string) $input['status'])
            : (string) $existing['status'];

        $this->assertValidDeviceFields($name, $category, $location, $status, $serialNumber, $id);
        $this->assertValidAssetTag($assetTag, $id);

        $stmt = $this->pdo->prepare(
            'UPDATE devices
             SET asset_tag = :asset_tag,
                 name = :name,
                 category = :category,
                 location = :location,
                 manufacturer = :manufacturer,
                 model = :model,
                 serial_number = :serial_number,
                 status = :status
             WHERE id = :id
               AND deleted_at IS NULL'
        );
        $stmt->execute([
            'id' => $id,
            'asset_tag' => $assetTag,
            'name' => $name,
            'category' => $category,
            'location' => $location,
            'manufacturer' => $manufacturer !== '' ? $manufacturer : null,
            'model' => $model !== '' ? $model : null,
            'serial_number' => $serialNumber !== '' ? $serialNumber : null,
            'status' => $status,
        ]);

        return $this->findById($id) ?? [];
    }

    public function updateStatus(int $id, string $status): array
    {
        return $this->update($id, ['status' => $status]);
    }

    public function softDelete(int $id): bool
    {
        $existing = $this->findById($id);
        if ($existing === null) {
            throw new RuntimeException('الجهاز غير موجود أو تم حذفه مسبقاً.', self::HTTP_NOT_FOUND);
        }

        $stmt = $this->pdo->prepare(
            'UPDATE devices
             SET deleted_at = CURRENT_TIMESTAMP
             WHERE id = :id
               AND deleted_at IS NULL'
        );
        $stmt->execute(['id' => $id]);

        return $stmt->rowCount() === 1;
    }

    public function getStats(): array
    {
        $stmt = $this->pdo->query(
            "SELECT
                COUNT(*) AS total,
                COALESCE(SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END), 0) AS available,
                COALESCE(SUM(CASE WHEN status = 'maintenance' THEN 1 ELSE 0 END), 0) AS maintenance,
                COALESCE(SUM(CASE WHEN status = 'out_of_service' THEN 1 ELSE 0 END), 0) AS out_of_service,
                COALESCE(SUM(CASE WHEN status = 'retired' THEN 1 ELSE 0 END), 0) AS retired
             FROM devices
             WHERE deleted_at IS NULL"
        );
        $row = $stmt->fetch() ?: [];

        return [
            'total' => (int) ($row['total'] ?? 0),
            'available' => (int) ($row['available'] ?? 0),
            'maintenance' => (int) ($row['maintenance'] ?? 0),
            'out_of_service' => (int) ($row['out_of_service'] ?? 0),
            'retired' => (int) ($row['retired'] ?? 0),
        ];
    }

    public function getAttentionDevices(int $limit = self::DEFAULT_ATTENTION_LIMIT): array
    {
        $stmt = $this->pdo->prepare(
            "SELECT id, asset_tag, name, category, location, manufacturer, model, serial_number, status, created_at, updated_at
             FROM devices
             WHERE deleted_at IS NULL
               AND status IN ('out_of_service', 'maintenance')
             ORDER BY FIELD(status, 'out_of_service', 'maintenance'), updated_at DESC
             LIMIT :limit"
        );
        $stmt->bindValue(':limit', max(1, $limit), PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll();
    }

    private function assertValidDeviceFields(
        string $name,
        string $category,
        string $location,
        string $status,
        string $serialNumber,
        ?int $excludeId = null
    ): void {
        if ($name === '' || mb_strlen($name) > self::MAX_NAME_LENGTH) {
            throw new InvalidArgumentException('اسم الجهاز مطلوب ويجب ألا يتجاوز 150 حرفاً.');
        }
        if ($category === '' || mb_strlen($category) > self::MAX_CATEGORY_LENGTH) {
            throw new InvalidArgumentException('التصنيف مطلوب ويجب ألا يتجاوز 100 حرف.');
        }
        if ($location === '' || mb_strlen($location) > self::MAX_LOCATION_LENGTH) {
            throw new InvalidArgumentException('الموقع / المختبر مطلوب ويجب ألا يتجاوز 150 حرفاً.');
        }
        if (!in_array($status, self::ALLOWED_STATUSES, true)) {
            throw new InvalidArgumentException('حالة الجهاز يجب أن تكون available أو maintenance أو out_of_service أو retired.');
        }
        if ($serialNumber !== '' && $this->serialNumberExists($serialNumber, $excludeId)) {
            throw new InvalidArgumentException('الرقم التسلسلي مسجل مسبقاً لجهاز آخر.');
        }
    }

    private function assertValidAssetTag(string $assetTag, ?int $excludeId = null): void
    {
        if ($assetTag === '' || mb_strlen($assetTag) > self::MAX_ASSET_TAG_LENGTH) {
            throw new InvalidArgumentException('رمز الأصل (Asset Tag) مطلوب ويجب ألا يتجاوز 64 حرفاً.');
        }
        if ($this->assetTagExists($assetTag, $excludeId)) {
            throw new InvalidArgumentException('رمز الأصل (Asset Tag) مستخدم بالفعل.');
        }
    }

    private function assetTagExists(string $assetTag, ?int $excludeId = null): bool
    {
        if ($excludeId !== null) {
            $stmt = $this->pdo->prepare('SELECT 1 FROM devices WHERE asset_tag = :tag AND id <> :id LIMIT 1');
            $stmt->execute(['tag' => $assetTag, 'id' => $excludeId]);
        } else {
            $stmt = $this->pdo->prepare('SELECT 1 FROM devices WHERE asset_tag = :tag LIMIT 1');
            $stmt->execute(['tag' => $assetTag]);
        }
        return $stmt->fetchColumn() !== false;
    }

    private function serialNumberExists(string $serialNumber, ?int $excludeId = null): bool
    {
        if ($excludeId !== null) {
            $stmt = $this->pdo->prepare(
                'SELECT 1 FROM devices WHERE serial_number = :sn AND deleted_at IS NULL AND id <> :id LIMIT 1'
            );
            $stmt->execute(['sn' => $serialNumber, 'id' => $excludeId]);
        } else {
            $stmt = $this->pdo->prepare(
                'SELECT 1 FROM devices WHERE serial_number = :sn AND deleted_at IS NULL LIMIT 1'
            );
            $stmt->execute(['sn' => $serialNumber]);
        }
        return $stmt->fetchColumn() !== false;
    }

    private function generateUniqueAssetTag(): string
    {
        $stmt = $this->pdo->query('SELECT COALESCE(MAX(id), 0) + 1 FROM devices');
        $seq = (int) $stmt->fetchColumn();
        do {
            $candidate = sprintf('%s%03d', self::ASSET_TAG_PREFIX, $seq);
            $seq++;
        } while ($this->assetTagExists($candidate));

        return $candidate;
    }
}
