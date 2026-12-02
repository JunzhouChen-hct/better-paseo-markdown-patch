import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import type { RpcInput, RpcOutput } from "@getpaseo/plugin";
import { type PluginSurfaceProps, useRpc } from "@getpaseo/plugin/client";
import { Icon, SettingsCard, SettingsRow, SettingsSection, useToast } from "@getpaseo/plugin/client/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { checkPatches, runPatch } from "../shared/patches-rpc";

type Patch = RpcOutput<typeof checkPatches>["patches"][number];
type Operation = RpcInput<typeof runPatch>;
type Colors = PluginSurfaceProps["theme"]["colors"];
type Tone = "statusSuccess" | "statusWarning" | "statusDanger";
type Status = { icon: string; label: string; tone: Tone };

const actions = {
  apply: { label: "应用", action: "apply", tone: "statusSuccess" },
  retry: { label: "重新应用", action: "apply", tone: "statusWarning" },
  restore: { label: "回退", action: "restore", tone: "statusDanger" },
} as const;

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
  installedVersion: string | null;
  installedRevision: string | null;
  colors: Colors;
  disabled: boolean;
  pendingAction?: Operation["action"];
  checkError: Error | null;
  requestError?: string;
  onAction(action: Operation["action"]): void;
}

function PatchCard({ patch, installedVersion, installedRevision, colors, disabled, pendingAction, checkError, requestError, onAction }: PatchCardProps) {
  const [expanded, setExpanded] = useState(false);
  const toast = useToast();
  const running = pendingAction ?? (patch.result?.outcome === "running" ? patch.result.action : undefined);
  const operationFailed = !!requestError || patch.result?.outcome === "failure";
  const status = patchStatus(patch, installedRevision, !!checkError, operationFailed);
  const detail = checkError?.message ?? requestError ?? patch.result?.detail;
  const action = patch.kind === "source" && patch.compatible
    ? actions[patch.state === "applied" && !checkError ? "restore" : status?.tone === "statusWarning" ? "retry" : "apply"]
    : undefined;
  const versions = patch.kind === "source" ? [
    { label: "适配版本", value: versionLabel(patch.version, patch.revision) },
    { label: "当前安装的 Better Paseo", value: versionLabel(installedVersion, installedRevision) || "未安装" },
  ] : [{ label: "适配版本", value: patch.requirement }];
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
            accessibilityLabel={`启用 ${patch.title}`} onValueChange={(enabled) => onAction(enabled ? "apply" : "restore")}
            testID={`patch-toggle-${patch.id}`} trackColor={{ false: colors.surface2, true: colors.accent }} />
        ) : action ? (
          <Pressable accessibilityRole="button" disabled={disabled} onPress={() => onAction(action.action)}
            testID={`patch-action-${patch.id}`} style={({ pressed }) => [styles.action, { borderColor: colors[action.tone] },
              (pressed || disabled) && styles.pressed]}>
            <Text style={[styles.actionText, { color: colors[action.tone] }]}>
              {running === "restore" ? "回退中…" : running ? "应用中…" : action.label}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {expanded && (
        <View style={styles.versions} testID={`patch-versions-${patch.id}`}>
          {versions.map(({ label, value }) => (
            <View key={label} style={styles.version}>
              <Text style={[styles.description, { color: colors.foregroundMuted }]}>{label}</Text>
              <Text style={[styles.versionValue, { color: colors.foreground }]} selectable>{value}</Text>
            </View>
          ))}
        </View>
      )}
    </SettingsCard>
  );
}

export function PatchSettings({ theme: { colors }, host }: PluginSurfaceProps) {
  const check = useRpc(checkPatches);
  const run = useRpc(runPatch);
  const toast = useToast();
  const inventory = useQuery({
    queryKey: ["better-paseo-patches", host.id],
    queryFn: () => check({}),
    refetchInterval: (query) => query.state.data?.patches.some((patch) => patch.result?.outcome === "running") ? 2_000 : false,
    retry: false,
  });
  const operation = useMutation({
    mutationFn: async (input: Operation) => {
      const reply = await run(input);
      if (!reply.accepted) throw new Error(reply.reason ?? "无法执行这项操作。");
    },
    onError: (error) => toast.error(error.message),
    onSettled: async () => { await inventory.refetch(); },
  });
  const active = inventory.data?.patches.some((patch) => patch.result?.outcome === "running") || operation.isPending;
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
      {inventory.data?.patches.map((patch) => (
        <PatchCard key={`${host.id}/${patch.id}`} patch={patch} installedVersion={inventory.data.installedVersion}
          installedRevision={inventory.data.installedRevision} colors={colors} disabled={!!active} checkError={inventory.error}
          pendingAction={operation.isPending && operation.variables?.id === patch.id ? operation.variables.action : undefined}
          requestError={operation.variables?.id === patch.id ? operation.error?.message : undefined}
          onAction={(action) => operation.mutate({ id: patch.id, action })} />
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
  action: { minWidth: 72, minHeight: 36, paddingHorizontal: 10, borderWidth: 1, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  actionText: { fontSize: 13, fontWeight: "600" },
  pressed: { opacity: 0.55 },
  versions: { flexDirection: "row", flexWrap: "wrap", columnGap: 24, rowGap: 8, paddingVertical: 12, paddingLeft: 38, paddingRight: 14 },
  version: { minWidth: 128, flexGrow: 1, gap: 3 },
  versionValue: { fontSize: 13 },
  check: { minHeight: 36, paddingHorizontal: 8, justifyContent: "center" },
});
