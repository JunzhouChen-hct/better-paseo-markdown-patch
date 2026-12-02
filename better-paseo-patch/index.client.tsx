import type { PluginClientContext } from "@getpaseo/plugin/client";
import { PatchSettings } from "./client/patch-manager";

export default function contribute(client: PluginClientContext) {
  return client.addSettingsScreen({ id: "patches", title: "补丁管理", icon: "Wrench", Component: PatchSettings });
}
