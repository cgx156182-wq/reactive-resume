import * as pg from "drizzle-orm/pg-core";
import { generateId } from "@reactive-resume/utils/string";
import { user } from "./auth";
import { resume } from "./resume";
import { jobDescription } from "./job-description";

export type OptimizationStatus = "pending" | "processing" | "completed" | "failed";

export const optimizationTask = pg.pgTable(
  "optimization_task",
  {
    id: pg
      .text("id")
      .notNull()
      .primaryKey()
      .$defaultFn(() => generateId()),
    userId: pg
      .text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    sourceResumeId: pg
      .text("source_resume_id")
      .notNull()
      .references(() => resume.id, { onDelete: "cascade" }),
    jobDescriptionId: pg
      .text("job_description_id")
      .notNull()
      .references(() => jobDescription.id, { onDelete: "cascade" }),
    optimizedResumeId: pg.text("optimized_resume_id").references(() => resume.id, { onDelete: "set null" }),
    status: pg.text("status").notNull().$type<OptimizationStatus>().default("pending"),
    matchScore: pg.integer("match_score"),
    changes: pg.jsonb("changes").$type<{
      section: string;
      changeType: "added" | "modified" | "removed" | "reordered";
      description: string;
    }[]>(),
    errorMessage: pg.text("error_message"),
    createdAt: pg.timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: pg
      .timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    completedAt: pg.timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [
    pg.index().on(t.userId),
    pg.index().on(t.status),
    pg.index().on(t.sourceResumeId),
    pg.index().on(t.jobDescriptionId),
    pg.index().on(t.createdAt.desc()),
  ],
);
