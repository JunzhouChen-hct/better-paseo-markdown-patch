import { z } from "zod";
import type { PluginClientContext } from "@getpaseo/plugin/client";
import { assistantRows, hasBrowserPromptFence, hasUiFence } from "./client/assistant-transform";
import { installChatFind } from "./client/components/chat-find";
import { removeEmbeddedFonts, setEmbeddedFontLoader } from "./client/components/embed-fonts";
import { setMarkLoader } from "./client/components/marks";
import { externalHistoryRows } from "./client/external-history";
import { LiveAssistantRenderer, LiveToolCallRenderer } from "./client/live-renderers";
import { applyStoredPreferences, getEnhancerPreferences } from "./client/preferences";
import { agentMessageSchema } from "./client/tools/agent-message";
import { embeddedFontsRpc } from "./shared/font-rpc";
import { markBitmapsRpc } from "./shared/mark-rpc";
import { BETTER_PASEO_ID, replyPreferencesRpc, replyTranslationSettingsRpc } from "./shared/reply-preferences-rpc";
import { PREFERENCES_SETTINGS } from "./shared/preferences-settings";
import { TIMELINE_TRANSLATION_SETTINGS } from "./shared/timeline-translation";
import { forgetTranslationSettingsReader, noteTranslationSettingsChanged } from "./client/translation/settings-store";
import { installReplyFooterSpacing } from "./client/web";

export default function contribute(client: PluginClientContext) {
  setEmbeddedFontLoader(() => client.rpc(embeddedFontsRpc, {}).then((result) => result.faces));
  setMarkLoader((ids) => client.rpc(markBitmapsRpc, { ids }).then((result) => result.bitmaps));

  const removeToolRenderer = client.addTimelineRenderer({
    kind: "omp-tool-call",
    version: 1,
    schema: z.object({
      name: z.string(),
      status: z.string(),
      detail: z.record(z.string(), z.unknown()).optional(),
      callId: z.string().optional(),
      error: z.string().nullable().optional(),
      phase: z.string().optional(),
      approved: z.boolean().optional(),
      questionData: z.record(z.string(), z.unknown()).optional(),
      metadata: z.record(z.string(), z.unknown()).optional(),
      agentMessage: agentMessageSchema.optional(),
    }),
    Component: LiveToolCallRenderer,
  });

  const removeAssistantRenderer = client.addTimelineRenderer({
    kind: "omp-assistant",
    version: 1,
    schema: z.object({ text: z.string(), phase: z.string().optional(),
      blockIndex: z.number().int().nonnegative().optional(), messageText: z.string().optional(),
      listContinuation: z.boolean().optional(), imagePaths: z.array(z.string()).optional() }),
    Component: LiveAssistantRenderer,
  });

  const installTransformer = () => client.addTimelineTransformer({
    id: "assistant-markdown",
    query: { itemType: "assistant_message" },
    transform({ item, phase }) {
      if (!item.text.trim() || hasBrowserPromptFence(item.text)) return undefined;
      if (getEnhancerPreferences().liveUiReplies && hasUiFence(item.text, phase)) return undefined;
      return { items: externalHistoryRows(item.text, phase, item.messageId) ?? assistantRows(item.text, phase) };
    },
  });

  let removeTransformer = installTransformer();
  let readId = 0;
  const readPreferences = () => {
    const id = ++readId;
    void client.rpc(replyPreferencesRpc, {}).then((preferences) => {
      if (id !== readId) return;
      const liveUiReplies = getEnhancerPreferences().liveUiReplies;
      applyStoredPreferences(preferences);
      if (liveUiReplies !== preferences.liveUiReplies) {
        removeTransformer();
        removeTransformer = installTransformer();
      }
    }).catch(() => {});
  };

  const fetchTranslation = async () => {
    const values = await client.rpc(replyTranslationSettingsRpc, {});
    return { status: "ready", values, revision: JSON.stringify(values) };
  };
  const readTranslation = () => noteTranslationSettingsChanged(fetchTranslation);
  const refreshSettings = () => {
    readPreferences();
    readTranslation();
  };

  const observation = client.paseo.observeEvents(["status.plugin_settings_changed"]);
  const unsubscribe = observation.subscribe({
    snapshot: refreshSettings,
    update(message) {
      if (message.type !== "status") return;
      const { status, pluginId, settingsId } = message.payload;
      if (status !== "plugin_settings_changed" || pluginId !== BETTER_PASEO_ID) return;
      if (settingsId === PREFERENCES_SETTINGS.id) readPreferences();
      if (settingsId === TIMELINE_TRANSLATION_SETTINGS.id) readTranslation();
    },
  });
  refreshSettings();
  const removeChatFind = installChatFind();
  const removeReplyFooterSpacing = installReplyFooterSpacing();
  return () => {
    readId++;
    forgetTranslationSettingsReader(fetchTranslation);
    unsubscribe();
    void observation.release();
    removeTransformer();
    removeAssistantRenderer();
    removeToolRenderer();
    removeChatFind();
    removeReplyFooterSpacing();
    setEmbeddedFontLoader(null);
    removeEmbeddedFonts();
    setMarkLoader(null);
  };
}
