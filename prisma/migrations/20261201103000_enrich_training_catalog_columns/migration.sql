-- Enrich training_catalog with real catalog columns: entity, raw_title, category, tna_status
ALTER TABLE "training_catalog"
  ADD COLUMN IF NOT EXISTS "entity" TEXT NOT NULL DEFAULT 'BC',
  ADD COLUMN IF NOT EXISTS "raw_title" TEXT,
  ADD COLUMN IF NOT EXISTS "category" TEXT NOT NULL DEFAULT 'Training',
  ADD COLUMN IF NOT EXISTS "tna_status" TEXT NOT NULL DEFAULT 'TNA',
  ALTER COLUMN "cost" SET DEFAULT 0,
  ALTER COLUMN "total_cost" SET DEFAULT 0,
  ALTER COLUMN "budget_code" SET DEFAULT 'TNA-2026',
  ALTER COLUMN "schedule_date" SET DEFAULT 'Sesuai Jadwal 2026',
  ALTER COLUMN "pre_assessment_required" SET DEFAULT 'Opsional - Pre-Training Survey';

CREATE INDEX IF NOT EXISTS "training_catalog_entity_idx" ON "training_catalog"("entity");
CREATE INDEX IF NOT EXISTS "training_catalog_category_idx" ON "training_catalog"("category");
CREATE INDEX IF NOT EXISTS "training_catalog_tna_status_idx" ON "training_catalog"("tna_status");
