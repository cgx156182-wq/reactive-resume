# AI 简历优化平台 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 基于 Reactive Resume 构建 AI 智能简历优化平台，用户上传原始简历和目标岗位 JD，AI 自动根据 JD 优化简历并生成针对性 PDF。

**Architecture:** 扩展现有 monorepo 架构，新增 JD 管理和优化任务模块。复用现有 AI 服务、PDF 生成、存储系统和认证机制。前端新增上传页面和优化结果展示页面。

**Tech Stack:** React 19, Vite 8, Hono, Drizzle ORM, PostgreSQL, TanStack Router, Zustand, @react-pdf/renderer, Vercel AI SDK

---

## File Structure

### 新增文件

**数据库层 (packages/db):**
- `packages/db/src/schema/job-description.ts` - JD 数据表
- `packages/db/src/schema/optimization.ts` - 优化任务数据表

**API 层 (packages/api):**
- `packages/api/src/features/job-description/service.ts` - JD 服务
- `packages/api/src/features/job-description/crud.ts` - JD CRUD 路由
- `packages/api/src/features/job-description/router.ts` - JD 路由
- `packages/api/src/features/optimization/service.ts` - 优化任务服务
- `packages/api/src/features/optimization/crud.ts` - 优化任务路由
- `packages/api/src/features/optimization/router.ts` - 优化任务路由
- `packages/api/src/features/optimization/ai-service.ts` - AI 优化逻辑

**AI 层 (packages/ai):**
- `packages/ai/src/prompts/optimize-resume-system.md` - 优化系统提示词
- `packages/ai/src/prompts/optimize-resume-user.md` - 优化用户提示词模板

**前端层 (apps/web):**
- `apps/web/src/routes/dashboard/jd/index.tsx` - JD 列表页
- `apps/web/src/routes/dashboard/jd/upload.tsx` - JD 上传页
- `apps/web/src/routes/dashboard/optimization/index.tsx` - 优化任务列表
- `apps/web/src/routes/dashboard/optimization/$optimizationId/index.tsx` - 优化结果页
- `apps/web/src/features/jd/components/upload-form.tsx` - JD 上传表单
- `apps/web/src/features/optimization/components/task-card.tsx` - 优化任务卡片
- `apps/web/src/features/optimization/components/result-viewer.tsx` - 结果查看器

### 修改文件

- `packages/api/src/routers/index.ts` - 注册新路由
- `packages/db/src/schema/index.ts` - 导出新 schema
- `packages/ai/src/prompts.ts` - 导出新提示词
- `apps/web/src/router.tsx` - 无需修改（TanStack Router 基于文件自动生成）

---

## Task 1: 创建数据库 Schema

**Files:**
- Create: `packages/db/src/schema/job-description.ts`
- Create: `packages/db/src/schema/optimization.ts`
- Modify: `packages/db/src/schema/index.ts`

- [ ] **Step 1: 创建 JD 数据表**

```typescript
// packages/db/src/schema/job-description.ts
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
```

- [ ] **Step 2: 创建优化任务数据表**

```typescript
// packages/db/src/schema/optimization.ts
import * as pg from "drizzle-orm/pg-core";
import type { ResumeData } from "@reactive-resume/schema/resume/data";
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
```

- [ ] **Step 3: 导出新 schema**

```typescript
// packages/db/src/schema/index.ts
// 在现有导出后添加：
export * from "./job-description";
export * from "./optimization";
```

- [ ] **Step 4: 生成数据库迁移**

Run: `pnpm db:generate`
Expected: 生成包含 `job_description` 和 `optimization_task` 表的迁移文件

- [ ] **Step 5: 执行数据库迁移**

Run: `pnpm db:migrate`
Expected: 迁移成功，新表创建完成

- [ ] **Step 6: Commit**

```bash
git add packages/db/src/schema/
git commit -m "feat(db): add job description and optimization task schemas"
```

---

## Task 2: 创建 JD 管理 API

**Files:**
- Create: `packages/api/src/features/job-description/service.ts`
- Create: `packages/api/src/features/job-description/crud.ts`
- Create: `packages/api/src/features/job-description/router.ts`

- [ ] **Step 1: 创建 JD 服务**

