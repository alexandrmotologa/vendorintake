import { z } from "zod";
import { CONTROL_DEFINITION_MAP } from "../domain/controls";
import { verifyControlVerdicts } from "../domain/quote-verifier";
import {
  AiDpaAnalysisOutput,
  AiDpaAnalysisOutputSchema,
  AiEngineUsed,
  AiNoticeReason,
  AiProviderChoice,
  CONTROL_IDS,
  ControlVerdict,
  GovernancePolicy,
} from "../storage/types";
import { analyzeDpaDeterministic } from "./fallback";
import { consumeAiRateLimit, RateLimitInfo } from "./rate-limit";

export interface AiRuntimeConfig {
  provider?: AiProviderChoice;
  apiKey?: string;
  model?: string;
  clientIpHash?: string;
}

interface ResolvedProvider {
  engine: Exclude<AiEngineUsed, "deterministic-fallback">;
  apiKey: string;
  model: string;
  usingServerKey: boolean;
}

const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

export function isServerAiConfigured(): boolean {
  const provider = process.env.VENDORINTAKE_AI_PROVIDER ?? "auto";
  if (provider === "deterministic") return false;
  return Boolean(
    process.env.GEMINI_API_KEY?.trim() ||
      process.env.OPENAI_API_KEY?.trim() ||
      process.env.ANTHROPIC_API_KEY?.trim()
  );
}

function resolveProvider(config?: AiRuntimeConfig): ResolvedProvider | null {
  const preferred =
    config?.provider && config.provider !== "auto"
      ? config.provider
      : ((process.env.VENDORINTAKE_AI_PROVIDER as
          | AiProviderChoice
          | undefined) ?? "auto");

  if (preferred === "deterministic") return null;

  const userKey = config?.apiKey?.trim();
  if (userKey && preferred !== "auto") {
    return {
      engine: preferred,
      apiKey: userKey,
      model:
        config?.model?.trim() ||
        (preferred === "openai"
          ? "gpt-4o-mini"
          : preferred === "anthropic"
            ? "claude-3-5-haiku-latest"
            : DEFAULT_GEMINI_MODEL),
      usingServerKey: false,
    };
  }

  if (
    preferred === "gemini" ||
    (preferred === "auto" && process.env.GEMINI_API_KEY)
  ) {
    const key = userKey || process.env.GEMINI_API_KEY;
    if (key) {
      return {
        engine: "gemini",
        apiKey: key,
        model: config?.model?.trim() || DEFAULT_GEMINI_MODEL,
        usingServerKey: !userKey,
      };
    }
  }

  if (
    preferred === "openai" ||
    (preferred === "auto" && process.env.OPENAI_API_KEY)
  ) {
    const key = userKey || process.env.OPENAI_API_KEY;
    if (key) {
      return {
        engine: "openai",
        apiKey: key,
        model: config?.model?.trim() || "gpt-4o-mini",
        usingServerKey: !userKey,
      };
    }
  }

  if (
    preferred === "anthropic" ||
    (preferred === "auto" && process.env.ANTHROPIC_API_KEY)
  ) {
    const key = userKey || process.env.ANTHROPIC_API_KEY;
    if (key) {
      return {
        engine: "anthropic",
        apiKey: key,
        model: config?.model?.trim() || "claude-3-5-haiku-latest",
        usingServerKey: !userKey,
      };
    }
  }

  return null;
}

function extractJsonBlock(raw: string): unknown {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : raw.trim();
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
  }
  return JSON.parse(candidate);
}

async function callLlmJson<T>(
  resolved: ResolvedProvider,
  systemPrompt: string,
  userPrompt: string,
  schema: z.ZodType<T>
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14_000);
  const safePrompt = userPrompt.slice(0, 25_000);

  try {
    let rawText = "";

    if (resolved.engine === "openai") {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${resolved.apiKey}`,
        },
        body: JSON.stringify({
          model: resolved.model,
          temperature: 0.1,
          max_tokens: 1800,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: safePrompt },
          ],
        }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      rawText = json.choices?.[0]?.message?.content ?? "";
    } else if (resolved.engine === "anthropic") {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": resolved.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: resolved.model,
          max_tokens: 1800,
          temperature: 0.1,
          system: systemPrompt,
          messages: [{ role: "user", content: safePrompt }],
        }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`Anthropic HTTP ${res.status}`);
      const json = (await res.json()) as {
        content?: Array<{ text?: string }>;
      };
      rawText = json.content?.[0]?.text ?? "";
    } else {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        resolved.model
      )}:generateContent`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": resolved.apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: `${systemPrompt}\n\nINPUT:\n${safePrompt}` }],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 1800,
            responseMimeType: "application/json",
          },
        }),
        signal: controller.signal,
      });
      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        throw new Error(`Gemini HTTP ${res.status} ${errBody.slice(0, 160)}`);
      }
      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      rawText = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    }

    const parsedJson = extractJsonBlock(rawText);
    return schema.parse(parsedJson);
  } finally {
    clearTimeout(timer);
  }
}

