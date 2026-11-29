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
    <html lang="pt-BR" suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        <Script src="/theme-init.js" strategy="beforeInteractive" />
        <StudyCoreProvider>
          <AppShell>{children}</AppShell>
        </StudyCoreProvider>
      </body>
    </html>
  );
}
