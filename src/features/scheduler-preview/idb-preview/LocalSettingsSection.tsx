"use client";

import { Database, Info, RotateCcw } from "lucide-react";
import { SchedulerThemeControl } from "../components/SchedulerThemeControl";
import type { SchedulerCopy } from "../i18n/pt-BR";
import type { SchedulerTheme } from "../types";
import {
  IsolatedBackupPanel,
  type IsolatedBackupPanelProps,
} from "./IsolatedBackupPanel";
import {
  LocalGuidedTransferPanel,
  type LocalGuidedTransferPanelProps,
} from "./LocalGuidedTransferPanel";

export interface LocalSettingsSectionProps extends IsolatedBackupPanelProps {
  readonly copy: SchedulerCopy;
  readonly theme: SchedulerTheme;
  readonly fixtureLoaded: boolean;
  readonly hasUndoableMove: boolean;
  readonly onThemeChange: (theme: SchedulerTheme) => void;
  readonly onLoadFixture: () => void;
  readonly onResetFixture: () => void;
  readonly guidedTransfer: Omit<
    LocalGuidedTransferPanelProps,
    "record" | "busy" | "onExportFullV5"
  >;
}

/**
 * Local-only Configurações section for /scheduler-preview/local.
 * Reuses the exact single IndexedDB snapshot, revision, backup/import panel,
 * guided one-time read-only legacy transfer panel, and shared destructive
 * confirmations with zero duplicate writable state.
 */
export function LocalSettingsSection({
  isProduction = false,
  copy,
  theme,
  fixtureLoaded,
  hasUndoableMove,
  onThemeChange,
  onLoadFixture,
  onResetFixture,
  guidedTransfer,
  ...backupPanelProps
}: LocalSettingsSectionProps) {
  return (
    <div
      data-sc5-idb-section="settings"
      className="flex min-w-0 flex-1 flex-col gap-4"
    >
      {/* Primary Backup, Restore & Reset controls (reuses IsolatedBackupPanel as-is) */}
      <IsolatedBackupPanel {...backupPanelProps} isProduction={isProduction} />

      {/* Guided one-time read-only copy from studycore:v1 + non-destructive rollback rehearsal */}
      <LocalGuidedTransferPanel
        {...guidedTransfer}
        record={backupPanelProps.record}
        busy={backupPanelProps.busy}
        onExportFullV5={backupPanelProps.onExportFullV5}
      />

      {/* Secondary cards: opt-in demo scenario & honest session-only appearance/scope */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section
          aria-label={isProduction ? "Demonstração acadêmica" : "Dados fictícios da prévia local"}
          className="sc5-panel rounded-2xl p-4 sm:p-5"
        >
          <p className="text-[10px] font-semibold tracking-[0.09em] uppercase text-[var(--sc5-text-muted)]">
            CENÁRIO FICTÍCIO (OPT-IN)
          </p>
          <h2 className="mt-0.5 text-base font-semibold tracking-tight text-[var(--sc5-text)]">
            {isProduction ? "Demonstração acadêmica" : "Semana fictícia para testes locais"}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
            {isProduction
              ? "Explore a grade e os conflitos com dados fictícios, sem alterar seus registros salvos."
              : "Carregue ou restaure a semana fictícia no IndexedDB isolado para validar conflitos, movimentações e backup completo 5.0. Se houver dados importados, o aplicativo solicitará confirmação explícita antes de substituir."}
          </p>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={backupPanelProps.busy}
              data-sc5-idb-settings-load-fixture
              onClick={onLoadFixture}
              className="sc5-focus-ring inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-xs font-semibold text-[var(--sc5-accent-ink)] transition-colors hover:bg-[var(--sc5-accent-hover)] disabled:opacity-50"
            >
              <Database className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{copy.controls.loadFixture}</span>
            </button>

            {!isProduction && fixtureLoaded && hasUndoableMove ? (
              <button
                type="button"
                disabled={backupPanelProps.busy}
                data-sc5-idb-reset-conflict="settings"
                onClick={onResetFixture}
                className="sc5-focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-4 py-2 text-xs font-semibold text-[var(--sc5-text)] transition-colors hover:bg-[var(--sc5-surface-subtle)] disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{copy.controls.resetFixture}</span>
              </button>
            ) : null}
          </div>
        </section>

        <section
          aria-label={isProduction ? "Aparência e armazenamento" : "Aparência da sessão e escopo da prévia local"}
          className="sc5-panel rounded-2xl p-4 sm:p-5"
        >
          <p className="text-[10px] font-semibold tracking-[0.09em] uppercase text-[var(--sc5-text-muted)]">
            APARÊNCIA DA SESSÃO
          </p>
          <h2 className="mt-0.5 text-base font-semibold tracking-tight text-[var(--sc5-text)]">
            {isProduction ? "Tema e dados neste navegador" : "Tema visual e pendências desta prévia"}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
            A seleção de tema abaixo altera apenas a sessão atual desta aba e
            ainda não é gravada no IndexedDB nem no arquivo de backup JSON.
          </p>

          <div className="mt-3">
            <SchedulerThemeControl
              copy={copy}
              theme={theme}
              variant="sidebar"
              onThemeChange={onThemeChange}
            />
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-3 text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sc5-text-muted)]"
              aria-hidden="true"
            />
            {isProduction ? (
              <p>Seus registros são salvos neste navegador, sem conta ou sincronização entre dispositivos. Exporte um backup antes de trocar de navegador ou limpar os dados do site.</p>
            ) : <p>
              <strong className="text-[var(--sc5-text)]">
                O que persiste hoje:
              </strong>{" "}
              grade semanal/reagendamento em <em>Planejar</em>, cadastro
              persistente de <em>Disciplinas</em>, <em>Atividades</em>,{" "}
              <em>Avaliações</em> e <em>Estudos</em>, consultas somente leitura
              em <em>Dashboard</em>, <em>Calendário mensal</em> e{" "}
              <em>Desempenho</em>, cópia guiada única somente leitura de{" "}
              <code className="font-mono">studycore:v1</code> (com detecção de
              divergência e rollback não destrutivo) e backups JSON (completo
              5.0 e importação legado v1 preservando a grade) no IndexedDB
              isolado, sem jamais gravar ou remover{" "}
              <code className="font-mono">studycore:v1</code>. Preferência de
              tema persistida permanece pendente para fatias futuras.
            </p>}
          </div>
        </section>
      </div>
    </div>
  );
}
