# Refactoring Log — Lab 06 (Clean Code & Refactoring)

All refactorings below were applied strictly as **behaviour-preserving** improvements across `/backend` and `/frontend`, keeping all database tables (`users`, `devices`, `tickets`), API endpoints, HTTP status codes, and UI interactions unchanged.

---

## 1. Extract Constants in `Validator` (`backend/helpers/Validator.php`)

- **Code Smell:** Magic numbers (`254`, `8`) embedded inside email and password validation methods.
- **Refactoring Technique:** **Extract Constant** (`MAX_EMAIL_LENGTH`, `MIN_PASSWORD_LENGTH`).

### Before
```php
public static function isValidEmail(string $email): bool
{
    return filter_var($email, FILTER_VALIDATE_EMAIL) !== false && mb_strlen($email) <= 254;
}

public static function isStrongEnoughPassword(string $password): bool
{
    return mb_strlen($password) >= 8;
}
```

### After
```php
public const MAX_EMAIL_LENGTH = 254;
public const MIN_PASSWORD_LENGTH = 8;

public static function isValidEmail(string $email): bool
{
    return filter_var($email, FILTER_VALIDATE_EMAIL) !== false && mb_strlen($email) <= self::MAX_EMAIL_LENGTH;
}

public static function isStrongEnoughPassword(string $password): bool
{
    return mb_strlen($password) >= self::MIN_PASSWORD_LENGTH;
}
```

- **Preserved Behaviour:** Identical validation rules (`<= 254` chars matching `users.email VARCHAR(254)` and `>= 8` chars for passwords).

---

## 2. Extract Constants & Validation Helpers in `User` (`backend/classes/User.php`)

- **Code Smell:**
  - Duplicated validation logic (`full_name` length, `email` format/uniqueness, `role` allow-list) between `create()` and `update()`.
  - Duplicated "last active admin" SQL query between `update()` and `delete()`.
  - Duplicated `is_active` / `status` parsing and magic literals (`2`, `150`, `1`, `0`, `404`, `'admin'`, `'student'`).
- **Refactoring Techniques:** **Extract Constant** + **Extract Method** (`parseIsActive`, `assertValidUserFields`, `assertAnotherActiveAdminExists`).

### Before
```php
// In User::update() and User::delete() (duplicated):
if ((string) $existing['role'] === 'admin' && ($role !== 'admin' || $isActive !== 1)) {
    $stmt = $this->pdo->prepare(
        "SELECT COUNT(*) FROM users WHERE role = 'admin' AND is_active = 1 AND id <> :id"
    );
    $stmt->execute(['id' => $id]);
    if ((int) $stmt->fetchColumn() === 0) {
        throw new InvalidArgumentException('لا يمكن تعطيل أو تغيير دور آخر مدير نظام نشط.');
    }
}
```

### After
```php
if ((string) $existing['role'] === self::ROLE_ADMIN && ($role !== self::ROLE_ADMIN || $isActive !== self::ACTIVE_FLAG)) {
    $this->assertAnotherActiveAdminExists($id, 'لا يمكن تعطيل أو تغيير دور آخر مدير نظام نشط.');
}
```

- **Preserved Behaviour:** Exact same validation checks, duplicate-email detection, last-active-admin protection, and Arabic error messages/HTTP codes.

---

## 3. Extract Shared Base Query, Constants & Validation in `Device` (`backend/classes/Device.php`)

- **Code Smell:**
  - Duplicated multi-column `SELECT ... (SELECT COUNT(*) FROM tickets ...) AS open_tickets_count` SQL projection in both `listAll()` and `findById()`.
  - Duplicated device field and `asset_tag` validation between `create()` and `update()`.
  - Magic limits/lengths (`150`, `100`, `64`, `'LAB-DEV-'`, `5`, `404`).
- **Refactoring Techniques:** **Extract Constant** (`BASE_SELECT_SQL`, `MAX_*_LENGTH`, `ASSET_TAG_PREFIX`, `DEFAULT_ATTENTION_LIMIT`) + **Extract Method** (`assertValidDeviceFields`, `assertValidAssetTag`).

### Before
```php
public function findById(int $id): ?array
{
    $stmt = $this->pdo->prepare(
        "SELECT d.id, d.asset_tag, ..., (SELECT COUNT(*) FROM tickets AS t ...) AS open_tickets_count
         FROM devices AS d
         WHERE d.id = :id AND d.deleted_at IS NULL LIMIT 1"
    );
    $stmt->execute(['id' => $id]);
    $row = $stmt->fetch();
    return $row !== false ? $row : null;
}
```

