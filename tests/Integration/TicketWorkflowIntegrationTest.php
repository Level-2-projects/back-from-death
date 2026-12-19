<?php
declare(strict_types=1);

use PHPUnit\Framework\TestCase;

final class TicketWorkflowIntegrationTest extends TestCase
{
    private PDO $pdo;
    private Device $devices;
    private RecordingIntegrationTicketObserver $observer;
    private Ticket $tickets;

    protected function setUp(): void
    {
        if (!in_array('sqlite', PDO::getAvailableDrivers(), true)) {
            self::markTestSkipped('The PDO SQLite driver is required for the in-memory integration suite.');
        }

        $this->pdo = new PDO('sqlite::memory:', null, null, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
        $this->createTestSchema();
        $this->seedUsers();

        $this->devices = new Device($this->pdo);
        $this->observer = new RecordingIntegrationTicketObserver();
        $this->tickets = new Ticket(
            $this->pdo,
            new TicketEventDispatcher([$this->observer])
        );
    }

    public function testDeviceAndTicketCreationArePersistedAndPublishCreationEvent(): void
    {
        $device = $this->devices->create([
            'name' => 'Centrifuge',
            'category' => 'Lab equipment',
            'location' => 'Lab A',
            'serial_number' => 'CENT-100',
        ]);

        $created = $this->tickets->createFromPayload([
            'student_id' => 1,
            'device_id' => $device['id'],
            'issue_description' => 'Vibration during operation',
        ]);

        self::assertSame($device['id'], $this->devices->findById((int) $device['id'])['id']);
        self::assertSame('Pending', $this->tickets->findById((int) $created['id'])['status']);
        self::assertSame([
            ['name' => 'ticket.created', 'id' => (int) $created['id'], 'status' => 'Pending'],
        ], $this->observer->events);
    }

    public function testTicketStatusTransitionPersistsAndUpdatesDeviceAvailability(): void
    {
        $device = $this->devices->create([
            'name' => 'Microscope',
            'category' => 'Optical',
            'location' => 'Lab B',
        ]);
        $ticket = $this->tickets->createFromPayload([
            'student_id' => 1,
            'device_id' => $device['id'],
            'assigned_technician_id' => 2,
            'issue_description' => 'Focus control is stuck',
        ]);

        $updated = $this->tickets->updateFromPayload((int) $ticket['id'], [
            'status' => 'In Progress',
        ]);

        self::assertSame('In Progress', $updated['status']);
        self::assertSame('In Progress', $this->tickets->findById((int) $ticket['id'])['status']);
        self::assertSame('maintenance', $this->devices->findById((int) $device['id'])['status']);
        self::assertSame('ticket.status_updated', $this->observer->events[1]['name']);
    }

    public function testRetiredDeviceIsRejectedWithoutPersistingATicketOrCreationEvent(): void
    {
        $device = $this->devices->create([
            'name' => 'Old balance',
            'category' => 'Measurement',
            'location' => 'Storage',
            'status' => 'retired',
        ]);

        try {
            $this->tickets->createFromPayload([
                'student_id' => 1,
                'device_id' => $device['id'],
                'issue_description' => 'Needs inspection',
            ]);
            self::fail('A ticket for a retired device should be rejected.');
        } catch (InvalidArgumentException) {
            self::assertSame(0, (int) $this->pdo->query('SELECT COUNT(*) FROM tickets')->fetchColumn());
            self::assertSame([], $this->observer->events);
        }
    }

    private function createTestSchema(): void
    {
        $this->pdo->exec(
            'CREATE TABLE users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                email TEXT NOT NULL,
                role TEXT NOT NULL,
                is_active INTEGER NOT NULL
            )'
        );
        $this->pdo->exec(
            'CREATE TABLE devices (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                asset_tag TEXT NOT NULL UNIQUE,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                location TEXT NOT NULL,
                manufacturer TEXT NULL,
                model TEXT NULL,
                serial_number TEXT NULL,
                status TEXT NOT NULL,
                deleted_at TEXT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )'
        );
        $this->pdo->exec(
            'CREATE TABLE tickets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_id INTEGER NOT NULL,
                device_id INTEGER NOT NULL,
                assigned_technician_id INTEGER NULL,
                issue_description TEXT NOT NULL,
                status TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                resolved_at TEXT NULL
            )'
        );
    }

    private function seedUsers(): void
    {
        $insert = $this->pdo->prepare(
            'INSERT INTO users (full_name, email, role, is_active) VALUES (:name, :email, :role, 1)'
        );
        $insert->execute(['name' => 'Lab Student', 'email' => 'student@example.test', 'role' => 'student']);
        $insert->execute(['name' => 'Lab Technician', 'email' => 'tech@example.test', 'role' => 'technician']);
    }
}

final class RecordingIntegrationTicketObserver implements TicketEventObserver
{
    /** @var array<int, array{name: string, id: int, status: string}> */
    public array $events = [];

    public function handle(string $eventName, array $ticket): void
    {
        $this->events[] = [
            'name' => $eventName,
            'id' => (int) ($ticket['id'] ?? 0),
            'status' => (string) ($ticket['status'] ?? ''),
        ];
    }
}
