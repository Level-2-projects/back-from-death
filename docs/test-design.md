# Lab 07 - Unit Testing and TDD Test Design

## Scope and Framework

- **Framework:** PHPUnit 11.5 for the PHP backend, because the domain and service logic are PHP 8 classes and Laravel-style framework services are not used.
- **Test location:** `tests/Unit/` contains policy tests; `tests/bootstrap.php` provides PHP dependencies.
- **Configuration:** `phpunit.xml` bootstraps tests and limits coverage analysis to `backend/services/`.
- **One-command run:** `composer test`
- **Coverage run:** install a PHPUnit coverage driver (PCOV or Xdebug), then run `composer test-coverage`.
- **Database isolation:** both rules are implemented as pure service-layer policies in `backend/services/`; tests use no PDO, MySQL, or Laragon HTTP endpoints.

## Business Rule 1 - Ticket status transition

The ticket lifecycle allows the transitions in `docs/diagrams/ticket-lifecycle.puml`: `Pending -> In Progress`, `Pending -> Resolved`, `Pending -> Closed` (admin only), `In Progress -> Resolved/Closed`, `Resolved -> Pending/Closed`, and `Closed -> Pending`. Unknown states, unchanged states, backward transitions outside the matrix, and technician closure attempts are invalid.

### Equivalence Partitioning

| Case ID | Partition | Inputs (current, next, role) | Expected | Test |
|---|---|---|---|---|
| EP-ST-01 | Valid normal transition | Pending, In Progress, admin | Allowed | `testTicketStatusEquivalencePartition` |
| EP-ST-02 | Valid direct repair transition | Pending, Resolved, technician | Allowed | `testTicketStatusEquivalencePartition` |
| EP-ST-03 | Technician-admin-only partition | Pending, Closed, technician | Rejected | `testTicketStatusEquivalencePartition` |
| EP-ST-04 | Valid in-progress transition | In Progress, Resolved, technician | Allowed | `testTicketStatusEquivalencePartition` |
| EP-ST-05 | Valid admin closure | In Progress, Closed, admin | Allowed | `testTicketStatusEquivalencePartition` |
| EP-ST-06 | Valid resolved-to-closed transition | Resolved, Closed, admin | Allowed | `testTicketStatusEquivalencePartition` |
| EP-ST-07 | Valid reopen transition | Resolved, Pending, admin | Allowed | `testTicketStatusEquivalencePartition` |
| EP-ST-08 | Valid closed-reopen transition | Closed, Pending, technician | Allowed | `testTicketStatusEquivalencePartition` |
| EP-ST-09 | Invalid backward transition | Resolved, In Progress, admin | Rejected | `testTicketStatusEquivalencePartition` |
| EP-ST-10 | Invalid current state partition | Unknown, Pending, admin | Rejected | `testTicketStatusEquivalencePartition` |
| EP-ST-11 | Invalid next state partition | Pending, Unknown, admin | Rejected | `testTicketStatusEquivalencePartition` |
| EP-ST-12 | Invalid actor role partition | Pending, In Progress, student | Rejected | `testUnknownActorRoleIsRejected` |

### Boundary Value Analysis

| Case ID | Boundary | Inputs (current, next, role) | Expected | Test |
|---|---|---|---|---|
| BVA-ST-01 | First valid lifecycle state | Pending, In Progress, technician | Allowed | `testTicketStatusBoundaryValue` |
| BVA-ST-02 | Last lifecycle state reopens | Closed, Pending, admin | Allowed | `testTicketStatusBoundaryValue` |
| BVA-ST-03 | No-state-change boundary | Pending, Pending, admin | Rejected | `testTicketStatusBoundaryValue` |
| BVA-ST-04 | Closed no-op boundary | Closed, Closed, admin | Rejected | `testTicketStatusBoundaryValue` |
| BVA-ST-05 | Technician closes at role boundary | In Progress, Closed, technician | Rejected | `testTicketStatusBoundaryValue` |
| BVA-ST-06 | Admin closes at role boundary | In Progress, Closed, admin | Allowed | `testTicketStatusBoundaryValue` |
| BVA-ST-07 | Empty current-state boundary | empty, Pending, admin | Rejected | `testTicketStatusBoundaryValue` |
| BVA-ST-08 | Whitespace/enum-edge next-state boundary | Pending, `Closed `, admin | Rejected | `testTicketStatusBoundaryValue` |
| BVA-ST-09 | Administrative closure exception | Pending, Closed, technician | Exception | `testAssertThrowsTheAdministrativeClosureMessageForTechnician` |

## Business Rule 2 - Maintenance ticket requester and device eligibility

