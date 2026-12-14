"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Layers,
  Quote,
  Sparkles,
  Upload,
} from "lucide-react";
import { getAiRequestHeaders } from "@/lib/ai/request-config";
import { SAMPLE_VENDOR_PACKETS } from "@/lib/data/seed";
import {
  formatAiEngineLabel,
  formatAiNoticeMessage,
  formatCategoryLabel,
  formatSensitivityLabel,
} from "@/lib/domain/labels";
import { findVerbatimQuoteRange } from "@/lib/domain/quote-verifier";
import { useVendorStore } from "@/lib/storage/store";
import {
  AiEngineUsed,
  AiNoticeReason,
  ControlVerdict,
  OverlapAlert,
  RiskTier,
  SensitivityTier,
  ToolCategory,
} from "@/lib/storage/types";
import {
  IntakeStatusBadge,
  RiskScoreBadge,
} from "@/components/shared/HitlBadge";

interface AnalysisResultView {
  documentName: string;
  extractedText: string;
  truncated: boolean;
  summaryNote: string;
  controls: ControlVerdict[];
  unverifiedQuoteCount: number;
  risk: {
    baseRiskScore: number;
    finalRiskScore: number;
    sensitivityMultiplier: number;
    riskTier: RiskTier;
    autoBlocked: boolean;
    autoBlockReasons: string[];
  };
  overlapAlert: OverlapAlert | null;
  aiEngine: AiEngineUsed;
  noticeReason?: AiNoticeReason;
}

function IntakeInspectorContent() {
  const searchParams = useSearchParams();
  const inspectId = searchParams.get("id");
  const { state } = useVendorStore();

  const existingRecord = useMemo(
    () =>
      inspectId
        ? state.intakes.find((i) => i.id === inspectId) ?? null
        : null,
    [inspectId, state.intakes]
  );

  return (
    <IntakeInspectorForm
      key={`${inspectId ?? "new"}-${existingRecord?.id ?? "none"}`}
      existingRecord={existingRecord}
    />
  );
}

