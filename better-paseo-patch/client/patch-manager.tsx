import { useRpc, type PluginSurfaceProps } from "@getpaseo/plugin/client";
import { SettingsCard, SettingsRow, SettingsSection, useToast } from "@getpaseo/plugin/client/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { checkPatches, runPatch } from "../shared/patches-rpc";

const changes = [
  "LaTeX 公式渲染，支持已完成回复的行内、块级及表格公式。",
  "回复底栏间距，在底栏与下一条提问之间留出空间。",
  "增强提问气泡，保留 Paseo 原生图片及附件预览。",
];
const status = {
  applied: "已应用",
  unapplied: "未应用",
  overwritten: "官方安装已替换",
  changed: "安装文件有其他改动",
  outdated: "检测到旧补丁或未完成的切换",
};

export function PatchSettings({ theme: { colors }, host }: PluginSurfaceProps) {
  const check = useRpc(checkPatches);
  const run = useRpc(runPatch);
  const toast = useToast();
  const inventory = useQuery({
    queryKey: ["better-paseo-patch-package", host.id],
    queryFn: () => check({}),
    refetchInterval: (query) => query.state.data?.result?.outcome === "running" ? 2_000 : false,
    retry: false,
  });
  const operation = useMutation({
    mutationFn: async (input: Parameters<typeof run>[0]) => {
      const reply = await run(input);
      if (!reply.accepted) throw new Error(reply.reason ?? "无法执行补丁操作。");
    },
    onError: (error) => toast.error(error.message),
    onSettled: async () => { await inventory.refetch(); },
  });
  const data = inventory.data;
  const busy = operation.isPending || data?.result?.outcome === "running";
  const revision = data?.installedRevision;
  const canApply = !!data?.compatible && data.state !== "applied" && data.state !== "changed";
  const installed = data?.installedVersion && revision ? `${data.installedVersion} (${revision.slice(0, 7)})` : "未安装";
  const refresh = (
    <Pressable accessibilityRole="button" disabled={inventory.isFetching}
      onPress={() => { void inventory.refetch(); }} testID="patch-check-all" style={styles.button}>
      <Text style={{ color: inventory.isFetching ? colors.foregroundMuted : colors.accent }}>
        {inventory.isFetching ? "检查中…" : "检查状态"}
      </Text>
    </Pressable>
  );

  return (
    <SettingsSection title="Better Paseo 补丁包" trailing={refresh}>
      {inventory.error && <SettingsCard><SettingsRow label="状态检查失败" error={inventory.error.message} /></SettingsCard>}
      {!data && !inventory.error && <ActivityIndicator color={colors.foregroundMuted} accessibilityLabel="正在检查补丁包" />}
      {data && (
        <SettingsCard>
          <View style={styles.body}>
            <Text style={{ color: colors.foreground }}>本机 Better Paseo {installed}</Text>
            <Text style={{ color: colors.foreground }}>
              {data.packageVersion ? `匹配补丁包 ${data.packageVersion}` : "当前安装没有匹配的补丁包"}
            </Text>
            <Text style={{ color: colors.foregroundMuted }}>可用版本 {data.versions.join(" · ")}</Text>
            {changes.map((change) => <Text key={change} style={{ color: colors.foregroundMuted }}>{change}</Text>)}
            <Text style={{ color: colors.foreground }}>{busy ? "处理中…" : status[data.state]}</Text>
            {data.result?.outcome === "failure" && <Text style={{ color: colors.statusDanger }}>{data.result.detail}</Text>}
            {revision && (
              <View style={styles.actions}>
                {([{ action: "apply", label: "应用补丁包", allowed: canApply, color: colors.accent },
                  { action: "restore", label: "回退补丁包", allowed: data.canRestore, color: colors.statusDanger }] as const)
                  .map(({ action, label, allowed, color }) => {
                    const disabled = !allowed || busy || !!inventory.error;
                    return (
                      <Pressable key={action} accessibilityRole="button" disabled={disabled}
                        onPress={() => operation.mutate({ action, revision })}
                        style={[styles.button, { borderColor: color }, disabled && styles.disabled]}>
                        <Text style={{ color }}>{label}</Text>
                      </Pressable>
                    );
                  })}
              </View>
            )}
          </View>
        </SettingsCard>
      )}
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  body: { padding: 14, gap: 8 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  button: { alignItems: "center", justifyContent: "center", minHeight: 40, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12 },
  disabled: { opacity: 0.5 },
});
