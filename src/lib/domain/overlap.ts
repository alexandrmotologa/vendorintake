import { ApprovedTool, OverlapAlert, ToolCategory } from "../storage/types";

export function normalizeDomain(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("/")[0]
    .split("?")[0];
}

export function normalizeTags(tags: string[]): string[] {
  const unique = new Set<string>();
  for (const tag of tags) {
    const clean = tag
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9+_-]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
    if (clean.length >= 2) {
      unique.add(clean);
    }
  }
  return Array.from(unique);
}

export function computeJaccardSimilarity(a: string[], b: string[]): {
  score: number;
  matchedTags: string[];
} {
  const setA = new Set(normalizeTags(a));
  const setB = new Set(normalizeTags(b));
  if (setA.size === 0 || setB.size === 0) {
    return { score: 0, matchedTags: [] };
  }

  const matchedTags: string[] = [];
  for (const item of setA) {
    if (setB.has(item)) matchedTags.push(item);
  }

  const unionSize = new Set([...setA, ...setB]).size;
  return {
    score: unionSize > 0 ? matchedTags.length / unionSize : 0,
    matchedTags,
  };
}

export function detectShadowAiOverlap(
  input: {
    vendorDomain: string;
    category: ToolCategory;
    capabilityTags: string[];
    annualCostUsd: number;
    requestedSeats: number;
  },
  catalog: ApprovedTool[],
  overlapThreshold = 0.5
): OverlapAlert | null {
  if (catalog.length === 0) return null;

  const reqDomain = normalizeDomain(input.vendorDomain);
  let bestAlert: OverlapAlert | null = null;
  let bestScore = 0;

  for (const tool of catalog) {
    const toolDomain = normalizeDomain(tool.vendorDomain);
    const domainExact = Boolean(reqDomain && toolDomain && reqDomain === toolDomain);
    const categoryMatch = tool.category === input.category;
    const jaccard = computeJaccardSimilarity(
      input.capabilityTags,
      tool.capabilityTags
    );

    const compositeScore = domainExact
      ? 1.0
      : Number(
          ((categoryMatch ? 0.45 : 0) + 0.55 * jaccard.score).toFixed(3)
        );

    if (compositeScore >= overlapThreshold && compositeScore > bestScore) {
      bestScore = compositeScore;
      const unusedSeatsAvailable = Math.max(
        0,
        tool.licensedSeats - tool.activeSeats
      );
      const seatCoverageRatio =
        unusedSeatsAvailable > 0
          ? Math.min(1, unusedSeatsAvailable / Math.max(1, input.requestedSeats))
          : 0;
      const estimatedAnnualSavingsUsd =
        unusedSeatsAvailable > 0
          ? Math.round(input.annualCostUsd * seatCoverageRatio)
          : Math.round(input.annualCostUsd * 0.25);

      const reasonParts: string[] = [];
      if (domainExact) {
        reasonParts.push(`Matches existing vendor domain ${tool.vendorDomain}.`);
      } else if (categoryMatch) {
        reasonParts.push(
          `Same functional category as approved tool ${tool.toolName}.`
        );
      }
      if (jaccard.matchedTags.length > 0) {
        reasonParts.push(
          `Shared capabilities: ${jaccard.matchedTags.join(", ")}.`
        );
      }
      if (unusedSeatsAvailable > 0) {
        reasonParts.push(
          `${unusedSeatsAvailable} unused licensed seats available on ${tool.toolName}.`
        );
      } else {
        reasonParts.push(
          `Consolidating onto ${tool.toolName} avoids duplicate vendor onboarding.`
        );
      }

      bestAlert = {
        matchedToolId: tool.id,
        matchedToolName: tool.toolName,
        matchedVendorName: tool.vendorName,
        category: tool.category,
        overlapScore: compositeScore,
        matchedTags: jaccard.matchedTags,
        unusedSeatsAvailable,
        estimatedAnnualSavingsUsd,
        reason: reasonParts.join(" "),
      };
    }
  }

  return bestAlert;
}
