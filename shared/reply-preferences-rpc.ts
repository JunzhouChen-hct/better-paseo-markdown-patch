import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";
import { preferencesSchema } from "./preferences-settings";
import { timelineTranslationSettingsSchema } from "./timeline-translation";

export const BETTER_PASEO_ID = "better-paseo";
export const replyPreferencesRpc = defineRpc({
  name: "reply.preferences",
  input: z.object({}),
  output: preferencesSchema,
});

export const replyTranslationSettingsRpc = defineRpc({
  name: "reply.translation-settings",
  input: z.object({}),
  output: timelineTranslationSettingsSchema,
});
