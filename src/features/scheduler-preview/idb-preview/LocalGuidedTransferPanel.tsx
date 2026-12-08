"use client";

import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Download,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRef, type KeyboardEvent } from "react";
import type {
  GuidedTransferDivergenceReport,
  GuidedTransferReceipt,
  IdbWorkspaceSnapshotRecord,
  InspectGuidedTransferResult,
} from "./types";

export interface LocalGuidedTransferPanelProps {
  readonly record: IdbWorkspaceSnapshotRecord | null;
  readonly busy: boolean;
  readonly legacyHomeHref?: "/" | "/legado";
  readonly transferReceipt: GuidedTransferReceipt | null;
  readonly inspection: InspectGuidedTransferResult | null;
  readonly divergenceReport: GuidedTransferDivergenceReport | null;
  readonly transferError: readonly string[];
  readonly transferSuccess: string | null;
  readonly onInspectLegacy: () => void;
  readonly onConfirmTransfer: () => void;
  readonly onCancelReview: (returnFocusEl?: HTMLElement | null) => void;
  readonly onRecheckDivergence: () => void;
  readonly onExportFullV5: () => void;
  readonly onExportLegacyJson: (
    kind: "review-copy" | "current-legacy" | "copied-baseline" | "raw-legacy",
    rawJson: string,
  ) => void;
}

function formatBytesPtBR(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  return `${(bytes / 1024).toFixed(1).replace(".", ",")} KB`;
}

