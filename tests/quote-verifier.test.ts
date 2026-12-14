import { describe, expect, it } from "vitest";
import { DEFAULT_GOVERNANCE_POLICY } from "@/lib/domain/controls";
import {
  findVerbatimQuoteRange,
  verifyControlVerdicts,
} from "@/lib/domain/quote-verifier";
import { CONTROL_IDS, ControlId } from "@/lib/storage/types";

const SAMPLE_DOC = `
ACME AI DATA PROCESSING ADDENDUM
Section 4.1: Acme AI will not use customer prompts or uploaded files\n  to train foundation models.
Section 4.2: Primary data storage resides in Frankfurt, Germany (EU/EEA).
`;

describe("verbatim DPA quote verifier", () => {
  it("matches quotes across whitespace and line breaks", () => {
    const quote =
      "Acme AI will not use customer prompts or uploaded files to train foundation models.";
    const range = findVerbatimQuoteRange(SAMPLE_DOC, quote);
    expect(range).not.toBeNull();
    expect(
      SAMPLE_DOC.slice(range!.start, range!.end).replace(/\s+/g, " ")
    ).toBe(quote);
  });

  it("downgrades unverified LLM 'met' claims to 'ambiguous' with mandatory Legal inspection", () => {
    const raw = (CONTROL_IDS as readonly ControlId[]).map((id) => {
      if (id === "no_llm_training") {
        return {
          controlId: id,
          status: "met" as const,
          quote:
            "Acme AI will not use customer prompts or uploaded files to train foundation models.",
          rationale: "Explicitly excludes model training.",
        };
      }
      if (id === "soc2_or_iso27001") {
        return {
          controlId: id,
          status: "met" as const,
          quote: "Vendor holds an active SOC 2 Type II report issued in 2026.",
          rationale: "Hallucinated LLM quote not in document.",
        };
      }
      return {
        controlId: id,
        status: "missing" as const,
        quote: null,
        rationale: "Missing.",
      };
    });

    const verified = verifyControlVerdicts(
      SAMPLE_DOC,
      raw,
      DEFAULT_GOVERNANCE_POLICY
    );
    const training = verified.controls.find(
      (c) => c.controlId === "no_llm_training"
    );
    const soc2 = verified.controls.find(
      (c) => c.controlId === "soc2_or_iso27001"
    );

    expect(training?.status).toBe("met");
    expect(training?.quoteVerified).toBe(true);
    expect(soc2?.status).toBe("ambiguous");
    expect(soc2?.rawStatus).toBe("met");
    expect(soc2?.quoteVerified).toBe(false);
    expect(soc2?.quote).toBeNull();
    expect(soc2?.mandatoryLegalInspection).toBe(true);
    expect(verified.unverifiedQuoteCount).toBe(1);
  });
});
