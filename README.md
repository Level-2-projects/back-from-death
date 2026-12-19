![CI](https://github.com/%3COWNER%3E/%3CREPO%3E/actions/workflows/ci.yml/badge.svg)

# Lab Equipment & Maintenance Management System

**Release preparation: v1.0**

A Laragon PHP/MySQL web app for laboratory account and equipment management, authentication, maintenance ticket handling, and dashboard summaries. The frontend communicates with PHP JSON endpoints and the backend persists application data in MySQL.

Replace `%3COWNER%3E` and `%3CREPO%3E` in the badge URL with the GitHub owner and repository name when the remote repository is known.

## Architecture

- **Frontend (`frontend/`)**: HTML, CSS, and JavaScript views for dashboard, devices, tickets, and users. `frontend/assets/js/config.js` points the client at `../backend/api`.
- **API and application code (`backend/`)**: JSON endpoints in `backend/api/`, request validation and response helpers, and PDO-backed `User`, `Device`, and `Ticket` classes.
- **Persistence (`database/`)**: `database/database.sql` defines the `users`, `devices`, and `tickets` tables; `database/db.php` supplies the MySQL PDO connection.
- **Ticket design (`backend/services/`)**: status and eligibility policies, role-specific transition strategies selected by a factory, and ticket lifecycle events handled by observers.
- **Automated checks (`tests/`, `.github/workflows/ci.yml`)**: PHPUnit unit and SQLite in-memory integration suites, PHP lint, and Semgrep SAST in GitHub Actions.

## Quick local setup (Laragon)

1. Start Apache and MySQL in Laragon. Use PHP 8.3 with `mbstring`, `pdo_mysql`, and `pdo_sqlite` enabled.
2. Place the repository at `C:\laragon\www\My.project` or adjust the URL below to match its folder.
3. Import `database/database.sql` through phpMyAdmin or the MySQL client. The script creates and selects `lab_equipment_management` and its tables. To add demonstration equipment, optionally import `database/sample-devices.sql`; it skips sample asset tags already present.
4. From the project root, install dependencies:

   ```sh
   composer install --no-interaction --prefer-dist
   ```

5. Open [http://localhost/My.project/](http://localhost/My.project/) in a browser. This project uses the local Laragon database defaults in `database/db.php`; do not reuse those development defaults for production credentials.

For an existing database, import `database/migrations/2026-12-19-users-password-hash.sql` after selecting/creating `lab_equipment_management`. The migration preserves user rows and makes `password_hash` nullable for older inserts that omit a password.

## Authentication

Use **إنشاء حساب جديد** to register with a name, unique email, and password of at least eight characters. New self-registered accounts receive the existing `student` role and are signed in immediately. To verify the full flow, sign out using **تسجيل الخروج**, sign in with the same email and password, then sign out again. The app checks the current server session on load and returns to the authentication screen when the session ends.

## Run the test suites

Run these commands from the project root after Composer dependencies are installed. In Laragon Terminal, `php` should resolve to the Laragon PHP CLI.

```sh
php vendor/phpunit/phpunit/phpunit --configuration phpunit.xml --testsuite "Lab 07 Unit Tests"
php vendor/phpunit/phpunit/phpunit --configuration phpunit.xml --testsuite "Integration Tests"
```

The unit suite covers ticket transition and device/requester eligibility rules, including the documented equivalence partition and boundary value cases. The integration suite exercises the production `Device` and `Ticket` classes against an isolated SQLite in-memory database, so it does not require MySQL or alter `database/database.sql`.

## Device categories

The device form offers common equipment categories such as workstations, printers, network equipment, microscopes, oscilloscopes, and HVAC units. Categories remain stored as free text in the existing `devices.category` column; categories already present in the database continue to appear in the form and filter.

## v1.0 Demo Checklist

- [ ] **Live flow:** Start Laragon, open the app, sign in with a prepared demo account, create or inspect a device, submit a maintenance ticket, and demonstrate an allowed status update.
- [ ] **Architecture:** Explain the frontend-to-API-to-PDO/MySQL flow and show the ticket Strategy/Factory and Observer relationships in `docs/diagrams/domain-classes.puml`.
- [ ] **CI pipeline:** Show the passing Build, lint, and test and Semgrep SAST checks from the GitHub Actions run for the release commit.
- [ ] **Test metrics:** Run both PHPUnit suites and record the current test and assertion counts from the output. Report coverage only if a coverage driver is installed and the coverage command was run; do not reuse stale counts.
- [ ] **Release checks:** Replace the badge placeholders, review `docs/security.md` triage entries, and confirm the v1.0 tag points to the intended `main` commit.

## Project documentation

- [docs/test-design.md](docs/test-design.md) — unit test design and documented EP/BVA cases.
- [docs/patterns.md](docs/patterns.md) — ticket patterns and SOLID rationale.
- [docs/security.md](docs/security.md) — CI/CD stages, dependency scanning, and secret hygiene.
- [docs/ai-log.md](docs/ai-log.md) — AI assistance, acceptance, and verification record.
- [docs/retrospective.md](docs/retrospective.md) — project retrospective and three-person contribution template.
