# Contributing Guide — Lab Equipment & Maintenance Management System

This repository is organized into three separated layers under `C:\laragon\www\My.project`:
- `database/` — MySQL schema (`database.sql`) and PDO connection factory (`db.php` with `Database::connect()`).
- `backend/` — PHP 8 API endpoints (`backend/api/*.php`), domain/data-mapper classes (`backend/classes/*.php`), helpers (`backend/helpers/*.php`), and wiring (`backend/bootstrap.php`).
- `frontend/` — Vanilla ES6+ SPA (`index.html`, `assets/css/styles.css`, `assets/js/*.js`, `assets/js/views/*.js`).

---

## 1. Naming Conventions

### Files & Directories
- **PHP Classes:** `PascalCase.php` matching the single class name inside the file (e.g., `backend/classes/Ticket.php`, `backend/helpers/Response.php`).
- **PHP Endpoints & Wiring:** `lowercase.php` (e.g., `backend/api/tickets.php`, `backend/bootstrap.php`).
- **JavaScript Modules & Views:** `camelCase.js` (e.g., `apiClient.js`, `dashboardView.js`, `ticketsView.js`).
- **Documentation & Diagrams:** `kebab-case.md` / `kebab-case.puml` (e.g., `docs/refactoring-log.md`, `docs/diagrams/seq-submit-ticket.puml`), with ADR files numbered `ADR-NNN-short-title.md`.

### Code Identifiers (PHP & JavaScript)
- **Classes:** `PascalCase` (PHP: `User`, `Device`, `Ticket`, `Validator`, `Response`).
- **Constants:** `UPPER_SNAKE_CASE` (PHP: `ALLOWED_ROLES`, `MAX_DESCRIPTION_LENGTH`; JS: `APP_CONFIG`, `SEARCH_DEBOUNCE_MS`, `TICKET_STATUSES`).
- **Functions, Methods, & Variables:** `camelCase` (PHP: `listAll()`, `assertValidAssignee()`; JS: `loadAndRenderTable()`, `bindDebouncedInput()`).
- **DOM IDs & CSS Classes:** `kebab-case` (e.g., `#ticket-search-input`, `.data-table`, `.badge-success`).

### Database & API Contracts
- **Tables & Columns:** `snake_case` matching `database/database.sql` (`users`, `devices`, `tickets`; e.g., `full_name`, `password_hash`, `asset_tag`, `student_id`, `assigned_technician_id`, `issue_description`, `deleted_at`, `resolved_at`).
- **JSON Envelope:** All `backend/api/*.php` endpoints return `{ success, message, data }` on success or `{ success: false, message, errors }` on failure via `Response::success()` / `Response::error()`.
- **DB Connection Rule:** Always acquire PDO through `Database::connect()` (`database/db.php`) via `getDatabaseConnection()` in `backend/bootstrap.php`, and always use prepared statements with `ATTR_EMULATE_PREPARES => false`.

---

## 2. Branch Naming Conventions

Use short, lowercase, hyphen-separated branch names prefixed by work type:

- `feat/<short-topic>` — New feature or endpoint (e.g., `feat/ticket-assignment-filter`)
- `fix/<short-topic>` — Bug fix (e.g., `fix/device-soft-delete-count`)
- `refactor/<short-topic>` — Behaviour-preserving code cleanup only (e.g., `refactor/extract-ticket-validators`)
- `docs/<short-topic>` — UML diagrams, ADRs, or documentation updates (e.g., `docs/lab06-clean-code`)
- `chore/<short-topic>` — Tooling, linters, hooks, or configuration (e.g., `chore/add-precommit-lint`)

---

## 3. Commit Message Format

Follow **Conventional Commits**:

```text
<type>(<scope>): <imperative summary in lowercase>
```

Allowed `<type>` values: `feat`, `fix`, `refactor`, `docs`, `style`, `test`, `chore`.  
Recommended `<scope>` values: `database`, `backend`, `frontend`, `api`, `docs`, `tooling`.

Examples:
- `refactor(backend): extract shared validation helpers in User and Device`
- `refactor(frontend): reuse bindDebouncedInput across list views`
- `fix(api): handle missing device id on DELETE request`
- `docs(adr): add architecture style and tech stack decisions`

**Golden Rule:** Never combine a `refactor` with a `feat` or schema change in the same commit or Pull Request.

---

## 4. Pull Request (PR) Review Checklist

Before opening or approving a PR, verify every item below:

- [ ] **Scope Separation:** Refactoring PRs contain **zero** new features, UI redesigns, or database schema changes; feature PRs do not mix unrelated cleanups.
- [ ] **Database & Contract Safety:** Table names (`users`, `devices`, `tickets`), enum values, and JSON response shapes remain intact unless explicitly planned.
- [ ] **Security & PDO Hygiene:** All SQL queries use PDO prepared statements with unique named parameters (`ATTR_EMULATE_PREPARES => false`); passwords are never returned and always hashed with `password_hash()`; user-supplied HTML strings pass through `escapeHtml()`.
- [ ] **No Duplicated Logic or Magic Values:** Repeated validation, query projections, or UI debounce timers are extracted into helpers/constants.
- [ ] **Paths & Laragon Verification:** Relative paths (`../database/db.php`, `../bootstrap.php`, `../backend/api`) work on `http://localhost/My.project/` with no 404 or PHP `failed to open stream` errors.
- [ ] **Lint & Formatting:** Modified PHP and JS files pass syntax/lint checks (`php -l`, ESLint/Prettier or PHP-CS-Fixer if configured) before merging.
