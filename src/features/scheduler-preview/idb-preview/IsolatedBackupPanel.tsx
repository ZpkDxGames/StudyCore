"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FileJson,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
import type {
  IdbImportPlan,
  IdbWorkspaceDataOrigin,
  IdbWorkspaceSnapshotRecord,
} from "./types";

const DATA_ORIGIN_LABELS: Record<IdbWorkspaceDataOrigin | "uninitialized", string> = {
  uninitialized: "Não inicializado (opt-in)",
  empty: "Banco isolado vazio",
  "fictional-fixture": "Semana fictícia (QA)",
  "imported-legacy": "Registros importados (legado v1) + grade preservada",
  "imported-full-v5": "Backup completo 5.0 importado",
};

export interface IsolatedBackupPanelProps {
  readonly originLabel: string;
  readonly record: IdbWorkspaceSnapshotRecord | null;
  readonly busy: boolean;
  readonly pendingPlan: IdbImportPlan | null;
  readonly panelError: readonly string[];
  readonly panelSuccess: string | null;
  readonly onRefresh: () => void;
  readonly onExportFullV5: () => void;
  readonly onSelectImportFile: (rawJson: string) => void;
  readonly onConfirmImportPlan: () => void;
  readonly onCancelImportPlan: () => void;
  readonly onDownloadSyntheticLegacyV1: () => void;
  readonly onDownloadSyntheticFullV5: () => void;
  readonly onRequestClearDb: () => void;
}

