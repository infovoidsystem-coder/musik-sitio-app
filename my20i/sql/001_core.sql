-- Run only in the separate MUSIK portal database.
SET NAMES utf8mb4;
SET time_zone = '+00:00';

CREATE TABLE IF NOT EXISTS accounts (
  id CHAR(36) COLLATE utf8mb4_bin PRIMARY KEY,
  email VARCHAR(254) COLLATE utf8mb4_unicode_ci NOT NULL UNIQUE,
  password_hash VARCHAR(255) NULL,
  role ENUM('student','admin') NOT NULL DEFAULT 'student',
  activated_at DATETIME(6) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS profiles (
  id CHAR(36) COLLATE utf8mb4_bin PRIMARY KEY,
  full_name VARCHAR(150),
  artist_name VARCHAR(80),
  avatar_url TEXT,
  phone VARCHAR(40),
  document_number VARCHAR(30),
  birth_date DATE,
  address VARCHAR(255),
  emergency_contact VARCHAR(150),
  current_course VARCHAR(150),
  membership_label VARCHAR(120),
  account_status ENUM('activo','pendiente','pausado','finalizado') NOT NULL DEFAULT 'pendiente',
  admin_notes TEXT,
  access_mode ENUM('automatic','manual_on','manual_off') NOT NULL DEFAULT 'automatic',
  access_ends_at DATETIME(6),
  content_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  club_admission ENUM('none','pending','approved','denied') NOT NULL DEFAULT 'none',
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  FOREIGN KEY (id) REFERENCES accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS courses (
  id CHAR(36) COLLATE utf8mb4_bin PRIMARY KEY,
  title VARCHAR(190) NOT NULL,
  description TEXT,
  price_ars DECIMAL(12,2) NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CHECK (price_ars >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS course_groups (
  id CHAR(36) COLLATE utf8mb4_bin PRIMARY KEY,
  course_id CHAR(36) COLLATE utf8mb4_bin NOT NULL,
  name VARCHAR(100) NOT NULL,
  class_count SMALLINT UNSIGNED NOT NULL,
  released_classes SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  UNIQUE KEY group_in_course (id, course_id),
  UNIQUE KEY named_group (course_id, name),
  FOREIGN KEY (course_id) REFERENCES courses(id),
  CHECK (class_count BETWEEN 1 AND 300 AND released_classes <= class_count)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS enrollments (
  id CHAR(36) COLLATE utf8mb4_bin PRIMARY KEY,
  user_id CHAR(36) COLLATE utf8mb4_bin NOT NULL,
  course_id CHAR(36) COLLATE utf8mb4_bin NOT NULL,
  group_id CHAR(36) COLLATE utf8mb4_bin NULL,
  status ENUM('pending','active','completed','cancelled') NOT NULL DEFAULT 'pending',
  progress SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  access_granted_by_admin BOOLEAN NOT NULL DEFAULT FALSE,
  enrolled_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  UNIQUE KEY student_course (user_id, course_id),
  FOREIGN KEY (user_id) REFERENCES profiles(id),
  FOREIGN KEY (course_id) REFERENCES courses(id),
  FOREIGN KEY (group_id, course_id) REFERENCES course_groups(id, course_id),
  CHECK (progress <= 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS club_content (
  id CHAR(36) COLLATE utf8mb4_bin PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  content_type ENUM('class','video','material') NOT NULL,
  duration_label VARCHAR(255),
  content_url TEXT,
  cover_url TEXT,
  accent_color CHAR(7) NOT NULL DEFAULT '#00eaf2',
  published BOOLEAN NOT NULL DEFAULT FALSE,
  access_scope ENUM('course','club') NOT NULL,
  course_id CHAR(36) COLLATE utf8mb4_bin NULL,
  lesson_number SMALLINT UNSIGNED NULL,
  file_path VARCHAR(500),
  file_name VARCHAR(255),
  file_kind ENUM('pdf','image') NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  FOREIGN KEY (course_id) REFERENCES courses(id),
  INDEX course_lesson (course_id, lesson_number),
  CHECK (lesson_number IS NULL OR (lesson_number BETWEEN 1 AND 300 AND access_scope = 'course' AND course_id IS NOT NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS activation_tokens (
  token_hash BINARY(32) PRIMARY KEY,
  account_id CHAR(36) COLLATE utf8mb4_bin NOT NULL,
  expires_at DATETIME(6) NOT NULL,
  used_at DATETIME(6),
  FOREIGN KEY (account_id) REFERENCES accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
