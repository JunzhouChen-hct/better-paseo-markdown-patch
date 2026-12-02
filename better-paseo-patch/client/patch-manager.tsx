import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import type { RpcOutput } from "@getpaseo/plugin";
import { type PluginSurfaceProps, useRpc } from "@getpaseo/plugin/client";
import { Icon, SettingsCard, SettingsRow, SettingsSection, useToast } from "@getpaseo/plugin/client/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { checkPatches, type PatchAction, runPatch } from "../shared/patches-rpc";

type Patch = RpcOutput<typeof checkPatches>["patches"][number];
type Colors = PluginSurfaceProps["theme"]["colors"];
type Tone = "statusSuccess" | "statusWarning" | "statusDanger";
type Status = { icon: string; label: string; tone: Tone };

const actions = {
  apply: { label: "应用", action: "apply", tone: "statusSuccess" },
  retry: { label: "重新应用", action: "apply", tone: "statusWarning" },
  restore: { label: "回退", action: "restore", tone: "statusDanger" },
} as const;

function selectableAction(patch: Patch) {
  if (patch.kind !== "source" || !patch.compatible) return;
  if (patch.state === "applied") return actions.restore;
  return patch.state === "unapplied" ? actions.apply : actions.retry;
}

function patchStatus(patch: Patch, installedRevision: string | null, checkFailed: boolean, operationFailed: boolean): Status | undefined {
  if (patch.kind === "plugin") {
    if (patch.state === "missing") return { icon: "X", label: "未安装", tone: "statusDanger" };
    if (checkFailed || operationFailed || patch.state === "failed") {
      const label = checkFailed ? "状态检查失败" : patch.state === "failed" ? "启动失败" : "操作失败";
      return { icon: "CircleAlert", label, tone: "statusWarning" };
    }
    if (patch.state === "enabled") return { icon: "Check", label: "已开启", tone: "statusSuccess" };
    return;
  }
  if (!patch.compatible) {
    const label = !installedRevision ? "未检测到官方 Better Paseo"
      : installedRevision === patch.revision ? "官方 Better Paseo 未启用" : "版本不适配";
    return { icon: "X", label, tone: "statusDanger" };
  }
  if (patch.state === "outdated") return { icon: "CircleAlert", label: "补丁可以更新", tone: "statusWarning" };
  if (checkFailed || patch.state === "overwritten" || patch.state === "changed" || operationFailed) {
    const label = checkFailed ? "状态检查失败" : patch.state === "overwritten" ? "补丁已被覆盖"
      : patch.state === "changed" ? "补丁文件有改动" : "操作失败";
    return { icon: "CircleAlert", label, tone: "statusWarning" };
  }
  if (patch.state === "applied") return { icon: "Check", label: "已应用", tone: "statusSuccess" };
}

function versionLabel(version: string | null, revision: string | null) {
  return [version, revision?.slice(0, 12)].filter(Boolean).join(" · ");
}

interface PatchCardProps {
  patch: Patch;
  installedRevision: string | null;
  colors: Colors;
  disabled: boolean;
  selected: boolean;
  pendingAction?: PatchAction["action"];
  checkError: Error | null;
  requestError?: string;
  onSelect(action: PatchAction["action"]): void;
  onTogglePlugin(action: PatchAction["action"]): void;
}

