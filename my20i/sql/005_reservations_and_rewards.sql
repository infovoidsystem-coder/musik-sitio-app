CREATE TABLE IF NOT EXISTS events (
  id CHAR(36) COLLATE utf8mb4_bin PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  event_type VARCHAR(40) NOT NULL DEFAULT 'class',
  starts_at DATETIME(6) NOT NULL,
  ends_at DATETIME(6),
  location VARCHAR(255),
  capacity INT UNSIGNED NOT NULL CHECK (capacity > 0),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  INDEX upcoming_events (active, starts_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reservations (
  id CHAR(36) COLLATE utf8mb4_bin PRIMARY KEY,
  event_id CHAR(36) COLLATE utf8mb4_bin NOT NULL,
  user_id CHAR(36) COLLATE utf8mb4_bin NOT NULL,
  status ENUM('confirmed','cancelled','attended','no_show') NOT NULL DEFAULT 'confirmed',
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  FOREIGN KEY (event_id) REFERENCES events(id),
  FOREIGN KEY (user_id) REFERENCES profiles(id),
  UNIQUE KEY one_per_attendee (event_id,user_id),
  INDEX event_count (event_id,status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS loyalty_rewards (
  id CHAR(36) COLLATE utf8mb4_bin PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  points_required INT UNSIGNED NOT NULL CHECK (points_required > 0),
  auto_unlock BOOLEAN NOT NULL DEFAULT TRUE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS loyalty_point_events (
  id CHAR(36) COLLATE utf8mb4_bin PRIMARY KEY,
  user_id CHAR(36) COLLATE utf8mb4_bin NOT NULL,
  points INT NOT NULL CHECK (points <> 0),
  reason VARCHAR(255) NOT NULL,
  source_type ENUM('purchase','course','admin','bonus') NOT NULL,
  source_id CHAR(36) COLLATE utf8mb4_bin,
  created_by CHAR(36) COLLATE utf8mb4_bin,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  FOREIGN KEY (user_id) REFERENCES profiles(id),
  FOREIGN KEY (created_by) REFERENCES accounts(id),
  UNIQUE KEY point_source (user_id,source_type,source_id),
  INDEX user_movements (user_id,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_rewards (
  user_id CHAR(36) COLLATE utf8mb4_bin NOT NULL,
  reward_id CHAR(36) COLLATE utf8mb4_bin NOT NULL,
  status ENUM('unlocked','assigned','delivered','cancelled') NOT NULL DEFAULT 'unlocked',
  assigned_by CHAR(36) COLLATE utf8mb4_bin,
  assigned_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  delivered_at DATETIME(6),
  notes TEXT,
  PRIMARY KEY (user_id,reward_id),
  FOREIGN KEY (user_id) REFERENCES profiles(id),
  FOREIGN KEY (reward_id) REFERENCES loyalty_rewards(id),
  FOREIGN KEY (assigned_by) REFERENCES accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO loyalty_rewards (id, title, description, points_required)
VALUES
  ('c166a001-61a4-4a61-bd15-000000000001', 'Acceso a Masterclass MUSIK', 'Entrada a una masterclass seleccionada', 500),
  ('c166a001-61a4-4a61-bd15-000000000002', '1 hora de clase particular', 'Encuentro individual con un docente MUSIK', 1000),
  ('c166a001-61a4-4a61-bd15-000000000003', '1 hora de grabación de video set', 'Cabina, equipamiento y espacio para grabar tu sesión', 2000)
ON DUPLICATE KEY UPDATE id = loyalty_rewards.id;
