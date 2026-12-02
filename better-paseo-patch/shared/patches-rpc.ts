import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

const patchId = z.string().regex(/^[a-z][a-z0-9-]{0,63}$/);
const operation = z.enum(["apply", "restore"]);
export const patchActionInput = z.object({ id: patchId, action: operation }).strict();
export const patchResult = z.object({
  action: operation,
  outcome: z.enum(["running", "success", "failure"]),
  detail: z.string().max(350).nullable(),
});
const patchInfo = z.object({
  id: patchId, title: z.string(), description: z.string(),
});
const sourceEntry = patchInfo.extend({
  kind: z.literal("source"),
  version: z.string(), revision: z.string(), compatible: z.boolean(),
  state: z.enum(["applied", "unapplied", "overwritten", "changed"]),
});
const pluginEntry = patchInfo.extend({
  kind: z.literal("plugin"),
  requirement: z.string(), enabled: z.boolean(),
  state: z.enum(["enabled", "disabled", "missing", "failed"]),
});
const patchEntry = z.discriminatedUnion("kind", [sourceEntry, pluginEntry]);
export const patchInventory = z.object({
  installedVersion: z.string().nullable(), installedRevision: z.string().nullable(),
  patches: z.array(patchEntry),
});

export const checkPatches = defineRpc({
  name: "patches.check", input: z.object({}).strict(),
  output: patchInventory.extend({ patches: z.array(patchEntry.and(z.object({ result: patchResult.nullable() }))) }),
});

export const runPatch = defineRpc({
  name: "patches.run", input: patchActionInput,
  output: z.object({ accepted: z.boolean(), reason: z.string().max(350).nullable() }),
});