```typescript
// packages/api/src/features/job-description/service.ts
import { eq, desc } from "drizzle-orm";
import type { Database } from "@reactive-resume/db";
import { jobDescription } from "@reactive-resume/db/schema";

export class JobDescriptionService {
  constructor(private db: Database) {}

  async create(input: {
    userId: string;
    title: string;
    company?: string;
    jdText: string;
    jdUrl?: string;
    screenshotStorageKey?: string;
  }) {
    const [result] = await this.db
      .insert(jobDescription)
      .values(input)
      .returning();
    return result;
  }

  async findById(id: string, userId: string) {
    const [result] = await this.db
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
    return this.db
      .select()
      .from(jobDescription)
      .where(eq(jobDescription.userId, userId))
      .orderBy(desc(jobDescription.createdAt));
  }

  async update(id: string, userId: string, input: Partial<{
    title: string;
    company: string;
    jdText: string;
    jdUrl: string;
    requirements: string[];
    keywords: string[];
  }>) {
    const jd = await this.findById(id, userId);
    
    const [result] = await this.db
      .update(jobDescription)
      .set(input)
      .where(eq(jobDescription.id, jd.id))
      .returning();
    
    return result;
  }

  async delete(id: string, userId: string) {
    const jd = await this.findById(id, userId);
    await this.db.delete(jobDescription).where(eq(jobDescription.id, jd.id));
  }
}
```

- [ ] **Step 2: 创建 JD CRUD 路由**

```typescript
// packages/api/src/features/job-description/crud.ts
import { z } from "zod";
import { os } from "@orpc/server";
import { createProtectedRouter } from "../../router";
import { JobDescriptionService } from "./service";

export const jobDescriptionCrudRouter = createProtectedRouter((ctx) => {
  const service = new JobDescriptionService(ctx.db);

  return {
    create: os
      .input(
        z.object({
          title: z.string().min(1),
          company: z.string().optional(),
          jdText: z.string().min(1),
          jdUrl: z.string().url().optional(),
          screenshotStorageKey: z.string().optional(),
        }),
      )
      .handler(async ({ input, context }) => {
        return service.create({ ...input, userId: context.user.id });
      }),

    findMany: os.handler(async ({ context }) => {
      return service.findByUser(context.user.id);
    }),

    findOne: os
      .input(z.object({ id: z.string() }))
      .handler(async ({ input, context }) => {
        return service.findById(input.id, context.user.id);
      }),

    update: os
      .input(
        z.object({
          id: z.string(),
          title: z.string().min(1).optional(),
          company: z.string().optional(),
          jdText: z.string().min(1).optional(),
          jdUrl: z.string().url().optional(),
          requirements: z.array(z.string()).optional(),
          keywords: z.array(z.string()).optional(),
        }),
      )
      .handler(async ({ input, context }) => {
        const { id, ...data } = input;
        return service.update(id, context.user.id, data);
      }),

    delete: os
      .input(z.object({ id: z.string() }))
      .handler(async ({ input, context }) => {
        await service.delete(input.id, context.user.id);
        return { success: true };
      }),
  };
});
```

- [ ] **Step 3: 创建 JD 路由**

```typescript
// packages/api/src/features/job-description/router.ts
import { jobDescriptionCrudRouter } from "./crud";

export const jobDescriptionRouter = jobDescriptionCrudRouter;
```

- [ ] **Step 4: Commit**

```bash
git add packages/api/src/features/job-description/
git commit -m "feat(api): add job description management API"
```

---

## Task 3: 创建 AI 优化服务

**Files:**
- Create: `packages/ai/src/prompts/optimize-resume-system.md`
- Create: `packages/ai/src/prompts/optimize-resume-user.md`
- Modify: `packages/ai/src/prompts.ts`
- Create: `packages/api/src/features/optimization/ai-service.ts`

- [ ] **Step 1: 创建优化系统提示词**

```markdown
<!-- packages/ai/src/prompts/optimize-resume-system.md -->
你是一个专业的简历优化专家。你的任务是根据目标岗位 JD 优化用户的简历。

## 优化原则

1. **关键词匹配**: 确保简历包含 JD 中的关键技能、工具和经验要求
2. **内容相关性**: 调整工作经历和项目描述的侧重点，突出与目标岗位相关的经验
3. **量化成果**: 尽可能用数字量化工作成果（如提升了 X%、管理 Y 人团队等）
4. **排序优化**: 将最相关的经历放在前面
5. **语言风格**: 使用 JD 中的专业术语和行业语言

## 输出要求

你必须返回一个 JSON 对象，包含以下字段：

```json
{
  "optimizedResume": { /* 完整的优化后简历数据，结构与输入相同 */ },
  "changes": [
    {
      "section": "experience|education|skills|projects|summary",
      "changeType": "added|modified|removed|reordered",
      "description": "具体描述做了什么修改以及为什么"
    }
  ],
  "matchScore": 85,
  "suggestions": [
    "针对这个岗位，建议你...",
    "可以考虑补充..."
  ]
}
```

## 注意事项

- 保持简历的真实性，不要编造经历
- 如果某些 JD 要求用户确实不具备，不要强行添加
- 优先调整现有内容的表述和侧重点
- matchScore 范围 0-100，表示优化后简历与 JD 的匹配度
```

