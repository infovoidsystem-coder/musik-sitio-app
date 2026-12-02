CREATE TABLE IF NOT EXISTS login_attempts (
  client_key BINARY(32) NOT NULL,
  window_start BIGINT UNSIGNED NOT NULL,
  attempts INT UNSIGNED NOT NULL DEFAULT 1,
  PRIMARY KEY (client_key, window_start),
  INDEX by_window (window_start)
) ENGINE=InnoDB;
