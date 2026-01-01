-- =========================================================
-- EduAuth Registry - Backend Hardening Migration
-- Adds password_changed_at, admins table, and program revocation fields.
-- =========================================================

USE eduauth_registry;

ALTER TABLE users
  ADD COLUMN password_changed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP AFTER password_hash;

CREATE TABLE IF NOT EXISTS admins (
  admin_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  full_name VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (admin_id),
  UNIQUE KEY uk_admin_user (user_id),
  CONSTRAINT fk_admin_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE institution_programs
  ADD COLUMN revoked_reason TEXT NULL AFTER approved_at,
  ADD COLUMN revoked_by CHAR(36) NULL AFTER revoked_reason,
  ADD COLUMN revoked_at DATETIME NULL AFTER revoked_by;

ALTER TABLE institution_programs
  ADD CONSTRAINT fk_program_revoker FOREIGN KEY (revoked_by) REFERENCES users(user_id) ON DELETE SET NULL;
