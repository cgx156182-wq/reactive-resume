import { eq, desc } from "drizzle-orm";
import { db } from "@reactive-resume/db/client";
import { optimizationTask, jobDescription, aiProvider } from "@reactive-resume/db/schema";
import { optimizeResumeForJob } from "./ai-service";
import { resumeService } from "../resume/service";

export class OptimizationService {
  async create(input: {
    userId: string;
    sourceResumeId: string;
    jobDescriptionId: string;
  }) {
    const [result] = await db
      .insert(optimizationTask)
      .values({
        ...input,
        status: "pending",
      })
      .returning();
    return result;
  }

  async findById(id: string, userId: string) {
    const [result] = await db
      .select()
      .from(optimizationTask)
      .where(eq(optimizationTask.id, id))
      .limit(1);

    if (!result || result.userId !== userId) {
      throw new Error("优化任务不存在");
    }

    return result;
  }

  async findByUser(userId: string) {
    return db
      .select()
      .from(optimizationTask)
      .where(eq(optimizationTask.userId, userId))
      .orderBy(desc(optimizationTask.createdAt));
  }

  async execute(id: string, userId: string, locale: string) {
    const task = await this.findById(id, userId);

    // 更新状态为处理中
    await db
      .update(optimizationTask)
      .set({ status: "processing" })
      .where(eq(optimizationTask.id, id));

    try {
      // 获取源简历
      const sourceResume = await resumeService.getById({
        id: task.sourceResumeId,
        userId,
      });

      // 获取 JD
      const [jd] = await db
        .select()
        .from(jobDescription)
        .where(eq(jobDescription.id, task.jobDescriptionId))
        .limit(1);

      if (!jd) {
        throw new Error("JD 不存在");
      }

      // 获取用户启用的 AI Provider
      const [provider] = await db
        .select()
        .from(aiProvider)
        .where(eq(aiProvider.userId, userId))
        .limit(1);

      if (!provider) {
        throw new Error("请先配置 AI Provider");
      }

      // 调用 AI 优化
      const result = await optimizeResumeForJob({
        provider: provider.provider as any,
        model: provider.model,
        apiKey: provider.encryptedApiKey, // 需要解密
        baseURL: provider.baseUrl || "",
        resumeData: sourceResume.data,
        jobTitle: jd.title,
        company: jd.company || undefined,
        jdText: jd.jdText,
        requirements: jd.requirements || undefined,
      });

      // 创建优化后的简历
      const optimizedResumeId = await resumeService.create({
        userId,
        name: `${sourceResume.name} - ${jd.title}`,
        slug: `optimized-${Date.now()}`,
        tags: [],
        locale: locale as any,
        data: result.optimizedResume,
      });

      // 更新任务状态
      const [updatedTask] = await db
        .update(optimizationTask)
        .set({
          status: "completed",
          optimizedResumeId: optimizedResumeId,
          matchScore: result.matchScore,
          changes: result.changes,
          completedAt: new Date(),
        })
        .where(eq(optimizationTask.id, id))
        .returning();

      return updatedTask;
    } catch (error) {
      // 更新失败状态
      await db
        .update(optimizationTask)
        .set({
          status: "failed",
          errorMessage: error instanceof Error ? error.message : "未知错误",
        })
        .where(eq(optimizationTask.id, id));

      throw error;
    }
  }

  async delete(id: string, userId: string) {
    const task = await this.findById(id, userId);
    await db.delete(optimizationTask).where(eq(optimizationTask.id, task.id));
  }
}
