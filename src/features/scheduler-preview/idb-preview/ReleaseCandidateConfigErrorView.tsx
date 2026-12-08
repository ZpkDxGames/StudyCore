"use client";

import { ArrowLeft, ShieldAlert } from "lucide-react";
import Link from "next/link";
import "../scheduler-preview.css";
import type { ReleaseCandidateConfigResult } from "./guard";

export interface ReleaseCandidateConfigErrorViewProps {
  readonly config: Extract<
    ReleaseCandidateConfigResult,
    { readonly mode: "invalid-candidate-config" }
  >;
}

/**
 * Fail-closed screen rendered on "/" when NEXT_PUBLIC_STUDYCORE_5_0_RELEASE_CANDIDATE
 * is misconfigured or missing required isolation guards (IDB preview flag +
 * dedicated loopback port). Performs zero IndexedDB and zero localStorage access
 * and keeps /legado reachable for safe inspection.
 */
export function ReleaseCandidateConfigErrorView({
  config,
}: ReleaseCandidateConfigErrorViewProps) {
  return (
    <div
      className="sc5-root flex min-h-screen items-center justify-center p-4"
      data-sc5-theme="light"
      data-sc5-rc-guard="invalid-config"
      data-sc5-rc-reason={config.reason}
    >
      <main className="sc5-panel w-full max-w-lg rounded-2xl p-6">
        <div className="flex items-center gap-2.5 text-[var(--sc5-conflict-heading)]">
          <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
          <p className="text-xs font-semibold tracking-[0.08em] uppercase">
            StudyCore 5.0 · Candidato Isolado Bloqueado
          </p>
        </div>
        <h1 className="mt-2 text-xl font-bold tracking-tight text-[var(--sc5-text)]">
          {config.title}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--sc5-text-secondary)]">
          {config.message}
        </p>
        <p className="mt-3 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-3 font-mono text-xs text-[var(--sc5-text-secondary)]">
          NEXT_PUBLIC_STUDYCORE_5_0_RELEASE_CANDIDATE=1
          <br />
          NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1
          <br />
          NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT=3050
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link
            href={config.legacyHomeHref}
            data-sc5-rc-legacy-fallback
            className="sc5-focus-ring inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-sm font-semibold text-[var(--sc5-accent-ink)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Abrir StudyCore legado ({config.legacyHomeHref})</span>
          </Link>
        </div>
      </main>
    </div>
  );
}
