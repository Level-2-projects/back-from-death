<?php
declare(strict_types=1);

use PHPUnit\Framework\TestCase;

final class TicketPatternsTest extends TestCase
{
    public function testFactoryProvidesRoleSpecificTransitionStrategies(): void
    {
        // Arrange
        $factory = new TicketTransitionStrategyFactory();

        // Act
        $adminStrategy = $factory->forRole('admin');
        $technicianStrategy = $factory->forRole('technician');

        // Assert
        $this->assertInstanceOf(AdminTicketTransitionStrategy::class, $adminStrategy);
        $this->assertInstanceOf(TechnicianTicketTransitionStrategy::class, $technicianStrategy);
    }

    public function testFactoryRejectsRolesThatCannotChangeTicketStatus(): void
    {
        // Arrange
        $factory = new TicketTransitionStrategyFactory();

        // Act & Assert
        $this->expectException(InvalidArgumentException::class);
        $factory->forRole('student');
    }

    public function testDispatcherNotifiesEveryObserverWithThePublishedTicketEvent(): void
    {
        // Arrange
        $receivedEvents = [];
        $firstObserver = new class($receivedEvents) implements TicketEventObserver {
            public function __construct(private array &$receivedEvents)
            {
            }

            public function handle(string $eventName, array $ticket): void
            {
                $this->receivedEvents[] = ['observer' => 'first', 'event' => $eventName, 'ticket' => $ticket];
            }
        };
        $secondObserver = new class($receivedEvents) implements TicketEventObserver {
            public function __construct(private array &$receivedEvents)
            {
            }

            public function handle(string $eventName, array $ticket): void
            {
                $this->receivedEvents[] = ['observer' => 'second', 'event' => $eventName, 'ticket' => $ticket];
            }
        };
        $dispatcher = new TicketEventDispatcher([$firstObserver, $secondObserver]);
        $ticket = ['id' => 17, 'status' => 'Resolved'];

        // Act
        $dispatcher->dispatch('ticket.status_updated', $ticket);

        // Assert
        $this->assertSame([
            ['observer' => 'first', 'event' => 'ticket.status_updated', 'ticket' => $ticket],
            ['observer' => 'second', 'event' => 'ticket.status_updated', 'ticket' => $ticket],
        ], $receivedEvents);
    }
}
