<?php
declare(strict_types=1);

final class DeviceEligibilityPolicy
{
    public const ELIGIBLE_DEVICE_STATUSES = ['available', 'maintenance', 'out_of_service'];

    public function assertRequesterEligible(string $role, bool $isActive): void
    {
        if ($role !== 'student') {
            throw new InvalidArgumentException('المُقدّم يجب أن يكون طالباً أو عضواً نشطاً بالمختبر.');
        }
        if (!$isActive) {
            throw new InvalidArgumentException('المستخدم المحدد غير موجود أو معطل.');
        }
    }

    public function assertDeviceEligible(string $status, bool $isDeleted): void
    {
        if ($isDeleted) {
            throw new InvalidArgumentException('الجهاز المحدد غير موجود أو خارج الخدمة.');
        }
        if (!in_array($status, self::ELIGIBLE_DEVICE_STATUSES, true)) {
            throw new InvalidArgumentException('الجهاز المحدد غير موجود أو خارج الخدمة.');
        }
    }

    public function isRequesterEligible(string $role, bool $isActive): bool
    {
        try {
            $this->assertRequesterEligible($role, $isActive);
            return true;
        } catch (InvalidArgumentException) {
            return false;
        }
    }

    public function isDeviceEligible(string $status, bool $isDeleted): bool
    {
        try {
            $this->assertDeviceEligible($status, $isDeleted);
            return true;
        } catch (InvalidArgumentException) {
            return false;
        }
    }
}