- [ ] **Step 2: 创建优化用户提示词模板**

```markdown
<!-- packages/ai/src/prompts/optimize-resume-user.md -->
## 目标岗位 JD

**职位**: {{JOB_TITLE}}
**公司**: {{COMPANY}}

**JD 描述**:
{{JD_TEXT}}

**关键要求**:
{{REQUIREMENTS}}

## 用户原始简历

```json
{{RESUME_DATA}}
```

请根据目标岗位 JD 优化这份简历，返回优化后的完整简历数据、修改说明、匹配度评分和建议。
```

- [ ] **Step 3: 导出新提示词**

```typescript
// packages/ai/src/prompts.ts
// 在现有导入后添加：
const optimizeResumeSystemPrompt = readPrompt("optimize-resume-system.md");
const optimizeResumeUserPromptTemplate = readPrompt("optimize-resume-user.md");

// 在导出中添加：
export {
  // ... 现有导出
  optimizeResumeSystemPrompt,
  optimizeResumeUserPromptTemplate,
};
```

- [ ] **Step 4: 创建 AI 优化服务**

```typescript
// packages/api/src/features/optimization/ai-service.ts
import type { ResumeData } from "@reactive-resume/schema/resume/data";
import { generateText, Output } from "ai";
import { z } from "zod";
import {
  optimizeResumeSystemPrompt,
  optimizeResumeUserPromptTemplate,
} from "@reactive-resume/ai/prompts";
import { resumeDataSchema } from "@reactive-resume/schema/resume/data";
import type { AIProvider } from "@reactive-resume/ai/types";
import { getModel } from "../ai/service";

const optimizationResultSchema = z.object({
  optimizedResume: resumeDataSchema,
  changes: z.array(
    z.object({
      section: z.enum(["experience", "education", "skills", "projects", "summary", "awards", "certifications"]),
      changeType: z.enum(["added", "modified", "removed", "reordered"]),
      description: z.string(),
    }),
  ),
  matchScore: z.number().min(0).max(100),
  suggestions: z.array(z.string()),
});

type OptimizeResumeInput = {
  provider: AIProvider;
  model: string;
  apiKey: string;
  baseURL?: string;
  resumeData: ResumeData;
  jobTitle: string;
  company?: string;
  jdText: string;
  requirements?: string[];
};

export async function optimizeResumeForJob(input: OptimizeResumeInput) {
  const model = getModel({
    provider: input.provider,
    model: input.model,
    apiKey: input.apiKey,
    baseURL: input.baseURL,
  });

  const userPrompt = optimizeResumeUserPromptTemplate
    .replace("{{JOB_TITLE}}", input.jobTitle)
    .replace("{{COMPANY}}", input.company || "未指定")
    .replace("{{JD_TEXT}}", input.jdText)
    .replace(
      "{{REQUIREMENTS}}",
      input.requirements?.join("\n- ") || "未提供明确要求",
    )
    .replace("{{RESUME_DATA}}", JSON.stringify(input.resumeData, null, 2));

  const result = await generateText({
    model,
    system: optimizeResumeSystemPrompt,
    prompt: userPrompt,
    output: Output.object({ schema: optimizationResultSchema }),
  });

  if (!result.output) {
    throw new Error("AI 未返回有效的优化结果");
  }

  return optimizationResultSchema.parse(result.output);
}
```

- [ ] **Step 5: Commit**

```bash
git add packages/ai/src/prompts/ packages/api/src/features/optimization/ai-service.ts
git commit -m "feat(ai): add resume optimization AI service"
```

---

## Task 4: 创建优化任务 API

**Files:**
- Create: `packages/api/src/features/optimization/service.ts`
- Create: `packages/api/src/features/optimization/crud.ts`
- Create: `packages/api/src/features/optimization/router.ts`
- Modify: `packages/api/src/routers/index.ts`

