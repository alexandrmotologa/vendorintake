"use client";

import { useState } from "react";
import { Download, Plus, Sliders, Trash2 } from "lucide-react";
import { CONTROL_DEFINITIONS } from "@/lib/domain/controls";
import { exportAuditLogCsv, exportIntakesCsv } from "@/lib/domain/csv";
import { formatCategoryLabel } from "@/lib/domain/labels";
import { useVendorStore } from "@/lib/storage/store";
import {
  ControlId,
  GovernancePolicy,
  SensitivityTier,
  ToolCategory,
} from "@/lib/storage/types";
import { downloadTextFile } from "@/lib/utils/download";

export default function CatalogAndRulesPage() {
  const {
    state,
    addCatalogTool,
    removeCatalogTool,
    updatePolicy,
    pushToast,
    isMutating,
  } = useVendorStore();

  const [policyOverrides, setPolicyOverrides] =
    useState<GovernancePolicy | null>(null);
  const policyDraft = policyOverrides ?? state.policy;
  const setPolicyDraft = (
    updater: (prev: GovernancePolicy) => GovernancePolicy
  ) => {
    setPolicyOverrides((prev) => updater(prev ?? state.policy));
  };

  const [toolName, setToolName] = useState("");
  const [vendorName, setVendorName] = useState("");
  const [vendorDomain, setVendorDomain] = useState("");
  const [category, setCategory] = useState<ToolCategory>("AI_MEETING_NOTES");
  const [tagsInput, setTagsInput] = useState("");
  const [licensedSeats, setLicensedSeats] = useState("50");
  const [activeSeats, setActiveSeats] = useState("30");
  const [annualCostUsd, setAnnualCostUsd] = useState("24000");
  const [ownerTeam, setOwnerTeam] = useState("IT & Workplace");
  const [approvedUntil, setApprovedUntil] = useState("2027-12-31");

  async function handleAddTool(e: React.FormEvent) {
    e.preventDefault();
    if (!toolName.trim() || !vendorName.trim() || !vendorDomain.trim()) return;
    const licensed = Math.max(1, Number(licensedSeats) || 10);
    const active = Math.max(0, Number(activeSeats) || 0);
    if (active > licensed) {
      pushToast({
        tone: "error",
        title: "Invalid seat count",
        detail: "Active seats cannot exceed licensed seats.",
      });
      return;
    }
    const tags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    await addCatalogTool({
      toolName: toolName.trim(),
      vendorName: vendorName.trim(),
      vendorDomain: vendorDomain.trim(),
      category,
      capabilityTags: tags.length > 0 ? tags : ["general"],
      licensedSeats: licensed,
      activeSeats: active,
      annualCostUsd: Math.max(0, Number(annualCostUsd) || 0),
      ownerTeam: ownerTeam.trim() || "IT",
      approvedUntil: approvedUntil || "2027-12-31",
      notes: "Registered via corporate catalog console.",
    });
    setToolName("");
    setVendorName("");
    setVendorDomain("");
    setTagsInput("");
  }

  async function handleSavePolicy(e: React.FormEvent) {
    e.preventDefault();
    await updatePolicy(policyDraft);
    setPolicyOverrides(null);
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 border-b border-[#E5E7EB] pb-5 md:flex-row md:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#18181B] sm:text-3xl">
            Approved Stack, Governance Rules &amp; Exports
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#4B5563]">
            Manage licensed software used for Shadow-AI overlap detection, tune 8-gate risk weights, and export RFC-4180 audit CSV files.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                "vendorintake_intakes.csv",
                exportIntakesCsv(state),
                "text/csv;charset=utf-8"
              )
            }
            className="btn-nowrap inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-xs font-medium text-[#18181B] hover:bg-[#F9FAFB]"
          >
            <Download className="h-3.5 w-3.5 text-[#5B21B6]" aria-hidden="true" />
            Export Intakes CSV
          </button>
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                "vendorintake_audit_log.csv",
                exportAuditLogCsv(state),
                "text/csv;charset=utf-8"
              )
            }
            className="btn-nowrap inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#27272A]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export Audit Log CSV
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Approved SaaS Catalog */}
        <section className="space-y-4 xl:col-span-7">
          <div className="ui-card rounded-xl p-5">
            <h2 className="border-b border-[#E5E7EB] pb-3 text-base font-semibold text-[#18181B]">
              Approved Corporate SaaS &amp; AI Registry ({state.catalog.length})
            </h2>

            <div className="mt-4 space-y-3">
              {state.catalog.map((tool) => {
                const unused = Math.max(0, tool.licensedSeats - tool.activeSeats);
                return (
                  <div
                    key={tool.id}
                    className="flex flex-col justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#18181B]">
                          {tool.toolName}
                        </h3>
                        <span className="rounded border border-[#E5E7EB] bg-white px-2 py-0.5 text-[11px] font-medium text-[#374151]">
                          {formatCategoryLabel(tool.category)}
                        </span>
                      </div>
                      <p className="text-xs text-[#4B5563]">
                        {tool.vendorName} ({tool.vendorDomain}) &middot; Owner:{" "}
                        {tool.ownerTeam} &middot; Approved until{" "}
                        {tool.approvedUntil}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {tool.capabilityTags.map((tag) => (
                          <span
                            key={tag}
                            className="font-mono-tabular rounded border border-[#DDD6FE] bg-[#F5F3FF] px-1.5 py-0.5 text-[10px] font-medium text-[#4C1D95]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <div className="text-right">
                        <p className="font-mono-tabular text-xs font-semibold text-[#18181B]">
                          {tool.activeSeats}/{tool.licensedSeats} seats
                        </p>
                        <p className="font-mono-tabular text-[11px] text-[#B45309]">
                          {unused} unused &middot; $
                          {tool.annualCostUsd.toLocaleString("en-US")}/yr
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isMutating}
                        onClick={() => void removeCatalogTool(tool.id)}
                        aria-label={`Remove ${tool.toolName} from catalog`}
                        className="rounded-lg border border-[#E5E7EB] bg-white p-2 text-[#4B5563] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#991B1B]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={handleAddTool}
            className="ui-card space-y-4 rounded-xl p-5"
          >
            <h3 className="border-b border-[#E5E7EB] pb-2 text-sm font-semibold text-[#18181B]">
              Register Approved Tool
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="cat-tool-name"
                  className="block text-xs font-medium text-[#18181B]"
                >
                  Tool Name
                </label>
                <input
                  id="cat-tool-name"
                  type="text"
                  required
                  value={toolName}
                  onChange={(e) => setToolName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D1D5DB] px-2.5 py-1.5 text-xs text-[#18181B]"
                />
              </div>
              <div>
                <label
                  htmlFor="cat-vendor-name"
                  className="block text-xs font-medium text-[#18181B]"
                >
                  Vendor Name
                </label>
                <input
                  id="cat-vendor-name"
                  type="text"
                  required
                  value={vendorName}
                  onChange={(e) => setVendorName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D1D5DB] px-2.5 py-1.5 text-xs text-[#18181B]"
                />
              </div>
              <div>
                <label
                  htmlFor="cat-vendor-domain"
                  className="block text-xs font-medium text-[#18181B]"
                >
                  Domain
                </label>
                <input
                  id="cat-vendor-domain"
                  type="text"
                  required
                  value={vendorDomain}
                  onChange={(e) => setVendorDomain(e.target.value)}
                  placeholder="vendor.com"
                  className="font-mono-tabular mt-1 w-full rounded-lg border border-[#D1D5DB] px-2.5 py-1.5 text-xs text-[#18181B]"
                />
              </div>
              <div>
                <label
                  htmlFor="cat-category"
                  className="block text-xs font-medium text-[#18181B]"
                >
                  Category
                </label>
                <select
                  id="cat-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ToolCategory)}
                  className="mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs text-[#18181B]"
                >
                  {(
                    [
                      "AI_MEETING_NOTES",
                      "ATS_RECRUITING",
                      "CODING_COPILOT",
                      "ANALYTICS",
                      "CRM_ENRICHMENT",
                      "CUSTOMER_SUPPORT",
                      "GENERAL_SAAS",
                    ] as ToolCategory[]
                  ).map((cat) => (
                    <option key={cat} value={cat}>
                      {formatCategoryLabel(cat)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="cat-licensed"
                  className="block text-xs font-medium text-[#18181B]"
                >
                  Licensed Seats
                </label>
                <input
                  id="cat-licensed"
                  type="number"
                  min={1}
                  value={licensedSeats}
                  onChange={(e) => setLicensedSeats(e.target.value)}
                  className="font-mono-tabular mt-1 w-full rounded-lg border border-[#D1D5DB] px-2.5 py-1.5 text-xs text-[#18181B]"
                />
              </div>
              <div>
                <label
                  htmlFor="cat-active"
                  className="block text-xs font-medium text-[#18181B]"
                >
                  Active Seats
                </label>
                <input
                  id="cat-active"
                  type="number"
                  min={0}
                  max={Number(licensedSeats) || 50000}
                  value={activeSeats}
                  onChange={(e) => setActiveSeats(e.target.value)}
                  className="font-mono-tabular mt-1 w-full rounded-lg border border-[#D1D5DB] px-2.5 py-1.5 text-xs text-[#18181B]"
                />
              </div>
              <div>
                <label
                  htmlFor="cat-cost"
                  className="block text-xs font-medium text-[#18181B]"
                >
                  Annual Cost (USD)
                </label>
                <input
                  id="cat-cost"
                  type="number"
                  min={0}
                  value={annualCostUsd}
                  onChange={(e) => setAnnualCostUsd(e.target.value)}
                  className="font-mono-tabular mt-1 w-full rounded-lg border border-[#D1D5DB] px-2.5 py-1.5 text-xs text-[#18181B]"
                />
              </div>
              <div>
                <label
                  htmlFor="cat-owner"
                  className="block text-xs font-medium text-[#18181B]"
                >
                  Owner Team
                </label>
                <input
                  id="cat-owner"
                  type="text"
                  value={ownerTeam}
                  onChange={(e) => setOwnerTeam(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D1D5DB] px-2.5 py-1.5 text-xs text-[#18181B]"
                />
              </div>
              <div>
                <label
                  htmlFor="cat-until"
                  className="block text-xs font-medium text-[#18181B]"
                >
                  Approved Until
                </label>
                <input
                  id="cat-until"
                  type="date"
                  value={approvedUntil}
                  onChange={(e) => setApprovedUntil(e.target.value)}
                  className="font-mono-tabular mt-1 w-full rounded-lg border border-[#D1D5DB] px-2.5 py-1.5 text-xs text-[#18181B]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="cat-tags"
                className="block text-xs font-medium text-[#18181B]"
              >
                Capability Tags (Comma-Separated)
              </label>
              <input
                id="cat-tags"
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="meeting-transcription, ai-summaries, call-recording"
                className="mt-1 w-full rounded-lg border border-[#D1D5DB] px-3 py-1.5 text-xs text-[#18181B]"
              />
            </div>

            <button
              type="submit"
              disabled={isMutating}
              className="btn-nowrap inline-flex items-center gap-1.5 rounded-lg bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4C1D95]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Approved Tool
            </button>
          </form>
        </section>

        {/* Governance Weights & Multipliers */}
        <form
          onSubmit={handleSavePolicy}
          className="ui-card space-y-4 rounded-xl p-5 xl:col-span-5"
        >
          <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-3">
            <Sliders className="h-4 w-4 text-[#5B21B6]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#18181B]">
              Risk Weights &amp; Thresholds
            </h2>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#4B5563]">
              8-Gate Control Weights
            </h3>
            {CONTROL_DEFINITIONS.map((def) => (
              <div
                key={def.controlId}
                className="flex items-center justify-between gap-3"
              >
                <label
                  htmlFor={`weight-${def.controlId}`}
                  className="text-xs text-[#18181B]"
                >
                  {def.shortLabel}
                </label>
                <input
                  id={`weight-${def.controlId}`}
                  type="number"
                  min={1}
                  max={50}
                  value={policyDraft.controlWeights[def.controlId]}
                  onChange={(e) => {
                    const val = Math.max(1, Math.min(50, Number(e.target.value) || 1));
                    setPolicyDraft((prev) => ({
                      ...prev,
                      controlWeights: {
                        ...prev.controlWeights,
                        [def.controlId]: val,
                      } as Record<ControlId, number>,
                    }));
                  }}
                  className="font-mono-tabular w-20 rounded-lg border border-[#D1D5DB] px-2.5 py-1 text-right text-xs text-[#18181B]"
                />
              </div>
            ))}
          </div>

          <div className="space-y-2.5 border-t border-[#E5E7EB] pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#4B5563]">
              Data Sensitivity Multipliers
            </h3>
            {(["PUBLIC", "INTERNAL", "PII_HR", "RESTRICTED"] as SensitivityTier[]).map(
              (tier) => (
                <div
                  key={tier}
                  className="flex items-center justify-between gap-3"
                >
                  <label
                    htmlFor={`mult-${tier}`}
                    className="text-xs text-[#18181B]"
                  >
                    {tier}
                  </label>
                  <input
                    id={`mult-${tier}`}
                    type="number"
                    step="0.05"
                    min="0.5"
                    max="2.5"
                    value={policyDraft.sensitivityMultipliers[tier]}
                    onChange={(e) => {
                      const val = Math.max(
                        0.5,
                        Math.min(2.5, Number(e.target.value) || 1)
                      );
                      setPolicyDraft((prev) => ({
                        ...prev,
                        sensitivityMultipliers: {
                          ...prev.sensitivityMultipliers,
                          [tier]: val,
                        },
                      }));
                    }}
                    className="font-mono-tabular w-20 rounded-lg border border-[#D1D5DB] px-2.5 py-1 text-right text-xs text-[#18181B]"
                  />
                </div>
              )
            )}
          </div>

          <div className="space-y-3 border-t border-[#E5E7EB] pt-4">
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="policy-overlap-threshold"
                className="text-xs font-medium text-[#18181B]"
              >
                Shadow-AI Overlap Threshold (0.10 to 1.00)
              </label>
              <input
                id="policy-overlap-threshold"
                type="number"
                step="0.05"
                min="0.1"
                max="1.0"
                value={policyDraft.overlapThreshold}
                onChange={(e) =>
                  setPolicyDraft((prev) => ({
                    ...prev,
                    overlapThreshold: Math.max(
                      0.1,
                      Math.min(1, Number(e.target.value) || 0.5)
                    ),
                  }))
                }
                className="font-mono-tabular w-20 rounded-lg border border-[#D1D5DB] px-2.5 py-1 text-right text-xs text-[#18181B]"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="policy-high-risk-threshold"
                className="text-xs font-medium text-[#18181B]"
              >
                High-Risk Alert Threshold (20 to 95)
              </label>
              <input
                id="policy-high-risk-threshold"
                type="number"
                min={20}
                max={95}
                value={policyDraft.highRiskThreshold}
                onChange={(e) =>
                  setPolicyDraft((prev) => ({
                    ...prev,
                    highRiskThreshold: Math.max(
                      20,
                      Math.min(95, Number(e.target.value) || 55)
                    ),
                  }))
                }
                className="font-mono-tabular w-20 rounded-lg border border-[#D1D5DB] px-2.5 py-1 text-right text-xs text-[#18181B]"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                id="policy-hard-block"
                type="checkbox"
                checked={policyDraft.hardBlockOnMissingCritical}
                onChange={(e) =>
                  setPolicyDraft((prev) => ({
                    ...prev,
                    hardBlockOnMissingCritical: e.target.checked,
                  }))
                }
                className="h-4 w-4 rounded border-[#D1D5DB] accent-[#5B21B6]"
              />
              <label
                htmlFor="policy-hard-block"
                className="text-xs font-medium text-[#18181B]"
              >
                Enforce AUTO_BLOCKED_INFOSEC on PII/Restricted missing critical controls
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={isMutating}
            className="btn-nowrap w-full rounded-lg bg-[#5B21B6] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#4C1D95]"
          >
            Apply Policy &amp; Recalculate Risk Scores
          </button>
        </form>
      </div>
    </div>
  );
}
