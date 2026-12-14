"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileCheck2,
  Printer,
  Scale,
  ShieldAlert,
  Wallet,
  XCircle,
} from "lucide-react";
import {
  GateStatusBadge,
  IntakeStatusBadge,
  RiskScoreBadge,
} from "@/components/shared/HitlBadge";
import {
  formatCategoryLabel,
  formatSensitivityLabel,
  formatStatusLabel,
} from "@/lib/domain/labels";
import {
  buildApprovedVendorPassportText,
  computePassportCode,
} from "@/lib/domain/passport";
import { buildVendorQuestionnaire } from "@/lib/domain/questionnaire";
import { useVendorStore } from "@/lib/storage/store";
import { GateLane, GateStatus, VendorIntakeRecord } from "@/lib/storage/types";
import { downloadTextFile } from "@/lib/utils/download";

const LANE_META: Array<{
  lane: GateLane;
  title: string;
  defaultReviewer: string;
  icon: typeof ShieldAlert;
  accentBg: string;
}> = [
  {
    lane: "infosec",
    title: "InfoSec Lead",
    defaultReviewer: "Alex Mercer (InfoSec)",
    icon: ShieldAlert,
    accentBg: "bg-[#18181B]",
  },
  {
    lane: "legal",
    title: "Legal Counsel (DPO)",
    defaultReviewer: "Nadia Kouris (DPO)",
    icon: Scale,
    accentBg: "bg-[#5B21B6]",
  },
  {
    lane: "budget",
    title: "Budget Owner",
    defaultReviewer: "Hannah Cho (FP&A)",
    icon: Wallet,
    accentBg: "bg-[#D97706]",
  },
];