### After
```php
public function findById(int $id): ?array
{
    $stmt = $this->pdo->prepare(self::BASE_SELECT_SQL . ' AND d.id = :id LIMIT 1');
    $stmt->execute(['id' => $id]);
    $row = $stmt->fetch();
    return $row !== false ? $row : null;
}
```

- **Preserved Behaviour:** Identical columns returned, identical soft-delete filtering (`d.deleted_at IS NULL`), and identical uniqueness checks for `asset_tag` and `serial_number`.

---

## 4. Extract Joined Query, Constants & Transaction Helpers in `Ticket` (`backend/classes/Ticket.php`)

- **Code Smell:**
  - Duplicated 4-table `SELECT ... INNER JOIN users ... INNER JOIN devices ... LEFT JOIN users` projection across `getAll()`, `listAll()`, `findById()`, and `getRecent()`.
  - Duplicated technician eligibility SQL check between `createFromPayload()` and `updateFromPayload()`.
  - Long `createFromPayload()` and `updateFromPayload()` methods mixing validation, transaction management, and device status synchronization.
  - Magic values (`10000`, `5`, `404`, `'Pending'`, `'In Progress'`, `'Resolved'`, `'Closed'`).
- **Refactoring Techniques:** **Extract Constant** (`BASE_JOIN_SELECT_SQL`, `MAX_DESCRIPTION_LENGTH`, `STATUS_*`) + **Extract Method** (`assertValidDescription`, `assertActiveRequesterExists`, `assertEligibleDeviceExists`, `assertValidAssignee`, `syncDeviceStatusAfterTicketUpdate`).

### Before
```php
if ($technicianId !== null) {
    $techStmt = $this->pdo->prepare(
        "SELECT id FROM users WHERE id = :id AND is_active = 1 AND role IN ('technician', 'admin') LIMIT 1"
    );
    $techStmt->execute(['id' => $technicianId]);
    if ($techStmt->fetchColumn() === false) {
        throw new InvalidArgumentException('الفني المحدد غير صالح أو غير نشط.');
    }
}
```

### After
```php
$this->assertValidAssignee($technicianId);
```

- **Preserved Behaviour:** Identical PDO transaction boundaries (`beginTransaction` / `commit` / `rollBack`), identical ticket creation/update semantics, and identical device status transitions (`available` ↔ `maintenance`).

---

## 5. Extract Shared List Fetcher & Ticket Number Constants (`frontend/assets/js/apiClient.js`)

- **Code Smell:**
  - Duplicated live HTTP list-fetching and array normalization logic across `devices.list()`, `tickets.list()`, and `users.list()`.
  - Magic formatting constants (`'TKT-'`, `4`) inside `normalizers.ticket`.
- **Refactoring Techniques:** **Extract Constant** (`TICKET_NUMBER_PREFIX`, `TICKET_NUMBER_PAD`) + **Extract Function** (`fetchNormalizedList`).

### Before
```js
async list(filters = {}) {
    if (!APP_CONFIG.USE_MOCK) {
        const data = await httpRequest(APP_CONFIG.ENDPOINTS.DEVICES, { query: filters });
        const list = Array.isArray(data) ? data : (data.items || []);
        return list.map(normalizers.device);
    }
    ...
}
```

### After
```js
async list(filters = {}) {
    if (!APP_CONFIG.USE_MOCK) {
        return fetchNormalizedList(APP_CONFIG.ENDPOINTS.DEVICES, filters, normalizers.device);
    }
    ...
}
```

- **Preserved Behaviour:** Identical query string serialization, error handling, and normalized entity shapes returned to all views.

---

## 6. Extract Shared Debounced Search Helper (`frontend/assets/js/ui.js` & `views/*.js`)

- **Code Smell:** Duplicated `setTimeout` / `clearTimeout` search input debounce block with magic delay `180` across `devicesView.js`, `ticketsView.js`, and `usersView.js`.
- **Refactoring Techniques:** **Extract Constant** (`SEARCH_DEBOUNCE_MS = 180`, `DEFAULT_FILTER_VALUE = 'all'`) + **Extract Function** (`bindDebouncedInput`).

### Before
```js
let searchTimer = null;
container.querySelector('#device-search-input')?.addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
        viewState.search = e.target.value;
        loadAndRenderTable();
    }, 180);
});
```

### After
```js
bindDebouncedInput(container.querySelector('#device-search-input'), (value) => {
    viewState.search = value;
    loadAndRenderTable();
});
```

- **Preserved Behaviour:** Identical 180 ms debounce timing and table refresh behavior on user typing.
