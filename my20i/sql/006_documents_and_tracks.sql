CREATE TABLE IF NOT EXISTS portal_documents (
  id CHAR(36) COLLATE utf8mb4_bin PRIMARY KEY,
  kind ENUM('invoice','download') NOT NULL,
  user_id CHAR(36) COLLATE utf8mb4_bin NULL,
  title VARCHAR(190) NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  visible BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  FOREIGN KEY (user_id) REFERENCES accounts(id),
  CHECK (kind = 'invoice' OR user_id IS NULL),
  INDEX documents_by_kind (kind, user_id, visible, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS portal_tracks (
  id CHAR(36) COLLATE utf8mb4_bin PRIMARY KEY,
  user_id CHAR(36) COLLATE utf8mb4_bin NOT NULL,
  artist VARCHAR(150) NOT NULL,
  title VARCHAR(190) NOT NULL,
  genre VARCHAR(100),
  description TEXT,
  audio_url VARCHAR(2048),
  audio_file VARCHAR(500),
  status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  FOREIGN KEY (user_id) REFERENCES accounts(id),
  CHECK (published = 0 OR status = 'approved'),
  CHECK ((audio_url IS NULL) <> (audio_file IS NULL)),
  INDEX tracks_by_owner (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