export function classifyProviderError(err: unknown): AiNoticeReason {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  if (/\b(429|402|quota|rate.?limit|resource.?exhausted)\b/i.test(msg)) {
    return "provider_quota";
  }
  if (
    /\b(401|403|unauthorized|forbidden|invalid.?api.?key|api_key_invalid|api key not valid)\b/i.test(
      msg
    )
  ) {
    return "provider_auth";
  }
  return "provider_unavailable";
}

export async function analyzeDpaWithAi(
  params: {
    toolName: string;
    vendorName: string;
    documentText: string;
    policy: GovernancePolicy;
  },
  config?: AiRuntimeConfig
): Promise<{
  summaryNote: string;
  controls: ControlVerdict[];
  unverifiedQuoteCount: number;
  engine: AiEngineUsed;
  rateLimited?: boolean;
  rateLimitInfo?: RateLimitInfo;
  noticeReason?: AiNoticeReason;
  fallbackReason?: string;
}> {
  const deterministicRaw = analyzeDpaDeterministic(params.documentText);
  const deterministicVerified = verifyControlVerdicts(
    params.documentText,
    deterministicRaw.controls,
    params.policy
  );

  const resolved = resolveProvider(config);
  if (!resolved) {
    return {
      summaryNote: deterministicRaw.summaryNote,
      controls: deterministicVerified.controls,
      unverifiedQuoteCount: deterministicVerified.unverifiedQuoteCount,
      engine: "deterministic-fallback",
    };
  }

  if (resolved.usingServerKey) {
    const rateLimitInfo = await consumeAiRateLimit(
      config?.clientIpHash ?? "anonymous"
    );
    if (!rateLimitInfo.allowed) {
      return {
        summaryNote: deterministicRaw.summaryNote,
        controls: deterministicVerified.controls,
        unverifiedQuoteCount: deterministicVerified.unverifiedQuoteCount,
        engine: "deterministic-fallback",
        rateLimited: true,
        rateLimitInfo,
        noticeReason:
          rateLimitInfo.limitReason === "daily_cap"
            ? "rate_limit_daily"
            : "rate_limit_2m",
        fallbackReason:
          "Rate limit exceeded; switched cleanly to deterministic DPA clause engine.",
      };
    }
  }

  const controlDescriptions = CONTROL_IDS.map((id) => ({
    controlId: id,
    description: CONTROL_DEFINITION_MAP[id].label,
  }));

  const systemPrompt = `You are a strict Enterprise InfoSec & GDPR Data Protection Officer auditing a vendor DPA or Privacy Policy.
Analyze the provided document text and return JSON strictly matching:
{
  "summaryNote": string,
  "controls": [
    {
      "controlId": one of ${CONTROL_IDS.join(" | ")},
      "status": "met" | "ambiguous" | "missing",
      "quote": string | null,
      "rationale": string
    }
  ]
}
Rules:
- Return all 8 controls in "controls", one entry per controlId.
- "quote" MUST be an exact, verbatim substring copied from the input document (10 to 350 characters) when status is "met" or "ambiguous", or null when "missing". Never paraphrase quotes.
- Never use em-dashes or hype language.`;

  const userPrompt = JSON.stringify({
    toolName: params.toolName,
    vendorName: params.vendorName,
    requiredControls: controlDescriptions,
    documentText: params.documentText.slice(0, 24_000),
  });

  try {
    const aiOut = await callLlmJson<AiDpaAnalysisOutput>(
      resolved,
      systemPrompt,
      userPrompt,
      AiDpaAnalysisOutputSchema as z.ZodType<AiDpaAnalysisOutput>
    );

    const verified = verifyControlVerdicts(
      params.documentText,
      aiOut.controls,
      params.policy
    );

    return {
      summaryNote: aiOut.summaryNote,
      controls: verified.controls,
      unverifiedQuoteCount: verified.unverifiedQuoteCount,
      engine: resolved.engine,
    };
  } catch (err) {
    return {
      summaryNote: deterministicRaw.summaryNote,
      controls: deterministicVerified.controls,
      unverifiedQuoteCount: deterministicVerified.unverifiedQuoteCount,
      engine: "deterministic-fallback",
      noticeReason: classifyProviderError(err),
      fallbackReason: err instanceof Error ? err.message : "LLM fallback",
    };
  }
}
