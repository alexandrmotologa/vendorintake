import {
  ControlId,
  ControlStatus,
  ControlVerdict,
  GovernancePolicy,
} from "../storage/types";
import { CONTROL_DEFINITION_MAP } from "./controls";

export function normalizeForQuoteMatch(raw: string): string {
  return raw
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * Finds the start and end character offsets in `documentText` corresponding to
 * a whitespace-normalized quote match, so the UI viewer can highlight the exact passage.
 */
export function findVerbatimQuoteRange(
  documentText: string,
  quote: string
): { start: number; end: number } | null {
  const trimmedQuote = quote.trim();
  if (trimmedQuote.length < 8 || documentText.length === 0) {
    return null;
  }

  const directIndex = documentText
    .toLowerCase()
    .indexOf(trimmedQuote.toLowerCase());
  if (directIndex >= 0) {
    return {
      start: directIndex,
      end: directIndex + trimmedQuote.length,
    };
  }

  // Build normalized string alongside an index map back to original characters
  const normChars: string[] = [];
  const indexMap: number[] = [];
  let inWhitespace = true;

  for (let i = 0; i < documentText.length; i += 1) {
    let ch = documentText[i];
    if (ch === "\u201C" || ch === "\u201D") ch = '"';
    else if (ch === "\u2018" || ch === "\u2019") ch = "'";

    if (/\s/.test(ch)) {
      if (!inWhitespace) {
        normChars.push(" ");
        indexMap.push(i);
        inWhitespace = true;
      }
    } else {
      normChars.push(ch.toLowerCase());
      indexMap.push(i);
      inWhitespace = false;
    }
  }

  const normalizedDoc = normChars.join("").trimEnd();
  const normalizedQuote = normalizeForQuoteMatch(trimmedQuote);
  if (normalizedQuote.length < 8) {
    return null;
  }

  const matchIdx = normalizedDoc.indexOf(normalizedQuote);
  if (matchIdx < 0) {
    return null;
  }

  const start = indexMap[matchIdx] ?? 0;
  const lastNormIdx = matchIdx + normalizedQuote.length - 1;
  const end = (indexMap[lastNormIdx] ?? start) + 1;
  return { start, end };
}

export interface RawExtractedControl {
  controlId: ControlId;
  status: ControlStatus;
  quote: string | null;
  rationale: string;
}

export function verifyControlVerdicts(
  documentText: string,
  rawControls: RawExtractedControl[],
  policy: GovernancePolicy
): {
  controls: ControlVerdict[];
  unverifiedQuoteCount: number;
} {
  const byId = new Map<ControlId, RawExtractedControl>();
  for (const item of rawControls) {
    byId.set(item.controlId, item);
  }

  let unverifiedQuoteCount = 0;
  const orderedIds = Object.keys(CONTROL_DEFINITION_MAP) as ControlId[];

  const controls: ControlVerdict[] = orderedIds.map((controlId) => {
    const def = CONTROL_DEFINITION_MAP[controlId];
    const weight = policy.controlWeights[controlId] ?? def.defaultWeight;
    const raw = byId.get(controlId);

    if (!raw) {
      return {
        controlId,
        label: def.label,
        weight,
        criticalForPii: def.criticalForPii,
        status: "missing",
        rawStatus: "missing",
        quote: null,
        quoteVerified: false,
        mandatoryLegalInspection: false,
        rationale: "No matching clause found in the supplied document.",
      };
    }

    const cleanedQuote = raw.quote?.trim() ? raw.quote.trim().slice(0, 580) : null;
    const matchRange = cleanedQuote
      ? findVerbatimQuoteRange(documentText, cleanedQuote)
      : null;
    const quoteVerified = Boolean(matchRange);

    if (raw.status === "missing") {
      if (cleanedQuote && !quoteVerified) {
        unverifiedQuoteCount += 1;
        return {
          controlId,
          label: def.label,
          weight,
          criticalForPii: def.criticalForPii,
          status: "missing",
          rawStatus: "missing",
          quote: null,
          quoteVerified: false,
          mandatoryLegalInspection: true,
          rationale: `${raw.rationale} (Unverified quote removed; mandatory Legal inspection flagged.)`,
        };
      }
      return {
        controlId,
        label: def.label,
        weight,
        criticalForPii: def.criticalForPii,
        status: "missing",
        rawStatus: "missing",
        quote: quoteVerified ? cleanedQuote : null,
        quoteVerified,
        mandatoryLegalInspection: false,
        rationale: raw.rationale,
      };
    }

    // For "met" or "ambiguous", verify verbatim source citation.
    // An unverified "met" extraction downgrades automatically to "ambiguous".
    if (!quoteVerified) {
      unverifiedQuoteCount += 1;
      const downgradedStatus: ControlStatus =
        raw.status === "met" ? "ambiguous" : raw.status;
      return {
        controlId,
        label: def.label,
        weight,
        criticalForPii: def.criticalForPii,
        status: downgradedStatus,
        rawStatus: raw.status,
        quote: null,
        quoteVerified: false,
        mandatoryLegalInspection: true,
        rationale:
          raw.status === "met"
            ? `${raw.rationale} Downgraded from met to ambiguous: cited quote could not be verified verbatim in source text (mandatory Legal inspection).`
            : `${raw.rationale} Cited clause requires manual Legal inspection against the source document.`,
      };
    }

    return {
      controlId,
      label: def.label,
      weight,
      criticalForPii: def.criticalForPii,
      status: raw.status,
      rawStatus: raw.status,
      quote: cleanedQuote,
      quoteVerified: true,
      mandatoryLegalInspection: raw.status === "ambiguous",
      rationale: raw.rationale,
    };
  });

  return { controls, unverifiedQuoteCount };
}
