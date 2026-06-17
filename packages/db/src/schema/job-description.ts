import * as pg from "drizzle-orm/pg-core";
import { generateId } from "@reactive-resume/utils/string";
import { user } from "./auth";

export const jobDescription = pg.pgTable(
  "job_description",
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
    title: pg.text("title").notNull(),
    company: pg.text("company"),
    jdText: pg.text("jd_text").notNull(),
    jdUrl: pg.text("jd_url"),
    screenshotStorageKey: pg.text("screenshot_storage_key"),
    requirements: pg.jsonb("requirements").$type<string[]>(),
    keywords: pg.jsonb("keywords").$type<string[]>(),
    createdAt: pg.timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: pg
      .timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    pg.index().on(t.userId),
    pg.index().on(t.createdAt.desc()),
  ],
);