function PatchCard({ patch, installedRevision, colors, disabled, selected, pendingAction, checkError, requestError, onSelect, onTogglePlugin }: PatchCardProps) {
  const [expanded, setExpanded] = useState(false);
  const toast = useToast();
  const running = pendingAction ?? (patch.result?.outcome === "running" ? patch.result.action : undefined);
  const operationFailed = !!requestError || patch.result?.outcome === "failure";
  const status = patchStatus(patch, installedRevision, !!checkError, operationFailed);
  const detail = checkError?.message ?? requestError ?? patch.result?.detail;
  const action = selectableAction(patch);
  const version = patch.kind === "source" ? versionLabel(patch.version, patch.revision) : patch.requirement;
  const statusLabel = running ? "正在执行" : status?.label;

  return (
    <SettingsCard testID={`patch-card-${patch.id}`}>
      <View style={styles.row}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLabel={patch.title}
          onPress={() => setExpanded((value) => !value)} testID={`patch-expand-${patch.id}`}
          style={({ pressed }) => [styles.disclosure, pressed && styles.pressed]}>
          <Icon name={expanded ? "ChevronUp" : "ChevronDown"} size={16} color={colors.foregroundMuted} />
          <View style={styles.copy}>
            <Text style={[styles.title, { color: colors.foreground }]}>{patch.title}</Text>
            <Text style={[styles.description, { color: colors.foregroundMuted }]}>{patch.description}</Text>
          </View>
        </Pressable>
        {running || status ? (
          <Pressable accessibilityRole={detail && !running ? "button" : "image"} accessibilityLabel={statusLabel}
            onPress={detail && !running ? () => toast.error(detail) : undefined}
            testID={`patch-status-${patch.id}`} style={styles.status}>
            {running ? <ActivityIndicator size="small" color={colors.foregroundMuted} />
              : status && <Icon name={status.icon} size={18} color={colors[status.tone]} />}
          </Pressable>
        ) : null}
        {patch.kind === "plugin" ? (
          <Switch value={patch.enabled} disabled={disabled || patch.state === "missing"}
            accessibilityLabel={`启用 ${patch.title}`} onValueChange={(enabled) => onTogglePlugin(enabled ? "apply" : "restore")}
            testID={`patch-toggle-${patch.id}`} trackColor={{ false: colors.surface2, true: colors.accent }} />
        ) : action ? (
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: selected, disabled }}
            accessibilityLabel={`${action.label} ${patch.title}`} disabled={disabled} onPress={() => onSelect(action.action)}
            testID={`patch-select-${patch.id}`} style={({ pressed }) => [styles.selection, pressed && styles.pressed]}>
            {selected && <Text style={[styles.description, { color: colors[action.tone] }]}>{action.label}</Text>}
            <View style={[styles.checkbox, { borderColor: selected ? colors.accent : colors.foregroundMuted }]}>
              {selected && <Icon name="Check" size={14} color={colors.accent} />}
            </View>
          </Pressable>
        ) : null}
      </View>
      {expanded && (
        <View style={styles.versionDetails} testID={`patch-versions-${patch.id}`}>
          <Text style={[styles.description, { color: colors.foregroundMuted }]}>适配版本</Text>
          <Text style={[styles.versionValue, { color: colors.foreground }]} selectable>{version}</Text>
        </View>
      )}
    </SettingsCard>
  );
}

