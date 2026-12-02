import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, open, readFile, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { execCommand, type PluginServerContext } from "@getpaseo/plugin/server";
import { z } from "zod";
import { checkPatches, patchInventory, patchResult, runPatch } from "../shared/patches-rpc";

const installId = "better-paseo-patch";
const resultsSchema = z.record(z.string(), patchResult);
type Result = z.output<typeof patchResult>;

function detailFrom(error: unknown): string {
  if (!error || typeof error !== "object") return "补丁命令执行失败。";
  const stderr = "stderr" in error && typeof error.stderr === "string" ? error.stderr : "";
  const description = stderr.split("\n").find((line) => /^(Error:|error: |.+error TS\d+:)/.test(line));
  const message = error instanceof Error ? error.message.split("\n")[0] : null;
  return (description?.replace(/^Error:\s*/, "") || message || "补丁命令执行失败。").slice(0, 350);
}

export function registerPatchManager(server: PluginServerContext): () => Promise<void> {
  const home = process.env.PASEO_HOME || join(homedir(), ".paseo");
  const cli = process.env.PASEO_CLI || "paseo";
  const stateDir = join(home, "plugin-data", installId);
  const resultFile = join(stateDir, "results.json");
  const env = { ...process.env, PASEO_HOME: home, PASEO_CLI: cli,
    ...(process.versions.electron ? { ELECTRON_RUN_AS_NODE: "1" } : {}) };
  let scriptPath: Promise<string> | undefined;
  let pending: { id: string; action: Result["action"] } | undefined;
  let results: Record<string, Result> = {};
  let loaded: Promise<void> | undefined;

  function loadResults() {
    return loaded ??= readFile(resultFile, "utf8").then((text) => {
      results = resultsSchema.parse(JSON.parse(text));
    }).catch(() => {});
  }

  function script() {
    return scriptPath ??= execCommand(cli, ["plugin", "ls", "--home", home, "--json"], { env, timeout: 20_000 }).then(({ stdout }) => {
      const inventory = z.array(z.object({ id: z.string(), path: z.string() })).parse(JSON.parse(stdout));
      const manager = inventory.find((plugin) => plugin.id === installId);
      if (!manager) throw new Error("Better Paseo Patch 的安装目录不可用。");
      return join(manager.path, "scripts", "patch-better-paseo.mjs");
    }).catch((error: unknown) => { scriptPath = undefined; throw error; });
  }

  async function inspect() {
    const { stdout } = await execCommand(process.execPath, [await script(), "status"], { env, timeout: 20_000 });
    return patchInventory.parse(JSON.parse(stdout));
  }

  server.handle(checkPatches, async () => {
    await loadResults();
    const inventory = await inspect();
    return { ...inventory, patches: inventory.patches.map((patch) => ({ ...patch,
      result: pending?.id === patch.id ? { action: pending.action, outcome: "running" as const, detail: null } : results[patch.id] ?? null,
    })) };
  });

  server.handle(runPatch, async (operation) => {
    if (pending) return { accepted: false, reason: "另一项补丁操作正在执行。" };
    pending = operation;
    let started = false;
    try {
      await loadResults();
      const patch = (await inspect()).patches.find((entry) => entry.id === operation.id);
      if (!patch) return { accepted: false, reason: "找不到此补丁。" };
      if (patch.kind === "plugin") {
        if (patch.state === "missing") return { accepted: false, reason: "请先安装此插件。" };
      } else {
        if (operation.action === "apply" && !patch.compatible) return { accepted: false, reason: "当前 Better Paseo 版本不可应用此补丁。" };
        if (operation.action === "restore" && patch.state !== "applied" && patch.state !== "changed") {
          return { accepted: false, reason: "当前安装没有这项补丁可回退。" };
        }
      }
      const entry = await script();
      started = true;
      void execCommand(process.execPath, [entry, operation.action, operation.id], { env, maxBuffer: 4 * 1024 * 1024 }).then(
        () => ({ action: operation.action, outcome: "success" as const, detail: null }),
        (error: unknown) => ({ action: operation.action, outcome: "failure" as const, detail: detailFrom(error) }),
      ).then(async (result) => {
        results[operation.id] = result;
        await mkdir(stateDir, { recursive: true, mode: 0o700 });
        const temp = `${resultFile}.${process.pid}.tmp`;
        await writeFile(temp, JSON.stringify(results), { mode: 0o600 });
        await rename(temp, resultFile);
      }).catch((error: unknown) => {
        console.error("Could not save the patch result", detailFrom(error));
      }).finally(() => { pending = undefined; });
      return { accepted: true, reason: null };
    } catch (error) {
      return { accepted: false, reason: detailFrom(error) };
    } finally {
      if (!started) pending = undefined;
    }
  });

  return async () => {
    const { plugins } = JSON.parse(await readFile(join(home, "config.json"), "utf8"));
    const installation = plugins?.[installId];
    if (installation?.enabled !== false || typeof installation.path !== "string") return;

    const storage = join(stateDir, "source-patch");
    const request = join(storage, "restore-on-disable");
    await mkdir(storage, { recursive: true, mode: 0o700 });
    try {
      await writeFile(request, "", { flag: "wx", mode: 0o600 });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "EEXIST") return;
      throw error;
    }

    try {
      const log = await open(join(storage, "restore-on-disable.log"), "w", 0o600);
      try {
        // 停用和重载共用守护进程的队列，回退进程在管理器退出后重载 Better Paseo。
        const entry = join(installation.path, "scripts", "patch-better-paseo.mjs");
        const child = spawn(process.execPath, [entry, "restore-all"], {
          env, detached: true, stdio: ["ignore", log.fd, log.fd],
        });
        await once(child, "spawn");
        child.unref();
      } finally {
        await log.close();
      }
    } catch (error) {
      await rm(request, { force: true });
      throw error;
    }
  };
}
