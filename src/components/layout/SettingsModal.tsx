"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCcw, X } from "lucide-react";
import {
  DEFAULT_AI_SETTINGS,
  loadAiSettings,
  saveAiSettings,
  StoredAiSettings,
} from "@/lib/ai/request-config";
import { useEscapeClose } from "@/lib/hooks/useEscapeClose";
import { useVendorStore } from "@/lib/storage/store";
import { AiProviderChoice } from "@/lib/storage/types";

export function SettingsModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const {
    workspaceId,
    storageMode,
    switchWorkspace,
    resetWorkspace,
    pushToast,
    isMutating,
  } = useVendorStore();

  const [wsInput, setWsInput] = useState(workspaceId);
  const [aiSettings, setAiSettings] = useState<StoredAiSettings>(() =>
    loadAiSettings()
  );
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevFocused = document.activeElement as HTMLElement | null;
    inputRef.current?.focus();
    return () => {
      prevFocused?.focus?.();
    };
  }, [isOpen]);

  useEscapeClose(isOpen, onClose);

  if (!isOpen) return null;

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    saveAiSettings(aiSettings);
    if (wsInput.trim() && wsInput.trim() !== workspaceId) {
      void switchWorkspace(wsInput.trim());
    } else {
      pushToast({
        tone: "success",
        title: "Console settings saved",
        detail: `AI mode: ${aiSettings.provider}`,
      });
    }
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18181B]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-xl border border-[#E5E7EB] bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
          <div>
            <h2
              id="settings-modal-title"
              className="text-base font-semibold text-[#18181B]"
            >
              Workspace &amp; AI Settings
            </h2>
            <p className="text-xs text-[#4B5563]">
              Storage mode: {storageMode === "supabase" ? "Supabase Postgres" : "Browser Local Storage"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings modal"
            className="rounded-lg p-1.5 text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#18181B]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="settings-workspace-id"
              className="block text-xs font-medium text-[#18181B]"
            >
              Workspace Identifier
            </label>
            <input
              ref={inputRef}
              id="settings-workspace-id"
              type="text"
              value={wsInput}
              onChange={(e) => setWsInput(e.target.value)}
              maxLength={32}
              className="font-mono-tabular mt-1 w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm text-[#18181B]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-ai-provider"
                className="block text-xs font-medium text-[#18181B]"
              >
                DPA Clause Engine
              </label>
              <select
                id="settings-ai-provider"
                value={aiSettings.provider}
                onChange={(e) =>
                  setAiSettings({
                    ...aiSettings,
                    provider: e.target.value as AiProviderChoice,
                  })
                }
                className="mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#18181B]"
              >
                <option value="auto">Auto (Server Key or Deterministic)</option>
                <option value="gemini">Google Gemini (BYOK)</option>
                <option value="openai">OpenAI (BYOK)</option>
                <option value="anthropic">Anthropic Claude (BYOK)</option>
                <option value="deterministic">Deterministic Clause Rules Only</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="settings-ai-model"
                className="block text-xs font-medium text-[#18181B]"
              >
                Model Override (Optional)
              </label>
              <input
                id="settings-ai-model"
                type="text"
                value={aiSettings.model}
                onChange={(e) =>
                  setAiSettings({ ...aiSettings, model: e.target.value })
                }
                placeholder="gemini-2.5-flash"
                className="font-mono-tabular mt-1 w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm text-[#18181B]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="settings-ai-key"
              className="block text-xs font-medium text-[#18181B]"
            >
              BYOK API Key (Stored Only in Browser)
            </label>
            <input
              id="settings-ai-key"
              type="password"
              value={aiSettings.apiKey}
              onChange={(e) =>
                setAiSettings({ ...aiSettings, apiKey: e.target.value })
              }
              placeholder="Leave blank to use server key or deterministic verifier"
              className="font-mono-tabular mt-1 w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm text-[#18181B]"
            />
          </div>

          <div>
            <label
              htmlFor="settings-webhook-url"
              className="block text-xs font-medium text-[#18181B]"
            >
              Default Outbox Webhook URL
            </label>
            <input
              id="settings-webhook-url"
              type="url"
              value={aiSettings.webhookUrl}
              onChange={(e) =>
                setAiSettings({ ...aiSettings, webhookUrl: e.target.value })
              }
              placeholder="https://hooks.slack.com/services/..."
              className="mt-1 w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm text-[#18181B]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-4">
            <button
              type="button"
              disabled={isMutating}
              onClick={() => {
                setAiSettings(DEFAULT_AI_SETTINGS);
                saveAiSettings(DEFAULT_AI_SETTINGS);
                void resetWorkspace();
                onClose();
              }}
              className="btn-nowrap inline-flex items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#991B1B] hover:bg-[#FEE2E2]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Sample Workspace
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="btn-nowrap rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-nowrap rounded-lg bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4C1D95]"
              >
                Save Settings
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
