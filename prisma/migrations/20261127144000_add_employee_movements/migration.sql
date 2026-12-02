-- CreateTable
CREATE TABLE IF NOT EXISTS "employee_movements" (
    "id" TEXT NOT NULL,
    "external_key" TEXT NOT NULL,
    "employee_nik" TEXT NOT NULL,
    "employee_name" TEXT NOT NULL,
    "request_date" DATE,
    "request_date_raw" TEXT,
    "current_group_bu" TEXT,
    "new_group_bu" TEXT,
    "current_company_code" TEXT,
    "new_company_code" TEXT,
    "current_division" TEXT,
    "new_division" TEXT,
    "current_department" TEXT,
    "new_department" TEXT,
    "current_section" TEXT,
    "new_section" TEXT,
    "current_position" TEXT,
    "new_position" TEXT,
    "current_level" TEXT,
    "new_level" TEXT,
    "current_spv" TEXT,
    "new_spv" TEXT,
    "current_work_location" TEXT,
    "new_work_location" TEXT,
    "current_hrbp" TEXT,
    "new_hrbp" TEXT,
    "current_point_of_hiring" TEXT,
    "new_point_of_hiring" TEXT,
    "current_bu_head" TEXT,
    "new_bu_head" TEXT,
    "reason_for_action" TEXT,
    "movement_category" TEXT NOT NULL DEFAULT 'MOVEMENT',
    "is_cross_division" BOOLEAN NOT NULL DEFAULT false,
    "is_cross_company" BOOLEAN NOT NULL DEFAULT false,
    "pic_name" TEXT,
    "raw_status" TEXT NOT NULL,
    "normalized_status" TEXT NOT NULL,
    "approval_total_stages" INTEGER NOT NULL DEFAULT 0,
    "approval_assigned_stages" INTEGER NOT NULL DEFAULT 0,
    "approval_completed_stages" INTEGER NOT NULL DEFAULT 0,
    "approval_progress_pct" INTEGER NOT NULL DEFAULT 0,
    "current_pending_stage" TEXT,
    "current_pending_approver" TEXT,
    "first_approval_date" DATE,
    "last_approval_date" DATE,
    "lead_time_days" INTEGER,
    "source_system" TEXT NOT NULL DEFAULT 'WESIGN',
    "source_file" TEXT,
    "raw_payload" JSONB,
    "synced_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "employee_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "employee_movement_approvals" (
    "id" TEXT NOT NULL,
    "movement_id" TEXT NOT NULL,
    "stage_order" INTEGER NOT NULL,
    "stage_key" TEXT NOT NULL,
    "stage_label" TEXT NOT NULL,
    "approver_name" TEXT,
    "approved_date" DATE,
    "approved_date_raw" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SKIPPED_OR_NA',

    CONSTRAINT "employee_movement_approvals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "employee_movements_external_key_key" ON "employee_movements"("external_key");
CREATE INDEX IF NOT EXISTS "employee_movements_employee_nik_idx" ON "employee_movements"("employee_nik");
CREATE INDEX IF NOT EXISTS "employee_movements_normalized_status_idx" ON "employee_movements"("normalized_status");
CREATE INDEX IF NOT EXISTS "employee_movements_reason_for_action_idx" ON "employee_movements"("reason_for_action");
CREATE INDEX IF NOT EXISTS "employee_movements_request_date_idx" ON "employee_movements"("request_date");
CREATE INDEX IF NOT EXISTS "employee_movements_current_pending_stage_idx" ON "employee_movements"("current_pending_stage");
CREATE INDEX IF NOT EXISTS "employee_movements_new_division_idx" ON "employee_movements"("new_division");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "employee_movement_approvals_movement_id_stage_order_key" ON "employee_movement_approvals"("movement_id", "stage_order");
CREATE INDEX IF NOT EXISTS "employee_movement_approvals_stage_key_status_idx" ON "employee_movement_approvals"("stage_key", "status");

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'employee_movement_approvals_movement_id_fkey'
  ) THEN
    ALTER TABLE "employee_movement_approvals"
      ADD CONSTRAINT "employee_movement_approvals_movement_id_fkey"
      FOREIGN KEY ("movement_id") REFERENCES "employee_movements"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

