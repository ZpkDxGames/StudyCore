import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata } from "next";
import Script from "next/script";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout";
import { StudyCoreProvider } from "@/state";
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
  return (
    <html
      lang="pt-BR"
      className={`${GeistSans.variable} ${GeistMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen antialiased">
        <Script src="/theme-init.js" strategy="beforeInteractive" />
        <StudyCoreProvider>
          <AppShell>{children}</AppShell>
        </StudyCoreProvider>
      </body>
    </html>
  );
}
