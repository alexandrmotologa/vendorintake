import { describe, expect, it } from "vitest";
import { analyzeDpaDeterministic } from "@/lib/ai/fallback";
import { createSeedState } from "@/lib/data/seed";
import { DEFAULT_GOVERNANCE_POLICY } from "@/lib/domain/controls";
import { detectShadowAiOverlap } from "@/lib/domain/overlap";
import { verifyControlVerdicts } from "@/lib/domain/quote-verifier";
import {
  applyAddCatalogTool,
  applyDecideGate,
} from "@/lib/storage/local-store";
import { ApprovedToolSchema } from "@/lib/storage/types";

describe("hardening edge cases and fallback rules", () => {
  it("rejects catalog tools where activeSeats exceeds licensedSeats", () => {
    const parsed = ApprovedToolSchema.safeParse({
      id: "cat-bad",
      toolName: "BadSeats",
      vendorName: "Vendor",
      vendorDomain: "bad.example",
      category: "ANALYTICS",
      capabilityTags: ["sql"],
      licensedSeats: 10,
      activeSeats: 15,
      annualCostUsd: 5000,
      ownerTeam: "Data",
      approvedUntil: "2027-12-31",
      notes: "",
    });
    expect(parsed.success).toBe(false);

    const state = createSeedState();
    expect(() =>
      applyAddCatalogTool(state, {
        toolName: "BadSeats",
        vendorName: "Vendor",
        vendorDomain: "bad.example",
        category: "ANALYTICS",
        capabilityTags: ["sql"],
        licensedSeats: 10,
        activeSeats: 15,
        annualCostUsd: 5000,
        ownerTeam: "Data",
        approvedUntil: "2027-12-31",
        notes: "",
      })
    ).toThrow(/active seats cannot exceed licensed seats/i);
  });

  it("returns 0 immediate seat savings when approved tool has 0 spare seats", () => {
    const state = createSeedState();
    const fullCatalog = [
      {
        ...state.catalog[0],
        licensedSeats: 50,
        activeSeats: 50,
      },
    ];
    const alert = detectShadowAiOverlap(
      {
        vendorDomain: "notepulse.io",
        category: "AI_MEETING_NOTES",
        capabilityTags: ["meeting-transcription", "ai-summaries"],
        annualCostUsd: 12000,
        requestedSeats: 10,
      },
      fullCatalog,
      0.5
    );

    expect(alert).not.toBeNull();
    expect(alert?.unusedSeatsAvailable).toBe(0);
    expect(alert?.estimatedAnnualSavingsUsd).toBe(0);
  });

  it("excludes APPROVED intakes from avoidable consolidation savings", () => {
    const state = createSeedState();
    const initialSavings = state.metrics.estimatedSavingsUsd;
    const notepulseSavings =
      state.intakes.find((i) => i.id === "intake-notepulse-ai")?.overlapAlert
        ?.estimatedAnnualSavingsUsd ?? 0;
    expect(notepulseSavings).toBe(14400);
    expect(initialSavings).toBeGreaterThanOrEqual(notepulseSavings);

    const { nextState } = applyDecideGate(state, {
      intakeId: "intake-notepulse-ai",
      lane: "budget",
      decision: "APPROVED",
      reviewerName: "Hannah Cho",
      conditionalNote: "Approved dedicated marketing workspace.",
    });

    expect(
      nextState.intakes.find((i) => i.id === "intake-notepulse-ai")?.status
    ).toBe("APPROVED");
    expect(nextState.metrics.estimatedSavingsUsd).toBe(
      initialSavings - notepulseSavings
    );
  });

  it("matches multi-sentence encryption and negative EEA transfer phrasing verbatim", () => {
    const doc = [
      "Vendor Inc. does not transfer customer data outside the EEA.",
      "Database volumes use AES-256 encryption at rest.",
      "All public endpoints enforce TLS 1.3 in transit.",
    ].join(" ");

    const raw = analyzeDpaDeterministic(doc);
    const verified = verifyControlVerdicts(
      doc,
      raw.controls,
      DEFAULT_GOVERNANCE_POLICY
    );

    const eea = verified.controls.find(
      (c) => c.controlId === "eea_data_residency"
    );
    const enc = verified.controls.find(
      (c) => c.controlId === "encryption_at_rest_transit"
    );

    expect(eea?.status).toBe("met");
    expect(eea?.quoteVerified).toBe(true);
    expect(enc?.status).toBe("met");
    expect(enc?.quoteVerified).toBe(true);
  });

  it("requires an exception note when InfoSec approves an auto-blocked intake", () => {
    const state = createSeedState();
    expect(() =>
      applyDecideGate(state, {
        intakeId: "intake-hireflow-ai",
        lane: "infosec",
        decision: "APPROVED",
        reviewerName: "Alex Mercer",
        conditionalNote: "ok",
      })
    ).toThrow(/minimum 8 characters/i);
  });
});
