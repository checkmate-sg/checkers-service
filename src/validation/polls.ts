import { z } from "zod";

export const CreatePollWebhookBodySchema = z.object({
  checkId: z.string(),

  text: z.string().nullable().optional(),
  imageUrl: z.string().nullable().optional(),
  caption: z.string().nullable().optional(),

  // zod 4 makes z.any() keys required at runtime; .optional() keeps the
  // zod 3 behaviour where these keys may be left out.
  longformResponse: z.any().optional(),
  shortformResponse: z.any().optional(),
});

export const GetPollParamsSchema = z.object({
  id: z.string(),
});

export const GetPollResultsParamsSchema = z.object({
  id: z.string(),
});

export const GetCheckPollParamsSchema = z.object({
  checkId: z.string(),
});
