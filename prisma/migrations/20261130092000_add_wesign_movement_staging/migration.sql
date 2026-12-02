-- CreateTable: Staging table for raw WeSign Excel/CSV uploads before normalization & commit
CREATE TABLE IF NOT EXISTS "wesign_movement_staging" (
    "id" TEXT NOT NULL,
    "source_system" TEXT NOT NULL DEFAULT 'WESIGN',
    "source_file" TEXT,
    "detected_format" TEXT NOT NULL DEFAULT 'xlsx',
    "sheet_name" TEXT,
    "sync_mode" TEXT NOT NULL DEFAULT 'smart_insert',
    "status" TEXT NOT NULL DEFAULT 'STAGED',
    "received_rows" INTEGER NOT NULL DEFAULT 0,
    "deduplicated_rows" INTEGER NOT NULL DEFAULT 0,
    "duplicates_collapsed" INTEGER NOT NULL DEFAULT 0,
    "incomplete_draft_rows" INTEGER NOT NULL DEFAULT 0,
    "inserted_count" INTEGER NOT NULL DEFAULT 0,
    "updated_count" INTEGER NOT NULL DEFAULT 0,
    "skipped_count" INTEGER NOT NULL DEFAULT 0,
    "raw_rows" JSONB,
    "normalized_preview" JSONB,
    "errors" JSONB,
    "created_by" TEXT,
    "committed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wesign_movement_staging_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "wesign_movement_staging_status_idx" ON "wesign_movement_staging"("status");
CREATE INDEX IF NOT EXISTS "wesign_movement_staging_created_at_idx" ON "wesign_movement_staging"("created_at");