function GateDecisionGrid({
  selected,
  isMutating,
  decideGate,
}: {
  selected: VendorIntakeRecord;
  isMutating: boolean;
  decideGate: (params: {
    intakeId: string;
    lane: GateLane;
    decision: Exclude<GateStatus, "PENDING">;
    reviewerName: string;
    conditionalNote?: string;
  }) => Promise<VendorIntakeRecord | null>;
}) {
  const [reviewers, setReviewers] = useState<Record<GateLane, string>>({
    infosec:
      selected.gates.infosec.reviewerName || "Alex Mercer (InfoSec)",
    legal: selected.gates.legal.reviewerName || "Nadia Kouris (DPO)",
    budget: selected.gates.budget.reviewerName || "Hannah Cho (FP&A)",
  });
  const [notes, setNotes] = useState<Record<GateLane, string>>({
    infosec: selected.gates.infosec.conditionalNote || "",
    legal: selected.gates.legal.conditionalNote || "",
    budget: selected.gates.budget.conditionalNote || "",
  });

  return (
    <section
      aria-label="Parallel stakeholder sign-off gates"
      className="no-print grid grid-cols-1 gap-5 lg:grid-cols-3"
    >
      {LANE_META.map((meta) => {
        const Icon = meta.icon;
        const gate = selected.gates[meta.lane];
        return (
          <article key={meta.lane} className="ui-card flex flex-col rounded-xl p-5">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-lg text-white ${meta.accentBg}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <h3 className="text-sm font-semibold text-[#18181B]">
                  {meta.title}
                </h3>
              </div>
              <GateStatusBadge status={gate.status} />
            </div>

            <div className="mt-4 flex-1 space-y-3">
              <div>
                <label
                  htmlFor={`reviewer-${meta.lane}`}
                  className="block text-xs font-medium text-[#374151]"
                >
                  Reviewer Name
                </label>
                <input
                  id={`reviewer-${meta.lane}`}
                  type="text"
                  value={reviewers[meta.lane]}
                  onChange={(e) =>
                    setReviewers((prev) => ({
                      ...prev,
                      [meta.lane]: e.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#18181B]"
                />
              </div>

              <div>
                <label
                  htmlFor={`note-${meta.lane}`}
                  className="block text-xs font-medium text-[#374151]"
                >
                  {meta.lane === "infosec" && selected.autoBlocked
                    ? "Remediation / Exception Note (Required)"
                    : "Conditional Note or Rationale"}
                </label>
                <textarea
                  id={`note-${meta.lane}`}
                  rows={3}
                  value={notes[meta.lane]}
                  onChange={(e) =>
                    setNotes((prev) => ({
                      ...prev,
                      [meta.lane]: e.target.value,
                    }))
                  }
                  placeholder="e.g., Require signed SCC addendum before production rollout"
                  className="mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white p-2.5 text-xs text-[#18181B]"
                />
              </div>

              {gate.decidedAt && (
                <p className="font-mono-tabular text-[11px] text-[#4B5563]">
                  Last updated {gate.decidedAt.slice(0, 16).replace("T", " ")} UTC
                </p>
              )}
            </div>

            <div className="mt-4 flex items-center gap-2 border-t border-[#E5E7EB] pt-3">
              <button
                type="button"
                disabled={isMutating}
                onClick={() =>
                  void decideGate({
                    intakeId: selected.id,
                    lane: meta.lane,
                    decision: "APPROVED",
                    reviewerName:
                      reviewers[meta.lane].trim() || meta.defaultReviewer,
                    conditionalNote: notes[meta.lane],
                  })
                }
                className="btn-nowrap inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#5B21B6] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#4C1D95] disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Approve Gate<span className="sr-only"> for {meta.title}</span>
              </button>
              <button
                type="button"
                disabled={isMutating}
                onClick={() =>
                  void decideGate({
                    intakeId: selected.id,
                    lane: meta.lane,
                    decision: "REJECTED",
                    reviewerName:
                      reviewers[meta.lane].trim() || meta.defaultReviewer,
                    conditionalNote: notes[meta.lane],
                  })
                }
                className="btn-nowrap inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#991B1B] transition-colors hover:bg-[#FEE2E2] disabled:opacity-50"
              >
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Reject<span className="sr-only"> {meta.title} gate</span>
              </button>
            </div>
          </article>
        );
      })}
    </section>
  );
}

function ApprovalsContent() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get("id");
  const { state, decideGate, pushToast, isMutating } = useVendorStore();

  const [manualSelectedId, setManualSelectedId] = useState<string>("");

  const selected: VendorIntakeRecord | null = useMemo(() => {
    const preferredId = manualSelectedId || initialId;
    if (preferredId) {
      const match = state.intakes.find((i) => i.id === preferredId);
      if (match) return match;
    }
    return state.intakes[0] ?? null;
  }, [initialId, manualSelectedId, state.intakes]);

  const [copiedQuestionnaire, setCopiedQuestionnaire] = useState(false);

  const questionnaireText = useMemo(
    () => (selected ? buildVendorQuestionnaire(selected) : ""),
    [selected]
  );

  const passportCode = useMemo(
    () => (selected ? computePassportCode(selected) : ""),
    [selected]
  );

  async function handleCopyQuestionnaire() {
    if (!questionnaireText) return;
    try {
      await navigator.clipboard.writeText(questionnaireText);
      setCopiedQuestionnaire(true);
      pushToast({
        tone: "success",
        title: "Questionnaire copied to clipboard",
      });
      setTimeout(() => setCopiedQuestionnaire(false), 2500);
    } catch {
      pushToast({
        tone: "error",
        title: "Clipboard unavailable",
        detail: "Use the Download .txt or .md button instead.",
      });
    }
  }

  if (!selected) {
    return (
      <div className="ui-card rounded-xl p-8 text-center">
        <p className="text-sm font-medium text-[#18181B]">
          No vendor intakes found in this workspace.
        </p>
        <Link
          href="/intake"
          className="btn-nowrap mt-3 inline-flex rounded-lg bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white"
        >
          Submit New DPA Intake
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="no-print flex flex-col justify-between gap-4 border-b border-[#E5E7EB] pb-5 md:flex-row md:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#18181B] sm:text-3xl">
            Parallel Sign-Off &amp; Vendor Passport
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#4B5563]">
            Record independent InfoSec, Legal DPO, and Budget decisions, export vendor remediation questions, and issue A4 governance passports.
          </p>
        </div>

        <div className="w-full md:w-80">
          <label
            htmlFor="approval-intake-select"
            className="block text-xs font-medium text-[#374151]"
          >
            Select Vendor Packet
          </label>
          <select
            id="approval-intake-select"
            value={selected.id}
            onChange={(e) => setManualSelectedId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs font-medium text-[#18181B]"
          >
            {state.intakes.map((item) => (
              <option key={item.id} value={item.id}>
                {item.toolName} ({formatStatusLabel(item.status)})
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Summary Banner */}
      <section className="no-print ui-card rounded-xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-[#18181B]">
                {selected.toolName}
              </h2>
              <IntakeStatusBadge status={selected.status} />
              <RiskScoreBadge
                score={selected.finalRiskScore}
                tier={selected.riskTier}
              />
              <span className="font-mono-tabular rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-2 py-0.5 text-xs font-medium text-[#374151]">
                {[
                  selected.gates.infosec.status,
                  selected.gates.legal.status,
                  selected.gates.budget.status,
                ].filter((s) => s === "APPROVED").length}
                /3 gates approved
              </span>
            </div>
            <p className="text-xs text-[#4B5563]">
              {selected.vendorName} ({selected.vendorDomain}) &middot;{" "}
              {formatCategoryLabel(selected.category)} &middot;{" "}
              {formatSensitivityLabel(selected.sensitivityTier)} &middot; $
              {selected.annualCostUsd.toLocaleString("en-US")}/yr (
              {selected.requestedSeats} seats)
            </p>
          </div>

          <Link
            href={`/intake?id=${encodeURIComponent(selected.id)}`}
            className="btn-nowrap rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-xs font-medium text-[#18181B] hover:bg-[#F9FAFB]"
          >
            Inspect DPA Citations
          </Link>
        </div>

        {selected.autoBlocked && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                Hard InfoSec Blocker Active (Exception Note Required to Approve)
              </p>
              <p className="mt-0.5">{selected.autoBlockReasons.join(" ")}</p>
            </div>
          </div>
        )}

        {selected.overlapAlert && (
          <div className="mt-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
            <p className="font-semibold">
              Budget Overlap Warning: {selected.overlapAlert.matchedToolName} has{" "}
              {selected.overlapAlert.unusedSeatsAvailable} unused seats (Est.
              savings $
              {selected.overlapAlert.estimatedAnnualSavingsUsd.toLocaleString(
                "en-US"
              )}
              /yr)
            </p>
          </div>
        )}
      </section>

      <GateDecisionGrid
        key={selected.id}
        selected={selected}
        isMutating={isMutating}
        decideGate={decideGate}
      />

      {/* Questionnaire & A4 Passport */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section
          aria-labelledby="questionnaire-heading"
          className="no-print ui-card flex flex-col rounded-xl p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
            <div>
              <h2
                id="questionnaire-heading"
                className="text-base font-semibold text-[#18181B]"
              >
                Vendor Remediation Questionnaire
              </h2>
              <p className="text-xs text-[#4B5563]">
                Auto-drafted from missing, ambiguous, and unverified DPA controls.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyQuestionnaire}
                className="btn-nowrap inline-flex items-center gap-1 rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#18181B] hover:bg-[#F3F4F6]"
              >
                {copiedQuestionnaire ? (
                  <Check className="h-3.5 w-3.5 text-[#047857]" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copiedQuestionnaire ? "Copied" : "Copy"}
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    `${selected.vendorDomain.replace(/[^a-z0-9]/gi, "_")}_questionnaire.txt`,
                    questionnaireText
                  )
                }
                className="btn-nowrap inline-flex items-center gap-1 rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#18181B] hover:bg-[#F3F4F6]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                .txt
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    `${selected.vendorDomain.replace(/[^a-z0-9]/gi, "_")}_questionnaire.md`,
                    questionnaireText,
                    "text/markdown;charset=utf-8"
                  )
                }
                className="btn-nowrap inline-flex items-center gap-1 rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#18181B] hover:bg-[#F3F4F6]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                .md
              </button>
            </div>
          </div>

          <pre
            tabIndex={0}
            aria-label="Vendor remediation questionnaire text"
            className="font-mono-tabular mt-4 max-h-[540px] flex-1 overflow-y-auto whitespace-pre-wrap rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-4 text-xs leading-relaxed text-[#18181B]"
          >
            {questionnaireText}
          </pre>
        </section>

        {/* Printable A4 Vendor Passport */}
        <section
          aria-labelledby="passport-heading"
          className="ui-card print-document flex flex-col rounded-xl p-5"
        >
          <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-[#5B21B6]" aria-hidden="true" />
              <div>
                <h2
                  id="passport-heading"
                  className="text-base font-semibold text-[#18181B]"
                >
                  A4 Approved Vendor Passport
                </h2>
                <p className="font-mono-tabular text-[11px] text-[#4B5563]">
                  {passportCode}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={selected.status === "REJECTED"}
                onClick={() =>
                  downloadTextFile(
                    `${passportCode}.txt`,
                    buildApprovedVendorPassportText(selected)
                  )
                }
                className="btn-nowrap inline-flex items-center gap-1 rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#18181B] hover:bg-[#F3F4F6] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download
              </button>
              <button
                type="button"
                disabled={selected.status === "REJECTED"}
                onClick={() => window.print()}
                className="btn-nowrap inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                Print A4 Passport
              </button>
            </div>
          </div>

          <div className="mt-4 rounded-lg border border-[#E5E7EB] bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E5E7EB] pb-4">
              <div>
                <p
                  className={`font-mono-tabular text-[11px] font-semibold uppercase tracking-wide ${
                    selected.status === "REJECTED"
                      ? "text-[#991B1B]"
                      : selected.status === "APPROVED"
                        ? "text-[#065F46]"
                        : "text-[#5B21B6]"
                  }`}
                >
                  {selected.status === "REJECTED"
                    ? "VENDOR REJECTED - PASSPORT DENIED"
                    : selected.status === "APPROVED"
                      ? "APPROVED VENDOR GOVERNANCE PASSPORT"
                      : "PROVISIONAL GOVERNANCE PASSPORT PREVIEW"}
                </p>
                <h3 className="mt-1 text-lg font-bold text-[#18181B]">
                  {selected.toolName}
                </h3>
                <p className="text-xs text-[#4B5563]">
                  {selected.vendorName} ({selected.vendorDomain})
                </p>
              </div>
              <div className="text-right">
                <span className="font-mono-tabular block text-xs font-semibold text-[#18181B]">
                  {passportCode}
                </span>
                <span className="font-mono-tabular block text-[11px] text-[#4B5563]">
                  Risk {selected.finalRiskScore}/100 ({selected.riskTier})
                </span>
              </div>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
              <div>
                <dt className="text-[#4B5563]">Category</dt>
                <dd className="font-medium text-[#18181B]">
                  {formatCategoryLabel(selected.category)}
                </dd>
              </div>
              <div>
                <dt className="text-[#4B5563]">Data Tier</dt>
                <dd className="font-medium text-[#18181B]">
                  {formatSensitivityLabel(selected.sensitivityTier)}
                </dd>
              </div>
              <div>
                <dt className="text-[#4B5563]">Annual Spend</dt>
                <dd className="font-mono-tabular font-medium text-[#18181B]">
                  ${selected.annualCostUsd.toLocaleString("en-US")} (
                  {selected.requestedSeats} seats)
                </dd>
              </div>
            </dl>

            <div className="mt-4 border-t border-[#E5E7EB] pt-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-[#374151]">
                Stakeholder Sign-Off Record
              </h4>
              <div className="mt-2 space-y-2 text-xs">
                {LANE_META.map((meta) => {
                  const gate = selected.gates[meta.lane];
                  return (
                    <div
                      key={`pass-${meta.lane}`}
                      className="flex flex-col justify-between gap-1 rounded border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 sm:flex-row sm:items-center"
                    >
                      <div>
                        <span className="font-semibold text-[#18181B]">
                          {meta.title}:
                        </span>{" "}
                        <span className="text-[#374151]">
                          {gate.reviewerName ?? "Unassigned"}
                        </span>
                        {gate.conditionalNote && (
                          <p className="mt-0.5 text-[11px] text-[#4B5563]">
                            Condition: {gate.conditionalNote}
                          </p>
                        )}
                      </div>
                      <GateStatusBadge status={gate.status} />
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 border-t border-[#E5E7EB] pt-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-[#374151]">
                8-Gate Control Verification Matrix
              </h4>
              <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {selected.controls.map((ctrl) => (
                  <div
                    key={`pass-ctrl-${ctrl.controlId}`}
                    className="flex items-center justify-between rounded border border-[#E5E7EB] px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="truncate pr-2 text-[#18181B]">
                      {ctrl.label}
                    </span>
                    <span className="font-mono-tabular shrink-0 font-semibold uppercase text-[#5B21B6]">
                      {ctrl.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function ApprovalsPage() {
  return (
    <Suspense
      fallback={
        <div className="ui-card rounded-xl p-8 text-center text-sm text-[#4B5563]">
          Loading Parallel Sign-Off Gates...
        </div>
      }
    >
      <ApprovalsContent />
    </Suspense>
  );
}
