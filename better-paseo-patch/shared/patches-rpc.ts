import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

const action = z.enum(["apply", "restore"]);
export type PatchAction = z.infer<typeof action>;

export const patchResult = z.object({
  action,
  revision: z.string(),
  outcome: z.enum(["running", "success", "failure"]),
  detail: z.string().max(350).nullable(),
});

export const patchInventory = z.object({
  installedVersion: z.string().nullable(),
  installedRevision: z.string().nullable(),
  packageVersion: z.string().nullable(),
  versions: z.array(z.string()),
  compatible: z.boolean(),
  canRestore: z.boolean(),
  state: z.enum(["applied", "unapplied", "overwritten", "changed", "outdated"]),
});

export const checkPatches = defineRpc({
  name: "patches.check", input: z.object({}).strict(),
  output: patchInventory.extend({ result: patchResult.nullable() }),
});

export const runPatch = defineRpc({
  name: "patches.run",
  input: z.object({ action, revision: z.string().regex(/^[a-f0-9]{40}$/) }).strict(),
  output: z.object({ accepted: z.boolean(), reason: z.string().max(350).nullable() }),
});
