# Lab 08 — Code Review Report

## Review purpose

Code review complements unit and integration tests by checking qualities that are difficult to prove with assertions alone. Reviewers can catch unclear responsibilities, unsafe assumptions, and risks that are not represented in the current test cases.

## What review catches

- **Edge cases:** missing, null, boundary, duplicate, or unexpected values; transaction and state-transition paths not represented in test data.
- **Readability and maintainability:** unclear names, duplicated rules, oversized methods, hidden coupling, and abstractions that make the next change harder.
- **Security and validation:** authorization gaps, trusting client-supplied IDs or roles, SQL injection risks, unsafe output handling, and validation that differs between API paths.
- **Error handling:** exceptions that expose internal details, swallowed failures, inconsistent HTTP responses, or side effects that can report failure after a database write succeeds.
- **Integration risks:** mismatched database assumptions, endpoint payload drift, incorrect event timing, and behavior that unit tests cannot observe across components.

## Planned and applied improvements

| Review item | Status | Action or evidence | Follow-up |
| --- | --- | --- | --- |
| Keep integration tests isolated from the developer's Laragon database | Applied | Tests create a fresh PDO SQLite in-memory schema for each test; `database/database.sql` is not imported or modified. | Confirm `pdo_sqlite` is enabled on the machine running PHPUnit. |
| Exercise actual persistence and service/repository collaboration | Applied | Integration cases use the production `Device` and `Ticket` classes for creation, lookup, transition, and eligibility rejection. | Add more scenarios when new ticket lifecycle rules are introduced. |
| Verify event side effects without coupling tests to the log sink | Applied | Recording observers capture event names and ticket data; unit coverage checks dispatch despite an observer failure. | Add an observer assertion for each newly published event. |
| Check authorization, validation, and query safety during review | Planned | Review API role checks, identifier validation, prepared statements, and error-to-response mapping. | Record findings and owner below. |

## Findings and disposition

| Finding | Severity | Planned/applied change | Owner | Status |
| --- | --- | --- | --- | --- |
| _Add review findings here_ | _Low / Medium / High_ | _Describe the change or reason for no change_ | _Name_ | _Open / Done / Accepted_ |

## Review tracking

- **Reviewer:** ____________________
- **Author:** ____________________
- **Review date:** ____________________
- **Time to first review:** ____________________ (from review request to first actionable feedback)
- **Revision rounds:** ____________________ (number of author updates requested after feedback)
- **Final outcome:** ____________________ (approved / approved with follow-up / changes requested)

## Lab 08 test commands

Run from the project root in Laragon Terminal or PowerShell:

```powershell
php vendor/phpunit/phpunit/phpunit --configuration phpunit.xml --testsuite "Lab 07 Unit Tests"
php vendor/phpunit/phpunit/phpunit --configuration phpunit.xml --testsuite "Integration Tests"
```

The integration suite uses PDO SQLite in memory and does not require a running MySQL server.
