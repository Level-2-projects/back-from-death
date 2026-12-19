<?php
declare(strict_types=1);

interface TicketTransitionStrategy
{
    public function assertCanTransition(string $currentStatus, string $nextStatus): void;
}

abstract class AbstractTicketTransitionStrategy implements TicketTransitionStrategy
{
    protected const STATUSES = ['Pending', 'In Progress', 'Resolved', 'Closed'];
    protected const TRANSITIONS = [
        'Pending' => ['In Progress', 'Resolved', 'Closed'],
        'In Progress' => ['Resolved', 'Closed'],
        'Resolved' => ['Pending', 'Closed'],
        'Closed' => ['Pending'],
    ];

    public function assertCanTransition(string $currentStatus, string $nextStatus): void
    {
        if (!in_array($currentStatus, self::STATUSES, true)) {
            throw new InvalidArgumentException('Current ticket status is invalid.');
        }
        if (!in_array($nextStatus, self::STATUSES, true)) {
            throw new InvalidArgumentException('Ticket status must be Pending, In Progress, Resolved, or Closed.');
        }
        if (!in_array($nextStatus, self::TRANSITIONS[$currentStatus] ?? [], true)) {
            throw new InvalidArgumentException('Ticket status transition is not allowed.');
        }
    }
}

final class AdminTicketTransitionStrategy extends AbstractTicketTransitionStrategy
{
}

final class TechnicianTicketTransitionStrategy extends AbstractTicketTransitionStrategy
{
    public function assertCanTransition(string $currentStatus, string $nextStatus): void
    {
        parent::assertCanTransition($currentStatus, $nextStatus);
        if ($nextStatus === 'Closed') {
            throw new InvalidArgumentException('Only an administrator can close a ticket.');
        }
    }
}
