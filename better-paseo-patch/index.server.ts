import type { PluginServerContext } from "@getpaseo/plugin/server";
import { registerPatchManager } from "./server/patch-manager";

export default function contribute(server: PluginServerContext) {
  registerPatchManager(server);
  return () => {};
}
