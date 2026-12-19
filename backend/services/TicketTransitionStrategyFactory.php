<?php
declare(strict_types=1);

final class TicketTransitionStrategyFactory
{
    /** @var array<string, TicketTransitionStrategy> */
    private array $strategies;

    public function __construct()
    {
        $this->strategies = [
            'admin' => new AdminTicketTransitionStrategy(),
            'technician' => new TechnicianTicketTransitionStrategy(),
        ];
    }

    public function forRole(string $actorRole): TicketTransitionStrategy
    {
        if (!isset($this->strategies[$actorRole])) {
            throw new InvalidArgumentException('Only an administrator or technician may change ticket status.');
        }
        return $this->strategies[$actorRole];
    }
}
