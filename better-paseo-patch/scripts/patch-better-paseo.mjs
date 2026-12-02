#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { cp, lstat, mkdir, mkdtemp, readFile, realpath, rename, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { setTimeout } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../", import.meta.url));
const id = "better-paseo";
const home = path.resolve(process.env.PASEO_HOME || path.join(os.homedir(), ".paseo"));
const cli = process.env.PASEO_CLI || "paseo";
const storage = path.join(home, "plugin-data", "better-paseo-patch", "source-patch");
const backup = path.join(storage, "backup");
const receiptFile = path.join(backup, "receipt.json");
const restoreRequest = path.join(storage, "restore-on-disable");
const catalog = JSON.parse(await readFile(path.join(root, "patches", "catalog.json"), "utf8"));
const files = ["index.server.ts", "index.client.ts", "server/tasks-chunk.ts", "server/formula-support.ts"];
const mathClient = [
  "client/components/markdown/inline-math-token.ts",
  "client/components/markdown/render/display-math.tsx",
  "client/components/markdown/render/inline-math.tsx",
  "client/components/markdown/render/math-queue.ts",
  "client/components/markdown/render/use-formula.ts",
  "shared/math-rpc.ts",
];

function paseo(...args) {
  return JSON.parse(execFileSync(cli, ["plugin", ...args, "--home", home, "--json"], { encoding: "utf8" }));
}

async function formulaSource() {
  const renderer = paseo("ls").find((entry) => entry.id === "better-paseo-markdown-patch");
  if (!renderer) throw new Error("LaTeX needs the Better Paseo Markdown Patch source installed on this daemon.");
  return realpath(renderer.path);
}

async function findOfficial(plugins = paseo("ls")) {
  const plugin = plugins.find((entry) => entry.id === id);
  if (plugin?.installation?.identity?.registry?.id !== "roundreddot/better-paseo" || !plugin.commit) return null;
  const directory = await realpath(plugin.path);
  const managed = await realpath(path.join(home, "plugins", id));
  if (!directory.startsWith(managed + path.sep) || path.basename(directory) !== "checkout" ||
      execFileSync("git", ["rev-parse", "HEAD"], { cwd: directory, encoding: "utf8" }).trim() !== plugin.commit) {
    throw new Error("The official checkout does not match its installed revision.");
  }
  const manifest = JSON.parse(await readFile(path.join(directory, "package.json"), "utf8"));
  return { directory, revision: plugin.commit, version: manifest.version ?? null, enabled: plugin.enabled, status: plugin.status };
}

