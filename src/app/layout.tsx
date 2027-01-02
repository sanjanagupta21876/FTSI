import type { Metadata, Viewport } from "next";
import { Inter, Schibsted_Grotesk } from "next/font/google";
import "./globals.css";
import { MESSAGES } from "@/lib/messages";
import { isDemoMode } from "@/lib/env";
import { DemoBanner } from "@/components/demo/banner";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

/** Headings. */
const schibsted = Schibsted_Grotesk({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-schibsted",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${MESSAGES.brand.name} — ${MESSAGES.brand.tagline}`,
    template: `%s | ${MESSAGES.brand.name}`,
  },
  description:
    "Future Tech School Initiative (FTSI) operating system for managing multi-school transformation, audits, annual planning, activities, evidence, mentor reviews and scorecards.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#12306B",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const demoEnabled = isDemoMode();

  return (
    <html lang="en" className={`${inter.variable} ${schibsted.variable}`} style={demoEnabled ? ({ "--banner-height": "2.25rem" } as React.CSSProperties) : undefined}>
      <body className="min-h-screen bg-surface-subtle text-ink font-sans antialiased">
        {demoEnabled && <DemoBanner />}
        {children}
      </body>
    </html>
  );
}