A ticket may be submitted only for an active `student` requester and a device that is not deleted and whose status is `available`, `maintenance`, or `out_of_service`. `retired` and unknown statuses are ineligible.

### Equivalence Partitioning

| Case ID | Partition | Inputs | Expected | Test |
|---|---|---|---|---|
| EP-RQ-01 | Active student requester | role student, active true | Eligible | `testRequesterEligibilityEquivalencePartition` |
| EP-RQ-02 | Inactive student requester | role student, active false | Ineligible | `testRequesterEligibilityEquivalencePartition` |
| EP-RQ-03 | Technician requester | role technician, active true | Ineligible | `testRequesterEligibilityEquivalencePartition` |
| EP-RQ-04 | Admin requester | role admin, active true | Ineligible | `testRequesterEligibilityEquivalencePartition` |
| EP-RQ-05 | Unknown requester role | role unknown, active true | Ineligible | `testRequesterEligibilityEquivalencePartition` |
| EP-DV-01 | Available device | status available, deleted false | Eligible | `testDeviceEligibilityEquivalencePartition` |
| EP-DV-02 | Maintenance device | status maintenance, deleted false | Eligible | `testDeviceEligibilityEquivalencePartition` |
| EP-DV-03 | Out-of-service device | status out_of_service, deleted false | Eligible | `testDeviceEligibilityEquivalencePartition` |
| EP-DV-04 | Retired device | status retired, deleted false | Ineligible | `testDeviceEligibilityEquivalencePartition` |
| EP-DV-05 | Deleted device | status available, deleted true | Ineligible | `testDeviceEligibilityEquivalencePartition` |
| EP-DV-06 | Unknown device status | status unknown, deleted false | Ineligible | `testDeviceEligibilityEquivalencePartition` |
| EP-DV-07 | Valid active student assertion | role student, active true | No exception | `testAssertRequesterEligibleAcceptsActiveStudent` |
| EP-DV-08 | Deleted-device assertion | status available, deleted true | Exception | `testAssertDeviceEligibleRejectsDeletedDevice` |

### Boundary Value Analysis

| Case ID | Boundary | Inputs (active, deleted, device status) | Expected | Test |
|---|---|---|---|---|
| BVA-DV-01 | Inactive boolean boundary | false, false, available | Ineligible | `testDeviceEligibilityBoundaryValue` |
| BVA-DV-02 | Active boolean boundary | true, false, available | Eligible | `testDeviceEligibilityBoundaryValue` |
| BVA-DV-03 | Deleted boolean boundary | true, true, available | Ineligible | `testDeviceEligibilityBoundaryValue` |
| BVA-DV-04 | First eligible status boundary | true, false, maintenance | Eligible | `testDeviceEligibilityBoundaryValue` |
| BVA-DV-05 | Middle eligible status boundary | true, false, out_of_service | Eligible | `testDeviceEligibilityBoundaryValue` |
| BVA-DV-06 | Retired boundary | true, false, retired | Ineligible | `testDeviceEligibilityBoundaryValue` |
| BVA-DV-07 | Empty status boundary | true, false, empty | Ineligible | `testDeviceEligibilityBoundaryValue` |
| BVA-DV-08 | Unknown status boundary | true, false, unknown | Ineligible | `testDeviceEligibilityBoundaryValue` |

## AAA Pattern and Coverage

Every test arranges a policy instance, acts by calling one policy method, and asserts the real allowed/rejected result or exception. Data providers execute each EP/BVA row as a PHPUnit test case. The suite currently reports **42 tests and 43 assertions**.

The initial PHPDBG attempt was unavailable because this Laragon PHP build does not expose a recognized PHPUnit coverage driver; coverage was then measured with Xdebug 3.5.3 and PHP 8.3.30. The service-layer result was **100% lines, 100% methods, and 100% classes** across 31 covered lines, exceeding the 70% target.

## TDD Red-Green-Refactor Note

- **Red:** A transition test for `Pending -> Closed` with a technician actor was written before the policy existed and failed (policy/API behavior was not yet isolated).
- **Green:** `TicketStatusPolicy` was extracted with an explicit transition matrix and actor closure check; the same test now passes.
- **Refactor:** `TicketStatusPolicy` centralizes status and role constants into private/public policy logic, while `Ticket::updateStatus()` delegates transition validation to it instead of scattering role/status checks.

## Real Edge Case or Bug Caught

The tests caught the **same-state transition edge**: an update from `Pending` to `Pending` or `Closed` to `Closed` must not be reported as a lifecycle change, and the policy now rejects it. The requester/device boundary tests also caught a deleted or retired device edge, ensuring the in-memory eligibility rule rejects a device even when an `available` status is otherwise present.
