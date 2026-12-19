-- Add password storage to an existing database without deleting user records.
-- Safe to run repeatedly. Existing password hashes are preserved; accounts that
-- have never had a password remain unable to sign in until they set one.
USE lab_equipment_management;

SET @has_password_hash = (
    SELECT COUNT(*)
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'users'
      AND column_name = 'password_hash'
);

SET @password_hash_migration = IF(
    @has_password_hash = 0,
    'ALTER TABLE users ADD COLUMN password_hash VARCHAR(255) NULL DEFAULT NULL',
    'ALTER TABLE users MODIFY COLUMN password_hash VARCHAR(255) NULL DEFAULT NULL'
);

PREPARE password_hash_statement FROM @password_hash_migration;
EXECUTE password_hash_statement;
DEALLOCATE PREPARE password_hash_statement;
