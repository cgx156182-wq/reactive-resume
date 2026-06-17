import { z } from "zod";
import { protectedProcedure } from "../../context";
import { OptimizationService } from "./service";

const service = new OptimizationService();

export const optimizationCrudRouter = {
  create: protectedProcedure
    .input(
      z.object({
        sourceResumeId: z.string(),
        jobDescriptionId: z.string(),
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

  execute: protectedProcedure
    .input(z.object({ id: z.string() }))
    .handler(async ({ input, context }) => {
      return service.execute(input.id, context.user.id, context.locale);
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .handler(async ({ input, context }) => {
      await service.delete(input.id, context.user.id);
      return { success: true };
    }),
};
