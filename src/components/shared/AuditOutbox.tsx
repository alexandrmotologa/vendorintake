"use client";

import { useState } from "react";
import { Send, ShieldAlert } from "lucide-react";
import { loadAiSettings } from "@/lib/ai/request-config";
import { useVendorStore } from "@/lib/storage/store";

export function AuditOutbox() {
  const { state, dispatchOutboxWebhook, isMutating } = useVendorStore();
  const [webhookUrl, setWebhookUrl] = useState(() => loadAiSettings().webhookUrl);
  const [activeTab, setActiveTab] = useState<"outbox" | "audit">("outbox");

  return (
    <section
      aria-labelledby="audit-outbox-heading"
      className="ui-card rounded-xl p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-4">
        <div>
          <h2
            id="audit-outbox-heading"
            className="text-base font-semibold text-[#18181B]"
          >
            Audit Trail &amp; Security Outbox
          </h2>
          <p className="mt-0.5 text-xs text-[#4B5563]">
            SSRF-verified #sec-procurement alerts, remediation previews, and immutable workflow events.
          </p>
        </div>

        <div className="flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-1">
          <button
            type="button"
            onClick={() => setActiveTab("outbox")}
            className={`btn-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === "outbox"
                ? "bg-[#18181B] text-white"
                : "text-[#4B5563] hover:text-[#18181B]"
            }`}
          >
            Outbox ({state.outbox.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("audit")}
            className={`btn-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === "audit"
                ? "bg-[#18181B] text-white"
                : "text-[#4B5563] hover:text-[#18181B]"
            }`}
          >
            Audit Log ({state.auditLog.length})
          </button>
        </div>
      </div>

      {activeTab === "outbox" ? (
        <div className="mt-4 space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label
                htmlFor="outbox-webhook-url"
                className="block text-xs font-medium text-[#374151]"
              >
                Public Webhook Target (Anti-SSRF Enforced)
              </label>
              <input
                id="outbox-webhook-url"
                type="url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://hooks.slack.com/services/..."
                className="mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#18181B] placeholder:text-[#6B7280]"
              />
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[#4B5563]">
              <ShieldAlert className="h-4 w-4 shrink-0 text-[#5B21B6]" aria-hidden="true" />
              <span>Private IPs and localhost targets are blocked.</span>
            </div>
          </div>

          {state.outbox.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[#D1D5DB] p-6 text-center text-xs text-[#4B5563]">
              No outbox notifications queued yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {state.outbox.slice(0, 6).map((msg) => (
                <div
                  key={msg.id}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-tabular rounded border border-[#E5E7EB] bg-white px-1.5 py-0.5 text-[11px] font-medium uppercase text-[#374151]">
                        {msg.channel}
                      </span>
                      <span className="text-xs font-semibold text-[#18181B]">
                        {msg.recipient}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[11px] font-medium ${
                          msg.deliveryStatus === "dispatched"
                            ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
                            : msg.deliveryStatus === "blocked_ssrf" ||
                                msg.deliveryStatus === "failed"
                              ? "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]"
                              : "border-[#E5E7EB] bg-white text-[#4B5563]"
                        }`}
                      >
                        {msg.deliveryStatus === "queued_local"
                          ? "Queued"
                          : msg.deliveryStatus === "dispatched"
                            ? "Dispatched"
                            : msg.deliveryStatus === "blocked_ssrf"
                              ? "SSRF Blocked"
                              : "Failed"}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-[#18181B]">
                      {msg.subject}
                    </p>
                    <p className="text-xs text-[#4B5563]">{msg.bodyPreview}</p>
                  </div>

                  <button
                    type="button"
                    disabled={isMutating || !webhookUrl.trim()}
                    onClick={() => dispatchOutboxWebhook(msg.id, webhookUrl.trim())}
                    className="btn-nowrap inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F3F4F6] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    Dispatch Webhook<span className="sr-only"> for {msg.subject}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-4 space-y-2">
          {state.auditLog.slice(0, 10).map((ev) => (
            <div
              key={ev.id}
              className="flex flex-col justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-tabular text-[11px] font-medium text-[#5B21B6]">
                    {ev.actorName}
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#6B7280]">
                    {ev.timestamp.slice(0, 16).replace("T", " ")} UTC
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#18181B]">{ev.summary}</p>
              </div>
              <span className="font-mono-tabular shrink-0 rounded border border-[#E5E7EB] bg-white px-2 py-0.5 text-[11px] font-medium text-[#374151]">
                +{ev.minutesSaved} min saved
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
