import { z } from "zod";
import { protectedProcedure } from "../../context";
import { JobDescriptionService } from "./service";

const service = new JobDescriptionService();

export const jobDescriptionCrudRouter = {
  create: protectedProcedure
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

  list: protectedProcedure.handler(async ({ context }) => {
    return service.findByUser(context.user.id);
  }),

  getById: protectedProcedure
    .input(z.object({ id: z.string() }))
    .handler(async ({ input, context }) => {
      return service.findById(input.id, context.user.id);
    }),

  update: protectedProcedure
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

  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .handler(async ({ input, context }) => {
      await service.delete(input.id, context.user.id);
      return { success: true };
    }),
};
