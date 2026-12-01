import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { hostOptions, hermesInterop } from "./build-client.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const result = await build({
  ...hostOptions(root),
  entryPoints: ["index.client.tsx"],
  legalComments: "inline",
});
const bundle = hermesInterop(result.outputFiles[0].text, "Markdown client");
await writeFile(path.join(root, "index.client.ts"), [
  "declare const require: (id: string) => unknown;",
  "const bundle = { exports: {} as { default?: unknown } };",
  `const factory = new Function("require", "module", "exports", ${JSON.stringify(bundle)});`,
  "factory(require, bundle, bundle.exports);",
  "export default function contribute(client: unknown): unknown {",
  "  return (bundle.exports.default as (client: unknown) => unknown)(client);",
  "}",
  "",
].join("\n"));