export function PatchSettings({ theme: { colors }, host }: PluginSurfaceProps) {
  const check = useRpc(checkPatches);
  const run = useRpc(runPatch);
  const toast = useToast();
  const [selection, setSelection] = useState<Record<string, PatchAction["action"]>>({});
  const inventory = useQuery({
    queryKey: ["better-paseo-patches", host.id],
    queryFn: () => check({}),
    refetchInterval: (query) => query.state.data?.patches.some((patch) => patch.result?.outcome === "running") ? 2_000 : false,
    retry: false,
  });
  const operation = useMutation({
    mutationFn: async (operations: PatchAction[]) => {
      const reply = await run({ operations });
      if (!reply.accepted) throw new Error(reply.reason ?? "无法执行所选操作。");
    },
    onSuccess: (_, operations) => setSelection((current) => {
      const next = { ...current };
      for (const { id } of operations) delete next[`${host.id}/${id}`];
      return next;
    }),
    onError: (error) => toast.error(error.message),
    onSettled: async () => { await inventory.refetch(); },
  });
  const active = inventory.data?.patches.some((patch) => patch.result?.outcome === "running") || operation.isPending;
  const selected = inventory.data?.patches.flatMap((patch) => {
    const action = selectableAction(patch);
    return action && action.action === selection[`${host.id}/${patch.id}`] ? [{ id: patch.id, action: action.action }] : [];
  }) ?? [];
  const hasApply = selected.some(({ action }) => action === "apply");
  const hasRestore = selected.some(({ action }) => action === "restore");
  const batchLabel = hasRestore ? (hasApply ? "应用与回退" : "回退选中") : "应用选中";
  const batchColor = hasRestore ? (hasApply ? colors.accent : colors.statusDanger) : colors.statusSuccess;
  const batchDisabled = !!active || !!inventory.error || selected.length === 0;
  const checkButton = (
    <Pressable accessibilityRole="button" disabled={inventory.isFetching} onPress={() => { void inventory.refetch(); }}
      testID="patch-check-all" style={styles.check}>
      <Text style={{ color: inventory.isFetching ? colors.foregroundMuted : colors.accent }}>
        {inventory.isFetching ? "检查中…" : "检查全部"}
      </Text>
    </Pressable>
  );

  return (
    <SettingsSection title="可用补丁" trailing={checkButton}>
      {!inventory.data && (inventory.error ? (
        <SettingsCard><SettingsRow label="状态检查失败" error={inventory.error.message} /></SettingsCard>
      ) : <ActivityIndicator color={colors.foregroundMuted} accessibilityLabel="正在检查补丁" />)}
      {inventory.data && (
        <View style={styles.toolbar}>
          <View style={styles.copy} testID="patch-installed-version">
            <Text style={[styles.description, { color: colors.foregroundMuted }]}>当前安装的 Better Paseo</Text>
            <Text style={[styles.versionValue, { color: colors.foreground }]} selectable>
              {versionLabel(inventory.data.installedVersion, inventory.data.installedRevision) || "未安装"}
            </Text>
          </View>
          <Pressable accessibilityRole="button" disabled={batchDisabled} onPress={() => operation.mutate(selected)}
            testID="patch-batch-action" style={({ pressed }) => [styles.action, { borderColor: batchColor },
              (pressed || batchDisabled) && styles.pressed]}>
            <Text style={[styles.actionText, { color: batchColor }]}>
              {active ? "处理中…" : `${batchLabel}${selected.length ? `（${selected.length}）` : ""}`}
            </Text>
          </Pressable>
        </View>
      )}
      {inventory.data?.patches.map((patch) => (
        <PatchCard key={`${host.id}/${patch.id}`} patch={patch} installedRevision={inventory.data.installedRevision}
          colors={colors} disabled={!!active || !!inventory.error} checkError={inventory.error}
          selected={selected.some(({ id }) => id === patch.id)}
          pendingAction={operation.isPending ? operation.variables?.find(({ id }) => id === patch.id)?.action : undefined}
          requestError={operation.variables?.some(({ id }) => id === patch.id) ? operation.error?.message : undefined}
          onSelect={(action) => setSelection((current) => {
            const key = `${host.id}/${patch.id}`;
            const next = { ...current, [key]: action };
            if (current[key] === action) delete next[key];
            return next;
          })}
          onTogglePlugin={(action) => operation.mutate([{ id: patch.id, action }])} />
      ))}
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8, paddingRight: 14 },
  disclosure: { flex: 1, minWidth: 0, minHeight: 64, flexDirection: "row", alignItems: "center", gap: 10, padding: 12 },
  copy: { flex: 1, minWidth: 0, gap: 3 },
  title: { fontSize: 15, fontWeight: "500" },
  description: { fontSize: 12, lineHeight: 17 },
  status: { minWidth: 24, minHeight: 34, alignItems: "center", justifyContent: "center" },
  toolbar: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 4, paddingBottom: 4 },
  selection: { minWidth: 36, minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  checkbox: { width: 19, height: 19, borderWidth: 1, borderRadius: 4, alignItems: "center", justifyContent: "center" },
  action: { minWidth: 72, minHeight: 36, paddingHorizontal: 10, borderWidth: 1, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  actionText: { fontSize: 13, fontWeight: "600" },
  pressed: { opacity: 0.55 },
  versionDetails: { gap: 3, paddingVertical: 12, paddingLeft: 38, paddingRight: 14 },
  versionValue: { fontSize: 13 },
  check: { minHeight: 36, paddingHorizontal: 8, justifyContent: "center" },
});
