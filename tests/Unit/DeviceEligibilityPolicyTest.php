<?php
declare(strict_types=1);

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class DeviceEligibilityPolicyTest extends TestCase
{
    #[DataProvider('epRequesterRows')]
    public function testRequesterEligibilityEquivalencePartition(string $caseId, string $role, bool $active, bool $eligible): void
    {
        // Arrange
        $policy = new DeviceEligibilityPolicy();

        // Act
        $result = $policy->isRequesterEligible($role, $active);

        // Assert
        $this->assertSame($eligible, $result, $caseId);
    }

    public static function epRequesterRows(): array
    {
        return [
            'EP-RQ-01' => ['EP-RQ-01', 'student', true, true],
            'EP-RQ-02' => ['EP-RQ-02', 'student', false, false],
            'EP-RQ-03' => ['EP-RQ-03', 'technician', true, false],
            'EP-RQ-04' => ['EP-RQ-04', 'admin', true, false],
            'EP-RQ-05' => ['EP-RQ-05', 'unknown', true, false],
        ];
    }

    #[DataProvider('epDeviceRows')]
    public function testDeviceEligibilityEquivalencePartition(string $caseId, string $status, bool $deleted, bool $eligible): void
    {
        // Arrange
        $policy = new DeviceEligibilityPolicy();

        // Act
        $result = $policy->isDeviceEligible($status, $deleted);

        // Assert
        $this->assertSame($eligible, $result, $caseId);
    }

    public static function epDeviceRows(): array
    {
        return [
            'EP-DV-01' => ['EP-DV-01', 'available', false, true],
            'EP-DV-02' => ['EP-DV-02', 'maintenance', false, true],
            'EP-DV-03' => ['EP-DV-03', 'out_of_service', false, true],
            'EP-DV-04' => ['EP-DV-04', 'retired', false, false],
            'EP-DV-05' => ['EP-DV-05', 'available', true, false],
            'EP-DV-06' => ['EP-DV-06', 'unknown', false, false],
        ];
    }

    #[DataProvider('bvaRows')]
    public function testDeviceEligibilityBoundaryValue(string $caseId, bool $active, bool $deleted, string $status, bool $eligible): void
    {
        // Arrange
        $policy = new DeviceEligibilityPolicy();

        // Act
        $requesterEligible = $policy->isRequesterEligible('student', $active);
        $deviceEligible = $policy->isDeviceEligible($status, $deleted);

        // Assert
        $this->assertSame($eligible, $requesterEligible && $deviceEligible, $caseId);
    }

    public static function bvaRows(): array
    {
        return [
            'BVA-DV-01' => ['BVA-DV-01', false, false, 'available', false],
            'BVA-DV-02' => ['BVA-DV-02', true, false, 'available', true],
            'BVA-DV-03' => ['BVA-DV-03', true, true, 'available', false],
            'BVA-DV-04' => ['BVA-DV-04', true, false, 'maintenance', true],
            'BVA-DV-05' => ['BVA-DV-05', true, false, 'out_of_service', true],
            'BVA-DV-06' => ['BVA-DV-06', true, false, 'retired', false],
            'BVA-DV-07' => ['BVA-DV-07', true, false, '', false],
            'BVA-DV-08' => ['BVA-DV-08', true, false, 'unknown', false],
        ];
    }

    public function testAssertRequesterEligibleAcceptsActiveStudent(): void
    {
        // Arrange
        $policy = new DeviceEligibilityPolicy();

        // Act
        $policy->assertRequesterEligible('student', true);

        // Assert
        $this->addToAssertionCount(1);
    }

    public function testAssertDeviceEligibleRejectsDeletedDevice(): void
    {
        // Arrange
        $policy = new DeviceEligibilityPolicy();

        // Act & Assert
        $this->expectException(InvalidArgumentException::class);
        $policy->assertDeviceEligible('available', true);
    }
}
