import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { BETTER_PASEO_ID } from "../shared/reply-preferences-rpc";
import { PREFERENCES_SETTINGS, preferencesSchema } from "../shared/preferences-settings";

const settingsRecord = z.object({ values: z.unknown() });

export async function readBetterPaseoSettings<T extends z.ZodType>(id: string, schema: T): Promise<z.output<T>> {
  const daemonHome = process.env.PASEO_HOME || join(homedir(), ".paseo");
  const file = join(daemonHome, "plugin-settings", BETTER_PASEO_ID, `${id}.json`);
  try {
    const contents = settingsRecord.parse(JSON.parse(await readFile(file, "utf8")));
    return schema.parse(contents.values);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return schema.parse({});
  }
}

export async function readReplyPreferences() {
  const preferences = await readBetterPaseoSettings(PREFERENCES_SETTINGS.id, preferencesSchema);
  return { ...preferences, assistantMarkdown: false };
}
