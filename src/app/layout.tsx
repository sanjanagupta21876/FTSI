import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { MESSAGES } from "@/lib/messages";
import { isDemoMode } from "@/lib/env";
import { DemoProvider } from "@/lib/demo/store";
import { DemoBanner } from "@/components/demo/demo-banner";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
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
  themeColor: "#1F4E8C",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const demoEnabled = isDemoMode();

  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-surface-subtle text-ink font-sans antialiased">
        <DemoProvider enabled={demoEnabled}>
          {demoEnabled && <DemoBanner />}
          {children}
        </DemoProvider>
      </body>
    </html>
  );
}
