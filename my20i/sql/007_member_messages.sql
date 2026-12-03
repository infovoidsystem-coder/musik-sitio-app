CREATE TABLE IF NOT EXISTS portal_messages (
  id CHAR(36) COLLATE utf8mb4_bin PRIMARY KEY,
  user_id CHAR(36) COLLATE utf8mb4_bin NULL,
  created_by CHAR(36) COLLATE utf8mb4_bin NOT NULL,
  title VARCHAR(190) NOT NULL,
  body TEXT NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  FOREIGN KEY (user_id) REFERENCES accounts(id),
  FOREIGN KEY (created_by) REFERENCES accounts(id),
  INDEX message_recipient (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
