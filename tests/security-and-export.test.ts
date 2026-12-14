import { describe, expect, it } from "vitest";
import { createSeedState } from "@/lib/data/seed";
import { exportAuditLogCsv, exportIntakesCsv } from "@/lib/domain/csv";
import {
  resolveAndValidatePublicWebhookUrl,
  validateDpaFileMagicBytes,
  validatePublicWebhookUrl,
} from "@/lib/utils/security";

describe("security guardrails and CSV exports", () => {
  it("blocks private, loopback, metadata, and private-DNS webhook URLs", async () => {
    expect(validatePublicWebhookUrl("http://127.0.0.1:8080/hook").ok).toBe(false);
    expect(validatePublicWebhookUrl("http://localhost:3000/api").ok).toBe(false);
    expect(validatePublicWebhookUrl("http://169.254.169.254/latest").ok).toBe(false);
    expect(validatePublicWebhookUrl("https://user:pass@example.com/hook").ok).toBe(false);
    expect(validatePublicWebhookUrl("ftp://example.com/hook").ok).toBe(false);

    const dnsBlocked = await resolveAndValidatePublicWebhookUrl(
      "https://rebind.example.com/hook",
      async () => [{ address: "10.0.1.5", family: 4 }]
    );
    expect(dnsBlocked.ok).toBe(false);

    const dnsAllowed = await resolveAndValidatePublicWebhookUrl(
      "https://hooks.slack.com/services/T00/B00/XXX",
      async () => [{ address: "54.230.10.22", family: 4 }]
    );
    expect(dnsAllowed.ok).toBe(true);
  });

  it("validates PDF and DOCX magic bytes", () => {
    expect(
      validateDpaFileMagicBytes("dpa.pdf", Buffer.from("%PDF-1.7\n...")).ok
    ).toBe(true);
    expect(
      validateDpaFileMagicBytes("dpa.pdf", Buffer.from("MZ-fake-exe")).ok
    ).toBe(false);
    expect(
      validateDpaFileMagicBytes("dpa.docx", Buffer.from([0x50, 0x4b, 0x03, 0x04])).ok
    ).toBe(true);
    expect(
      validateDpaFileMagicBytes("dpa.docx", Buffer.from("plain text")).ok
    ).toBe(false);
  });

  it("exports RFC-4180 CSV and neutralizes spreadsheet formula prefixes", () => {
    const state = createSeedState();
    state.auditLog[0].summary = "=HYPERLINK(\"http://evil.example\")";
    const auditCsv = exportAuditLogCsv(state);
    const intakesCsv = exportIntakesCsv(state);

    expect(auditCsv).toContain("'=HYPERLINK");
    expect(intakesCsv).toContain("HireFlow AI Screener");
    expect(intakesCsv).toContain("LoomNote Enterprise");
  });
});
