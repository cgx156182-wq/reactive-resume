import { eq, desc } from "drizzle-orm";
import { db } from "@reactive-resume/db/client";
import { jobDescription } from "@reactive-resume/db/schema";

export class JobDescriptionService {
  async create(input: {
    userId: string;
    title: string;
    company?: string | undefined;
    jdText: string;
    jdUrl?: string | undefined;
    screenshotStorageKey?: string | undefined;
  }) {
    const [result] = await db
      .insert(jobDescription)
      .values(input)
      .returning();
    return result;
  }

  async findById(id: string, userId: string) {
    const [result] = await db
      .select()
      .from(jobDescription)
      .where(eq(jobDescription.id, id))
      .limit(1);
    
    if (!result || result.userId !== userId) {
      throw new Error("Job description not found");
    }
    
    return result;
  }

  async findByUser(userId: string) {
    return db
      .select()
      .from(jobDescription)
      .where(eq(jobDescription.userId, userId))
      .orderBy(desc(jobDescription.createdAt));
  }

  async update(id: string, userId: string, input: Partial<{
    title: string | undefined;
    company: string | undefined;
    jdText: string | undefined;
    jdUrl: string | undefined;
    requirements: string[] | undefined;
    keywords: string[] | undefined;
  }>) {
    const jd = await this.findById(id, userId);
    
    const [result] = await db
      .update(jobDescription)
      .set(input)
      .where(eq(jobDescription.id, jd.id))
      .returning();
    
    return result;
  }

  async delete(id: string, userId: string) {
    const jd = await this.findById(id, userId);
    await db.delete(jobDescription).where(eq(jobDescription.id, jd.id));
  }
}
