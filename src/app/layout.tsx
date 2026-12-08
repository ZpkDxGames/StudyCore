import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata } from "next";
import Script from "next/script";
import type { ReactNode } from "react";
import { RootShellGate } from "@/components/layout/RootShellGate";
import { isRootDetachedForCandidate } from "@/features/scheduler-preview/idb-preview/guard";
import "./globals.css";

export const metadata: Metadata = {
  title: "StudyCore — Organização Acadêmica Pessoal",
  description:
    "Aplicação local-first de organização universitária para disciplinas, atividades, avaliações, calendário e sessões de estudo.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const candidateRootDetached = isRootDetachedForCandidate();

  return (
    <html
      lang="pt-BR"
      className={`${GeistSans.variable} ${GeistMono.variable}`}
      data-sc5-root-detached={candidateRootDetached ? "1" : undefined}
      suppressHydrationWarning
    >
      <body className="min-h-screen antialiased">
        <Script src="/theme-init.js" strategy="beforeInteractive" />
        <RootShellGate>{children}</RootShellGate>
      </body>
    </html>
  );
}
