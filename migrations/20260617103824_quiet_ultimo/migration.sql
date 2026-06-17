CREATE TABLE "job_description" (
	"id" text PRIMARY KEY,
	"user_id" text NOT NULL,
	"title" text NOT NULL,
	"company" text,
	"jd_text" text NOT NULL,
	"jd_url" text,
	"screenshot_storage_key" text,
	"requirements" jsonb,
	"keywords" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "optimization_task" (
	"id" text PRIMARY KEY,
	"user_id" text NOT NULL,
	"source_resume_id" text NOT NULL,
	"job_description_id" text NOT NULL,
	"optimized_resume_id" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"match_score" integer,
	"changes" jsonb,
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "job_description_user_id_index" ON "job_description" ("user_id");--> statement-breakpoint
CREATE INDEX "job_description_created_at_index" ON "job_description" ("created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "optimization_task_user_id_index" ON "optimization_task" ("user_id");--> statement-breakpoint
CREATE INDEX "optimization_task_status_index" ON "optimization_task" ("status");--> statement-breakpoint
CREATE INDEX "optimization_task_source_resume_id_index" ON "optimization_task" ("source_resume_id");--> statement-breakpoint
CREATE INDEX "optimization_task_job_description_id_index" ON "optimization_task" ("job_description_id");--> statement-breakpoint
CREATE INDEX "optimization_task_created_at_index" ON "optimization_task" ("created_at" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "job_description" ADD CONSTRAINT "job_description_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "optimization_task" ADD CONSTRAINT "optimization_task_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "optimization_task" ADD CONSTRAINT "optimization_task_source_resume_id_resume_id_fkey" FOREIGN KEY ("source_resume_id") REFERENCES "resume"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "optimization_task" ADD CONSTRAINT "optimization_task_job_description_id_job_description_id_fkey" FOREIGN KEY ("job_description_id") REFERENCES "job_description"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "optimization_task" ADD CONSTRAINT "optimization_task_optimized_resume_id_resume_id_fkey" FOREIGN KEY ("optimized_resume_id") REFERENCES "resume"("id") ON DELETE SET NULL;