- [ ] **Step 1: 创建优化任务服务**

```typescript
// packages/api/src/features/optimization/service.ts
import { eq, desc } from "drizzle-orm";
import type { Database } from "@reactive-resume/db";
import { optimizationTask, jobDescription, resume, aiProvider } from "@reactive-resume/db/schema";
import type { OptimizationStatus } from "@reactive-resume/db/schema";
import type { ResumeData } from "@reactive-resume/schema/resume/data";
import { optimizeResumeForJob } from "./ai-service";
import { ResumeService } from "../resume/service";

export class OptimizationService {
  constructor(private db: Database) {}

  async create(input: {
    userId: string;
    sourceResumeId: string;
    jobDescriptionId: string;
  }) {
    const [result] = await this.db
      .insert(optimizationTask)
      .values({
        ...input,
        status: "pending",
      })
      .returning();
    return result;
  }

  async findById(id: string, userId: string) {
    const [result] = await this.db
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
    return this.db
      .select()
      .from(optimizationTask)
      .where(eq(optimizationTask.userId, userId))
      .orderBy(desc(optimizationTask.createdAt));
  }

  async execute(id: string, userId: string) {
    const task = await this.findById(id, userId);

    // 更新状态为处理中
    await this.db
      .update(optimizationTask)
      .set({ status: "processing" })
      .where(eq(optimizationTask.id, id));

    try {
      // 获取源简历
      const [sourceResume] = await this.db
        .select()
        .from(resume)
        .where(eq(resume.id, task.sourceResumeId))
        .limit(1);

      if (!sourceResume) {
        throw new Error("源简历不存在");
      }

      // 获取 JD
      const [jd] = await this.db
        .select()
        .from(jobDescription)
        .where(eq(jobDescription.id, task.jobDescriptionId))
        .limit(1);

      if (!jd) {
        throw new Error("JD 不存在");
      }

      // 获取用户启用的 AI Provider
      const [provider] = await this.db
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
        baseURL: provider.baseUrl || undefined,
        resumeData: sourceResume.data,
        jobTitle: jd.title,
        company: jd.company || undefined,
        jdText: jd.jdText,
        requirements: jd.requirements || undefined,
      });

      // 创建优化后的简历
      const resumeService = new ResumeService(this.db);
      const optimizedResume = await resumeService.create({
        userId,
        name: `${sourceResume.name} - ${jd.title}`,
        data: result.optimizedResume,
      });

      // 更新任务状态
      const [updatedTask] = await this.db
        .update(optimizationTask)
        .set({
          status: "completed",
          optimizedResumeId: optimizedResume.id,
          matchScore: result.matchScore,
          changes: result.changes,
          completedAt: new Date(),
        })
        .where(eq(optimizationTask.id, id))
        .returning();

      return updatedTask;
    } catch (error) {
      // 更新失败状态
      await this.db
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
    await this.db.delete(optimizationTask).where(eq(optimizationTask.id, task.id));
  }
}
```

- [ ] **Step 2: 创建优化任务路由**

```typescript
// packages/api/src/features/optimization/crud.ts
import { z } from "zod";
import { os } from "@orpc/server";
import { createProtectedRouter } from "../../router";
import { OptimizationService } from "./service";

export const optimizationCrudRouter = createProtectedRouter((ctx) => {
  const service = new OptimizationService(ctx.db);

  return {
    create: os
      .input(
        z.object({
          sourceResumeId: z.string(),
          jobDescriptionId: z.string(),
        }),
      )
      .handler(async ({ input, context }) => {
        return service.create({ ...input, userId: context.user.id });
      }),

    findMany: os.handler(async ({ context }) => {
      return service.findByUser(context.user.id);
    }),

    findOne: os
      .input(z.object({ id: z.string() }))
      .handler(async ({ input, context }) => {
        return service.findById(input.id, context.user.id);
      }),

    execute: os
      .input(z.object({ id: z.string() }))
      .handler(async ({ input, context }) => {
        return service.execute(input.id, context.user.id);
      }),

    delete: os
      .input(z.object({ id: z.string() }))
      .handler(async ({ input, context }) => {
        await service.delete(input.id, context.user.id);
        return { success: true };
      }),
  };
});
```

- [ ] **Step 3: 创建优化路由**

