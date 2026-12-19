<?php
declare(strict_types=1);

final class TicketStatusPolicy
{
    public const STATUSES = ['Pending', 'In Progress', 'Resolved', 'Closed'];

    public function assertCanTransition(string $currentStatus, string $nextStatus, string $actorRole): void
    {
        (new TicketTransitionStrategyFactory())->forRole($actorRole)
            ->assertCanTransition($currentStatus, $nextStatus);
    }

    public function isAllowedTransition(string $currentStatus, string $nextStatus, string $actorRole): bool
    {
        try {
            $this->assertCanTransition($currentStatus, $nextStatus, $actorRole);
            return true;
        } catch (InvalidArgumentException) {
            return false;
        }
    }
}
