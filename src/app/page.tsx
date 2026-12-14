"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  FilePlus2,
  Layers,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { AuditOutbox } from "@/components/shared/AuditOutbox";
import {
  GateStatusBadge,
  IntakeStatusBadge,
  RiskScoreBadge,
} from "@/components/shared/HitlBadge";
import {
  formatCategoryLabel,
  formatSensitivityLabel,
} from "@/lib/domain/labels";
import { useVendorStore } from "@/lib/storage/store";
import {
  GateLane,
  IntakeStatus,
  SensitivityTier,
  VendorIntakeRecord,
} from "@/lib/storage/types";

function sortForLane(
  items: VendorIntakeRecord[],
  lane: GateLane
): VendorIntakeRecord[] {
  return [...items].sort((a, b) => {
    const aPending = a.gates[lane].status === "PENDING" ? 0 : 1;
    const bPending = b.gates[lane].status === "PENDING" ? 0 : 1;
    if (aPending !== bPending) return aPending - bPending;
    if (lane === "infosec") {
      if (a.autoBlocked !== b.autoBlocked) return a.autoBlocked ? -1 : 1;
      return b.finalRiskScore - a.finalRiskScore;
    }
    if (lane === "legal") {
      return b.unverifiedQuoteCount - a.unverifiedQuoteCount;
    }
    const aSavings = a.overlapAlert?.estimatedAnnualSavingsUsd ?? 0;
    const bSavings = b.overlapAlert?.estimatedAnnualSavingsUsd ?? 0;
    return bSavings - aSavings;
  });
}

