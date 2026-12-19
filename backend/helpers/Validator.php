<?php
declare(strict_types=1);

final class Validator
{
    public const MAX_EMAIL_LENGTH = 254;
    public const MIN_PASSWORD_LENGTH = 8;

    public static function sanitizeString(?string $value): string
    {
        if ($value === null) {
            return '';
        }
        $clean = trim($value);
        $clean = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $clean) ?? '';
        return $clean;
    }

    public static function sanitizeText(?string $value): string
    {
        return self::sanitizeString($value);
    }

    public static function positiveInt(mixed $value): ?int
    {
        if (is_int($value) && $value > 0) {
            return $value;
        }
        if (is_string($value) && preg_match('/^[1-9]\d*$/', trim($value))) {
            return (int) trim($value);
        }
        return null;
    }

    public static function nullablePositiveInt(mixed $value): ?int
    {
        if ($value === null || $value === '') {
            return null;
        }
        return self::positiveInt($value);
    }

    public static function isValidEmail(string $email): bool
    {
        return filter_var($email, FILTER_VALIDATE_EMAIL) !== false && mb_strlen($email) <= self::MAX_EMAIL_LENGTH;
    }

    public static function isStrongEnoughPassword(string $password): bool
    {
        return mb_strlen($password) >= self::MIN_PASSWORD_LENGTH;
    }
}
