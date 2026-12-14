"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  CheckCircle2,
  Database,
  FileSearch,
  Kanban,
  Layers,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { useVendorStore } from "@/lib/storage/store";
import { ActionLoader } from "../shared/ActionLoader";
import { SettingsModal } from "./SettingsModal";

const NAV_ITEMS = [
  { href: "/", label: "Stage-Gate Board", icon: Kanban },
  { href: "/intake", label: "DPA Intake", icon: FileSearch },
  { href: "/approvals", label: "Parallel Approvals", icon: CheckCircle2 },
  { href: "/catalog", label: "Catalog & Rules", icon: Layers },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    storageMode,
    workspaceId,
    isMutating,
    mutationLabel,
    toast,
    dismissToast,
  } = useVendorStore();
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F3F4F6] text-[#18181B]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#5B21B6] focus:px-4 focus:py-2 focus:text-xs font-semibold focus:text-white"
      >
        Skip to main content
      </a>
      <header className="no-print sticky top-0 z-30 border-b border-[#E5E7EB] bg-white">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="flex shrink-0 items-center gap-2.5 text-[#18181B] no-underline"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#5B21B6] text-white">
                <ShieldCheck className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="text-sm font-bold tracking-tight sm:text-base">
                VendorIntake
              </span>
            </Link>
            <span className="hidden rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-2 py-0.5 text-[11px] font-medium text-[#4B5563] md:inline-flex">
              Trust Console
            </span>
          </div>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 lg:flex"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`btn-nowrap inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? "bg-[#5B21B6] text-white"
                      : "text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#18181B]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <span
              className="hidden items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1 text-[11px] font-medium text-[#374151] sm:inline-flex"
              title={`Workspace: ${workspaceId}`}
            >
              <Database className="h-3 w-3 text-[#5B21B6]" aria-hidden="true" />
              <span>
                {storageMode === "supabase"
                  ? "Supabase"
                  : storageMode === "loading"
                    ? "Connecting"
                    : "Browser Store"}
              </span>
            </span>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open workspace and AI settings"
              className="btn-nowrap inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F3F4F6]"
            >
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Settings</span>
            </button>
          </div>
        </div>

        <nav
          aria-label="Mobile navigation"
          className="flex items-center gap-1.5 overflow-x-auto border-t border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2 lg:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`btn-nowrap inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? "bg-[#5B21B6] text-white"
                    : "border border-[#E5E7EB] bg-white text-[#374151]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <ActionLoader active={isMutating} label={mutationLabel} />
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-[1400px] px-4 py-6 outline-none sm:px-6"
      >
        {children}
      </main>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="vi-toast-enter no-print fixed bottom-4 right-4 z-50 max-w-sm rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-lg"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p
                className={`text-xs font-semibold ${
                  toast.tone === "error"
                    ? "text-[#991B1B]"
                    : toast.tone === "warning"
                      ? "text-[#92400E]"
                      : toast.tone === "success"
                        ? "text-[#065F46]"
                        : "text-[#5B21B6]"
                }`}
              >
                {toast.title}
              </p>
              {toast.detail && (
                <p className="mt-1 text-xs text-[#4B5563]">{toast.detail}</p>
              )}
            </div>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Dismiss notification"
              className="rounded p-1 text-[#4B5563] hover:bg-[#F3F4F6]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {settingsOpen && (
        <SettingsModal
          isOpen={settingsOpen}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