export function IsolatedBackupPanel({
  originLabel,
  record,
  busy,
  pendingPlan,
  panelError,
  panelSuccess,
  onRefresh,
  onExportFullV5,
  onSelectImportFile,
  onConfirmImportPlan,
  onCancelImportPlan,
  onDownloadSyntheticLegacyV1,
  onDownloadSyntheticFullV5,
  onRequestClearDb,
}: IsolatedBackupPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  const originKey = record ? record.dataOrigin : "uninitialized";
  const revision = record ? record.revision : 0;

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    const text = await file.text();
    onSelectImportFile(text);
  };

  return (
    <section
      aria-label="Backup e armazenamento isolado em IndexedDB"
      className="sc5-panel rounded-2xl p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--sc5-border)] pb-3.5">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold tracking-[0.09em] uppercase text-[var(--sc5-text-muted)]">
            INDEXEDDB ISOLADO · SOMENTE PRÉVIA LOCAL
          </p>
          <h2 className="mt-0.5 text-base font-semibold tracking-tight text-[var(--sc5-text)]">
            Backup 5.0 e importação compatível (v1 / 5.0)
          </h2>
          <p className="mt-0.5 text-xs text-[var(--sc5-text-muted)]">
            Origem dedicada: <code className="font-mono">{originLabel}</code> ·
            Revisão comprometida:{" "}
            <strong className="tabular-nums text-[var(--sc5-text)]">
              #{revision}
            </strong>{" "}
            · {DATA_ORIGIN_LABELS[originKey]}
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={onRefresh}
          className="sc5-focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--sc5-text-secondary)] transition-colors hover:bg-[var(--sc5-surface-hover)] hover:text-[var(--sc5-text)] disabled:opacity-60"
        >
          <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Atualizar revisão</span>
        </button>
      </div>

      {/* Coherent distinct academic vs schedule summary */}
      <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-3">
          <p className="text-[10px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
            Registros acadêmicos (espelho v1 isolado)
          </p>
          {record ? (
            <p className="mt-1 text-xs font-medium tabular-nums text-[var(--sc5-text)]">
              {record.academic.subjects.length} disciplinas ·{" "}
              {record.academic.assignments.length} atividades ·{" "}
              {record.academic.assessments.length} avaliações ·{" "}
              {record.academic.studySessions.length} sessões
            </p>
          ) : (
            <p className="mt-1 text-xs text-[var(--sc5-text-muted)]">
              Nenhum registro gravado até sua ação explícita.
            </p>
          )}
        </div>

        <div className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-3">
          <p className="text-[10px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
            Grade de horários (schema v1 isolado)
          </p>
          {record ? (
            <p className="mt-1 text-xs font-medium tabular-nums text-[var(--sc5-text)]">
              {record.schedule.items.length} compromissos · Fuso Brasília
              (UTC−3)
              {record.lastMove
                ? ` · Desfazer pronto (rev #${record.lastMove.committedAtRevision})`
                : ""}
            </p>
          ) : (
            <p className="mt-1 text-xs text-[var(--sc5-text-muted)]">
              Vazio (sem carga automática).
            </p>
          )}
        </div>
      </div>

      {/* Primary export / import / clear actions */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy || record === null}
          onClick={onExportFullV5}
          className="sc5-focus-ring inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-xs font-semibold text-[var(--sc5-accent-ink)] transition-colors hover:bg-[var(--sc5-accent-hover)] disabled:opacity-50"
        >
          <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Exportar backup completo 5.0</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          aria-label="Selecionar arquivo JSON de backup (legado v1 ou completo 5.0)"
          onChange={(e) => {
            void handleFileChange(e);
          }}
          className="sr-only"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => fileInputRef.current?.click()}
          className="sc5-focus-ring inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-4 py-2 text-xs font-semibold text-[var(--sc5-text)] transition-colors hover:bg-[var(--sc5-surface-subtle)] disabled:opacity-50"
        >
          <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Importar backup JSON (v1 ou 5.0)</span>
        </button>

        {record !== null ? (
          !clearConfirmOpen ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => setClearConfirmOpen(true)}
              className="sc5-focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border)] px-3.5 py-2 text-xs font-medium text-[var(--sc5-text-muted)] transition-colors hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)] disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Limpar banco isolado</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5 rounded-full border border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] px-3 py-1">
              <span className="text-xs font-semibold text-[var(--sc5-conflict-heading)]">
                Limpar prévia?
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setClearConfirmOpen(false);
                  onRequestClearDb();
                }}
                className="sc5-focus-ring inline-flex min-h-9 items-center rounded-full bg-[var(--sc5-conflict-marker)] px-3 text-xs font-semibold text-white"
              >
                Confirmar limpeza
              </button>
              <button
                type="button"
                onClick={() => setClearConfirmOpen(false)}
                className="sc5-focus-ring inline-flex min-h-9 items-center rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface)] px-3 text-xs font-medium text-[var(--sc5-text)]"
              >
                Cancelar
              </button>
            </div>
          )
        ) : null}
      </div>

      {/* Explicit non-mutating import preview & confirmation */}
      {pendingPlan ? (
        <div
          role="region"
          aria-label="Prévia de importação pendente de confirmação"
          className={`mt-4 rounded-xl border p-4 ${
            pendingPlan.status === "rejected-dangling-references"
              ? "border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)]"
              : "border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)]"
          }`}
        >
          <p className="text-xs font-semibold text-[var(--sc5-text)]">
            {pendingPlan.backupKind === "legacy-v1"
              ? "Prévia: Backup legado (v1) — preserva a grade atual"
              : "Prévia: Backup completo 5.0 — substitui acadêmico e grade"}
          </p>
          <p className="mt-1 text-xs text-[var(--sc5-text-secondary)]">
            Revisão verificada: #{pendingPlan.expectedRevision} ·{" "}
            {pendingPlan.legacySummary.subjectsCount} disciplinas,{" "}
            {pendingPlan.legacySummary.assignmentsCount} atividades,{" "}
            {pendingPlan.legacySummary.assessmentsCount} avaliações,{" "}
            {pendingPlan.legacySummary.studySessionsCount} sessões
            {pendingPlan.scheduleSummary
              ? ` · Grade: ${pendingPlan.scheduleSummary.totalItemsCount} compromissos`
              : " · Grade existente mantida intacta"}
          </p>

          {pendingPlan.warnings.length > 0 ? (
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[var(--sc5-text-secondary)]">
              {pendingPlan.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          ) : null}

          {pendingPlan.referenceIssues.length > 0 ? (
            <ul className="mt-2 space-y-1 rounded-lg border border-[var(--sc5-conflict-border)] bg-[var(--sc5-surface)] p-2.5 text-xs text-[var(--sc5-conflict-ink)]">
              {pendingPlan.referenceIssues.map((issue) => (
                <li key={`${issue.scheduleItemId}-${issue.missingSubjectId}`}>
                  <strong>{issue.scheduleItemTitle}</strong> referencia a
                  disciplina ausente{" "}
                  <code className="font-mono">{issue.missingSubjectId}</code>.
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {pendingPlan.status === "ready" ? (
              <button
                type="button"
                disabled={busy}
                onClick={onConfirmImportPlan}
                className="sc5-focus-ring inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-xs font-semibold text-[var(--sc5-accent-ink)] transition-colors hover:bg-[var(--sc5-accent-hover)] disabled:opacity-50"
              >
                <Database className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Confirmar importação no IndexedDB</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={onCancelImportPlan}
              className="sc5-focus-ring inline-flex min-h-11 items-center rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-4 py-2 text-xs font-semibold text-[var(--sc5-text)]"
            >
              {pendingPlan.status === "ready" ? "Cancelar" : "Fechar aviso"}
            </button>
          </div>
        </div>
      ) : null}

      {/* Feedback messages (announced only on actual commit or rejection) */}
      {panelError.length > 0 ? (
        <div
          role="alert"
          className="mt-3.5 rounded-xl border border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] p-3.5 text-xs text-[var(--sc5-conflict-ink)]"
        >
          <div className="flex items-center gap-2 font-semibold text-[var(--sc5-conflict-heading)]">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Operação não aplicada</span>
          </div>
          <ul className="mt-1.5 list-disc space-y-1 pl-5">
            {panelError.map((err, idx) => (
              <li key={idx}>{err}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {panelSuccess ? (
        <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-[var(--sc5-resolved-border)] bg-[var(--sc5-resolved-surface)] p-3 text-xs font-medium text-[var(--sc5-resolved-ink)]">
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sc5-resolved-heading)]"
            aria-hidden="true"
          />
          <span>{panelSuccess}</span>
        </div>
      ) : null}

      {/* Test-only synthetic backup fixtures (opt-in, honestly labeled for QA) */}
      <div className="mt-4 border-t border-[var(--sc5-border)] pt-3.5">
        <p className="text-[10px] font-semibold tracking-[0.09em] uppercase text-[var(--sc5-text-muted)]">
          FIXTURES SINTÉTICOS SOMENTE PARA TESTES QA (OPT-IN · DADOS FICTÍCIOS)
        </p>
        <p className="mt-0.5 text-xs text-[var(--sc5-text-muted)]">
          Baixe arquivos JSON fictícios para testar importação legado v1 (que
          preserva a grade) e backup completo 5.0 sem usar registros reais.
        </p>
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onDownloadSyntheticLegacyV1}
            className="sc5-focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--sc5-text-secondary)] transition-colors hover:bg-[var(--sc5-surface-hover)] hover:text-[var(--sc5-text)]"
          >
            <FileJson className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Baixar fixture sintético legado v1</span>
          </button>
          <button
            type="button"
            onClick={onDownloadSyntheticFullV5}
            className="sc5-focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--sc5-text-secondary)] transition-colors hover:bg-[var(--sc5-surface-hover)] hover:text-[var(--sc5-text)]"
          >
            <FileJson className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Baixar fixture sintético completo 5.0</span>
          </button>
        </div>
      </div>
    </section>
  );
}
