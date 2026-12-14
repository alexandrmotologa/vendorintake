import { RawExtractedControl } from "../domain/quote-verifier";
import { ControlId, ControlStatus } from "../storage/types";

interface ClauseRule {
  controlId: ControlId;
  positive: RegExp[];
  negative: RegExp[];
  ambiguous: RegExp[];
  metRationale: string;
  ambiguousRationale: string;
  missingRationale: string;
}

const CLAUSE_RULES: ClauseRule[] = [
  {
    controlId: "no_llm_training",
    positive: [
      /\b(?:does not|will not|shall not|never)\s+use\s+(?:customer|client|your)\s+(?:data|content|prompts|inputs|outputs)[^.]*?(?:train|fine-?tun)/i,
      /\bzero[- ]data[- ]retention\b/i,
      /\b(?:prohibited from|excluded from)\s+(?:model\s+)?training\b/i,
      /\bnot\s+used\s+(?:to|for)\s+train(?:ing)?\s+(?:foundation|ai|machine learning|llm)\s+models\b/i,
    ],
    negative: [
      /\bmay\s+use\s+(?:customer|your|submitted)\s+(?:data|prompts|inputs|content)[^.]*?(?:train|improve|fine-?tun)/i,
      /\bno\s+opt[- ]out\b/i,
      /\bused\s+to\s+train\s+(?:and\s+improve\s+)?(?:our|third[- ]party)\s+(?:ai|models)\b/i,
    ],
    ambiguous: [
      /\b(?:de-?identified|aggregated|anonymized)\s+(?:usage|telemetry|data)[^.]*?(?:improve|model|service)\b/i,
      /\bopt[- ]out\s+(?:available|upon\s+written\s+request|on\s+enterprise)\b/i,
    ],
    metRationale: "Document explicitly prohibits using customer inputs or data for LLM training.",
    ambiguousRationale: "Training exclusion is conditional or refers to anonymized/opt-out workflows requiring Legal confirmation.",
    missingRationale: "Document lacks an explicit zero-LLM-training commitment or permits model training on customer data.",
  },
  {
    controlId: "eea_data_residency",
    positive: [
      /\b(?:hosted|stored|processed)\s+(?:exclusively|solely|primarily)?\s*(?:within|in)\s+(?:the\s+)?(?:eu\/eea|eea|european\s+economic\s+area|frankfurt|dublin|ireland|germany)\b/i,
      /\b(?:does\s+not|will\s+not|never)\s+(?:transfer|store|process)\s+(?:customer|personal)?\s*data\s+outside\s+(?:the\s+)?(?:eu\/eea|eea|european\s+economic\s+area)\b/i,
      /\beu\s+data\s+boundary\b/i,
      /\bstandard\s+contractual\s+clauses\b.*\b(?:2021\/914|eea|eu)\b/i,
    ],
    negative: [
      /\b(?:exclusively|solely|only)\s+(?:hosted|stored|processed)\s+in\s+(?:the\s+)?(?:united\s+states|u\.?s\.?)\b/i,
      /\bus[- ]only\s+(?:subprocessors?|hosting|storage)\b/i,
    ],
    ambiguous: [
      /\b(?:united\s+states|global\s+regions?|us[- ]east|us[- ]west)\b/i,
      /\bstandard\s+contractual\s+clauses\b/i,
    ],
    metRationale: "Document confirms EU/EEA hosting or executed EU 2021/914 transfer safeguards.",
    ambiguousRationale: "Cross-border US/global processing or SCC references require Legal DPO transfer impact review.",
    missingRationale: "Document indicates US-only hosting without verified EU/EEA residency or SCC commitments.",
  },
  {
    controlId: "soc2_or_iso27001",
    positive: [
      /\bsoc\s*2\s*type\s*(?:ii|2)\b/i,
      /\biso(?:\/iec)?\s*27001\b/i,
    ],
    negative: [
      /\bdoes\s+not\s+(?:currently\s+)?(?:hold|maintain|have)\s+(?:soc\s*2|iso\s*27001)\b/i,
      /\bno\s+soc\s*2\b/i,
    ],
    ambiguous: [
      /\bsoc\s*2\s*type\s*(?:i|1)\b/i,
      /\bsoc\s*2\b[^.]*?(?:roadmap|in\s+progress|planned|q[1-4])\b/i,
    ],
    metRationale: "Active SOC 2 Type II or ISO/IEC 27001 certification is stated in the text.",
    ambiguousRationale: "Only SOC 2 Type I or an in-progress audit timeline is stated.",
    missingRationale: "No SOC 2 Type II or ISO 27001 attestation found in the provided document.",
  },
  {
    controlId: "breach_sla_72h",
    positive: [
      /\b(?:within|no\s+later\s+than|not\s+exceeding)\s*(?:24|48|72)\s*hours\b[^.]*?(?:breach|incident|security)/i,
      /\b(?:breach|security\s+incident)[^.]*?\b(?:24|48|72)\s*hours\b/i,
    ],
    negative: [
      /\bno\s+guaranteed\s+(?:notification|breach)\s+(?:timeline|sla)\b/i,
    ],
    ambiguous: [
      /\bwithout\s+undue\s+delay\b/i,
      /\bcommercially\s+reasonable\s+(?:time|efforts)[^.]*?(?:breach|incident)\b/i,
    ],
    metRationale: "Document commits to security breach notification within 72 hours or faster.",
    ambiguousRationale: "Notification uses 'without undue delay' or 'commercially reasonable' phrasing without a 72-hour cap.",
    missingRationale: "No security incident notification SLA was found in the document.",
  },
  {
    controlId: "subprocessor_notice_30d",
    positive: [
      /\b(?:30|thirty|45|60)\s*(?:calendar\s+)?days(?:'|\s)*(?:prior|advance)?\s*(?:written\s+)?notice[^.]*?sub-?processor/i,
      /\bsub-?processor[^.]*?\b(?:30|thirty|45|60)\s*(?:calendar\s+)?days\b/i,
    ],
    negative: [
      /\bupdate\s+(?:its\s+)?sub-?processors?\s+(?:at\s+any\s+time\s+)?without\s+(?:prior\s+)?notice\b/i,
    ],
    ambiguous: [
      /\b(?:10|14|15)\s*days[^.]*?sub-?processor/i,
      /\bsub-?processor\s+(?:list|register)\b/i,
    ],
    metRationale: "Provides at least 30 days advance notice for new subprocessors.",
    ambiguousRationale: "Mentions subprocessors or shorter notice (< 30 days) without a 30-day objection window.",
    missingRationale: "No 30-day advance subprocessor notification clause found.",
  },
  {
    controlId: "encryption_at_rest_transit",
    positive: [
      /\baes[- ]?256\b.*\btls\s*1\.[23]\b/i,
      /\btls\s*1\.[23]\b.*\baes[- ]?256\b/i,
      /\bencrypted\s+at\s+rest\s*\(?aes[- ]?256\)?[^.]*?(?:and\s+)?(?:in\s+)?transit\s*\(?tls\s*1\.[23]/i,
    ],
    negative: [
      /\bplain[- ]?text\s+storage\b/i,
    ],
    ambiguous: [
      /\bencrypted\s+(?:at\s+rest|in\s+transit)\b/i,
      /\bindustry[- ]standard\s+encryption\b/i,
    ],
    metRationale: "Specifies AES-256 encryption at rest and TLS 1.2+ in transit.",
    ambiguousRationale: "States general encryption without explicit AES-256 and TLS 1.2+ cipher specifications.",
    missingRationale: "No encryption at rest or in transit standard is stated.",
  },
  {
    controlId: "retention_deletion_guarantee",
    positive: [
      /\b(?:delete|destroy|return|purge)\s+(?:all\s+)?customer\s+data\s+within\s+(?:14|30|45|60|90)\s*days\b/i,
      /\bwithin\s+(?:14|30|45|60|90)\s*days\s+of\s+(?:termination|expiration)[^.]*?(?:delete|deletion|return|purge)\b/i,
    ],
    negative: [
      /\bretain\s+(?:customer\s+)?data\s+indefinitely\b/i,
    ],
    ambiguous: [
      /\bdelete[^.]*?upon\s+(?:written\s+)?request\b/i,
      /\bretention\s+schedule\b/i,
    ],
    metRationale: "Commits to post-termination data deletion or return within a bounded SLA.",
    ambiguousRationale: "References deletion or retention without a fixed post-termination SLA window.",
    missingRationale: "No post-termination data deletion timeline was found.",
  },
  {
    controlId: "sso_saml_without_paywall",
    positive: [
      /\b(?:saml\s*2\.0|oidc|single\s+sign[- ]on)\s+(?:is\s+)?included\s+(?:in\s+all|without\s+(?:extra|additional|enterprise)|at\s+no\s+additional)\b/i,
      /\bsso\s+(?:and\s+scim\s+)?included\s+on\s+(?:standard|business|all)\s+plans?\b/i,
    ],
    negative: [
      /\bsso\s+(?:and\s+saml\s+)?(?:requires?|only\s+available\s+on|gated\s+behind)\s+(?:an?\s+)?enterprise\b/i,
      /\bsaml\s+2\.0\s+is\s+an\s+enterprise\s+add[- ]on\b/i,
    ],
    ambiguous: [
      /\bsaml\s*2\.0\b|\boidc\b|\bsso\b/i,
    ],
    metRationale: "SAML 2.0 / OIDC SSO is confirmed as included without an enterprise paywall.",
    ambiguousRationale: "SSO is mentioned, but plan-tier pricing inclusion is not explicitly stated.",
    missingRationale: "SSO is gated behind an enterprise paywall or omitted from the document.",
  },
];

function splitIntoCandidateClauses(text: string): string[] {
  return text
    .split(/\r?\n+|(?<!\b(?:U\.S|Inc|Ltd|B\.V|GmbH|e\.g|i\.e|Art|Sec|No|v\d+))(?<=[.!?])\s+(?=[A-Z0-9])/i)
    .map((segment) => segment.trim())
    .filter((segment) => segment.length >= 12);
}

function findMatchingSentence(
  sentences: string[],
  patterns: RegExp[]
): string | null {
  for (const pattern of patterns) {
    for (const sentence of sentences) {
      if (pattern.test(sentence)) {
        return sentence.slice(0, 420);
      }
    }
  }
  return null;
}

export function analyzeDpaDeterministic(documentText: string): {
  summaryNote: string;
  controls: RawExtractedControl[];
} {
  const sentences = splitIntoCandidateClauses(documentText);

  const controls: RawExtractedControl[] = CLAUSE_RULES.map((rule) => {
    const negQuote = findMatchingSentence(sentences, rule.negative);
    if (negQuote) {
      return {
        controlId: rule.controlId,
        status: "missing" as ControlStatus,
        quote: negQuote,
        rationale: rule.missingRationale,
      };
    }

    const posQuote = findMatchingSentence(sentences, rule.positive);
    if (posQuote) {
      return {
        controlId: rule.controlId,
        status: "met" as ControlStatus,
        quote: posQuote,
        rationale: rule.metRationale,
      };
    }

    if (rule.controlId === "encryption_at_rest_transit") {
      const aesClause = findMatchingSentence(sentences, [/\baes[- ]?256\b/i]);
      const tlsClause = findMatchingSentence(sentences, [/\btls\s*1\.[23]\b/i]);
      if (aesClause && tlsClause) {
        return {
          controlId: rule.controlId,
          status: "met" as ControlStatus,
          quote: aesClause,
          rationale:
            "Specifies AES-256 encryption at rest and TLS 1.2+ in transit across separate policy clauses.",
        };
      }
    }

    const ambQuote = findMatchingSentence(sentences, rule.ambiguous);
    if (ambQuote) {
      return {
        controlId: rule.controlId,
        status: "ambiguous" as ControlStatus,
        quote: ambQuote,
        rationale: rule.ambiguousRationale,
      };
    }

    return {
      controlId: rule.controlId,
      status: "missing" as ControlStatus,
      quote: null,
      rationale: rule.missingRationale,
    };
  });

  const metCount = controls.filter((c) => c.status === "met").length;
  const ambCount = controls.filter((c) => c.status === "ambiguous").length;
  const missingCount = controls.filter((c) => c.status === "missing").length;

  return {
    summaryNote: `Deterministic DPA scanner verified ${metCount} met, ${ambCount} ambiguous, and ${missingCount} missing controls across ${sentences.length} document clauses.`,
    controls,
  };
}