export function LocalGuidedTransferPanel({
  record,
  busy,
  legacyHomeHref = "/",
  transferReceipt,
  inspection,
  divergenceReport,
  transferError,
  transferSuccess,
  onInspectLegacy,
  onConfirmTransfer,
  onCancelReview,
  onRecheckDivergence,
  onExportFullV5,
  onExportLegacyJson,
}: LocalGuidedTransferPanelProps) {
  const discoverBtnRef = useRef<HTMLButtonElement | null>(null);

  const handleReviewKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onCancelReview(discoverBtnRef.current);
    }
  };

  const activeReceipt =
    transferReceipt ??
    (inspection?.status === "already-transferred" ? inspection.receipt : null);
  const activeDivergence =
    divergenceReport ??
    (inspection?.status === "already-transferred"
      ? inspection.divergence
      : null);

  const isDiverged =
    activeDivergence !== null && activeDivergence.status !== "in-sync";

  return (
    <section
      aria-label="Cópia guiada única do StudyCore legado e ensaio de rollback"
      data-sc5-guided-transfer-panel
      className="sc5-panel rounded-2xl p-4 sm:p-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--sc5-border)] pb-3.5">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold tracking-[0.09em] uppercase text-[var(--sc5-text-muted)]">
            CÓPIA GUIADA ÚNICA · SOMENTE LEITURA EM STUDYCORE:V1
          </p>
          <h2 className="mt-0.5 flex items-center gap-2 text-base font-semibold tracking-tight text-[var(--sc5-text)]">
            <ArrowLeftRight
              className="h-4 w-4 shrink-0 text-[var(--sc5-accent)]"
              aria-hidden="true"
            />
            <span>Trazer cópia única do StudyCore legado (mesmo navegador)</span>
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
            Inspeciona <code className="font-mono">studycore:v1</code> em modo{" "}
            <strong className="text-[var(--sc5-text)]">somente leitura</strong>,
            exibe as contagens antes de copiar e grava no IndexedDB isolado 5.0
            apenas após sua confirmação explícita. Os registros legados originais
            nunca são alterados nem removidos, e destinos já ocupados nunca são
            sobrescritos ou mesclados automaticamente.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!activeReceipt ? (
            <button
              ref={discoverBtnRef}
              type="button"
              disabled={busy}
              data-sc5-guided-transfer-discover
              onClick={onInspectLegacy}
              className="sc5-focus-ring inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-xs font-semibold text-[var(--sc5-accent-ink)] transition-colors hover:bg-[var(--sc5-accent-hover)] disabled:opacity-50"
            >
              <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Verificar dados legados (somente leitura)</span>
            </button>
          ) : (
            <button
              ref={discoverBtnRef}
              type="button"
              disabled={busy}
              data-sc5-guided-transfer-recheck
              onClick={onRecheckDivergence}
              className="sc5-focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--sc5-text)] transition-colors hover:bg-[var(--sc5-surface-subtle)] disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Verificar divergência agora</span>
            </button>
          )}
        </div>
      </div>

      {/* Explicit Review Panel (ready to confirm) */}
      {!activeReceipt && inspection?.status === "ready" ? (
        <div
          role="region"
          aria-label="Revisão da cópia guiada de studycore:v1"
          data-sc5-guided-transfer-review
          onKeyDown={handleReviewKeyDown}
          className="mt-4 rounded-xl border border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] p-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-accent-soft-ink)]">
                REVISÃO ANTES DA CÓPIA ÚNICA · REVISÃO ALVO #{inspection.plan.expectedRevision}
              </p>
              <h3 className="mt-0.5 text-sm font-semibold text-[var(--sc5-text)]">
                Dados legados validados e prontos para cópia única
              </h3>
            </div>
            <span className="rounded-full border border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-surface)] px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-[var(--sc5-text-secondary)]">
              {formatBytesPtBR(inspection.plan.sourceByteLength)}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-lg border border-[var(--sc5-border)] bg-[var(--sc5-surface)] p-2.5">
              <p className="text-[10px] font-semibold uppercase text-[var(--sc5-text-muted)]">
                Disciplinas
              </p>
              <p
                data-sc5-guided-review-subjects
                className="mt-0.5 text-sm font-bold tabular-nums text-[var(--sc5-text)]"
              >
                {inspection.plan.sourceSummary.subjectsCount}
              </p>
              {inspection.plan.archivedSubjectsCount > 0 ? (
                <p className="text-[10px] text-[var(--sc5-text-muted)]">
                  {inspection.plan.archivedSubjectsCount} arquivada(s)
                </p>
              ) : null}
            </div>
            <div className="rounded-lg border border-[var(--sc5-border)] bg-[var(--sc5-surface)] p-2.5">
              <p className="text-[10px] font-semibold uppercase text-[var(--sc5-text-muted)]">
                Atividades
              </p>
              <p
                data-sc5-guided-review-assignments
                className="mt-0.5 text-sm font-bold tabular-nums text-[var(--sc5-text)]"
              >
                {inspection.plan.sourceSummary.assignmentsCount}
              </p>
            </div>
            <div className="rounded-lg border border-[var(--sc5-border)] bg-[var(--sc5-surface)] p-2.5">
              <p className="text-[10px] font-semibold uppercase text-[var(--sc5-text-muted)]">
                Avaliações
              </p>
              <p
                data-sc5-guided-review-assessments
                className="mt-0.5 text-sm font-bold tabular-nums text-[var(--sc5-text)]"
              >
                {inspection.plan.sourceSummary.assessmentsCount}
              </p>
            </div>
            <div className="rounded-lg border border-[var(--sc5-border)] bg-[var(--sc5-surface)] p-2.5">
              <p className="text-[10px] font-semibold uppercase text-[var(--sc5-text-muted)]">
                Sessões de estudo
              </p>
              <p
                data-sc5-guided-review-sessions
                className="mt-0.5 text-sm font-bold tabular-nums text-[var(--sc5-text)]"
              >
                {inspection.plan.sourceSummary.studySessionsCount}
              </p>
            </div>
          </div>

          <p className="mt-2.5 text-xs text-[var(--sc5-text-secondary)]">
            <strong className="text-[var(--sc5-text)]">
              Grade atual no 5.0:
            </strong>{" "}
            <span className="tabular-nums">
              {inspection.plan.preservedScheduleItemsCount} compromisso(s)
            </span>{" "}
            preservado(s) intacto(s). Assinatura da origem:{" "}
            <code className="break-all font-mono text-[11px]">
              {inspection.plan.sourceFingerprint}
            </code>
            .
          </p>

          <ul className="mt-2.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
            {inspection.plan.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              data-sc5-guided-transfer-confirm
              onClick={onConfirmTransfer}
              className="sc5-focus-ring inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-xs font-semibold text-[var(--sc5-accent-ink)] transition-colors hover:bg-[var(--sc5-accent-hover)] disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Confirmar cópia única para o StudyCore 5.0</span>
            </button>

            <button
              type="button"
              disabled={busy}
              data-sc5-guided-transfer-export-review
              onClick={() =>
                onExportLegacyJson(
                  "review-copy",
                  inspection.plan.legacyExportJson,
                )
              }
              className="sc5-focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--sc5-text)] transition-colors hover:bg-[var(--sc5-surface-subtle)] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Exportar cópia do legado (JSON)</span>
            </button>

            <button
              type="button"
              disabled={busy}
              data-sc5-guided-transfer-cancel
              onClick={() => onCancelReview(discoverBtnRef.current)}
              className="sc5-focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--sc5-text-secondary)] transition-colors hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)] disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Cancelar</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* Destination Occupied (blocks overwrite / auto-merge) */}
      {!activeReceipt && inspection?.status === "destination-occupied" ? (
        <div
          role="region"
          aria-label="Destino 5.0 já ocupado — cópia guiada bloqueada"
          data-sc5-guided-transfer-blocked="destination-occupied"
          className="mt-4 rounded-xl border border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] p-4 text-xs text-[var(--sc5-conflict-ink)]"
        >
          <p className="flex items-center gap-1.5 font-semibold text-[var(--sc5-conflict-heading)]">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Destino 5.0 já ocupado (revisão #{inspection.currentRevision}) —
              nenhuma sobrescrita ou mesclagem automática
            </span>
          </p>
          <p className="mt-1.5 leading-relaxed">{inspection.message}</p>
          <p className="mt-2 tabular-nums">
            <strong className="text-[var(--sc5-text)]">
              Atual no 5.0:
            </strong>{" "}
            {inspection.destinationSummary.subjectsCount} disciplina(s),{" "}
            {inspection.destinationSummary.assignmentsCount} atividade(s),{" "}
            {inspection.destinationSummary.assessmentsCount} avaliação(ões),{" "}
            {inspection.destinationSummary.studySessionsCount} sessão(ões) e{" "}
            {inspection.destinationScheduleCount} compromisso(s) na grade.
          </p>
          {inspection.sourceSummary ? (
            <p className="mt-1 tabular-nums">
              <strong className="text-[var(--sc5-text)]">
                Legado (studycore:v1):
              </strong>{" "}
              {inspection.sourceSummary.subjectsCount} disciplina(s),{" "}
              {inspection.sourceSummary.assignmentsCount} atividade(s),{" "}
              {inspection.sourceSummary.assessmentsCount} avaliação(ões),{" "}
              {inspection.sourceSummary.studySessionsCount} sessão(ões).
            </p>
          ) : null}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {record !== null ? (
              <button
                type="button"
                disabled={busy}
                onClick={onExportFullV5}
                className="sc5-focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--sc5-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--sc5-accent-ink)] hover:bg-[var(--sc5-accent-hover)] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Exportar backup completo 5.0</span>
              </button>
            ) : null}
            {inspection.sourceExportJson ? (
              <button
                type="button"
                disabled={busy}
                data-sc5-guided-transfer-export-occupied-legacy
                onClick={() =>
                  onExportLegacyJson(
                    "current-legacy",
                    inspection.sourceExportJson!,
                  )
                }
                className="sc5-focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Exportar cópia do legado (JSON)</span>
              </button>
            ) : inspection.sourceRawJson ? (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  onExportLegacyJson("raw-legacy", inspection.sourceRawJson!)
                }
                className="sc5-focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Exportar JSON bruto do legado</span>
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* No source or empty source */}
      {!activeReceipt &&
      (inspection?.status === "no-source" ||
        inspection?.status === "empty-source") ? (
        <div
          data-sc5-guided-transfer-empty={inspection.status}
          className="mt-4 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-3.5 text-xs leading-relaxed text-[var(--sc5-text-secondary)]"
        >
          <p className="font-semibold text-[var(--sc5-text)]">
            {inspection.status === "no-source"
              ? "Nenhum dado legado encontrado em studycore:v1"
              : "Chave legada studycore:v1 vazia"}
          </p>
          <p className="mt-1">{inspection.message}</p>
        </div>
      ) : null}

      {/* Invalid source / dangling references / source unavailable */}
      {!activeReceipt &&
      (inspection?.status === "invalid-source" ||
        inspection?.status === "rejected-dangling-references" ||
        inspection?.status === "source-unavailable" ||
        inspection?.status === "destination-error") ? (
        <div
          role="alert"
          data-sc5-guided-transfer-blocked={inspection.status}
          className="mt-4 rounded-xl border border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] p-4 text-xs text-[var(--sc5-conflict-ink)]"
        >
          <p className="flex items-center gap-1.5 font-semibold text-[var(--sc5-conflict-heading)]">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {inspection.status === "invalid-source"
                ? "Dados legados inválidos — cópia bloqueada com segurança"
                : inspection.status === "rejected-dangling-references"
                  ? "Referências incompatíveis com a grade 5.0 — cópia bloqueada"
                  : "Não foi possível concluir a verificação somente leitura"}
            </span>
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            {inspection.errors.map((err, idx) => (
              <li key={`${idx}-${err}`} className="break-words">
                {err}
              </li>
            ))}
          </ul>
          {inspection.status === "invalid-source" ? (
            <div className="mt-3">
              <button
                type="button"
                disabled={busy}
                data-sc5-guided-transfer-export-raw
                onClick={() =>
                  onExportLegacyJson("raw-legacy", inspection.sourceRawJson)
                }
                className="sc5-focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Exportar JSON bruto do legado</span>
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Completed Transfer Receipt & Post-Copy Divergence Monitor */}
      {activeReceipt ? (
        <div
          data-sc5-guided-transfer-receipt
          data-sc5-guided-transfer-status={
            activeDivergence?.status ?? "in-sync"
          }
          className={`mt-4 rounded-xl border p-4 text-xs ${
            isDiverged
              ? "border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] text-[var(--sc5-conflict-ink)]"
              : "border-[var(--sc5-resolved-border)] bg-[var(--sc5-resolved-surface)] text-[var(--sc5-resolved-ink)]"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p
              className={`flex items-center gap-1.5 font-semibold ${
                isDiverged
                  ? "text-[var(--sc5-conflict-heading)]"
                  : "text-[var(--sc5-resolved-heading)]"
              }`}
            >
              {isDiverged ? (
                <AlertTriangle
                  className="h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  className="h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
              )}
              <span>
                {activeDivergence?.status === "diverged-commit-boundary"
                  ? "Divergência detectada no limite do commit (recuperável)"
                  : activeDivergence?.status === "diverged-modified"
                    ? "Divergência detectada após a cópia — studycore:v1 foi alterado"
                    : activeDivergence?.status === "diverged-corrupted"
                      ? "Divergência detectada — studycore:v1 ficou inválido após a cópia"
                      : activeDivergence?.status === "diverged-removed"
                        ? "Divergência detectada — studycore:v1 foi removido após a cópia"
                        : activeDivergence?.status === "source-unavailable"
                          ? "Cópia única concluída — verificação de studycore:v1 indisponível"
                          : "Cópia única concluída · origem legada inalterada"}
              </span>
            </p>
            <span className="rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface)] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--sc5-text)]">
              Copiado na rev #{activeReceipt.copiedAtRevision}
            </span>
          </div>

          <p className="mt-1.5 leading-relaxed">
            {activeDivergence?.message ??
              "Cópia única concluída com preservação dos registros legados originais em studycore:v1."}
          </p>

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--sc5-border)] bg-[var(--sc5-surface)] p-2.5 text-[var(--sc5-text-secondary)]">
              <p className="text-[10px] font-semibold uppercase text-[var(--sc5-text-muted)]">
                Linha de base copiada (rev #{activeReceipt.copiedAtRevision})
              </p>
              <p className="mt-0.5 font-medium tabular-nums text-[var(--sc5-text)]">
                {activeReceipt.copiedSummary.subjectsCount} disciplinas ·{" "}
                {activeReceipt.copiedSummary.assignmentsCount} atividades ·{" "}
                {activeReceipt.copiedSummary.assessmentsCount} avaliações ·{" "}
                {activeReceipt.copiedSummary.studySessionsCount} sessões
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--sc5-text-muted)]">
                Grade preservada na cópia:{" "}
                <span className="tabular-nums">
                  {activeReceipt.preservedScheduleItemsCount}
                </span>{" "}
                · {formatBytesPtBR(activeReceipt.sourceByteLength)}
              </p>
            </div>

            <div className="rounded-lg border border-[var(--sc5-border)] bg-[var(--sc5-surface)] p-2.5 text-[var(--sc5-text-secondary)]">
              <p className="text-[10px] font-semibold uppercase text-[var(--sc5-text-muted)]">
                Estado atual no StudyCore 5.0 (rev #{record?.revision ?? 0})
              </p>
              {record ? (
                <p className="mt-0.5 font-medium tabular-nums text-[var(--sc5-text)]">
                  {record.academic.subjects.length} disciplinas ·{" "}
                  {record.academic.assignments.length} atividades ·{" "}
                  {record.academic.assessments.length} avaliações ·{" "}
                  {record.academic.studySessions.length} sessões
                </p>
              ) : (
                <p className="mt-0.5 text-[var(--sc5-text-muted)]">
                  Sem snapshot carregado.
                </p>
              )}
              {activeDivergence?.currentSummary && isDiverged ? (
                <p
                  data-sc5-guided-divergence-legacy-counts
                  className="mt-0.5 text-[11px] font-semibold tabular-nums text-[var(--sc5-conflict-heading)]"
                >
                  Legado atual: {activeDivergence.currentSummary.subjectsCount}{" "}
                  disc. · {activeDivergence.currentSummary.assignmentsCount}{" "}
                  ativ. · {activeDivergence.currentSummary.assessmentsCount}{" "}
                  aval. · {activeDivergence.currentSummary.studySessionsCount}{" "}
                  sess.
                </p>
              ) : null}
            </div>
          </div>

          {activeDivergence && activeDivergence.validationErrors.length > 0 ? (
            <ul className="mt-2 list-disc space-y-1 pl-4">
              {activeDivergence.validationErrors.map((err, idx) => (
                <li key={`${idx}-${err}`} className="break-words">
                  {err}
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {record !== null ? (
              <button
                type="button"
                disabled={busy}
                data-sc5-guided-transfer-export-v5
                onClick={onExportFullV5}
                className="sc5-focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--sc5-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--sc5-accent-ink)] hover:bg-[var(--sc5-accent-hover)] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Exportar backup completo 5.0</span>
              </button>
            ) : null}

            {activeDivergence?.currentRawJson ? (
              <button
                type="button"
                disabled={busy}
                data-sc5-guided-transfer-export-current-legacy
                onClick={() =>
                  onExportLegacyJson(
                    activeDivergence.status === "diverged-corrupted"
                      ? "raw-legacy"
                      : "current-legacy",
                    activeDivergence.currentRawJson!,
                  )
                }
                className="sc5-focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {activeDivergence.status === "diverged-corrupted"
                    ? "Exportar JSON bruto do legado"
                    : "Exportar estado atual do legado (JSON)"}
                </span>
              </button>
            ) : null}

            <button
              type="button"
              disabled={busy}
              data-sc5-guided-transfer-export-baseline
              onClick={() =>
                onExportLegacyJson(
                  "copied-baseline",
                  activeReceipt.sourceRawJson,
                )
              }
              className="sc5-focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Exportar cópia exata transferida (JSON)</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* Inline error & success feedback */}
      {transferError.length > 0 ? (
        <div
          role="alert"
          data-sc5-guided-transfer-error
          className="mt-3 rounded-xl border border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] p-3 text-xs text-[var(--sc5-conflict-ink)]"
        >
          <p className="flex items-center gap-1.5 font-semibold text-[var(--sc5-conflict-heading)]">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Ação bloqueada sem gravação</span>
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {transferError.map((err, idx) => (
              <li key={`${idx}-${err}`} className="break-words">
                {err}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {transferSuccess ? (
        <div
          data-sc5-guided-transfer-success
          className="mt-3 flex items-start gap-2 rounded-xl border border-[var(--sc5-resolved-border)] bg-[var(--sc5-resolved-surface)] p-3 text-xs text-[var(--sc5-resolved-ink)]"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sc5-resolved-heading)]"
            aria-hidden="true"
          />
          <span className="break-words">{transferSuccess}</span>
        </div>
      ) : null}

      {/* Non-destructive rollback rehearsal card */}
      <div
        data-sc5-guided-rollback-rehearsal
        className="mt-4 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-3.5 text-xs leading-relaxed text-[var(--sc5-text-secondary)]"
      >
        <p className="flex items-center gap-1.5 font-semibold text-[var(--sc5-text)]">
          <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Ensaio de rollback não destrutivo (reabrir versão legada)</span>
        </p>
        <p className="mt-1">
          Reabrir o StudyCore legado na rota{" "}
          <code className="font-mono">{legacyHomeHref}</code> nunca apaga nem
          sobrescreve <code className="font-mono">studycore:v1</code> nem o
          banco IndexedDB do 5.0. Todas as edições feitas após a cópia no 5.0
          permanecem intactas e exportáveis; qualquer alteração feita no legado
          será sinalizada ao voltar para o 5.0 sem recópia silenciosa.
        </p>
        <ol className="mt-2 list-decimal space-y-0.5 pl-4">
          <li>
            Exporte o backup completo 5.0 antes de encerrar ou alternar de fluxo.
          </li>
          <li>
            Reabra a versão legada inalterada em{" "}
            <code className="font-mono">{legacyHomeHref}</code> para conferir os
            registros originais em{" "}
            <code className="font-mono">studycore:v1</code>.
          </li>
          <li>
            Ao retornar ao StudyCore 5.0, confirme que a revisão 5.0 e suas
            edições pós-cópia seguem intactas.
          </li>
        </ol>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Link
            href={legacyHomeHref}
            data-sc5-guided-rollback-reopen-legacy
            className="sc5-focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--sc5-text)] transition-colors hover:bg-[var(--sc5-surface-hover)]"
          >
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Reabrir StudyCore legado ({legacyHomeHref})</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
