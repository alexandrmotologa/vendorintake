import { NextRequest, NextResponse } from "next/server";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import { z } from "zod";
import { analyzeDpaWithAi } from "@/lib/ai/client";
import {
  getClientIpFromRequest,
  hashClientIp,
} from "@/lib/ai/rate-limit";
import { SEED_CATALOG } from "@/lib/data/seed";
import { DEFAULT_GOVERNANCE_POLICY } from "@/lib/domain/controls";
import { detectShadowAiOverlap } from "@/lib/domain/overlap";
import { evaluateIntakeRisk } from "@/lib/domain/risk-engine";
import {
  isSupabaseConfigured,
  loadWorkspaceFromSupabase,
} from "@/lib/storage/supabase-server";
import {
  AiProviderChoice,
  AiProviderChoiceSchema,
  ApprovedToolSchema,
  GovernancePolicySchema,
  SensitivityTierSchema,
  ToolCategorySchema,
} from "@/lib/storage/types";
import { validateDpaFileMagicBytes } from "@/lib/utils/security";

const MAX_FILE_BYTES = 4 * 1024 * 1024; // 4 MB
const MAX_EXTRACTED_CHARS = 25_000;

const AnalyzeJsonRequestSchema = z.object({
  toolName: z.string().min(1).max(120),
  vendorName: z.string().min(1).max(120),
  vendorDomain: z.string().min(1).max(120),
  category: ToolCategorySchema,
  capabilityTags: z.array(z.string().min(1).max(40)).max(12).default([]),
  annualCostUsd: z.number().min(0).max(10_000_000).default(0),
  requestedSeats: z.number().int().min(1).max(50000).default(10),
  sensitivityTier: SensitivityTierSchema,
  documentName: z.string().min(1).max(180).default("Pasted_DPA_Policy.txt"),
  documentText: z.string().min(10).max(60_000),
  workspaceId: z.string().max(32).optional(),
  policy: GovernancePolicySchema.optional(),
  catalog: z.array(ApprovedToolSchema).max(100).optional(),
});

async function extractDocumentTextFromBuffer(
  fileName: string,
  buffer: Buffer
): Promise<string> {
  const lower = fileName.toLowerCase();

  if (lower.endsWith(".txt") || lower.endsWith(".md")) {
    return buffer.toString("utf8");
  }

  if (lower.endsWith(".pdf")) {
    const pdf = await getDocumentProxy(new Uint8Array(buffer));
    const result = await Promise.race([
      extractText(pdf, { mergePages: true }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("PDF parsing timed out.")), 10_000)
      ),
    ]);
    return result.text;
  }

  if (lower.endsWith(".docx")) {
    const res = await mammoth.extractRawText({ buffer });
    return res.value;
  }

  throw new Error("Unsupported file format. Upload PDF, DOCX, TXT, or MD.");
}

