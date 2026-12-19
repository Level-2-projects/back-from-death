<?php
declare(strict_types=1);

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class TicketStatusPolicyTest extends TestCase
{
    #[DataProvider('epRows')]
    public function testTicketStatusEquivalencePartition(string $caseId, string $current, string $next, string $role, bool $allowed): void
    {
        // Arrange
        $policy = new TicketStatusPolicy();

        // Act
        $result = $policy->isAllowedTransition($current, $next, $role);

        // Assert
        $this->assertSame($allowed, $result, $caseId);
    }

    public static function epRows(): array
    {
        return [
            'EP-ST-01' => ['EP-ST-01', 'Pending', 'In Progress', 'admin', true],
            'EP-ST-02' => ['EP-ST-02', 'Pending', 'Resolved', 'technician', true],
            'EP-ST-03' => ['EP-ST-03', 'Pending', 'Closed', 'technician', false],
            'EP-ST-04' => ['EP-ST-04', 'In Progress', 'Resolved', 'technician', true],
            'EP-ST-05' => ['EP-ST-05', 'In Progress', 'Closed', 'admin', true],
            'EP-ST-06' => ['EP-ST-06', 'Resolved', 'Closed', 'admin', true],
            'EP-ST-07' => ['EP-ST-07', 'Resolved', 'Pending', 'admin', true],
            'EP-ST-08' => ['EP-ST-08', 'Closed', 'Pending', 'technician', true],
            'EP-ST-09' => ['EP-ST-09', 'Resolved', 'In Progress', 'admin', false],
            'EP-ST-10' => ['EP-ST-10', 'Unknown', 'Pending', 'admin', false],
            'EP-ST-11' => ['EP-ST-11', 'Pending', 'Unknown', 'admin', false],
        ];
    }

    #[DataProvider('bvaRows')]
    public function testTicketStatusBoundaryValue(string $caseId, string $current, string $next, string $role, bool $allowed): void
    {
        // Arrange
        $policy = new TicketStatusPolicy();

        // Act
        $result = $policy->isAllowedTransition($current, $next, $role);

        // Assert
        $this->assertSame($allowed, $result, $caseId);
    }

    public static function bvaRows(): array
    {
        return [
            'BVA-ST-01' => ['BVA-ST-01', 'Pending', 'In Progress', 'technician', true],
            'BVA-ST-02' => ['BVA-ST-02', 'Closed', 'Pending', 'admin', true],
            'BVA-ST-03' => ['BVA-ST-03', 'Pending', 'Pending', 'admin', false],
            'BVA-ST-04' => ['BVA-ST-04', 'Closed', 'Closed', 'admin', false],
            'BVA-ST-05' => ['BVA-ST-05', 'In Progress', 'Closed', 'technician', false],
            'BVA-ST-06' => ['BVA-ST-06', 'In Progress', 'Closed', 'admin', true],
            'BVA-ST-07' => ['BVA-ST-07', '', 'Pending', 'admin', false],
            'BVA-ST-08' => ['BVA-ST-08', 'Pending', 'Closed ', 'admin', false],
        ];
    }

    public function testUnknownActorRoleIsRejected(): void
    {
        // Arrange
        $policy = new TicketStatusPolicy();

        // Act
        $allowed = $policy->isAllowedTransition('Pending', 'In Progress', 'student');

        // Assert
        $this->assertFalse($allowed);
    }

    public function testAssertThrowsTheAdministrativeClosureMessageForTechnician(): void
    {
        // Arrange
        $policy = new TicketStatusPolicy();

        // Act & Assert
        $this->expectException(InvalidArgumentException::class);
        $this->expectExceptionMessage('Only an administrator can close a ticket.');
        $policy->assertCanTransition('Pending', 'Closed', 'technician');
    }
}
