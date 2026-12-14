import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { resolveAndValidatePublicWebhookUrl } from "@/lib/utils/security";

const WebhookDispatchSchema = z.object({
  webhookUrl: z.string().min(8).max(500),
  payload: z.record(z.string(), z.unknown()),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = WebhookDispatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Invalid webhook dispatch payload." },
        { status: 400 }
      );
    }

    const ssrfCheck = await resolveAndValidatePublicWebhookUrl(
      parsed.data.webhookUrl
    );
    if (!ssrfCheck.ok) {
      return NextResponse.json(
        {
          ok: false,
          blockedSsrf: true,
          error: ssrfCheck.reason,
        },
        { status: 400 }
      );
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8_000);
    try {
      const upstream = await fetch(ssrfCheck.url.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data.payload),
        redirect: "error",
        signal: controller.signal,
      });

      if (!upstream.ok) {
        return NextResponse.json(
          {
            ok: false,
            error: `Webhook endpoint returned HTTP ${upstream.status}.`,
          },
          { status: 502 }
        );
      }

      return NextResponse.json({
        ok: true,
        status: upstream.status,
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Webhook dispatch request failed.",
      },
      { status: 500 }
    );
  }
}