function readAiRuntimeHeaders(req: NextRequest): {
  provider: AiProviderChoice;
  apiKey: string;
  model: string;
  clientIpHash: string;
} {
  const rawProvider = req.headers.get("x-vendorintake-ai-provider") ?? "auto";
  const parsedProvider = AiProviderChoiceSchema.safeParse(rawProvider);
  return {
    provider: parsedProvider.success ? parsedProvider.data : "auto",
    apiKey: req.headers.get("x-vendorintake-ai-key")?.trim() ?? "",
    model: req.headers.get("x-vendorintake-ai-model")?.trim() ?? "",
    clientIpHash: hashClientIp(getClientIpFromRequest(req)),
  };
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") ?? "";
    const runtimeHeaders = readAiRuntimeHeaders(req);

    let toolName = "Vendor Tool";
    let vendorName = "Vendor";
    let vendorDomain = "vendor.example";
    let category: z.infer<typeof ToolCategorySchema> = "GENERAL_SAAS";
    let capabilityTags: string[] = [];
    let annualCostUsd = 0;
    let requestedSeats = 10;
    let sensitivityTier: z.infer<typeof SensitivityTierSchema> = "INTERNAL";
    let documentName = "Uploaded_DPA.txt";
    let rawText = "";
    let workspaceId: string | undefined;
    let clientPolicy: z.infer<typeof GovernancePolicySchema> | undefined;
    let clientCatalog: z.infer<typeof ApprovedToolSchema>[] | undefined;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");

      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "No DPA or Privacy Policy file uploaded." },
          { status: 400 }
        );
      }

      if (file.size === 0 || file.size > MAX_FILE_BYTES) {
        return NextResponse.json(
          { error: "Uploaded file must be between 1 byte and 4 MB." },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const magicCheck = validateDpaFileMagicBytes(file.name, buffer);
      if (!magicCheck.ok) {
        return NextResponse.json({ error: magicCheck.reason }, { status: 400 });
      }

      documentName = file.name.slice(0, 180);
      rawText = await extractDocumentTextFromBuffer(file.name, buffer);

      const metaRaw = formData.get("metadata");
      if (typeof metaRaw === "string" && metaRaw.trim()) {
        let parsedMetaJson: unknown;
        try {
          parsedMetaJson = JSON.parse(metaRaw);
        } catch {
          return NextResponse.json(
            { error: "Invalid JSON in metadata field." },
            { status: 400 }
          );
        }
        const metaParsed = AnalyzeJsonRequestSchema.omit({
          documentText: true,
        })
          .partial()
          .safeParse(parsedMetaJson);
        if (metaParsed.success) {
          toolName = metaParsed.data.toolName ?? toolName;
          vendorName = metaParsed.data.vendorName ?? vendorName;
          vendorDomain = metaParsed.data.vendorDomain ?? vendorDomain;
          category = metaParsed.data.category ?? category;
          capabilityTags = metaParsed.data.capabilityTags ?? capabilityTags;
          annualCostUsd = metaParsed.data.annualCostUsd ?? annualCostUsd;
          requestedSeats = metaParsed.data.requestedSeats ?? requestedSeats;
          sensitivityTier = metaParsed.data.sensitivityTier ?? sensitivityTier;
          workspaceId = metaParsed.data.workspaceId;
          clientPolicy = metaParsed.data.policy;
          clientCatalog = metaParsed.data.catalog;
        }
      }
    } else {
      const body = await req.json();
      const parsed = AnalyzeJsonRequestSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          {
            error: "Invalid DPA analysis request.",
            details: parsed.error.flatten(),
          },
          { status: 400 }
        );
      }
      toolName = parsed.data.toolName;
      vendorName = parsed.data.vendorName;
      vendorDomain = parsed.data.vendorDomain;
      category = parsed.data.category;
      capabilityTags = parsed.data.capabilityTags;
      annualCostUsd = parsed.data.annualCostUsd;
      requestedSeats = parsed.data.requestedSeats;
      sensitivityTier = parsed.data.sensitivityTier;
      documentName = parsed.data.documentName;
      rawText = parsed.data.documentText;
      workspaceId = parsed.data.workspaceId;
      clientPolicy = parsed.data.policy;
      clientCatalog = parsed.data.catalog;
    }

    const normalizedRaw = rawText.replace(/\0/g, "").trim();
    const truncated = normalizedRaw.length > MAX_EXTRACTED_CHARS;
    const extractedText = normalizedRaw.slice(0, MAX_EXTRACTED_CHARS);

    if (extractedText.length < 10) {
      return NextResponse.json(
        {
          error:
            "Could not extract selectable text from this document (image-only PDF scans without embedded text are not supported).",
        },
        { status: 422 }
      );
    }

    let policy = clientPolicy ?? DEFAULT_GOVERNANCE_POLICY;
    let catalog = clientCatalog ?? SEED_CATALOG;

    if ((!clientPolicy || !clientCatalog) && isSupabaseConfigured()) {
      try {
        const ws = await loadWorkspaceFromSupabase(workspaceId);
        if (!clientPolicy) policy = ws.policy;
        if (!clientCatalog) catalog = ws.catalog;
      } catch {
        // Use defaults if DB read fails
      }
    }

    const aiResult = await analyzeDpaWithAi(
      {
        toolName,
        vendorName,
        documentText: extractedText,
        policy,
      },
      runtimeHeaders
    );

    const risk = evaluateIntakeRisk(
      aiResult.controls,
      sensitivityTier,
      policy
    );

    const overlapAlert = detectShadowAiOverlap(
      {
        vendorDomain,
        category,
        capabilityTags,
        annualCostUsd,
        requestedSeats,
      },
      catalog,
      policy.overlapThreshold
    );

    return NextResponse.json({
      documentName,
      extractedText,
      truncated,
      summaryNote: aiResult.summaryNote,
      controls: aiResult.controls,
      unverifiedQuoteCount: aiResult.unverifiedQuoteCount,
      risk,
      overlapAlert,
      aiEngine: aiResult.engine,
      rateLimited: aiResult.rateLimited ?? false,
      rateLimitInfo: aiResult.rateLimitInfo,
      noticeReason: aiResult.noticeReason,
      fallbackReason: aiResult.fallbackReason,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to analyze vendor DPA document.",
      },
      { status: 400 }
    );
  }
}
