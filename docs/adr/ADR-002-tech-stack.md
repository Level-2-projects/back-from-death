# ADR-002: Technology Stack Selection (PHP 8 + PDO, MySQL/HeidiSQL on Laragon, Vanilla ES Modules)

- **Status:** Accepted
- **Date:** 2026-12-17
- **Project:** Lab Equipment & Maintenance Management System (`C:\laragon\www\My.project`)

## Context

The system runs locally on Windows using **Laragon** (bundled Apache, PHP 8.x, MySQL 8.x/9.x, and **HeidiSQL** for database administration) and serves an Arabic RTL management interface (`نظام إدارة معدات المختبر والصيانة`). We need a technology stack that:
- Integrates natively with Laragon without requiring Node.js build toolchains (`npm`/`webpack`/`vite`) or external package managers (`composer`) to run.
- Guarantees strong SQL injection protection, strict typing, and reliable relational integrity across `users`, `devices`, and `tickets`.
- Remains approachable for all team members to read, debug, and maintain directly.

## Decision

We selected the following technology stack:

1. **Backend Runtime & Data Access — PHP 8 (`strict_types=1`) + Native PDO:**
   - All backend PHP files use `declare(strict_types=1);`, `final` classes, typed signatures, and `Database::connect(): PDO` configured in `database/db.php` with:
     - `PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION`
     - `PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC`
     - `PDO::ATTR_EMULATE_PREPARES => false`
     - `PDO::ATTR_STRINGIFY_FETCHES => false`
   - Passwords are hashed and verified using PHP's built-in `password_hash(..., PASSWORD_DEFAULT)` and `password_verify(...)`.
2. **Database & Administration — MySQL (`InnoDB`, `utf8mb4_unicode_ci`) + HeidiSQL:**
   - Schema `lab_equipment_management` (`database/database.sql`) uses `InnoDB` for ACID transactions and foreign keys (`fk_tickets_student`, `fk_tickets_device`, `fk_tickets_technician`), `ENUM` constraints for valid states/roles, soft deletion (`devices.deleted_at`), and `utf8mb4` for full Arabic text support.
   - Managed visually via Laragon's bundled **HeidiSQL** client.
3. **Local Web Server — Laragon (Apache + PHP + MySQL):**
   - Serves the project directly at `http://localhost/My.project/` with zero manual virtual-host configuration required.
4. **Frontend — Vanilla HTML5, CSS3, and ES6+ Modules (`type="module"`):**
   - Zero third-party JS/CSS runtime dependencies (`frontend/index.html`, `styles.css`, `app.js`, `ui.js`, `views/*.js`), using native `fetch()`, `FormData`, `URLSearchParams`, `Intl.DateTimeFormat('ar-EG')`, and custom HTML-escaping (`escapeHtml`) for XSS defense.

## Alternatives Considered

1. **React / Vue + Vite SPA with Node.js/Express Backend:**
   - *Rejected:* Adds a mandatory `npm install` / build pipeline and requires running a separate Node.js server alongside Laragon, complicating local setup on Windows machines where PHP/Apache/MySQL are already preconfigured.
2. **Python (Django or Flask) + PostgreSQL:**
   - *Rejected:* Not natively integrated into Laragon's out-of-the-box Apache/PHP/MySQL/HeidiSQL workflow, requiring separate virtual environments, WSGI/ASGI setup, and a different database server.
3. **Legacy Procedural PHP (`mysqli`) + jQuery + Bootstrap:**
   - *Rejected:* `mysqli` is more verbose for named parameter binding and transactions than PDO, while jQuery/Bootstrap add external bundle dependencies where modern CSS Grid/Flexbox and native ES modules already provide clean modularity and responsiveness.

## Consequences

### Positive (+)
- **Zero Build / Install Overhead:** Editing any `.php`, `.js`, or `.css` file takes effect immediately on browser refresh (`Ctrl+F5`) under Laragon.
- **Strong Security & Data Integrity:** Native PDO prepared statements (`ATTR_EMULATE_PREPARES => false`) prevent SQL injection; `InnoDB` foreign keys and `ENUM` columns enforce relational consistency; `password_hash` protects credentials; `escapeHtml()` mitigates XSS.
- **Full Arabic RTL & Native Type Fidelity:** `utf8mb4_unicode_ci` stores Arabic text cleanly, and `ATTR_STRINGIFY_FETCHES => false` preserves numeric IDs and counts in JSON responses.
- **Easy Inspection in HeidiSQL:** Team members can directly inspect `users`, `devices`, and `tickets`, run `database.sql`, and verify transactions visually.

### Negative (-)
- **No Compile-Time Type Checking on Frontend:** Vanilla ES modules lack TypeScript static checking, so API payload contracts between `api/*.php` and `apiClient.js` must be kept aligned through discipline and `normalizers`.
- **Requires HTTP Server for ES Modules:** Opening `frontend/index.html` via `file://` is blocked by browser CORS rules for `<script type="module">`, so the app must be accessed via Laragon (`http://localhost/My.project/`).
- **Manual UI State Management:** Complex future client-side interactions (e.g., nested multi-step forms or offline sync) would require more boilerplate in Vanilla JS than in a reactive component framework.
