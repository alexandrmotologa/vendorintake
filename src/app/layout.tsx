import type { Metadata } from "next";
import { DM_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/layout/AppShell";
import { VendorStoreProvider } from "@/lib/storage/store";

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "VendorIntake | Pre-Purchase SaaS & AI Vendor Governance Console",
  description:
    "Pre-purchase SaaS and AI vendor governance console with GDPR DPA verbatim clause verification, Shadow-AI overlap detection, and parallel InfoSec, Legal, and Budget sign-offs.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${dmSans.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#F3F4F6] text-[#18181B]">
        <VendorStoreProvider>
          <AppShell>{children}</AppShell>
        </VendorStoreProvider>
      </body>
    </html>
  );
}
