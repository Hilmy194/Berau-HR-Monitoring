-- CreateTable
CREATE TABLE IF NOT EXISTS "presentation_sessions" (
    "id" TEXT NOT NULL,
    "participant_name" TEXT NOT NULL,
    "participant_nik" TEXT,
    "participant_dept" TEXT NOT NULL,
    "presentation_type" TEXT NOT NULL DEFAULT 'Coaching',
    "title" TEXT,
    "presentation_date" TIMESTAMP(3) NOT NULL,
    "presentation_time" TEXT,
    "location" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "final_result" TEXT,
    "created_by_id" TEXT,
    "created_by_name" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "presentation_sessions_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "presentation_sessions" ADD COLUMN IF NOT EXISTS "presentation_time" TEXT;
ALTER TABLE "presentation_sessions" ADD COLUMN IF NOT EXISTS "location" TEXT;
ALTER TABLE "presentation_sessions" ADD COLUMN IF NOT EXISTS "final_result" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "presentation_panelist_assignments" (
    "id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "panelist_nik" TEXT,
    "panelist_name" TEXT NOT NULL,
    "panelist_email" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "email_sent" BOOLEAN NOT NULL DEFAULT false,
    "email_sent_at" TIMESTAMP(3),
    "email_error" TEXT,
    "submitted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "presentation_panelist_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "presentation_ai_summaries" (
    "id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "evaluation_count" INTEGER NOT NULL,
    "overall_average" DOUBLE PRECISION NOT NULL,
    "overall_summary" TEXT NOT NULL,
    "category_summaries" JSONB NOT NULL,
    "strengths_summary" TEXT NOT NULL,
    "weakness_summary" TEXT NOT NULL,
    "recommendation" TEXT NOT NULL,
    "model_used" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "presentation_ai_summaries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "panelist_coaching_evaluations" (
    "id" TEXT NOT NULL,
    "session_id" TEXT,
    "presentation_date" TIMESTAMP(3) NOT NULL,
    "panelist_name" TEXT NOT NULL,
    "panelist_email" TEXT,
    "participant_name" TEXT NOT NULL,
    "participant_key" TEXT NOT NULL,
    "participant_dept" TEXT NOT NULL,
    "scores" JSONB NOT NULL,
    "average_score" DOUBLE PRECISION NOT NULL,
    "dimension_averages" JSONB NOT NULL,
    "strength" TEXT,
    "weakness" TEXT,
    "conclusion" TEXT NOT NULL,
    "additional_note" TEXT,
    "submitted_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "panelist_coaching_evaluations_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "panelist_coaching_evaluations" ADD COLUMN IF NOT EXISTS "session_id" TEXT;
ALTER TABLE "panelist_coaching_evaluations" ADD COLUMN IF NOT EXISTS "panelist_email" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "panelist_coaching_ai_summaries" (
    "id" TEXT NOT NULL,
    "participant_key" TEXT NOT NULL,
    "participant_name" TEXT NOT NULL,
    "evaluation_count" INTEGER NOT NULL,
    "overall_average" DOUBLE PRECISION NOT NULL,
    "summary_text" TEXT NOT NULL,
    "strengths_summary" TEXT NOT NULL,
    "weakness_summary" TEXT NOT NULL,
    "recommendation" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "panelist_coaching_ai_summaries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "presentation_sessions_presentation_date_idx" ON "presentation_sessions"("presentation_date");
CREATE INDEX IF NOT EXISTS "presentation_sessions_status_idx" ON "presentation_sessions"("status");
CREATE INDEX IF NOT EXISTS "presentation_panelist_assignments_session_id_idx" ON "presentation_panelist_assignments"("session_id");
CREATE INDEX IF NOT EXISTS "presentation_panelist_assignments_panelist_email_idx" ON "presentation_panelist_assignments"("panelist_email");
CREATE UNIQUE INDEX IF NOT EXISTS "presentation_ai_summaries_session_id_key" ON "presentation_ai_summaries"("session_id");
CREATE INDEX IF NOT EXISTS "panelist_coaching_evaluations_session_id_idx" ON "panelist_coaching_evaluations"("session_id");
CREATE INDEX IF NOT EXISTS "panelist_coaching_evaluations_participant_key_idx" ON "panelist_coaching_evaluations"("participant_key");
CREATE INDEX IF NOT EXISTS "panelist_coaching_evaluations_presentation_date_idx" ON "panelist_coaching_evaluations"("presentation_date");
CREATE UNIQUE INDEX IF NOT EXISTS "panelist_coaching_ai_summaries_participant_key_key" ON "panelist_coaching_ai_summaries"("participant_key");

-- AddForeignKey (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'presentation_panelist_assignments_session_id_fkey'
  ) THEN
    ALTER TABLE "presentation_panelist_assignments"
      ADD CONSTRAINT "presentation_panelist_assignments_session_id_fkey"
      FOREIGN KEY ("session_id") REFERENCES "presentation_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'presentation_ai_summaries_session_id_fkey'
  ) THEN
    ALTER TABLE "presentation_ai_summaries"
      ADD CONSTRAINT "presentation_ai_summaries_session_id_fkey"
      FOREIGN KEY ("session_id") REFERENCES "presentation_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'panelist_coaching_evaluations_session_id_fkey'
  ) THEN
    ALTER TABLE "panelist_coaching_evaluations"
      ADD CONSTRAINT "panelist_coaching_evaluations_session_id_fkey"
      FOREIGN KEY ("session_id") REFERENCES "presentation_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
