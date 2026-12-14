"use client";

import {
  formatGateStatusLabel,
  formatRiskTierLabel,
  formatStatusLabel,
} from "@/lib/domain/labels";
import { GateStatus, IntakeStatus, RiskTier } from "@/lib/storage/types";

export function IntakeStatusBadge({ status }: { status: IntakeStatus }) {
  const tone =
    status === "APPROVED"
      ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
      : status === "AUTO_BLOCKED_INFOSEC"
        ? "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]"
        : status === "REJECTED"
          ? "border-[#E5E7EB] bg-[#18181B] text-[#FFFFFF]"
          : "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]";

  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium ${tone}`}
    >
      {formatStatusLabel(status)}
    </span>
  );
}

export function GateStatusBadge({ status }: { status: GateStatus }) {
  const tone =
    status === "APPROVED"
      ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
      : status === "REJECTED"
        ? "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]"
        : "border-[#E5E7EB] bg-[#F9FAFB] text-[#374151]";

  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium ${tone}`}
    >
      {formatGateStatusLabel(status)}
    </span>
  );
}

export function RiskScoreBadge({
  score,
  tier,
}: {
  score: number;
  tier: RiskTier;
}) {
  const tone =
    tier === "CRITICAL"
      ? "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]"
      : tier === "HIGH"
        ? "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]"
        : tier === "MODERATE"
          ? "border-[#DDD6FE] bg-[#F5F3FF] text-[#4C1D95]"
          : "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]";

  return (
    <span
      className={`font-mono-tabular inline-flex shrink-0 items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-semibold ${tone}`}
      title={formatRiskTierLabel(tier)}
    >
      Risk {score}/100
    </span>
  );
}
