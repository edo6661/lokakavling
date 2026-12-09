-- Table missing in some environments (marked migrated but never created)
CREATE TABLE IF NOT EXISTS `tahapan_proyek` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `progress_proyek_id` INTEGER NOT NULL,
    `nama_tahapan` VARCHAR(100) NOT NULL,
    `persentase` DECIMAL(5, 2) NOT NULL DEFAULT 0,
    `deskripsi` TEXT NULL,
    `tanggal` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `foto` JSON NULL,
    `reported_by_id` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Idempotent foreign keys & index so fresh databases (where 0_init already created them) succeed
SET @fk1_exists = (
  SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE()
    AND TABLE_NAME = 'tahapan_proyek'
    AND CONSTRAINT_NAME = 'tahapan_proyek_progress_proyek_id_fkey'
);
SET @sql1 = IF(@fk1_exists = 0,
  'ALTER TABLE `tahapan_proyek` ADD CONSTRAINT `tahapan_proyek_progress_proyek_id_fkey` FOREIGN KEY (`progress_proyek_id`) REFERENCES `progress_proyek`(`id`) ON DELETE CASCADE ON UPDATE CASCADE',
  'SELECT 1'
);
PREPARE stmt1 FROM @sql1;
EXECUTE stmt1;
DEALLOCATE PREPARE stmt1;

SET @fk2_exists = (
  SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE()
    AND TABLE_NAME = 'tahapan_proyek'
    AND CONSTRAINT_NAME = 'tahapan_proyek_reported_by_id_fkey'
);
SET @sql2 = IF(@fk2_exists = 0,
  'ALTER TABLE `tahapan_proyek` ADD CONSTRAINT `tahapan_proyek_reported_by_id_fkey` FOREIGN KEY (`reported_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE',
  'SELECT 1'
);
PREPARE stmt2 FROM @sql2;
EXECUTE stmt2;
DEALLOCATE PREPARE stmt2;

SET @idx_exists = (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'tahapan_proyek'
    AND INDEX_NAME = 'tahapan_proyek_reported_by_id_fkey'
);
SET @sql3 = IF(@idx_exists = 0,
  'CREATE INDEX `tahapan_proyek_reported_by_id_fkey` ON `tahapan_proyek`(`reported_by_id`)',
  'SELECT 1'
);
PREPARE stmt3 FROM @sql3;
EXECUTE stmt3;
DEALLOCATE PREPARE stmt3;