function IntakeInspectorForm({
  existingRecord,
}: {
  existingRecord: ReturnType<typeof useVendorStore>["state"]["intakes"][number] | null;
}) {
  const { state, workspaceId, submitIntake, pushToast, isMutating } =
    useVendorStore();

  const [toolName, setToolName] = useState(existingRecord?.toolName ?? "");
  const [vendorName, setVendorName] = useState(
    existingRecord?.vendorName ?? ""
  );
  const [vendorDomain, setVendorDomain] = useState(
    existingRecord?.vendorDomain ?? ""
  );
  const [requestingTeam, setRequestingTeam] = useState(
    existingRecord?.requestingTeam ?? "Engineering"
  );
  const [requesterName, setRequesterName] = useState(
    existingRecord?.requesterName ?? ""
  );
  const [category, setCategory] = useState<ToolCategory>(
    existingRecord?.category ?? "ATS_RECRUITING"
  );
  const [tagsText, setTagsText] = useState(
    existingRecord ? existingRecord.capabilityTags.join(", ") : ""
  );
  const [annualCostUsd, setAnnualCostUsd] = useState(
    existingRecord ? String(existingRecord.annualCostUsd) : "18000"
  );
  const [requestedSeats, setRequestedSeats] = useState(
    existingRecord ? String(existingRecord.requestedSeats) : "15"
  );
  const [sensitivityTier, setSensitivityTier] = useState<SensitivityTier>(
    existingRecord?.sensitivityTier ?? "PII_HR"
  );
  const [usesAiModel, setUsesAiModel] = useState(
    existingRecord?.usesAiModel ?? true
  );
  const [documentName, setDocumentName] = useState(
    existingRecord?.documentName ?? "Vendor_DPA_Policy.txt"
  );
  const [documentText, setDocumentText] = useState(
    existingRecord?.documentText ?? ""
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<AnalysisResultView | null>(() => {
    if (!existingRecord) return null;
    return {
      documentName: existingRecord.documentName,
      extractedText: existingRecord.documentText,
      truncated: false,
      summaryNote: existingRecord.summaryNote,
      controls: existingRecord.controls,
      unverifiedQuoteCount: existingRecord.unverifiedQuoteCount,
      risk: {
        baseRiskScore: existingRecord.baseRiskScore,
        finalRiskScore: existingRecord.finalRiskScore,
        sensitivityMultiplier:
          state.policy.sensitivityMultipliers[existingRecord.sensitivityTier],
        riskTier: existingRecord.riskTier,
        autoBlocked: existingRecord.autoBlocked,
        autoBlockReasons: existingRecord.autoBlockReasons,
      },
      overlapAlert: existingRecord.overlapAlert,
      aiEngine: existingRecord.aiEngine,
    };
  });
  const [activeQuote, setActiveQuote] = useState<{
    controlId: string;
    quote: string;
  } | null>(() => {
    const firstQuote = existingRecord?.controls.find(
      (c) => c.quote && c.quoteVerified
    );
    return firstQuote?.quote
      ? { controlId: firstQuote.controlId, quote: firstQuote.quote }
      : null;
  });
  const [submittedIntakeId, setSubmittedIntakeId] = useState<string | null>(
    null
  );
  const [hasFreshAudit, setHasFreshAudit] = useState(false);
  const [auditedSignature, setAuditedSignature] = useState<string>(() =>
    existingRecord
      ? JSON.stringify([
          existingRecord.toolName,
          existingRecord.vendorDomain,
          existingRecord.category,
          existingRecord.capabilityTags.join(", "),
          String(existingRecord.annualCostUsd),
          String(existingRecord.requestedSeats),
          existingRecord.sensitivityTier,
          existingRecord.documentText,
        ])
      : ""
  );

  const currentSignature = JSON.stringify([
    toolName.trim(),
    vendorDomain.trim(),
    category,
    tagsText.trim(),
    annualCostUsd,
    requestedSeats,
    sensitivityTier,
    documentText,
  ]);
  const isDirtyAfterAudit = Boolean(
    analysis && auditedSignature && currentSignature !== auditedSignature
  );

  const highlightRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (highlightRef.current) {
      highlightRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [activeQuote]);

  function loadSamplePacket(packetId: string) {
    const pkt = SAMPLE_VENDOR_PACKETS.find((p) => p.id === packetId);
    if (!pkt) return;
    setToolName(pkt.toolName);
    setVendorName(pkt.vendorName);
    setVendorDomain(pkt.vendorDomain);
    setRequestingTeam(pkt.requestingTeam);
    setRequesterName(pkt.requesterName);
    setCategory(pkt.category);
    setTagsText(pkt.capabilityTags.join(", "));
    setAnnualCostUsd(String(pkt.annualCostUsd));
    setRequestedSeats(String(pkt.requestedSeats));
    setSensitivityTier(pkt.sensitivityTier);
    setUsesAiModel(pkt.usesAiModel);
    setDocumentName(pkt.documentName);
    setDocumentText(pkt.documentText);
    setSelectedFile(null);
    setAnalysis(null);
    setActiveQuote(null);
    setSubmittedIntakeId(null);
    setHasFreshAudit(false);
    setAuditedSignature("");
  }

  function clearIntakeForm() {
    setToolName("");
    setVendorName("");
    setVendorDomain("");
    setRequestingTeam("Engineering");
    setRequesterName("");
    setCategory("GENERAL_SAAS");
    setTagsText("");
    setAnnualCostUsd("12000");
    setRequestedSeats("10");
    setSensitivityTier("INTERNAL");
    setUsesAiModel(true);
    setDocumentName("Vendor_DPA_Policy.txt");
    setDocumentText("");
    setSelectedFile(null);
    setAnalysis(null);
    setActiveQuote(null);
    setSubmittedIntakeId(null);
    setHasFreshAudit(false);
    setAuditedSignature("");
  }

  async function handleAnalyzeDpa(e: React.FormEvent) {
    e.preventDefault();
    if (!toolName.trim() || !vendorName.trim() || !vendorDomain.trim()) {
      pushToast({
        tone: "error",
        title: "Missing vendor metadata",
        detail: "Provide Tool Name, Vendor Name, and Vendor Domain before analyzing.",
      });
      return;
    }

    if (!selectedFile && documentText.trim().length < 10) {
      pushToast({
        tone: "error",
        title: "Missing DPA or Privacy Policy text",
        detail: "Upload a PDF/DOCX/TXT/MD file or paste at least 10 characters of policy text.",
      });
      return;
    }

    const parsedTags = tagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    setIsAnalyzing(true);
    setSubmittedIntakeId(null);
    try {
      const headers = getAiRequestHeaders();
      let res: Response;

      if (selectedFile) {
        const fd = new FormData();
        fd.append("file", selectedFile);
        fd.append(
          "metadata",
          JSON.stringify({
            toolName: toolName.trim(),
            vendorName: vendorName.trim(),
            vendorDomain: vendorDomain.trim(),
            category,
            capabilityTags: parsedTags,
            annualCostUsd: Number(annualCostUsd) || 0,
            requestedSeats: Math.max(1, Number(requestedSeats) || 10),
            sensitivityTier,
            workspaceId,
            policy: state.policy,
            catalog: state.catalog,
          })
        );
        res = await fetch("/api/ai/analyze-dpa", {
          method: "POST",
          headers,
          body: fd,
        });
      } else {
        res = await fetch("/api/ai/analyze-dpa", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...headers,
          },
          body: JSON.stringify({
            toolName: toolName.trim(),
            vendorName: vendorName.trim(),
            vendorDomain: vendorDomain.trim(),
            category,
            capabilityTags: parsedTags,
            annualCostUsd: Number(annualCostUsd) || 0,
            requestedSeats: Math.max(1, Number(requestedSeats) || 10),
            sensitivityTier,
            documentName: documentName.trim() || "Pasted_DPA_Policy.txt",
            documentText,
            workspaceId,
            policy: state.policy,
            catalog: state.catalog,
          }),
        });
      }

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "DPA analysis failed.");
      }

      const resultView = json as AnalysisResultView;
      setAnalysis(resultView);
      setDocumentName(resultView.documentName);
      setDocumentText(resultView.extractedText);
      setHasFreshAudit(true);
      setAuditedSignature(
        JSON.stringify([
          toolName.trim(),
          vendorDomain.trim(),
          category,
          tagsText.trim(),
          annualCostUsd,
          requestedSeats,
          sensitivityTier,
          resultView.extractedText,
        ])
      );
      const firstQuote = resultView.controls.find(
        (c) => c.quote && c.quoteVerified
      );
      setActiveQuote(
        firstQuote?.quote
          ? { controlId: firstQuote.controlId, quote: firstQuote.quote }
          : null
      );

      pushToast({
        tone: resultView.noticeReason ? "warning" : "success",
        title: resultView.noticeReason
          ? formatAiNoticeMessage(resultView.noticeReason)
          : `Analyzed ${resultView.documentName}`,
        detail: `Risk Index ${resultView.risk.finalRiskScore}/100 | ${resultView.controls.filter((c) => c.quoteVerified).length}/8 quotes verified`,
      });
    } catch (err) {
      pushToast({
        tone: "error",
        title: "DPA parsing failed",
        detail: err instanceof Error ? err.message : "Unable to analyze DPA.",
      });
    } finally {
      setIsAnalyzing(false);
    }
  }

  async function handleSubmitToGates() {
    if (!analysis) return;
    const parsedTags = tagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const created = await submitIntake({
      toolName: toolName.trim(),
      vendorName: vendorName.trim(),
      vendorDomain: vendorDomain.trim(),
      requestingTeam: requestingTeam.trim() || "Operations",
      requesterName: requesterName.trim() || "Procurement Requester",
      category,
      capabilityTags: parsedTags,
      annualCostUsd: Number(annualCostUsd) || 0,
      requestedSeats: Math.max(1, Number(requestedSeats) || 10),
      sensitivityTier,
      usesAiModel,
      documentName: analysis.documentName,
      documentText: analysis.extractedText,
      controls: analysis.controls,
      aiEngine: analysis.aiEngine,
      summaryNote: analysis.summaryNote,
    });
    if (created) {
      setSubmittedIntakeId(created.id);
    }
  }

  const highlightedDoc = useMemo(() => {
    const source = analysis?.extractedText ?? documentText;
    if (!source) return null;
    if (!activeQuote?.quote) {
      return { before: source, match: "", after: "" };
    }
    const range = findVerbatimQuoteRange(source, activeQuote.quote);
    if (!range) {
      return { before: source, match: "", after: "" };
    }
    return {
      before: source.slice(0, range.start),
      match: source.slice(range.start, range.end),
      after: source.slice(range.end),
    };
  }, [analysis?.extractedText, documentText, activeQuote]);

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 border-b border-[#E5E7EB] pb-5 md:flex-row md:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#18181B] sm:text-3xl">
            Vendor Intake &amp; DPA Clause Inspector
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#4B5563]">
            Upload a vendor DPA, Privacy Policy, or SOC 2 summary to verify 8 compliance gates with verbatim source citations and Shadow-AI overlap detection.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {SAMPLE_VENDOR_PACKETS.map((pkt) => (
            <button
              key={pkt.id}
              type="button"
              onClick={() => loadSamplePacket(pkt.id)}
              className="btn-nowrap rounded-lg border border-[#D1D5DB] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F9FAFB]"
            >
              Sample: {pkt.toolName.split(" ")[0]}
            </button>
          ))}
          <button
            type="button"
            onClick={clearIntakeForm}
            className="btn-nowrap rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-1.5 text-xs font-medium text-[#4B5563] hover:text-[#18181B]"
          >
            Clear Form
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Intake Submission Form */}
        <form
          onSubmit={handleAnalyzeDpa}
          className="ui-card space-y-4 rounded-xl p-5 xl:col-span-5"
        >
          <div className="border-b border-[#E5E7EB] pb-3">
            <h2 className="text-base font-semibold text-[#18181B]">
              Tool &amp; Document Submission
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="intake-tool-name"
                className="block text-xs font-medium text-[#18181B]"
              >
                Tool Name
              </label>
              <input
                id="intake-tool-name"
                type="text"
                required
                value={toolName}
                onChange={(e) => setToolName(e.target.value)}
                placeholder="HireFlow AI Screener"
                className="mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#18181B]"
              />
            </div>

            <div>
              <label
                htmlFor="intake-vendor-name"
                className="block text-xs font-medium text-[#18181B]"
              >
                Vendor Legal Name
              </label>
              <input
                id="intake-vendor-name"
                type="text"
                required
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                placeholder="HireFlow Labs Inc."
                className="mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#18181B]"
              />
            </div>

            <div>
              <label
                htmlFor="intake-vendor-domain"
                className="block text-xs font-medium text-[#18181B]"
              >
                Vendor Domain
              </label>
              <input
                id="intake-vendor-domain"
                type="text"
                required
                value={vendorDomain}
                onChange={(e) => setVendorDomain(e.target.value)}
                placeholder="hireflow.ai"
                className="font-mono-tabular mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#18181B]"
              />
            </div>

            <div>
              <label
                htmlFor="intake-category"
                className="block text-xs font-medium text-[#18181B]"
              >
                Software Category
              </label>
              <select
                id="intake-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ToolCategory)}
                className="mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#18181B]"
              >
                {(
                  [
                    "ATS_RECRUITING",
                    "AI_MEETING_NOTES",
                    "CODING_COPILOT",
                    "ANALYTICS",
                    "CRM_ENRICHMENT",
                    "CUSTOMER_SUPPORT",
                    "GENERAL_SAAS",
                  ] as ToolCategory[]
                ).map((cat) => (
                  <option key={cat} value={cat}>
                    {formatCategoryLabel(cat)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="intake-team"
                className="block text-xs font-medium text-[#18181B]"
              >
                Requesting Team
              </label>
              <input
                id="intake-team"
                type="text"
                value={requestingTeam}
                onChange={(e) => setRequestingTeam(e.target.value)}
                placeholder="People Ops"
                className="mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#18181B]"
              />
            </div>

            <div>
              <label
                htmlFor="intake-requester"
                className="block text-xs font-medium text-[#18181B]"
              >
                Requester Name
              </label>
              <input
                id="intake-requester"
                type="text"
                value={requesterName}
                onChange={(e) => setRequesterName(e.target.value)}
                placeholder="Elena Vance"
                className="mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#18181B]"
              />
            </div>

            <div>
              <label
                htmlFor="intake-cost"
                className="block text-xs font-medium text-[#18181B]"
              >
                Annual Contract Cost (USD)
              </label>
              <input
                id="intake-cost"
                type="number"
                min={0}
                value={annualCostUsd}
                onChange={(e) => setAnnualCostUsd(e.target.value)}
                className="font-mono-tabular mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#18181B]"
              />
            </div>

            <div>
              <label
                htmlFor="intake-seats"
                className="block text-xs font-medium text-[#18181B]"
              >
                Requested Seats
              </label>
              <input
                id="intake-seats"
                type="number"
                min={1}
                value={requestedSeats}
                onChange={(e) => setRequestedSeats(e.target.value)}
                className="font-mono-tabular mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#18181B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="intake-sensitivity"
                className="block text-xs font-medium text-[#18181B]"
              >
                Data Sensitivity Tier
              </label>
              <select
                id="intake-sensitivity"
                value={sensitivityTier}
                onChange={(e) =>
                  setSensitivityTier(e.target.value as SensitivityTier)
                }
                className="mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#18181B]"
              >
                {(
                  ["PUBLIC", "INTERNAL", "PII_HR", "RESTRICTED"] as SensitivityTier[]
                ).map((tier) => (
                  <option key={tier} value={tier}>
                    {formatSensitivityLabel(tier)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="intake-tags"
                className="block text-xs font-medium text-[#18181B]"
              >
                Capability Tags (Comma-Separated)
              </label>
              <input
                id="intake-tags"
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="meeting-transcription, ai-summaries"
                className="mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#18181B]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              id="intake-uses-ai"
              type="checkbox"
              checked={usesAiModel}
              onChange={(e) => setUsesAiModel(e.target.checked)}
              className="h-4 w-4 rounded border-[#D1D5DB] accent-[#5B21B6]"
            />
            <label
              htmlFor="intake-uses-ai"
              className="text-xs font-medium text-[#18181B]"
            >
              Vendor processes customer inputs with LLM or ML models
            </label>
          </div>

          <div className="rounded-lg border border-dashed border-[#D1D5DB] bg-[#F9FAFB] p-3.5">
            <label
              htmlFor="intake-file-upload"
              className="flex cursor-pointer items-center justify-between gap-3"
            >
              <span className="flex items-center gap-2 text-xs font-medium text-[#18181B]">
                <Upload className="h-4 w-4 text-[#5B21B6]" aria-hidden="true" />
                Upload DPA / Privacy Policy / SOC 2 Summary (PDF, DOCX, TXT, MD &le; 4 MB)
              </span>
              <span className="rounded border border-[#D1D5DB] bg-white px-2 py-1 text-[11px] font-medium text-[#374151]">
                Browse
              </span>
            </label>
            <input
              id="intake-file-upload"
              type="file"
              accept=".pdf,.docx,.txt,.md"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setSelectedFile(file);
                if (file) setDocumentName(file.name);
              }}
              className="mt-2 block w-full text-xs text-[#4B5563]"
            />
            {selectedFile && (
              <p className="mt-1.5 text-[11px] font-medium text-[#5B21B6]">
                Selected file: {selectedFile.name} (
                {Math.round(selectedFile.size / 1024)} KB)
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="intake-doc-text"
              className="block text-xs font-medium text-[#18181B]"
            >
              Or Paste Policy / DPA Clauses Directly (Max 25,000 Chars)
            </label>
            <textarea
              id="intake-doc-text"
              rows={7}
              value={documentText}
              onChange={(e) => {
                setDocumentText(e.target.value);
                setSelectedFile(null);
              }}
              placeholder="Paste vendor Data Processing Addendum, subprocessor clause, encryption standard, and LLM training opt-out text..."
              className="font-mono-tabular mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white p-3 text-xs text-[#18181B]"
            />
          </div>

          <button
            type="submit"
            disabled={isAnalyzing || isMutating}
            className="btn-nowrap inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#5B21B6] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#4C1D95] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {isAnalyzing
              ? "Extracting Clauses & Verifying Quotes..."
              : "Run 8-Gate DPA & Overlap Audit"}
          </button>
        </form>

        {/* Split-Screen Inspector */}
        <section
          aria-label="8-gate DPA analysis and verbatim quote inspector"
          className="space-y-4 xl:col-span-7"
        >
          {!analysis ? (
            <div className="ui-card flex min-h-[420px] flex-col items-center justify-center rounded-xl p-8 text-center">
              <FileText
                className="h-10 w-10 text-[#5B21B6]"
                aria-hidden="true"
              />
              <h2 className="mt-3 text-base font-semibold text-[#18181B]">
                Ready for DPA Clause Inspection
              </h2>
              <p className="mt-1 max-w-md text-xs text-[#4B5563]">
                Load a sample vendor packet or upload a real DPA document on the left, then run the 8-gate audit to inspect risk scoring, Shadow-AI overlap, and highlighted verbatim quotes.
              </p>
            </div>
          ) : (
            <>
              {/* Score & Banners */}
              <div className="ui-card rounded-xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-[#18181B]">
                        {toolName || "Vendor Review"}
                      </h2>
                      <RiskScoreBadge
                        score={analysis.risk.finalRiskScore}
                        tier={analysis.risk.riskTier}
                      />
                      {existingRecord && (
                        <IntakeStatusBadge status={existingRecord.status} />
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#4B5563]">
                      Engine: {formatAiEngineLabel(analysis.aiEngine)} &middot; Base Risk {analysis.risk.baseRiskScore} &times; {analysis.risk.sensitivityMultiplier}x multiplier
                      {analysis.truncated ? " (Document truncated at 25,000 chars)" : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(!existingRecord || hasFreshAudit) && !submittedIntakeId && (
                      <button
                        type="button"
                        disabled={isMutating || isDirtyAfterAudit}
                        onClick={handleSubmitToGates}
                        className="btn-nowrap inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {existingRecord ? "Submit Revised Intake" : "Submit to Stage Gates"}
                      </button>
                    )}

                    {(existingRecord || submittedIntakeId) && (
                      <Link
                        href={`/approvals?id=${encodeURIComponent(submittedIntakeId ?? existingRecord?.id ?? "")}`}
                        className="btn-nowrap inline-flex items-center gap-1.5 rounded-lg bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4C1D95]"
                      >
                        Open Parallel Sign-Off
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </div>

                {isDirtyAfterAudit && (
                  <div className="mt-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                    Inputs or policy text changed since the last audit. Re-run the 8-gate audit before submitting.
                  </div>
                )}

                {analysis.risk.autoBlocked && (
                  <div
                    role="alert"
                    className="mt-3 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]"
                  >
                    <p className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      AUTO_BLOCKED_INFOSEC Triggered
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-5">
                      {analysis.risk.autoBlockReasons.map((r, idx) => (
                        <li key={idx}>{r}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {analysis.overlapAlert && (
                  <div className="mt-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
                        REDUNDANT_TOOL_ALERT: Matches {analysis.overlapAlert.matchedToolName}
                      </span>
                      <span className="font-mono-tabular">
                        Potential Savings: ${analysis.overlapAlert.estimatedAnnualSavingsUsd.toLocaleString("en-US")}/yr
                      </span>
                    </div>
                    <p className="mt-1">{analysis.overlapAlert.reason}</p>
                  </div>
                )}

                {analysis.unverifiedQuoteCount > 0 && (
                  <div className="mt-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                    {analysis.unverifiedQuoteCount} control citation(s) could not be verified verbatim and were downgraded to ambiguous for mandatory Legal inspection.
                  </div>
                )}

                <p className="mt-3 text-xs text-[#374151]">
                  {analysis.summaryNote}
                </p>
              </div>

              {/* 8 Controls + Verbatim Document Viewer */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="ui-card space-y-2.5 rounded-xl p-4">
                  <h3 className="border-b border-[#E5E7EB] pb-2 text-xs font-semibold uppercase tracking-wide text-[#374151]">
                    8-Gate Compliance Controls
                  </h3>
                  {analysis.controls.map((ctrl) => {
                    const isSelected = activeQuote?.controlId === ctrl.controlId;
                    const badgeStyle =
                      ctrl.status === "met"
                        ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
                        : ctrl.status === "ambiguous"
                          ? "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]"
                          : "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]";
                    return (
                      <div
                        key={ctrl.controlId}
                        className={`rounded-lg border p-3 transition-colors ${
                          isSelected
                            ? "border-[#5B21B6] bg-[#F5F3FF]"
                            : "border-[#E5E7EB] bg-[#F9FAFB]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold text-[#18181B]">
                              {ctrl.label}
                            </p>
                            <p className="font-mono-tabular mt-0.5 text-[11px] text-[#4B5563]">
                              Weight {ctrl.weight}
                              {ctrl.criticalForPii ? " · Critical PII Gate" : ""}
                            </p>
                          </div>
                          <span
                            className={`rounded border px-2 py-0.5 text-[11px] font-semibold uppercase ${badgeStyle}`}
                          >
                            {ctrl.status}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[11px] text-[#374151]">
                          {ctrl.rationale}
                        </p>
                        {ctrl.quote && ctrl.quoteVerified && (
                          <button
                            type="button"
                            onClick={() =>
                              setActiveQuote({
                                controlId: ctrl.controlId,
                                quote: ctrl.quote!,
                              })
                            }
                            className="btn-nowrap mt-2 inline-flex items-center gap-1 rounded border border-[#DDD6FE] bg-white px-2 py-1 text-[11px] font-medium text-[#5B21B6] hover:bg-[#EDE9FE]"
                          >
                            <Quote className="h-3 w-3" aria-hidden="true" />
                            Highlight Quote in DPA<span className="sr-only"> for {ctrl.label}</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="ui-card flex flex-col rounded-xl p-4">
                  <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-[#374151]">
                      Source Document Viewer
                    </h3>
                    <span className="font-mono-tabular text-[11px] text-[#4B5563]">
                      {analysis.documentName}
                    </span>
                  </div>
                  <div
                    tabIndex={0}
                    aria-label="Source DPA document text"
                    className="mt-3 max-h-[680px] flex-1 overflow-y-auto whitespace-pre-wrap rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5 text-xs leading-relaxed text-[#18181B]"
                  >
                    {highlightedDoc ? (
                      <>
                        <span>{highlightedDoc.before}</span>
                        {highlightedDoc.match && (
                          <mark
                            ref={highlightRef}
                            className="rounded bg-[#DDD6FE] px-1 py-0.5 font-medium text-[#4C1D95]"
                          >
                            {highlightedDoc.match}
                          </mark>
                        )}
                        <span>{highlightedDoc.after}</span>
                      </>
                    ) : (
                      "No document text loaded."
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default function IntakePage() {
  return (
    <Suspense
      fallback={
        <div className="ui-card rounded-xl p-8 text-center text-sm text-[#4B5563]">
          Loading DPA Intake Inspector...
        </div>
      }
    >
      <IntakeInspectorContent />
    </Suspense>
  );
}
