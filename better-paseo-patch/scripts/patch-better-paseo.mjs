#!/usr/bin/env node
import { execFileSync, spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { cp, lstat, mkdir, mkdtemp, readdir, readFile, realpath, rename, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { setTimeout } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { gzip, gunzip } from "node:zlib";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../", import.meta.url));
const id = "better-paseo";
const formulaId = "better-paseo-markdown-patch";
const home = path.resolve(process.env.PASEO_HOME || path.join(os.homedir(), ".paseo"));
const cli = process.env.PASEO_CLI || "paseo";
const storage = path.join(home, "plugin-data", "better-paseo-patch", "source-patch");
const backup = path.join(storage, "backup");
const receiptFile = path.join(backup, "receipt.json");
const artifacts = path.join(storage, "artifacts");
const prebuilt = path.join(root, "prebuilt");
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
const mathServer = "server/math";
const mathGenerated = path.join(mathServer, "generated");
const mathFont = "third-party/math/fonts/NotoSansCJKsc-Regular.otf";
const compress = promisify(gzip);
const decompress = promisify(gunzip);
const maxArtifactSize = 128 * 1024 * 1024;

function paseo(...args) {
  return JSON.parse(execFileSync(cli, ["plugin", ...args, "--home", home, "--json"], { encoding: "utf8" }));
}

async function formulaSource(useInstalled = true) {
  const parent = path.dirname(root);
  const candidates = [parent, path.join(parent, formulaId)];
  if (useInstalled) {
    const renderer = paseo("ls").find((entry) => entry.id === formulaId);
    if (renderer) candidates.splice(1, 0, renderer.path);
  }
  for (const candidate of candidates) {
    const manifest = await readOptional(path.join(candidate, "paseo-plugin.json"));
    if (manifest && JSON.parse(manifest.toString()).id === formulaId &&
      [...mathClient, "server/math/register.ts"].every((file) => existsSync(path.join(candidate, file)))) {
      return realpath(candidate);
    }
  }
  throw new Error("缺少 LaTeX 公式源码。请从完整仓库安装管理器，或在同一主机安装 Better Paseo Markdown Patch。");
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

async function compilePatch(official, work, selected, formulas) {
  const archive = execFileSync("git", ["archive", official.revision], { cwd: official.directory, maxBuffer: 128 * 1024 * 1024 });
  execFileSync("tar", ["-xf", "-", "-C", work], { input: archive });
  for (const patch of selected) {
    try {
      execFileSync("git", ["apply", path.join(root, "patches", patch.source)], { cwd: work });
    } catch (error) {
      throw new Error(`补丁「${patch.title}」与当前 Better Paseo 源码不匹配。`, { cause: error });
    }
  }
  await symlink(path.join(root, "node_modules"), path.join(work, "node_modules"), "dir");
  if (formulas) {
    for (const name of mathClient) await cp(path.join(formulas, name), path.join(work, name));
    const generated = path.join(formulas, mathGenerated);
    await cp(path.join(formulas, mathServer), path.join(work, mathServer), {
      recursive: true, filter: (source) => source !== generated,
    });
    await mkdir(path.dirname(path.join(work, mathFont)), { recursive: true });
    await cp(path.join(formulas, mathFont), path.join(work, mathFont));
    for (const script of ["server/math/prepare-wasm.mjs", "server/math/prepare-engine.mjs"]) {
      execFileSync(process.execPath, [script], { cwd: work, stdio: "inherit" });
    }
    await writeFile(path.join(work, "server", "formula-support.ts"), 'export { default } from "./math/register";\n');
  }
  execFileSync(process.execPath, [path.join(root, "node_modules", "typescript", "bin", "tsc"), "--noEmit"], { cwd: work, stdio: "inherit" });
  execFileSync(process.execPath, ["scripts/build-client.mjs", "--out", ".formula-build"], { cwd: work, stdio: "inherit" });
  const serverBundle = formulas ? await build({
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

async function mathInputs(directory) {
  const entries = await readdir(path.join(directory, mathServer), { recursive: true, withFileTypes: true });
  const serverFiles = entries.filter((entry) => !entry.isDirectory()).map((entry) =>
    path.relative(directory, path.join(entry.parentPath, entry.name)))
    .filter((name) => !name.startsWith(mathGenerated + path.sep));
  const sources = [...mathClient, ...serverFiles, mathFont];
  return Promise.all(sources.sort().map(async (name) => [name, hash(await readFile(path.join(directory, name)))]));
}

async function artifactKey(revision, selected, formulas) {
  const lockHash = hash(await readOptional(path.join(root, "package-lock.json")));
  const patches = await Promise.all(selected.map(async ({ id, source, patchVersion = 1 }) => [
    id, patchVersion, hash(await readFile(path.join(root, "patches", source))),
  ]));
  const renderer = formulas ? await mathInputs(formulas) : null;
  return hash(JSON.stringify([revision, lockHash, patches, renderer]));
}

const packedPath = (store, digest) => path.join(store, "files", `${digest}.gz`);
const manifestPath = (store, key) => path.join(store, "combinations", `${key}.json`);

async function readPackedFile(store, { sha256, size }) {
  if (typeof sha256 !== "string" || !/^[a-f0-9]{64}$/.test(sha256) ||
    !Number.isSafeInteger(size) || size < 1 || size > maxArtifactSize) throw new Error("Invalid Better Paseo artifact.");
  const packed = await readOptional(packedPath(store, sha256));
  if (!packed) throw new Error("Better Paseo artifact is missing.");
  const contents = await decompress(packed, { maxOutputLength: size });
  if (contents.length !== size || hash(contents) !== sha256) throw new Error("Invalid Better Paseo artifact checksum.");
  return contents;
}

async function readArtifacts(store, key) {
  try {
    const manifest = JSON.parse(await readFile(manifestPath(store, key), "utf8"));
    if (!Array.isArray(manifest) || manifest.length !== files.length || manifest.slice(0, -1).some((entry) => !entry)) return null;
    return await Promise.all(manifest.map((entry) => entry === null ? null : readPackedFile(store, entry)));
  } catch {
    return null;
  }
}

async function saveArtifacts(store, key, values) {
  await mkdir(path.join(store, "files"), { recursive: true, mode: 0o700 });
  await mkdir(path.join(store, "combinations"), { recursive: true, mode: 0o700 });
  const manifest = [];
  for (const contents of values) {
    const entry = contents === null ? null : { sha256: hash(contents), size: contents.length };
    manifest.push(entry);
    if (entry) {
      const existing = await readPackedFile(store, entry).catch(() => null);
      if (!existing) await replaceFile(packedPath(store, entry.sha256), await compress(contents), 0o600);
    }
  }
  await replaceFile(manifestPath(store, key), JSON.stringify(manifest), 0o600);
}

async function buildSelection(official, selected, formulas) {
  const work = await mkdtemp(path.join(os.tmpdir(), "better-paseo-source-patch-"));
  try {
    return await compilePatch(official, work, selected, formulas);
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

async function prebuild(directory, ids) {
  let built = false;
  const revisions = new Set(catalog.filter((patch) => !patch.pluginId).map((patch) => patch.revision));
  for (const revision of revisions) {
    const patches = catalog.filter((patch) => !patch.pluginId && patch.revision === revision);
    let combinations = [[]];
    for (const patch of patches) combinations = combinations.concat(combinations.map((selected) => [...selected, patch]));
    const source = patches.some((patch) => patch.assets === "latex") ? await formulaSource(false) : null;
    for (const selected of combinations.slice(1)) {
      if (ids.length && (ids.length !== selected.length || !selected.every(({ id }) => ids.includes(id)))) continue;
      const formulas = selected.some((patch) => patch.assets === "latex") ? source : null;
      const key = await artifactKey(revision, selected, formulas);
      if (!await readArtifacts(prebuilt, key)) {
        await saveArtifacts(prebuilt, key, await buildSelection({ directory, revision }, selected, formulas));
      }
      built = true;
      console.log(`${revision.slice(0, 12)} ${selected.map(({ id }) => id).join(", ")}`);
    }
  }
  if (!built) throw new Error("No Better Paseo patch combination matches the selection.");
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
  if (receipt.before && same(current, receipt.before)) return receipt.beforeActive === undefined ? [] : receipt.beforeActive;
  return null;
}

function patchVersionsAt(receipt, current) {
  return same(current, receipt?.patched) ? receipt?.patchVersions : receipt?.beforePatchVersions;
}

async function compatiblePatches(official) {
  if (!official?.enabled) return new Set();
  const sourcePatches = catalog.filter((patch) => !patch.pluginId);
  const compatible = new Set(sourcePatches.filter((patch) => patch.revision === official.revision).map(({ id }) => id));
  const unchecked = sourcePatches.filter((patch) => !compatible.has(patch.id));
  if (!unchecked.length) return compatible;

  const work = await mkdtemp(path.join(os.tmpdir(), "better-paseo-patch-check-"));
  try {
    const options = { cwd: official.directory, stdio: "ignore", env: { ...process.env, GIT_INDEX_FILE: path.join(work, "index") } };
    execFileSync("git", ["read-tree", official.revision], options);
    for (const patch of unchecked) {
      const result = spawnSync("git", ["apply", "--check", "--cached", path.join(root, "patches", patch.source)], options);
      if (result.error) throw result.error;
      if (result.status === 0) compatible.add(patch.id);
    }
    return compatible;
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

async function inspect() {
  const plugins = paseo("ls");
  const official = await findOfficial(plugins);
  const receipt = await readReceipt();
  const current = official && sameInstall(official, receipt) ? hashes(await readFiles(official.directory)) : null;
  const active = current ? activeAt(receipt, current) : [];
  const installedPatchVersions = patchVersionsAt(receipt, current);
  const compatible = await compatiblePatches(official);
  return {
    installedVersion: official?.version ?? null,
    installedRevision: official?.revision ?? null,
    patches: catalog.map(({ id: patchId, title, description, version, revision, patchVersion = 1, pluginId, requirement }) => {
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
        compatible: compatible.has(patchId),
        state: active?.includes(patchId) ? ((installedPatchVersions?.[patchId] ?? 1) === patchVersion ? "applied" : "outdated")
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
  const [, , command, argument, ...ids] = process.argv;
  if (command === "status") return console.log(JSON.stringify(await inspect()));
  if (command === "restore-all") return restoreAll();
  if (command === "prebuild") return prebuild(path.resolve(argument ?? path.dirname(root)), ids);
  const operations = command === "change" ? JSON.parse(argument) : [{ id: argument ?? "latex", action: command }];
  if (!Array.isArray(operations) || !operations.length ||
    operations.some((operation) => !operation || (operation.action !== "apply" && operation.action !== "restore")) ||
    new Set(operations.map(({ id }) => id)).size !== operations.length) {
    throw new Error("Invalid Better Paseo patch selection.");
  }
  const requested = operations.map(({ id, action }) => {
    const patch = catalog.find((entry) => entry.id === id);
    if (!patch) throw new Error(`Unknown Better Paseo patch: ${id}`);
    return { patch, action };
  });
  if (requested.some(({ patch }) => patch.pluginId)) {
    if (requested.length !== 1) throw new Error("Independent plugins must be enabled or disabled separately.");
    const [{ patch, action }] = requested;
    const enabled = action === "apply";
    const result = paseo(enabled ? "enable" : "disable", patch.pluginId);
    if (result.id !== patch.pluginId || result.enabled !== enabled || result.status !== (enabled ? "running" : "disabled")) {
      throw new Error(`${patch.title} ${enabled ? "开启" : "停用"}失败。`);
    }
    return;
  }
  const hasApply = requested.some(({ action }) => action === "apply");
  const hasRestore = requested.some(({ action }) => action === "restore");
  const unlock = await acquireSourceLock();
  try {
    if (hasApply) await checkApplyAllowed();
    const official = await findOfficial();
    if (!official?.enabled) throw new Error("Enable the official Better Paseo plugin first.");
    const { directory, revision } = official;
    let previous = await readReceipt();
    if (previous && !sameInstall(official, previous)) {
      if (hasRestore) throw new Error("Better Paseo was replaced. The saved backup belongs to the previous installation.");
      // 为新版保留旧备份，使用新版的原始文件建立自己的备份。
      await rename(backup, path.join(storage, `previous-${randomUUID()}`));
      previous = null;
    }
    const current = await readFiles(directory);
    const currentHashes = hashes(current);
    const originals = previous ? await readOriginals(previous) : current;
    if (previous) checkKnownFiles(previous, currentHashes);
    const active = activeAt(previous, currentHashes);
    const activeSelection = new Set(active ?? activeIds(previous));
    for (const { patch, action } of requested) {
      if (action === "apply") activeSelection.add(patch.id);
      else activeSelection.delete(patch.id);
    }
    const selected = catalog.filter((entry) => activeSelection.has(entry.id));
    if (selected.length !== activeSelection.size) {
      throw new Error("An applied patch is missing from the catalog.");
    }
    if (!selected.length) {
      if (!previous) return console.log("Better Paseo has no source patch to restore.");
      await activate(official, originals, current);
      await rm(backup, { recursive: true });
      return console.log("Restored the official Better Paseo renderer.");
    }
    const stockServer = execFileSync("git", ["show", `${revision}:index.server.ts`], { cwd: directory });
    if (!originals[0]?.equals(stockServer) || !originals[1] || !originals[2] || originals[3]) throw new Error("The Better Paseo install contains unexpected files.");
    const formulas = selected.some((entry) => entry.assets === "latex") ? await formulaSource() : null;
    const key = await artifactKey(revision, selected, formulas);
    const cached = await readArtifacts(prebuilt, key) ?? await readArtifacts(artifacts, key);
    const next = cached ?? await buildSelection(official, selected, formulas);
    if (hasApply) await checkApplyAllowed();
    const patchVersions = Object.fromEntries(selected.map((entry) => [entry.id, entry.patchVersion ?? 1]));
    const receipt = { directory, revision, original: hashes(originals), patched: hashes(next), active: [...activeSelection], patchVersions };
    const alreadyActive = previous && same(currentHashes, receipt.patched);
    if (!alreadyActive) {
      if (previous) {
        // 更新途中保留旧产物的校验值，用于失败回退和中断后的恢复。
        await replaceFile(receiptFile, JSON.stringify({ ...receipt, before: currentHashes, beforeActive: active,
          beforePatchVersions: patchVersionsAt(previous, currentHashes) }), 0o600);
      } else {
        await saveBackup(receipt, originals);
      }
      await activate(official, next, current);
    }
    if (previous) await replaceFile(receiptFile, JSON.stringify(receipt), 0o600);
    if (!cached) {
      await saveArtifacts(artifacts, key, next).catch((error) => {
        console.warn("Could not cache the Better Paseo build:", error.message);
      });
    }
    await rm(path.join(backup, "artifacts"), { recursive: true, force: true }).catch((error) => {
      console.warn("Could not remove the uncompressed artifact cache:", error.message);
    });
    if (alreadyActive) return console.log("The Better Paseo source patch is already applied.");
    if (requested.length === 1) {
      const [{ patch, action }] = requested;
      console.log(action === "apply" ? `Applied ${patch.title}.` : `Restored ${patch.title}.`);
    } else {
      console.log("Updated the selected Better Paseo patches.");
    }
  } finally {
    await unlock();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
