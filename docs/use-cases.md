# Use Case Specifications — Lab Equipment & Maintenance Management System

## Use Case Catalog

| Use Case ID | Name | Primary Actor(s) | Implemented Backend / Frontend Entry |
| --- | --- | --- | --- |
| **UC-01** | Submit Maintenance Ticket | Student (or active requester) | `backend/api/tickets.php` (`POST`), `Ticket::createFromPayload()`, `ticketsView.js` |
| **UC-02** | View & Filter Lab Devices | Lab Member (Student, Technician, Administrator) | `backend/api/devices.php` (`GET`), `Device::listAll()`, `devicesView.js` |
| **UC-03** | View & Filter Maintenance Tickets | Lab Member (Student, Technician, Administrator) | `backend/api/tickets.php` (`GET`), `Ticket::listAll()`, `ticketsView.js` |
| **UC-04** | Update Ticket Status & Assign Technician | Technician, Administrator | `backend/api/tickets.php` (`PUT`/`PATCH`), `Ticket::updateFromPayload()`, `ticketsView.js` |
| **UC-05** | View Lab Dashboard Summary | Lab Member (Student, Technician, Administrator) | `backend/api/dashboard.php` (`GET`), `dashboardView.js` |
| **UC-06** | Manage Lab Devices (Create, Update, Soft-Delete) | Administrator | `backend/api/devices.php` (`POST`/`PUT`/`DELETE`), `Device`, `devicesView.js` |
| **UC-07** | Manage Users & Roles | Administrator | `backend/api/users.php` (`GET`/`POST`/`PUT`/`DELETE`), `User`, `usersView.js` |
| **UC-08** | Authenticate Session | Lab Member (Student, Technician, Administrator) | `backend/api/auth.php` (`POST`/`GET`), `User::findAuthByEmail()` |

---

## Fully-Dressed Use Case Specification: UC-01 — Submit Maintenance Ticket

| Field | Specification |
| --- | --- |
| **Use Case ID** | `UC-01` |
| **Use Case Name** | Submit Maintenance Ticket |
| **Primary Actor** | Student (active lab member submitting the maintenance report via `tickets.student_id`) |
| **Supporting Actors** | Technician (optional assignee via `assigned_technician_id`), Administrator, MySQL Database (`lab_equipment_management`) |
| **Goal / Description** | Allows a lab member to report a malfunction or maintenance need for an eligible laboratory device so that a maintenance ticket is persisted in `tickets` with initial status `Pending` and tracked until resolution. |
| **Trigger** | A lab member notices a fault or maintenance requirement on a piece of equipment and initiates a new maintenance ticket submission. |

### Preconditions
1. The MySQL database `lab_equipment_management` is reachable via `Database::connect()` (`database/db.php`).
2. At least one active user (`users.is_active = 1`) exists to act as the requester (`student_id`).
3. At least one eligible device exists in `devices` with `deleted_at IS NULL` and `status <> 'retired'`.

### Postconditions
- **Success Guarantee:**
  1. A new record is committed in `tickets` with `student_id`, `device_id`, optional `assigned_technician_id`, `issue_description`, `status = 'Pending'`, and `created_at` / `updated_at` timestamps.
  2. If requested (`set_device_status` is `'maintenance'` or `'out_of_service'`), the target record in `devices` is atomically updated to that status within the same database transaction.
  3. The newly created ticket (enriched with `student_name`, `device_name`, `asset_tag`, and `technician_name`) is returned to the caller.
- **Minimal Guarantee (On Failure):**
  1. Any active PDO transaction is rolled back (`$this->pdo->rollBack()`), leaving both `tickets` and `devices` unchanged.
  2. A structured JSON error response (`{ success: false, message, errors }`) with an appropriate HTTP status code (`422` or `500`) is returned.

### Main Success Scenario
1. The user requests the active devices and users lists so only eligible devices (`deleted_at IS NULL` and `status <> 'retired'`) and active users (`is_active = 1`) are available for selection.
2. The user provides the target `device_id`, the requester `student_id`, and a detailed `issue_description`.
3. Optionally, the user chooses an active technician (`assigned_technician_id`) and/or a target device status (`set_device_status`: `maintenance` or `out_of_service`).
4. The system submits the payload (`POST ../backend/api/tickets.php`) and `Validator` sanitizes text inputs and validates positive integer IDs.
5. The backend (`Ticket::createFromPayload`) begins a PDO transaction and verifies:
   - `student_id` matches an existing user in `users` with `is_active = 1`.
   - `device_id` matches an existing device in `devices` with `deleted_at IS NULL` and `status <> 'retired'`.
   - If `assigned_technician_id` is supplied, it matches an active user whose `role` is `'technician'` or `'admin'`.
6. The system inserts the ticket into `tickets` using a prepared statement with initial `status = 'Pending'`.
7. If `set_device_status` is `'maintenance'` or `'out_of_service'`, the system updates `devices.status` for `device_id`.
8. The system commits the transaction, fetches the joined ticket summary via `Ticket::findById()`, and returns HTTP `201 Created` with the created ticket data.
9. The frontend refreshes the tickets table and displays a confirmation notification.

### Alternative Flows
- **3a. Technician Not Assigned at Creation:**
  - If `assigned_technician_id` is omitted or `null`, the system stores `NULL` in `tickets.assigned_technician_id` and returns `technician_name = 'غير معين'` so an administrator or technician can claim/assign it later (`UC-04`).
- **3b. Keep Current Device Status:**
  - If `set_device_status` is empty, step 7 is skipped and `devices.status` remains unchanged.
- **3c. Direct Student-Only Domain Creation (`Ticket::create`):**
  - When invoked via the strict domain method `Ticket::create(int $studentId, int $deviceId, string $issueDescription)`, the SQL `INSERT ... SELECT` additionally enforces `users.role = 'student'` and creates the ticket without modifying `devices.status`.

### Exception / Error Flows
- **E1. Missing or Non-Positive IDs or Empty Description:**
  - At step 4 or 5, if `device_id`, `student_id`, or `issue_description` is missing/empty, the system rejects the request with HTTP `422` and a validation message without opening/committing a database write.
- **E2. Issue Description Exceeds Maximum Length:**
  - If `mb_strlen($issueDescription) > 10000`, `Ticket` throws an `InvalidArgumentException` and returns HTTP `422`.
- **E3. Inactive or Non-Existent Requester:**
  - At step 5, if `users` has no row for `student_id` with `is_active = 1`, the system rolls back the transaction and returns HTTP `422` (`المستخدم المحدد غير موجود أو معطل`).
- **E4. Deleted, Retired, or Non-Existent Device:**
  - At step 5, if `devices` has no row for `device_id` with `deleted_at IS NULL` and `status <> 'retired'`, the system rolls back the transaction and returns HTTP `422` (`الجهاز المحدد غير موجود أو خارج الخدمة`).
- **E5. Invalid or Inactive Technician Selection:**
  - At step 5, if `assigned_technician_id` does not belong to an active `technician` or `admin`, the system rolls back the transaction and returns HTTP `422`.
- **E6. Database Connection or Transaction Error:**
  - If `Database::connect()` fails or a PDO exception occurs during execution, the transaction is rolled back, the error is logged via `error_log()`, and HTTP `500` is returned with `{ success: false }`.
