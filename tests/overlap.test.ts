import { describe, expect, it } from "vitest";
import { SEED_CATALOG } from "@/lib/data/seed";
import { detectShadowAiOverlap } from "@/lib/domain/overlap";

describe("Shadow-AI catalog overlap detector", () => {
  it("flags category + tag overlap >= 0.50 and computes unused seat savings", () => {
    const alert = detectShadowAiOverlap(
      {
        vendorDomain: "notepulse.io",
        category: "AI_MEETING_NOTES",
        capabilityTags: ["meeting-transcription", "ai-summaries", "action-items"],
        annualCostUsd: 14400,
        requestedSeats: 20,
      },
      SEED_CATALOG,
      0.5
    );

    expect(alert).not.toBeNull();
    expect(alert?.matchedToolName).toBe("LoomNote Enterprise");
    expect(alert?.unusedSeatsAvailable).toBe(38);
    expect(alert?.estimatedAnnualSavingsUsd).toBe(14400);
    expect(alert?.overlapScore).toBeGreaterThanOrEqual(0.5);
  });

  it("matches exact vendor domain with score 1.0", () => {
    const alert = detectShadowAiOverlap(
      {
        vendorDomain: "https://www.loomnote.eu/pricing",
        category: "GENERAL_SAAS",
        capabilityTags: ["other"],
        annualCostUsd: 8000,
        requestedSeats: 10,
      },
      SEED_CATALOG,
      0.5
    );

    expect(alert?.overlapScore).toBe(1);
  });

  it("returns null when no approved tool overlaps above threshold", () => {
    const alert = detectShadowAiOverlap(
      {
        vendorDomain: "signaliq.co",
        category: "CRM_ENRICHMENT",
        capabilityTags: ["firmographics", "lead-enrichment"],
        annualCostUsd: 12000,
        requestedSeats: 10,
      },
      SEED_CATALOG,
      0.5
    );

    expect(alert).toBeNull();
  });
});