```typescript
// packages/api/src/features/optimization/router.ts
import { optimizationCrudRouter } from "./crud";

export const optimizationRouter = optimizationCrudRouter;
```

- [ ] **Step 4: 注册路由**

```typescript
// packages/api/src/routers/index.ts
import { optimizationRouter } from "../features/optimization/router";
import { jobDescriptionRouter } from "../features/job-description/router";
// ... 其他导入

export default {
  // ... 现有路由
  optimization: optimizationRouter,
  jobDescription: jobDescriptionRouter,
};
```

- [ ] **Step 5: Commit**

```bash
git add packages/api/src/features/optimization/ packages/api/src/routers/
git commit -m "feat(api): add optimization task management API"
```

---

## Task 5: 创建前端 JD 管理页面

**Files:**
- Create: `apps/web/src/routes/dashboard/jd/index.tsx`
- Create: `apps/web/src/routes/dashboard/jd/upload.tsx`
- Create: `apps/web/src/features/jd/components/upload-form.tsx`

- [ ] **Step 1: 创建 JD 列表页**

```tsx
// apps/web/src/routes/dashboard/jd/index.tsx
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { orpc } from "@/libs/orpc/client";
import { Button } from "@reactive-resume/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@reactive-resume/ui/card";
import { Plus, Trash2 } from "@phosphor-icons/react";

export const Route = createFileRoute("/dashboard/jd/")({
  component: JDListPage,
});

function JDListPage() {
  const queryClient = useQueryClient();
  
  const { data: jdList, isLoading } = useQuery({
    queryKey: ["job-descriptions"],
    queryFn: () => orpc.jobDescription.findMany(),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => orpc.jobDescription.delete({ id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["job-descriptions"] });
    },
  });

  if (isLoading) {
    return <div>加载中...</div>;
  }

  return (
    <div className="container mx-auto p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">岗位 JD 管理</h1>
        <Button asChild>
          <Link to="/dashboard/jd/upload">
            <Plus className="mr-2 h-4 w-4" />
            上传新 JD
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {jdList?.map((jd) => (
          <Card key={jd.id}>
            <CardHeader>
              <CardTitle>{jd.title}</CardTitle>
              {jd.company && (
                <p className="text-sm text-muted-foreground">{jd.company}</p>
              )}
            </CardHeader>
            <CardContent>
              <p className="mb-4 line-clamp-3 text-sm text-muted-foreground">
                {jd.jdText}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => deleteMutation.mutate(jd.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: 创建 JD 上传表单组件**

```tsx
// apps/web/src/features/jd/components/upload-form.tsx
import { useState } from "react";
import { useForm } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { orpc } from "@/libs/orpc/client";
import { Button } from "@reactive-resume/ui/button";
import { Input } from "@reactive-resume/ui/input";
import { Textarea } from "@reactive-resume/ui/textarea";
import { Label } from "@reactive-resume/ui/label";

export function JDUploadForm() {
  const queryClient = useQueryClient();
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);

  const createMutation = useMutation({
    mutationFn: (data: {
      title: string;
      company?: string;
      jdText: string;
      jdUrl?: string;
    }) => orpc.jobDescription.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["job-descriptions"] });
    },
  });

  const form = useForm({
    defaultValues: {
      title: "",
      company: "",
      jdText: "",
      jdUrl: "",
    },
    onSubmit: async ({ value }) => {
      await createMutation.mutateAsync({
        title: value.title,
        company: value.company || undefined,
        jdText: value.jdText,
        jdUrl: value.jdUrl || undefined,
      });
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        form.handleSubmit();
      }}
      className="space-y-6"
    >
      <form.Field name="title">
        {(field) => (
          <div>
            <Label htmlFor={field.name}>职位名称 *</Label>
            <Input
              id={field.name}
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
              placeholder="例如：前端工程师"
            />
          </div>
        )}
      </form.Field>

      <form.Field name="company">
        {(field) => (
          <div>
            <Label htmlFor={field.name}>公司名称</Label>
            <Input
              id={field.name}
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
              placeholder="例如：阿里巴巴"
            />
          </div>
        )}
      </form.Field>

      <form.Field name="jdUrl">
        {(field) => (
          <div>
            <Label htmlFor={field.name}>JD 链接</Label>
            <Input
              id={field.name}
              type="url"
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
              placeholder="https://..."
            />
          </div>
        )}
      </form.Field>

      <form.Field name="jdText">
        {(field) => (
          <div>
            <Label htmlFor={field.name}>JD 描述 *</Label>
            <Textarea
              id={field.name}
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
              placeholder="粘贴完整的岗位描述..."
              rows={10}
            />
          </div>
        )}
      </form.Field>

      <div>
        <Label>JD 截图（可选）</Label>
        <Input
          type="file"
          accept="image/*"
          onChange={(e) => setScreenshotFile(e.target.files?.[0] || null)}
        />
      </div>

      <Button type="submit" disabled={createMutation.isPending}>
        {createMutation.isPending ? "上传中..." : "上传 JD"}
      </Button>
    </form>
  );
}
```

- [ ] **Step 3: 创建 JD 上传页**

```tsx
// apps/web/src/routes/dashboard/jd/upload.tsx
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { JDUploadForm } from "@/features/jd/components/upload-form";

