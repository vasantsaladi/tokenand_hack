import type { Metadata } from "next";
import "./globals.css";
import { sans, mono } from "./fonts";
import { AppShell } from "@/components/app-shell";
import { DemoCoach } from "@/components/demo-coach";
import { SentinelProvider } from "@/components/sentinel-provider";
import { TooltipProvider } from "@/components/ui/tooltip";

export const metadata: Metadata = {
  title: "Sentinel — AML investigation",
  description:
    "Agentic BSA/AML alert investigation with competing Risk and Context agents",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`dark ${sans.variable} ${mono.variable}`}>
      <body className="font-sans antialiased">
        <TooltipProvider delayDuration={200}>
          <SentinelProvider>
            <AppShell>
              <DemoCoach />
              {children}
            </AppShell>
          </SentinelProvider>
        </TooltipProvider>
      </body>
    </html>
  );
}
