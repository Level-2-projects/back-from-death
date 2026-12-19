# Lab 05 — Design Principles & Patterns

This lab applies Strategy, Factory, and Observer patterns to the existing PHP ticket workflow. The implementation preserves the current ticket API payloads and database schema.

## Strategy and Factory: ticket transition rules

**Problem and smell.** Ticket status transitions depend on the acting user's role. Placing role checks and transition rules in `Ticket` or repeating role based `if/else` blocks across endpoints would mix responsibilities and make new actor types harder to add.

**Chosen patterns.** `TicketTransitionStrategy` defines the transition contract. `AdminTicketTransitionStrategy` and `TechnicianTicketTransitionStrategy` provide role specific behavior, with the shared transition matrix in `AbstractTicketTransitionStrategy`. `TicketTransitionStrategyFactory` selects the implementation for the actor role. `TicketStatusPolicy` remains as a compatibility facade for existing callers and tests; the ticket model now asks the factory for the applicable strategy.

**Fit and SOLID.** The strategy implementations have one job each (SRP); the model requests a strategy from the factory and invokes the `TicketTransitionStrategy` contract (DIP). The factory is constructor-injectable into `Ticket` (with the existing default behavior preserved). New role rules can be added as new implementations without expanding ticket status conditionals (OCP). The factory keeps object selection in one place rather than scattering type selection through the workflow.

## Observer: ticket lifecycle events

**Problem and smell.** Ticket persistence and secondary actions such as auditing can become coupled in the model or endpoint. That creates mixed responsibilities and makes every new side effect another edit to the core workflow.

**Chosen pattern.** The ticket API's `createFromPayload()` publishes `ticket.created`; `updateFromPayload()` publishes `ticket.status_updated` and/or `ticket.assigned`; and `updateStatus()` publishes `ticket.status_updated`. These events pass through `TicketEventDispatcher` after persistence has succeeded (and, for payload updates, after the transaction commits). `TicketEventObserver` is the observer contract and `TicketAuditLogObserver` is the current handler. The dispatcher isolates observer failures by logging them, so an audit handler cannot change the API result after a successful write. The observer list can be injected into `Ticket` for future handlers.

**Fit and SOLID.** Persistence stays in the ticket model while audit logging stays in its own observer (SRP). The model dispatches through a dispatcher and observer interface, not a concrete logging implementation (DIP). Additional notification or metrics observers can subscribe without changing ticket persistence (OCP).

## Files

- Strategy: `backend/services/TicketTransitionStrategy.php`
- Factory: `backend/services/TicketTransitionStrategyFactory.php`
- Compatibility policy: `backend/services/TicketStatusPolicy.php`
- Observer contract, dispatcher, and audit observer: `backend/services/TicketEvents.php`
- Event publication: `backend/classes/Ticket.php`
- Updated class diagram: `docs/diagrams/domain-classes.puml`