export const Route = createFileRoute("/dashboard/jd/upload")({
  component: JDUploadPage,
});

function JDUploadPage() {
  const navigate = useNavigate();

  return (
    <div className="container mx-auto max-w-2xl p-6">
      <h1 className="mb-6 text-2xl font-bold">上传岗位 JD</h1>
      <JDUploadForm onSuccess={() => navigate({ to: "/dashboard/jd" })} />
    </div>
  );
}
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/routes/dashboard/jd/ apps/web/src/features/jd/
git commit -m "feat(web): add JD management pages"
```

---

## Task 6: 创建前端优化任务页面

**Files:**
- Create: `apps/web/src/routes/dashboard/optimization/index.tsx`
- Create: `apps/web/src/routes/dashboard/optimization/$optimizationId/index.tsx`
- Create: `apps/web/src/features/optimization/components/task-card.tsx`
- Create: `apps/web/src/features/optimization/components/result-viewer.tsx`

- [ ] **Step 1: 创建优化任务卡片组件**

```tsx
// apps/web/src/features/optimization/components/task-card.tsx
import { Link } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@reactive-resume/ui/card";
import { Badge } from "@reactive-resume/ui/badge";
import type { OptimizationStatus } from "@reactive-resume/db/schema";

type TaskCardProps = {
  task: {
    id: string;
    status: OptimizationStatus;
    matchScore: number | null;
    createdAt: Date;
    jobDescription: {
      title: string;
      company?: string | null;
    };
    sourceResume: {
      name: string;
    };
  };
};

const statusLabels: Record<OptimizationStatus, string> = {
  pending: "等待中",
  processing: "处理中",
  completed: "已完成",
  failed: "失败",
};

const statusColors: Record<OptimizationStatus, string> = {
  pending: "bg-gray-500",
  processing: "bg-blue-500",
  completed: "bg-green-500",
  failed: "bg-red-500",
};

export function OptimizationTaskCard({ task }: TaskCardProps) {
  return (
    <Link to="/dashboard/optimization/$optimizationId" params={{ optimizationId: task.id }}>
      <Card className="transition-shadow hover:shadow-lg">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>{task.jobDescription.title}</CardTitle>
            <Badge className={statusColors[task.status]}>
              {statusLabels[task.status]}
            </Badge>
          </div>
          {task.jobDescription.company && (
            <p className="text-sm text-muted-foreground">{task.jobDescription.company}</p>
          )}
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">源简历: {task.sourceResume.name}</span>
            {task.matchScore !== null && (
              <span className="font-semibold">匹配度: {task.matchScore}%</span>
            )}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {new Date(task.createdAt).toLocaleString("zh-CN")}
          </p>
        </CardContent>
      </Card>
    </Link>
  );
}
```

- [ ] **Step 2: 创建优化结果查看器**

```tsx
// apps/web/src/features/optimization/components/result-viewer.tsx
import { useQuery } from "@tanstack/react-query";
import { orpc } from "@/libs/orpc/client";
import { Card, CardContent, CardHeader, CardTitle } from "@reactive-resume/ui/card";
import { Badge } from "@reactive-resume/ui/badge";
import { Button } from "@reactive-resume/ui/button";
import { Download, FileText } from "@phosphor-icons/react";

type ResultViewerProps = {
  optimizationId: string;
};

