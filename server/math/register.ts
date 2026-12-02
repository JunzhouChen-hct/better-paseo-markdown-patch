import type { PluginServerContext } from "@getpaseo/plugin/server";
import { renderMath, type RenderOutput } from "../../shared/math-rpc";

export default function registerFormulaRendering(server: PluginServerContext) {
  let renderer: Promise<ReturnType<typeof import("./render").createMathRenderer>> | undefined;
  server.handle(renderMath, async (input): Promise<RenderOutput> => {
    try {
      renderer ??= import("./render").then(({ createMathRenderer }) => createMathRenderer());
      return await (await renderer).render(input);
    } catch {
      renderer = undefined;
      return { ok: false, code: "renderer-unavailable", reason: "Local formula rendering failed" };
    }
  });
  return async () => {
    if (renderer) (await renderer.catch(() => undefined))?.dispose();
  };
}
