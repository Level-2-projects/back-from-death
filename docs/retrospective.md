# Lab Equipment & Maintenance Management System Retrospective

## What Went Well

- The project has a clear separation between the browser UI, PHP JSON endpoints, PDO-backed application classes, and MySQL schema.
- Ticket transition rules and device/requester eligibility are isolated in backend services, with unit tests documenting equivalence partitions and boundary cases.
- The ticket workflow uses role-specific strategies selected through a factory, while lifecycle observers keep audit side effects separate from persistence logic.
- SQLite in-memory integration tests exercise real device and ticket persistence without requiring a developer's Laragon database.
- The CI workflow brings PHP lint, PHPUnit, and Semgrep checks together, and Dependabot is configured to propose Composer and GitHub Actions updates.

## What Could Be Improved

- The PHP database connection currently uses local Laragon defaults directly in `database/db.php`; production deployment should read connection settings from environment variables.
- PHPUnit tests and GitHub Actions need a fresh run against the final release commit before the demo. Documentation and syntax lint alone do not prove the current test totals or CI status.
- Integration tests use SQLite and a deliberately small test schema. They validate repository behavior, but do not replace a final smoke test against the actual MySQL schema and Laragon endpoints.
- Semgrep findings, Dependabot alerts, and any accepted-risk decisions need to be populated after the repository's first real GitHub run.
- The README badge still has placeholder owner and repository values until the GitHub remote is known.

## Action Items for Future Projects

1. Define environment-based database configuration and a deployment secret plan before connecting a project to production data.
2. Run unit and integration suites locally before opening a pull request; retain the command output or CI link for the release record.
3. Add endpoint-level smoke tests and, where practical, a MySQL-backed integration job in addition to SQLite tests.
4. Triage Semgrep and Dependabot findings on a regular schedule, recording the evidence and owner for accepted risks.
5. Keep demo metrics current: record test/assertion counts from the final run and coverage only when a coverage driver and command were actually used.
6. Assign team modules early, review cross-module API and schema changes together, and collect commit references and demo talking points before the oral presentation.

## Individual Contribution Statement (Template)

Complete one row per team member. Add exact commit hashes or links from the repository history; do not estimate or invent contributions.

| Team member | Exact commits (hashes or links) | Modules owned / work completed | Key takeaway and oral demo point |
| --- | --- | --- | --- |
| Member 1: ____________________ | ____________________ | ____________________ | ____________________ |
| Member 2: ____________________ | ____________________ | ____________________ | ____________________ |
| Member 3: ____________________ | ____________________ | ____________________ | ____________________ |

### Per-member statement

Duplicate and complete this statement for each of the three members:

> I, **[name]**, contributed commits **[hashes or links]** and owned **[modules or tasks]**. My key takeaway is **[lesson learned]**. During the oral demo, I will explain **[feature, design decision, test, or CI result]** and show **[relevant file or live flow]**.
