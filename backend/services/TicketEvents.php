<?php
declare(strict_types=1);

interface TicketEventObserver
{
    public function handle(string $eventName, array $ticket): void;
}

final class TicketEventDispatcher
{
    /** @param TicketEventObserver[] $observers */
    public function __construct(private readonly array $observers = [])
    {
    }

    public function dispatch(string $eventName, array $ticket): void
    {
        foreach ($this->observers as $observer) {
            try {
                $observer->handle($eventName, $ticket);
            } catch (Throwable $exception) {
                error_log('Ticket observer failed: ' . $exception->getMessage());
            }
        }
    }
}

final class TicketAuditLogObserver implements TicketEventObserver
{
    public function handle(string $eventName, array $ticket): void
    {
        error_log(sprintf(
            'Ticket event %s: ticket_id=%s status=%s assigned_technician_id=%s',
            $eventName,
            (string) ($ticket['id'] ?? 'unknown'),
            (string) ($ticket['status'] ?? 'unknown'),
            (string) ($ticket['assigned_technician_id'] ?? 'unassigned')
        ));
    }
}
