<?php
declare(strict_types=1);

use PHPUnit\Framework\TestCase;

final class TicketEventDispatcherTest extends TestCase
{
    public function testDispatchNotifiesObserversAndContainsAnObserverFailure(): void
    {
        $recordingObserver = new RecordingTicketEventObserver();
        $failingObserver = new class implements TicketEventObserver {
            public function handle(string $eventName, array $ticket): void
            {
                throw new RuntimeException('Audit sink unavailable.');
            }
        };
        $dispatcher = new TicketEventDispatcher([$failingObserver, $recordingObserver]);
        $ticket = ['id' => 42, 'status' => 'Resolved'];

        $dispatcher->dispatch('ticket.status_updated', $ticket);

        self::assertSame([
            ['event' => 'ticket.status_updated', 'ticket' => $ticket],
        ], $recordingObserver->events);
    }
}

final class RecordingTicketEventObserver implements TicketEventObserver
{
    /** @var array<int, array{event: string, ticket: array}> */
    public array $events = [];

    public function handle(string $eventName, array $ticket): void
    {
        $this->events[] = ['event' => $eventName, 'ticket' => $ticket];
    }
}