export default function StageGateBoardPage() {
  const { state, isHydrated } = useVendorStore();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | IntakeStatus>("ALL");
  const [tierFilter, setTierFilter] = useState<"ALL" | SensitivityTier>("ALL");

  const kpis = useMemo(() => {
    const pendingCount = state.intakes.filter(
      (i) =>
        i.status === "PENDING_GATES" || i.status === "AUTO_BLOCKED_INFOSEC"
    ).length;
    const blockedOrHighRisk = state.intakes.filter(
      (i) =>
        i.autoBlocked || i.finalRiskScore >= state.policy.highRiskThreshold
    ).length;
    const overlapCount = state.intakes.filter((i) => i.overlapAlert !== null)
      .length;
    const annualSavings = state.intakes.reduce(
      (sum, i) =>
        i.status === "APPROVED"
          ? sum
          : sum + (i.overlapAlert?.estimatedAnnualSavingsUsd ?? 0),
      0
    );
    return {
      pendingCount,
      blockedOrHighRisk,
      overlapCount,
      annualSavings,
    };
  }, [state.intakes, state.policy.highRiskThreshold]);

  const filteredIntakes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.intakes.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (tierFilter !== "ALL" && item.sensitivityTier !== tierFilter)
        return false;
      if (!q) return true;
      return (
        item.toolName.toLowerCase().includes(q) ||
        item.vendorName.toLowerCase().includes(q) ||
        item.requestingTeam.toLowerCase().includes(q) ||
        item.vendorDomain.toLowerCase().includes(q)
      );
    });
  }, [state.intakes, searchQuery, statusFilter, tierFilter]);

  const infosecQueue = useMemo(
    () => sortForLane(filteredIntakes, "infosec"),
    [filteredIntakes]
  );
  const legalQueue = useMemo(
    () => sortForLane(filteredIntakes, "legal"),
    [filteredIntakes]
  );
  const budgetQueue = useMemo(
    () => sortForLane(filteredIntakes, "budget"),
    [filteredIntakes]
  );

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 border-b border-[#E5E7EB] pb-5 md:flex-row md:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#18181B] sm:text-3xl">
            Parallel Procurement Gate Board
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#4B5563]">
            Review pre-purchase SaaS and AI requests concurrently across InfoSec, Legal DPA, and Budget Shadow-AI lanes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/approvals"
            className="btn-nowrap inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F9FAFB]"
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-[#5B21B6]" aria-hidden="true" />
            Sign-Off &amp; Passports
          </Link>
          <Link
            href="/intake"
            className="btn-nowrap inline-flex items-center gap-1.5 rounded-lg bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#4C1D95]"
          >
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            New DPA Intake
          </Link>
        </div>
      </section>

      <section
        aria-label="Procurement governance metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="ui-card rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#4B5563]">
              Active Reviews
            </span>
            <span className="rounded-md bg-[#18181B] px-2 py-0.5 text-[11px] font-medium text-white">
              Queue
            </span>
          </div>
          <p className="font-mono-tabular mt-2 text-2xl font-bold text-[#18181B]">
            {isHydrated ? kpis.pendingCount : "--"}
          </p>
          <p className="mt-1 text-xs text-[#4B5563]">
            Of {state.intakes.length} total vendor packets
          </p>
        </div>

        <div className="ui-card rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#4B5563]">
              High-Risk / Auto-Blocked
            </span>
            <span className="rounded-md bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-medium text-[#991B1B]">
              InfoSec
            </span>
          </div>
          <p className="font-mono-tabular mt-2 text-2xl font-bold text-[#991B1B]">
            {isHydrated ? kpis.blockedOrHighRisk : "--"}
          </p>
          <p className="mt-1 text-xs text-[#4B5563]">
            Threshold {state.policy.highRiskThreshold}/100 or PII blocker
          </p>
        </div>

        <div className="ui-card rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#4B5563]">
              Shadow-AI Overlaps
            </span>
            <span className="rounded-md bg-[#FFFBEB] px-2 py-0.5 text-[11px] font-medium text-[#92400E]">
              Catalog
            </span>
          </div>
          <p className="font-mono-tabular mt-2 text-2xl font-bold text-[#B45309]">
            {isHydrated ? kpis.overlapCount : "--"}
          </p>
          <p className="mt-1 text-xs text-[#4B5563]">
            Matched against {state.catalog.length} approved licenses
          </p>
        </div>

        <div className="ui-card rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#4B5563]">
              Consolidation Savings
            </span>
            <span className="rounded-md bg-[#F5F3FF] px-2 py-0.5 text-[11px] font-medium text-[#5B21B6]">
              Annual
            </span>
          </div>
          <p className="font-mono-tabular mt-2 text-2xl font-bold text-[#5B21B6]">
            ${isHydrated ? kpis.annualSavings.toLocaleString("en-US") : "--"}
          </p>
          <p className="mt-1 text-xs text-[#4B5563]">
            Avoidable duplicate spend (non-approved intakes)
          </p>
        </div>
      </section>

      <section
        aria-label="Filter stage-gate board"
        className="ui-card flex flex-col gap-3 rounded-xl p-4 md:flex-row md:items-end"
      >
        <div className="flex-1">
          <label
            htmlFor="board-search"
            className="block text-xs font-medium text-[#374151]"
          >
            Search Tool, Vendor, or Team
          </label>
          <div className="relative mt-1">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#6B7280]"
              aria-hidden="true"
            />
            <input
              id="board-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="HireFlow, NotePulse, People Ops..."
              className="w-full rounded-lg border border-[#D1D5DB] bg-white py-2 pl-9 pr-3 text-xs text-[#18181B] placeholder:text-[#6B7280]"
            />
          </div>
        </div>

        <div className="w-full md:w-52">
          <label
            htmlFor="board-status-filter"
            className="block text-xs font-medium text-[#374151]"
          >
            Overall Status
          </label>
          <select
            id="board-status-filter"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "ALL" | IntakeStatus)
            }
            className="mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#18181B]"
          >
            <option value="ALL">All Statuses</option>
            <option value="AUTO_BLOCKED_INFOSEC">Auto-Blocked (InfoSec)</option>
            <option value="PENDING_GATES">Pending Gate Review</option>
            <option value="APPROVED">Approved Passport</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>

        <div className="w-full md:w-52">
          <label
            htmlFor="board-tier-filter"
            className="block text-xs font-medium text-[#374151]"
          >
            Data Sensitivity Tier
          </label>
          <select
            id="board-tier-filter"
            value={tierFilter}
            onChange={(e) =>
              setTierFilter(e.target.value as "ALL" | SensitivityTier)
            }
            className="mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#18181B]"
          >
            <option value="ALL">All Data Tiers</option>
            <option value="RESTRICTED">Restricted (1.4x)</option>
            <option value="PII_HR">PII / HR Data (1.25x)</option>
            <option value="INTERNAL">Internal Ops (1.0x)</option>
            <option value="PUBLIC">Public Data (0.75x)</option>
          </select>
        </div>
      </section>

      <section aria-label="3-column parallel stage-gate Kanban board">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Column 1: InfoSec Gate */}
          <div className="flex flex-col rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#18181B] text-white">
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-[#18181B]">
                    InfoSec Gate
                  </h2>
                  <p className="text-[11px] text-[#4B5563]">
                    LLM training, SOC 2, encryption
                  </p>
                </div>
              </div>
              <span className="font-mono-tabular rounded-md border border-[#E5E7EB] bg-white px-2 py-0.5 text-xs font-semibold text-[#18181B]">
                {infosecQueue.filter((i) => i.gates.infosec.status === "PENDING").length} open
              </span>
            </div>

            <div className="mt-3 space-y-3">
              {infosecQueue.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#D1D5DB] bg-white p-5 text-center text-xs text-[#4B5563]">
                  No vendor intakes match current filters.
                </p>
              ) : (
                infosecQueue.map((item) => {
                  const noLlm = item.controls.find(
                    (c) => c.controlId === "no_llm_training"
                  );
                  const soc2 = item.controls.find(
                    (c) => c.controlId === "soc2_or_iso27001"
                  );
                  return (
                    <article
                      key={`infosec-${item.id}`}
                      className="ui-card rounded-xl p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-[#18181B]">
                            {item.toolName}
                          </h3>
                          <p className="truncate text-xs text-[#4B5563]">
                            {item.vendorName} &middot; {item.requestingTeam}
                          </p>
                        </div>
                        <GateStatusBadge status={item.gates.infosec.status} />
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <RiskScoreBadge
                          score={item.finalRiskScore}
                          tier={item.riskTier}
                        />
                        <span className="rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-2 py-0.5 text-[11px] font-medium text-[#374151]">
                          {formatSensitivityLabel(item.sensitivityTier)}
                        </span>
                      </div>

                      {item.autoBlocked && (
                        <div
                          role="alert"
                          className="mt-2.5 flex items-start gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-2 text-[11px] text-[#991B1B]"
                        >
                          <AlertTriangle
                            className="mt-0.5 h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{item.autoBlockReasons[0]}</span>
                        </div>
                      )}

                      <dl className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-2 text-[11px]">
                        <div>
                          <dt className="text-[#4B5563]">No LLM Train</dt>
                          <dd className="font-mono-tabular font-semibold uppercase text-[#18181B]">
                            {noLlm?.status ?? "missing"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#4B5563]">SOC 2 / ISO</dt>
                          <dd className="font-mono-tabular font-semibold uppercase text-[#18181B]">
                            {soc2?.status ?? "missing"}
                          </dd>
                        </div>
                      </dl>

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E5E7EB] pt-2.5">
                        <IntakeStatusBadge status={item.status} />
                        <Link
                          href={`/approvals?id=${encodeURIComponent(item.id)}`}
                          className="btn-nowrap inline-flex items-center gap-1 text-xs font-semibold text-[#5B21B6] hover:text-[#4C1D95]"
                        >
                          Decide Gate<span className="sr-only"> for {item.toolName}</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </div>

          {/* Column 2: Legal DPA Gate */}
          <div className="flex flex-col rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#5B21B6] text-white">
                  <Scale className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-[#18181B]">
                    Legal DPA Gate
                  </h2>
                  <p className="text-[11px] text-[#4B5563]">
                    EEA residency, 72h SLA, verbatim quotes
                  </p>
                </div>
              </div>
              <span className="font-mono-tabular rounded-md border border-[#E5E7EB] bg-white px-2 py-0.5 text-xs font-semibold text-[#18181B]">
                {legalQueue.filter((i) => i.gates.legal.status === "PENDING").length} open
              </span>
            </div>

            <div className="mt-3 space-y-3">
              {legalQueue.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#D1D5DB] bg-white p-5 text-center text-xs text-[#4B5563]">
                  No vendor intakes match current filters.
                </p>
              ) : (
                legalQueue.map((item) => {
                  const eea = item.controls.find(
                    (c) => c.controlId === "eea_data_residency"
                  );
                  const breach = item.controls.find(
                    (c) => c.controlId === "breach_sla_72h"
                  );
                  const verifiedCount = item.controls.filter(
                    (c) => c.quoteVerified
                  ).length;
                  return (
                    <article
                      key={`legal-${item.id}`}
                      className="ui-card rounded-xl p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-[#18181B]">
                            {item.toolName}
                          </h3>
                          <p className="truncate text-xs text-[#4B5563]">
                            {item.documentName}
                          </p>
                        </div>
                        <GateStatusBadge status={item.gates.legal.status} />
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <span className="font-mono-tabular rounded-md border border-[#DDD6FE] bg-[#F5F3FF] px-2 py-0.5 text-[11px] font-medium text-[#4C1D95]">
                          {verifiedCount}/8 quotes verified
                        </span>
                        {item.unverifiedQuoteCount > 0 && (
                          <span className="rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 text-[11px] font-medium text-[#92400E]">
                            {item.unverifiedQuoteCount} unverified flag
                          </span>
                        )}
                      </div>

                      <dl className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-2 text-[11px]">
                        <div>
                          <dt className="text-[#4B5563]">EEA Residency</dt>
                          <dd className="font-mono-tabular font-semibold uppercase text-[#18181B]">
                            {eea?.status ?? "missing"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#4B5563]">72h Breach SLA</dt>
                          <dd className="font-mono-tabular font-semibold uppercase text-[#18181B]">
                            {breach?.status ?? "missing"}
                          </dd>
                        </div>
                      </dl>

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E5E7EB] pt-2.5">
                        <Link
                          href={`/intake?id=${encodeURIComponent(item.id)}`}
                          className="btn-nowrap text-xs font-medium text-[#374151] hover:text-[#18181B]"
                        >
                          Inspect DPA<span className="sr-only"> for {item.toolName}</span>
                        </Link>
                        <Link
                          href={`/approvals?id=${encodeURIComponent(item.id)}`}
                          className="btn-nowrap inline-flex items-center gap-1 text-xs font-semibold text-[#5B21B6] hover:text-[#4C1D95]"
                        >
                          DPO Sign-Off<span className="sr-only"> for {item.toolName}</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </div>

          {/* Column 3: Budget & Shadow-AI Gate */}
          <div className="flex flex-col rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#D97706] text-white">
                  <Wallet className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-[#18181B]">
                    Budget &amp; Shadow-AI Gate
                  </h2>
                  <p className="text-[11px] text-[#4B5563]">
                    Spend approval &amp; catalog redundancy
                  </p>
                </div>
              </div>
              <span className="font-mono-tabular rounded-md border border-[#E5E7EB] bg-white px-2 py-0.5 text-xs font-semibold text-[#18181B]">
                {budgetQueue.filter((i) => i.gates.budget.status === "PENDING").length} open
              </span>
            </div>

            <div className="mt-3 space-y-3">
              {budgetQueue.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#D1D5DB] bg-white p-5 text-center text-xs text-[#4B5563]">
                  No vendor intakes match current filters.
                </p>
              ) : (
                budgetQueue.map((item) => (
                  <article
                    key={`budget-${item.id}`}
                    className="ui-card rounded-xl p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-[#18181B]">
                          {item.toolName}
                        </h3>
                        <p className="truncate text-xs text-[#4B5563]">
                          {formatCategoryLabel(item.category)}
                        </p>
                      </div>
                      <GateStatusBadge status={item.gates.budget.status} />
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-2">
                      <div>
                        <span className="block text-[11px] text-[#4B5563]">
                          Requested Spend
                        </span>
                        <span className="font-mono-tabular text-xs font-semibold text-[#18181B]">
                          ${item.annualCostUsd.toLocaleString("en-US")}/yr
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="block text-[11px] text-[#4B5563]">
                          Seats
                        </span>
                        <span className="font-mono-tabular text-xs font-semibold text-[#18181B]">
                          {item.requestedSeats}
                        </span>
                      </div>
                    </div>

                    {item.overlapAlert ? (
                      <div className="mt-2.5 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-2.5 text-[11px] text-[#92400E]">
                        <div className="flex items-center justify-between gap-1 font-semibold">
                          <span className="inline-flex items-center gap-1">
                            <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            Overlaps {item.overlapAlert.matchedToolName}
                          </span>
                          <span className="font-mono-tabular">
                            Save ${item.overlapAlert.estimatedAnnualSavingsUsd.toLocaleString("en-US")}
                          </span>
                        </div>
                        <p className="mt-1">
                          {item.overlapAlert.unusedSeatsAvailable} unused licensed seats available.
                        </p>
                      </div>
                    ) : (
                      <p className="mt-2.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-2 text-[11px] text-[#4B5563]">
                        Distinct scope. Zero catalog overlap detected.
                      </p>
                    )}

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E5E7EB] pt-2.5">
                      <span className="text-[11px] text-[#4B5563]">
                        Requester: {item.requesterName}
                      </span>
                      <Link
                        href={`/approvals?id=${encodeURIComponent(item.id)}`}
                        className="btn-nowrap inline-flex items-center gap-1 text-xs font-semibold text-[#5B21B6] hover:text-[#4C1D95]"
                      >
                        Budget Gate<span className="sr-only"> for {item.toolName}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="responsibility-matrix-heading"
        className="ui-card rounded-xl p-5"
      >
        <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-3">
          <ShieldCheck className="h-4 w-4 text-[#5B21B6]" aria-hidden="true" />
          <h2
            id="responsibility-matrix-heading"
            className="text-base font-semibold text-[#18181B]"
          >
            Autopilot vs. Human Gate Responsibility Matrix
          </h2>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5B21B6]">
              Deterministic &amp; AI Autopilot
            </h3>
            <ul className="mt-2.5 space-y-2 text-xs text-[#374151]">
              <li>
                Parses PDF, DOCX, TXT, and MD vendor policies with magic-byte verification up to 25,000 characters.
              </li>
              <li>
                Verifies every extracted LLM citation verbatim against normalized source text and downgrades unverified claims.
              </li>
              <li>
                Computes weighted 8-gate Risk Index multiplied by data sensitivity tier and blocks PII tools missing critical controls.
              </li>
              <li>
                Scores Shadow-AI category and Jaccard tag similarity against the approved internal software catalog.
              </li>
            </ul>
          </div>

          <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#18181B]">
              Parallel Human Governance Gates
            </h3>
            <ul className="mt-2.5 space-y-2 text-xs text-[#374151]">
              <li>
                InfoSec Lead reviews technical controls and records mandatory exception conditions if overriding an auto-blocked vendor.
              </li>
              <li>
                Legal Counsel (DPO) inspects flagged ambiguous quotes, SCC transfer mechanisms, and 72-hour breach SLAs.
              </li>
              <li>
                Budget Owner weighs Shadow-AI consolidation savings against team justification before approving spend.
              </li>
              <li>
                Unanimous approval across all three gates unlocks the A4 Printable Approved Vendor Passport.
              </li>
            </ul>
          </div>
        </div>
      </section>

      <AuditOutbox />
    </div>
  );
}
