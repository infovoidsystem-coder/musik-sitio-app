ALTER TABLE banners MODIFY section ENUM('home','news','club','downloads','courses') NOT NULL;

CREATE TABLE IF NOT EXISTS student_campus (
  user_id CHAR(36) COLLATE utf8mb4_bin PRIMARY KEY,
  practice_hours DECIMAL(7,2) NOT NULL DEFAULT 0,
  benefits TEXT,
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  FOREIGN KEY (user_id) REFERENCES profiles(id),
  CHECK (practice_hours >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE memberships ADD COLUMN IF NOT EXISTS payment_verified_at DATETIME(6);
