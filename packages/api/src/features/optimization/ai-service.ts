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
  baseURL?: string | undefined;
  resumeData: ResumeData;
  jobTitle: string;
  company?: string | undefined;
  jdText: string;
  requirements?: string[] | undefined;
};

export async function optimizeResumeForJob(input: OptimizeResumeInput) {
  const model = getModel({
    provider: input.provider,
    model: input.model,
    apiKey: input.apiKey,
    baseURL: input.baseURL || "",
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
