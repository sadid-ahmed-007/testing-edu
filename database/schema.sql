-- =========================================================
-- EduAuth Registry - Production Schema (Source of Truth)
-- =========================================================
-- This script rebuilds the database. Run in a clean environment:
--   mysql -u root -p < database/schema.sql
-- =========================================================

DROP DATABASE IF EXISTS eduauth_registry;
CREATE DATABASE eduauth_registry CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE eduauth_registry;

-- =========================================================
-- CORE AUTH & SECURITY
-- =========================================================

CREATE TABLE users (
  user_id CHAR(36) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  password_changed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  role ENUM('admin','student','institution') NOT NULL,
  status ENUM('pending','active','suspended','rejected') NOT NULL DEFAULT 'pending',
  email_verified TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  last_login DATETIME NULL,
  failed_login_attempts TINYINT NOT NULL DEFAULT 0,
  locked_until DATETIME NULL,
  PRIMARY KEY (user_id),
  UNIQUE KEY uk_users_email (email),
  KEY idx_users_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE admins (
  admin_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  full_name VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (admin_id),
  UNIQUE KEY uk_admin_user (user_id),
  CONSTRAINT fk_admin_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE email_verification_tokens (
  token_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  token VARCHAR(255) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (token_id),
  UNIQUE KEY uk_email_token (token),
  CONSTRAINT fk_email_token_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE password_reset_tokens (
  token_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  token VARCHAR(255) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (token_id),
  UNIQUE KEY uk_reset_token (token),
  CONSTRAINT fk_reset_token_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================================
-- STUDENT PROFILE & IDENTITY
-- =========================================================

CREATE TABLE students (
  student_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  first_name VARCHAR(100) NOT NULL,
  middle_name VARCHAR(100) NULL,
  last_name VARCHAR(100) NOT NULL,
  date_of_birth DATE NOT NULL,
  father_name VARCHAR(255) NOT NULL,
  mother_name VARCHAR(255) NOT NULL,
  primary_identity_type ENUM('nid','birth_certificate') NOT NULL,
  identity_hash VARCHAR(255) NOT NULL,
  identity_encrypted VARBINARY(512) NOT NULL,
  identity_iv VARBINARY(32) NOT NULL,
  identity_document_path VARCHAR(500) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  present_address TEXT NOT NULL,
  photo_path VARCHAR(500) NULL,
  sharing_enabled TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (student_id),
  UNIQUE KEY uk_students_user (user_id),
  UNIQUE KEY uk_students_identity (identity_hash),
  CONSTRAINT fk_students_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE profile_update_requests (
  request_id CHAR(36) NOT NULL,
  student_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  requested_first_name VARCHAR(100) NULL,
  requested_middle_name VARCHAR(100) NULL,
  requested_last_name VARCHAR(100) NULL,
  requested_date_of_birth DATE NULL,
  requested_identity_type ENUM('nid','birth_certificate') NULL,
  requested_identity_hash VARCHAR(255) NULL,
  requested_identity_encrypted VARBINARY(512) NULL,
  requested_identity_iv VARBINARY(32) NULL,
  requested_father_name VARCHAR(255) NULL,
  requested_mother_name VARCHAR(255) NULL,
  requested_address TEXT NULL,
  requested_photo_path VARCHAR(500) NULL,
  reason TEXT NOT NULL,
  proof_document_path VARCHAR(500) NOT NULL,
  admin_comment TEXT NULL,
  reviewed_by CHAR(36) NULL,
  reviewed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (request_id),
  KEY idx_profile_requests_status (status),
  KEY idx_profile_requests_student (student_id),
  CONSTRAINT fk_profile_requests_student FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE,
  CONSTRAINT fk_profile_requests_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_profile_requests_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(user_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================================
-- INSTITUTIONS & PROGRAMS
-- =========================================================

CREATE TABLE institutions (
  institution_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  institution_name VARCHAR(255) NOT NULL,
  institution_type ENUM('HIGH_SCHOOL','COLLEGE','TECHNICAL','MADRASAH','UNIVERSITY','TRAINING_CENTRE') NOT NULL,
  board ENUM('COMILLA','DHAKA','DINAJPUR','JESSORE','MYMENSINGH','RAJSHAHI','SYLHET','MADRASAH','TECHNICAL') NULL,
  eiin VARCHAR(6) NULL,
  registration_number VARCHAR(50) NULL,
  authority_name VARCHAR(255) NULL,
  authority_title VARCHAR(100) NOT NULL,
  authority_signature_path VARCHAR(500) NULL,
  phone VARCHAR(20) NOT NULL,
  contact_email VARCHAR(255) NULL,
  address TEXT NOT NULL,
  can_issue TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('pending','approved','rejected','suspended') NOT NULL DEFAULT 'pending',
  approval_reason TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (institution_id),
  UNIQUE KEY uk_institution_user (user_id),
  UNIQUE KEY uk_institution_eiin (eiin),
  UNIQUE KEY uk_institution_registration (registration_number),
  CONSTRAINT fk_institution_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE institution_programs (
  program_id CHAR(36) NOT NULL,
  institution_id CHAR(36) NOT NULL,
  program_name VARCHAR(255) NOT NULL,
  program_type ENUM('degree','training','skill') NOT NULL,
  description TEXT NULL,
  status ENUM('approved','revoked') NOT NULL DEFAULT 'approved',
  approved_at DATETIME NULL,
  revoked_reason TEXT NULL,
  revoked_by CHAR(36) NULL,
  revoked_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (program_id),
  KEY idx_program_institution (institution_id),
  CONSTRAINT fk_program_institution FOREIGN KEY (institution_id) REFERENCES institutions(institution_id) ON DELETE CASCADE,
  CONSTRAINT fk_program_revoker FOREIGN KEY (revoked_by) REFERENCES users(user_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE program_requests (
  request_id CHAR(36) NOT NULL,
  institution_id CHAR(36) NOT NULL,
  program_name VARCHAR(255) NOT NULL,
  program_type ENUM('degree','training','skill') NOT NULL,
  description TEXT NULL,
  supporting_document_path VARCHAR(500) NULL,
  status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  reviewed_by CHAR(36) NULL,
  reviewed_at DATETIME NULL,
  reviewer_comment TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (request_id),
  KEY idx_program_requests_status (status),
  CONSTRAINT fk_program_request_institution FOREIGN KEY (institution_id) REFERENCES institutions(institution_id) ON DELETE CASCADE,
  CONSTRAINT fk_program_request_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(user_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================================
-- ENROLLMENT & CERTIFICATES
-- =========================================================

CREATE TABLE institution_enrollments (
  enrollment_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  institution_id CHAR(36) NOT NULL,
  student_id CHAR(36) NOT NULL,
  local_student_id VARCHAR(50) NOT NULL,
  enrollment_date DATE NOT NULL,
  department VARCHAR(100) NULL,
  class_level VARCHAR(50) NULL,
  course_name VARCHAR(100) NULL,
  program_id CHAR(36) NULL,
  session_year VARCHAR(20) NULL,
  metadata JSON NULL,
  PRIMARY KEY (enrollment_id),
  UNIQUE KEY uk_enrollment_institution_student (institution_id, student_id),
  UNIQUE KEY uk_enrollment_institution_local (institution_id, local_student_id),
  CONSTRAINT fk_enrollment_institution FOREIGN KEY (institution_id) REFERENCES institutions(institution_id) ON DELETE CASCADE,
  CONSTRAINT fk_enrollment_student FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE,
  CONSTRAINT fk_enrollment_program FOREIGN KEY (program_id) REFERENCES institution_programs(program_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE certificate_sequences (
  sequence_number BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (sequence_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE certificates (
  certificate_id CHAR(36) NOT NULL,
  sequence_number BIGINT UNSIGNED NOT NULL,
  serial CHAR(7) NOT NULL,
  student_id CHAR(36) NOT NULL,
  issuer_id CHAR(36) NOT NULL,
  program_id CHAR(36) NULL,
  certificate_type VARCHAR(100) NOT NULL,
  credential_name VARCHAR(255) NOT NULL,
  field_of_study VARCHAR(255) NULL,
  issue_date DATE NOT NULL,
  expiry_date DATE NULL,
  grade_gpa DECIMAL(4,2) NULL,
  certificate_hash VARCHAR(255) NOT NULL,
  metadata JSON NULL,
  sharing_enabled TINYINT(1) NOT NULL DEFAULT 1,
  status ENUM('active','revoked','pending') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (certificate_id),
  UNIQUE KEY uk_certificates_serial (serial),
  UNIQUE KEY uk_certificates_sequence (sequence_number),
  UNIQUE KEY uk_certificates_hash (certificate_hash),
  KEY idx_certificates_student (student_id),
  KEY idx_certificates_issuer (issuer_id),
  CONSTRAINT fk_certificates_sequence FOREIGN KEY (sequence_number) REFERENCES certificate_sequences(sequence_number),
  CONSTRAINT fk_certificates_student FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE,
  CONSTRAINT fk_certificates_issuer FOREIGN KEY (issuer_id) REFERENCES institutions(institution_id) ON DELETE CASCADE,
  CONSTRAINT fk_certificates_program FOREIGN KEY (program_id) REFERENCES institution_programs(program_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE verification_logs (
  log_id CHAR(36) NOT NULL,
  certificate_id CHAR(36) NOT NULL,
  verifier_type ENUM('public','recruiter','institution') NOT NULL DEFAULT 'public',
  verification_result ENUM('valid','invalid','private') NOT NULL,
  ip_address VARCHAR(45) NULL,
  verified_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (log_id),
  KEY idx_verification_cert (certificate_id),
  CONSTRAINT fk_verification_cert FOREIGN KEY (certificate_id) REFERENCES certificates(certificate_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================================
-- REQUESTS, LOGS, SUPPORT
-- =========================================================

CREATE TABLE issue_reports (
  issue_id CHAR(36) NOT NULL,
  reporter_user_id CHAR(36) NOT NULL,
  issue_type ENUM('certificate','info','access','technical','other') NOT NULL,
  description TEXT NOT NULL,
  attachment_paths JSON NULL,
  ticket_number VARCHAR(20) NOT NULL,
  status ENUM('new','in_progress','resolved','closed') NOT NULL DEFAULT 'new',
  resolved_by CHAR(36) NULL,
  resolved_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (issue_id),
  UNIQUE KEY uk_issue_ticket (ticket_number),
  KEY idx_issue_reporter (reporter_user_id),
  CONSTRAINT fk_issue_reporter FOREIGN KEY (reporter_user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_issue_resolver FOREIGN KEY (resolved_by) REFERENCES users(user_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE activity_logs (
  log_id CHAR(36) NOT NULL,
  actor_user_id CHAR(36) NULL,
  action_type VARCHAR(100) NOT NULL,
  entity_type VARCHAR(100) NULL,
  entity_id CHAR(36) NULL,
  details JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (log_id),
  KEY idx_activity_actor (actor_user_id),
  CONSTRAINT fk_activity_actor FOREIGN KEY (actor_user_id) REFERENCES users(user_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE system_settings (
  setting_key VARCHAR(100) NOT NULL,
  setting_value TEXT NOT NULL,
  description TEXT NULL,
  PRIMARY KEY (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO system_settings (setting_key, setting_value, description) VALUES
('max_login_attempts', '5', 'Lock account after 5 failed tries'),
('login_rate_limit', '5/15m', 'Maximum login attempts in 15 minutes'),
('api_rate_limit', '100/15m', 'API calls per 15 minutes'),
('verify_rate_limit', '20/1m', 'Verify endpoint per minute');

-- =========================================================
-- SEED SUPER ADMIN (email: eduauthregistry@gmail.com, password: admin)
-- bcrypt 12 rounds hash: $2b$12$LqlScToZO6isyV.bkHIRQ.xFQI1Nwg3sA6FIzGhvd/fp0PPE8A2QK
-- =========================================================

SET @admin_user_id = UUID();
INSERT INTO users (user_id, email, password_hash, password_changed_at, role, status, email_verified)
VALUES (
  @admin_user_id,
  'eduauthregistry@gmail.com',
  '$2b$12$LqlScToZO6isyV.bkHIRQ.xFQI1Nwg3sA6FIzGhvd/fp0PPE8A2QK',
  NOW(),
  'admin',
  'active',
  1
);
INSERT INTO admins (admin_id, user_id, full_name)
VALUES (UUID(), @admin_user_id, 'EduAuth Registry Admin');
