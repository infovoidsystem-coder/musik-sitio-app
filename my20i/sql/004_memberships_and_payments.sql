CREATE TABLE IF NOT EXISTS membership_plans (
  id CHAR(36) COLLATE utf8mb4_bin PRIMARY KEY,
  name VARCHAR(190) NOT NULL,
  description TEXT,
  price_ars DECIMAL(12,2) NOT NULL CHECK (price_ars >= 0),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS memberships (
  id CHAR(36) COLLATE utf8mb4_bin PRIMARY KEY,
  user_id CHAR(36) COLLATE utf8mb4_bin NOT NULL,
  plan_id CHAR(36) COLLATE utf8mb4_bin NOT NULL,
  status ENUM('pending','active','paused','cancelled','expired') NOT NULL DEFAULT 'pending',
  starts_at DATETIME(6),
  ends_at DATETIME(6),
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  UNIQUE KEY membership_owner (id, user_id),
  INDEX user_memberships (user_id, status),
  FOREIGN KEY (user_id) REFERENCES profiles(id),
  FOREIGN KEY (plan_id) REFERENCES membership_plans(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payments (
  id CHAR(36) COLLATE utf8mb4_bin PRIMARY KEY,
  user_id CHAR(36) COLLATE utf8mb4_bin NOT NULL,
  membership_id CHAR(36) COLLATE utf8mb4_bin,
  enrollment_id CHAR(36) COLLATE utf8mb4_bin,
  provider VARCHAR(64) NOT NULL,
  provider_payment_id VARCHAR(190),
  provider_preference_id VARCHAR(190),
  external_reference VARCHAR(190) UNIQUE,
  amount_ars DECIMAL(12,2) NOT NULL CHECK (amount_ars >= 0),
  status ENUM('pending','approved','rejected','refunded','cancelled') NOT NULL DEFAULT 'pending',
  status_detail VARCHAR(190),
  paid_at DATETIME(6),
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  UNIQUE KEY provider_payment (provider, provider_payment_id),
  INDEX enrollment_payment (enrollment_id, user_id, status),
  FOREIGN KEY (user_id) REFERENCES profiles(id),
  FOREIGN KEY (membership_id, user_id) REFERENCES memberships(id, user_id),
  FOREIGN KEY (enrollment_id) REFERENCES enrollments(id),
  CHECK (membership_id IS NOT NULL OR enrollment_id IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
