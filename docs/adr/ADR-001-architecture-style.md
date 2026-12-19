# ADR-001: Modular Layered Monolith Architecture with REST-Style JSON API

- **Status:** Accepted
- **Date:** 2026-12-17
- **Project:** Lab Equipment & Maintenance Management System (`C:\laragon\www\My.project`)

## Context

The Lab Equipment & Maintenance Management System manages laboratory users (`users`), equipment inventory (`devices`), and maintenance requests (`tickets`) on a local Laragon server (`http://localhost/My.project/`). The project is maintained by a small team whose members need clear separation of responsibilities so each person can study, test, and modify their area independently (Database, Backend, Frontend) without breaking relative paths or mixing SQL queries directly into HTML templates.

At the same time, the deployment environment is a single Apache + PHP + MySQL host without container orchestration, reverse-proxy service meshes, or build pipelines.

## Decision

We adopt a **3-Layer Modular Monolith** organized into three top-level folders with strictly **downward dependencies**:

1. **Presentation Layer (`frontend/`):**
   - A client-side Single-Page Application (`index.html`, `assets/css/styles.css`, `assets/js/app.js`, `assets/js/views/*.js`) communicating exclusively through a unified service facade (`frontend/assets/js/apiClient.js` configured by `config.js`).
   - All HTTP requests target `../backend/api/*.php` using JSON payloads.
2. **Application & Domain Layer (`backend/`):**
   - Thin HTTP endpoint scripts (`backend/api/dashboard.php`, `devices.php`, `tickets.php`, `users.php`, `auth.php`) handle HTTP method dispatch and delegate business rules and persistence to cohesive domain/data-mapper classes (`backend/classes/User.php`, `Device.php`, `Ticket.php`).
   - Shared wiring (`backend/bootstrap.php`), unified JSON formatting (`backend/helpers/Response.php`), and input sanitization/validation (`backend/helpers/Validator.php`) eliminate duplicated boilerplate.
3. **Data Access & Persistence Layer (`database/`):**
   - Centralized PDO connection factory (`database/db.php` exposing `Database::connect(): PDO`) and authoritative relational schema (`database/database.sql` for `lab_equipment_management`).
4. **Root Entry Point (`index.php`):**
   - Redirects `http://localhost/My.project/` directly to `frontend/index.html`.

## Alternatives Considered

1. **Server-Rendered Monolithic PHP Pages (Mixed HTML + PDO in each file):**
   - *Rejected:* Tightly couples UI markup to SQL queries, duplicates connection/validation logic across pages, and makes it difficult for frontend and backend team members to work independently.
2. **Microservices (Separate Auth, Device, and Ticket Services):**
   - *Rejected:* Introduces unnecessary operational overhead (multiple processes/ports, distributed transactions across `tickets` and `devices`, network serialization latency) for a cohesive lab management domain backed by a single MySQL schema with foreign-key constraints.
3. **Full-Stack PHP MVC Framework (e.g., Laravel / Symfony):**
   - *Rejected:* Requires Composer dependency management, routing/build configuration, and a steeper learning curve than needed for a lightweight academic/lab system with 3 core tables and 5 API endpoints.

## Consequences

### Positive (+)
- **Clear Team Ownership:** Each developer can work cleanly inside `database/`, `backend/`, or `frontend/` with explicit JSON contracts between layers.
- **Transactional Integrity:** Operations spanning `tickets` and `devices` (such as creating a ticket while flagging a device as `maintenance`, or restoring `available` status on ticket resolution) execute atomically inside a single PDO transaction.
- **Zero-Friction Deployment:** Works out-of-the-box on Laragon Apache/PHP without extra daemons or build steps.
- **Replaceable Frontend/API Contract:** `apiClient.js` normalizers decouple UI views from raw SQL column tweaks and even support an optional `LocalFallbackStore` (`USE_MOCK: true`) for offline UI prototyping.

### Negative (-)
- **Shared Deployment Unit:** Frontend assets and backend PHP files live in the same workspace (`My.project`), requiring coordinated schema changes when `database.sql` evolves.
- **Manual Endpoint Dispatch:** Without a framework router, each resource (`devices.php`, `tickets.php`, `users.php`, `dashboard.php`, `auth.php`) maintains its own HTTP method switch and calls `bootstrap.php`.
- **Single-Host Scaling Bound:** Suitable for lab/department traffic on a single MySQL instance; horizontal scaling later would require externalizing session storage (`auth.php`) and adding a reverse proxy/load balancer.
