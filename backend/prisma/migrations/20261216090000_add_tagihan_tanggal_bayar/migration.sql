-- AlterTable
ALTER TABLE `tagihan` ADD COLUMN `tanggal_bayar` DATE NULL;

-- Backfill: tagihan yang sudah lunas memakai tanggal update terakhir sebagai tanggal bayar.
UPDATE `tagihan`
SET `tanggal_bayar` = DATE(`updated_at`)
WHERE `status` = 'LUNAS' AND `tanggal_bayar` IS NULL;