async function readOptional(file) {
  try {
    if (!(await lstat(file)).isFile()) throw new Error(`Expected a regular file at ${file}.`);
    return await readFile(file);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

const hash = (value) => value === null ? null : createHash("sha256").update(value).digest("hex");
const hashes = (values) => values.map(hash);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const readFiles = (directory) => Promise.all(files.map((name) => readOptional(path.join(directory, name))));

async function replaceFile(file, contents, mode) {
  const temp = `${file}.${randomUUID()}.tmp`;
  try {
    await writeFile(temp, contents, { flag: "wx", mode });
    await rename(temp, file);
  } finally {
    await rm(temp, { force: true });
  }
}

async function writeFiles(directory, values) {
  for (const [index, name] of files.entries()) {
    const file = path.join(directory, name);
    const contents = values[index];
    if (contents === null) {
      await rm(file, { force: true });
      continue;
    }
    await replaceFile(file, contents);
  }
}

async function compilePatch(official, work, selected) {
  const archive = execFileSync("git", ["archive", official.revision], { cwd: official.directory, maxBuffer: 128 * 1024 * 1024 });
  execFileSync("tar", ["-xf", "-", "-C", work], { input: archive });
  for (const patch of selected) {
    execFileSync("git", ["apply", path.join(root, "patches", patch.source)], { cwd: work });
  }
  const usesMath = selected.some((patch) => patch.assets === "latex");
  await symlink(path.join(root, "node_modules"), path.join(work, "node_modules"), "dir");
  if (usesMath) {
    const formulas = await formulaSource();
    for (const name of mathClient) await cp(path.join(formulas, name), path.join(work, name));
    await cp(path.join(formulas, "server", "math"), path.join(work, "server", "math"), { recursive: true });
    await writeFile(path.join(work, "server", "formula-support.ts"), 'export { default } from "./math/register";\n');
  }
  execFileSync(process.execPath, [path.join(root, "node_modules", "typescript", "bin", "tsc"), "--noEmit"], { cwd: work, stdio: "inherit" });
  execFileSync(process.execPath, ["scripts/build-client.mjs", "--out", ".formula-build"], { cwd: work, stdio: "inherit" });
  const serverBundle = usesMath ? await build({
    absWorkingDir: work, entryPoints: ["server/math/register.ts"], platform: "node", format: "esm", target: "node22",
    bundle: true, minify: true, write: false, external: ["@getpaseo/plugin", "zod"],
  }) : null;
  return [
    await readFile(path.join(work, files[0])),
    await readFile(path.join(work, ".formula-build", "index.client.ts")),
    await readFile(path.join(work, ".formula-build", "tasks-chunk.ts")),
    serverBundle ? Buffer.from(serverBundle.outputFiles[0].contents) : null,
  ];
}

async function saveBackup(receipt, originals) {
  const pending = await mkdtemp(path.join(storage, ".backup-"));
  try {
    for (const [index, value] of originals.entries()) {
      if (value !== null) await writeFile(path.join(pending, String(index)), value, { mode: 0o600 });
    }
    await writeFile(path.join(pending, "receipt.json"), JSON.stringify(receipt), { mode: 0o600 });
    await rename(pending, backup);
  } finally {
    await rm(pending, { recursive: true, force: true });
  }
}

async function readReceipt() {
  const receipt = await readOptional(receiptFile);
  return receipt ? JSON.parse(receipt.toString()) : null;
}

async function readOriginals(receipt) {
  const original = await Promise.all(files.map((_, index) => readOptional(path.join(backup, String(index)))));
  if (!same(hashes(original), receipt.original)) throw new Error("The Better Paseo patch backup has changed.");
  return original;
}

function checkKnownFiles(receipt, currentHashes) {
  const snapshots = [receipt.original, receipt.patched, receipt.before].filter(Array.isArray);
  if (currentHashes.some((value, index) => !snapshots.some((snapshot) => value === snapshot[index]))) {
    throw new Error(`Better Paseo files changed since applying the patch. Backup: ${backup}`);
  }
}

async function acquireSourceLock(waitForOperation = false) {
  await mkdir(storage, { recursive: true, mode: 0o700 });
  const lock = path.join(storage, "lock");
  const deadline = Date.now() + 120_000;
  for (;;) {
    try {
      await mkdir(lock, { mode: 0o700 });
      return () => rm(lock, { recursive: true });
    } catch (error) {
      if (!waitForOperation || error.code !== "EEXIST" || Date.now() >= deadline) throw error;
      await setTimeout(250);
    }
  }
}

async function checkApplyAllowed() {
  const { plugins } = JSON.parse(await readFile(path.join(home, "config.json"), "utf8"));
  if (plugins?.["better-paseo-patch"]?.enabled === false || await readOptional(restoreRequest)) {
    throw new Error("Better Paseo Patch is disabled or restoring the original files.");
  }
}

const sameInstall = (official, receipt) => official?.directory === receipt?.directory && official?.revision === receipt?.revision;
const activeIds = (receipt) => receipt?.active ?? ["latex"];

function activeAt(receipt, current) {
  if (!receipt || same(current, receipt.original)) return [];
  if (same(current, receipt.patched)) return activeIds(receipt);
  if (receipt.before && same(current, receipt.before)) return receipt.beforeActive ?? [];
  return null;
}

async function inspect() {
  const plugins = paseo("ls");
  const official = await findOfficial(plugins);
  const receipt = await readReceipt();
  const current = official && sameInstall(official, receipt) ? hashes(await readFiles(official.directory)) : null;
  const active = current ? activeAt(receipt, current) : [];
  return {
    installedVersion: official?.version ?? null,
    installedRevision: official?.revision ?? null,
    patches: catalog.map(({ id: patchId, title, description, version, revision, pluginId, requirement }) => {
      if (pluginId) {
        const plugin = plugins.find((entry) => entry.id === pluginId);
        return {
          kind: "plugin", id: patchId, title, description, requirement,
          enabled: plugin?.enabled === true,
          state: !plugin ? "missing" : !plugin.enabled ? "disabled" : plugin.status === "running" ? "enabled" : "failed",
        };
      }
      return {
        kind: "source", id: patchId, title, description, version, revision,
        compatible: official?.enabled === true && official.revision === revision,
        state: active?.includes(patchId) ? "applied"
          : receipt && [...activeIds(receipt), ...(receipt.beforeActive ?? [])].includes(patchId) && !current ? "overwritten"
          : receipt && activeIds(receipt).includes(patchId) && active === null ? "changed"
          : receipt && activeIds(receipt).includes(patchId) && active.length === 0 ? "overwritten" : "unapplied",
      };
    }),
  };
}

function reload() {
  const result = paseo("reload", id);
  if (result.id !== id || result.status !== "running" || !result.enabled) throw new Error("Better Paseo did not reload successfully.");
}

async function activate(official, next, current, reloadAfterWrite = true) {
  const { directory } = official;
  const installed = await findOfficial();
  if (!sameInstall(installed, official) || !same(hashes(await readFiles(directory)), hashes(current))) {
    throw new Error("Better Paseo changed while the patch was being prepared.");
  }
  try {
    await writeFiles(directory, next);
    if (reloadAfterWrite) reload();
  } catch (error) {
    try {
      await writeFiles(directory, current);
      if (reloadAfterWrite) reload();
    } catch (rollbackError) {
      throw new AggregateError([error, rollbackError], `Could not switch or roll back Better Paseo. Backup: ${backup}`);
    }
    throw error;
  }
  return installed;
}

async function restoreAll() {
  let unlock;
  try {
    unlock = await acquireSourceLock(true);
    const receipt = await readReceipt();
    if (!receipt) return console.log("Better Paseo has no source patch to restore.");
    const official = await findOfficial();
    if (!sameInstall(official, receipt)) {
      return console.log(`Better Paseo installation changed. Previous backup retained: ${backup}`);
    }
    const current = await readFiles(official.directory);
    checkKnownFiles(receipt, hashes(current));
    const originals = await readOriginals(receipt);
    const installed = await activate(official, originals, current, false);
    if (installed.enabled && installed.status !== "disabled") {
      try {
        reload();
      } catch (error) {
        const latest = await findOfficial();
        if (latest?.enabled && latest.status !== "disabled") throw error;
      }
    }
    await rm(backup, { recursive: true });
    console.log("Restored the official Better Paseo renderer.");
  } finally {
    try {
      await rm(restoreRequest, { force: true });
    } finally {
      await unlock?.();
    }
  }
}

async function main() {
  const [, , action, patchId = "latex"] = process.argv;
  if (action === "status") return console.log(JSON.stringify(await inspect()));
  if (action === "restore-all") return restoreAll();
  const patch = catalog.find((entry) => entry.id === patchId);
  if (!patch || (action !== "apply" && action !== "restore")) throw new Error("Usage: npm run patch:better-paseo -- status|apply|restore|restore-all [patch-id]");
  if (patch.pluginId) {
    const enabled = action === "apply";
    const result = paseo(enabled ? "enable" : "disable", patch.pluginId);
    if (result.id !== patch.pluginId || result.enabled !== enabled || result.status !== (enabled ? "running" : "disabled")) {
      throw new Error(`${patch.title} ${enabled ? "开启" : "停用"}失败。`);
    }
    return;
  }
  const unlock = await acquireSourceLock();
  try {
    if (action === "apply") await checkApplyAllowed();
    const official = await findOfficial();
    if (!official?.enabled) throw new Error("Enable the official Better Paseo plugin first.");
    if (official.revision !== patch.revision && action === "apply") {
      throw new Error(`This patch requires Better Paseo ${patch.version} (${patch.revision.slice(0, 12)}).`);
    }
    const { directory, revision } = official;
    let previous = await readReceipt();
    if (previous && !sameInstall(official, previous)) {
      if (action === "restore") throw new Error("Better Paseo was replaced. The saved backup belongs to the previous installation.");
      // 为新版保留旧备份，使用新版的原始文件建立自己的备份。
      await rename(backup, path.join(storage, `previous-${randomUUID()}`));
      previous = null;
    }
    let current = await readFiles(directory);
    let currentHashes = hashes(current);
    const originals = previous ? await readOriginals(previous) : current;
    if (previous) checkKnownFiles(previous, currentHashes);
    let active = activeAt(previous, currentHashes);
    if (active === null) {
      await activate(official, originals, current);
      current = originals;
      currentHashes = hashes(current);
      active = action === "restore" ? activeIds(previous) : [];
    }
    const activeSelection = new Set(active);
    if (action === "apply") activeSelection.add(patchId);
    else activeSelection.delete(patchId);
    const selected = catalog.filter((entry) => activeSelection.has(entry.id));
    if (selected.length !== activeSelection.size || selected.some((entry) => entry.revision !== revision)) {
      throw new Error("An applied patch is missing from the catalog or targets a different official revision.");
    }
    if (!selected.length) {
      if (!previous) return console.log("Better Paseo has no source patch to restore.");
      await activate(official, originals, current);
      await rm(backup, { recursive: true });
      return console.log("Restored the official Better Paseo renderer.");
    }
    const stockServer = execFileSync("git", ["show", `${revision}:index.server.ts`], { cwd: directory });
    if (!originals[0]?.equals(stockServer) || !originals[1] || !originals[2] || originals[3]) throw new Error("The Better Paseo install contains unexpected files.");
    const work = await mkdtemp(path.join(os.tmpdir(), "better-paseo-source-patch-"));
    try {
      const next = await compilePatch(official, work, selected);
      if (action === "apply") await checkApplyAllowed();
      const receipt = { directory, revision, original: hashes(originals), patched: hashes(next), active: [...activeSelection] };
      if (previous && same(currentHashes, receipt.patched)) {
        await replaceFile(receiptFile, JSON.stringify(receipt), 0o600);
        return console.log("The Better Paseo source patch is already applied.");
      }
      if (previous) {
        // 更新途中保留旧产物的校验值，用于失败回退和中断后的恢复。
        await replaceFile(receiptFile, JSON.stringify({ ...receipt, before: currentHashes, beforeActive: active }), 0o600);
      } else {
        await saveBackup(receipt, originals);
      }
      await activate(official, next, current);
      if (previous) await replaceFile(receiptFile, JSON.stringify(receipt), 0o600);
    } finally {
      await rm(work, { recursive: true, force: true });
    }
    console.log(action === "apply" ? `Applied ${patch.title}.` : `Restored ${patch.title}.`);
  } finally {
    await unlock();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