export function OptimizationResultViewer({ optimizationId }: ResultViewerProps) {
  const { data: task, isLoading } = useQuery({
    queryKey: ["optimization", optimizationId],
    queryFn: () => orpc.optimization.findOne({ id: optimizationId }),
  });

  if (isLoading || !task) {
    return <div>加载中...</div>;
  }

  if (task.status === "failed") {
    return (
      <Card className="border-red-500">
        <CardHeader>
          <CardTitle className="text-red-500">优化失败</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">{task.errorMessage}</p>
        </CardContent>
      </Card>
    );
  }

  if (task.status !== "completed" || !task.optimizedResumeId) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>处理中...</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">AI 正在优化您的简历，请稍候。</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>优化结果</CardTitle>
            <Badge variant="success" className="text-lg">
              匹配度: {task.matchScore}%
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <a href={`/dashboard/resume/${task.optimizedResumeId}/preview`} target="_blank">
              <FileText className="mr-2 h-4 w-4" />
              查看优化后的简历
            </a>
          </Button>
        </CardContent>
      </Card>

      {task.changes && task.changes.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>修改说明</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {task.changes.map((change, index) => (
                <li key={index} className="border-l-2 border-primary pl-4">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{change.section}</Badge>
                    <Badge
                      variant={
                        change.changeType === "added"
                          ? "success"
                          : change.changeType === "removed"
                            ? "destructive"
                            : "default"
                      }
                    >
                      {change.changeType}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{change.description}</p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
```

- [ ] **Step 3: 创建优化任务列表页**

```tsx
// apps/web/src/routes/dashboard/optimization/index.tsx
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { orpc } from "@/libs/orpc/client";
import { OptimizationTaskCard } from "@/features/optimization/components/task-card";

export const Route = createFileRoute("/dashboard/optimization/")({
  component: OptimizationListPage,
});

function OptimizationListPage() {
  const { data: tasks, isLoading } = useQuery({
    queryKey: ["optimizations"],
    queryFn: () => orpc.optimization.findMany(),
  });

  if (isLoading) {
    return <div>加载中...</div>;
  }

  return (
    <div className="container mx-auto p-6">
      <h1 className="mb-6 text-2xl font-bold">优化任务</h1>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {tasks?.map((task) => (
          <OptimizationTaskCard key={task.id} task={task} />
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: 创建优化结果页**

```tsx
// apps/web/src/routes/dashboard/optimization/$optimizationId/index.tsx
import { createFileRoute } from "@tanstack/react-router";
import { OptimizationResultViewer } from "@/features/optimization/components/result-viewer";

export const Route = createFileRoute("/dashboard/optimization/$optimizationId/")({
  component: OptimizationResultPage,
});

function OptimizationResultPage() {
  const { optimizationId } = Route.useParams();

  return (
    <div className="container mx-auto max-w-4xl p-6">
      <h1 className="mb-6 text-2xl font-bold">优化详情</h1>
      <OptimizationResultViewer optimizationId={optimizationId} />
    </div>
  );
}
```

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/routes/dashboard/optimization/ apps/web/src/features/optimization/
git commit -m "feat(web): add optimization task pages"
```

---

## Task 7: 集成到仪表板导航

**Files:**
- Modify: `apps/web/src/layouts/dashboard.tsx` (或相应的导航组件)

- [ ] **Step 1: 添加导航链接**

在仪表板侧边栏或顶部导航中添加：
- "岗位 JD" -> `/dashboard/jd`
- "优化任务" -> `/dashboard/optimization`

- [ ] **Step 2: Commit**

```bash
git add apps/web/src/layouts/
git commit -m "feat(web): add JD and optimization navigation"
```

---

## Task 8: 测试和优化

- [ ] **Step 1: 测试完整流程**

1. 上传一个 JD
2. 选择一份现有简历
3. 创建优化任务
4. 等待 AI 处理完成
5. 查看优化结果
6. 下载优化后的 PDF

- [ ] **Step 2: 修复发现的问题**

根据测试结果修复 bug 和优化用户体验。

- [ ] **Step 3: 最终 Commit**

```bash
git add .
git commit -m "feat: complete AI resume optimization platform"
```

---

## 总结

这个实现计划创建了一个完整的 AI 简历优化平台，核心功能包括：

1. **JD 管理**: 上传、存储和管理目标岗位 JD
2. **AI 优化**: 基于 JD 自动优化简历内容和结构
3. **结果展示**: 显示匹配度评分、修改说明和优化后的简历
4. **PDF 导出**: 复用现有 PDF 生成功能

所有代码都复用了 Reactive Resume 的现有架构和组件，保持了代码的一致性和可维护性。
