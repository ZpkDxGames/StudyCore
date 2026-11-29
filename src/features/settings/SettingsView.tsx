"use client";

import {
  Download,
  Monitor,
  Moon,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
import {
  AlertBanner,
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  LoadingSkeleton,
  PageHeader,
  SectionHeader,
  StatusIndicator,
  type StatusIndicatorVariant,
} from "@/components/ui";
import { getTodayLocalDate } from "@/lib/domain";
import {
  exportEnvelopeToJson,
  getBackupFilename,
  getCorruptedPayloadFilename,
  parseAndValidateBackupJson,
} from "@/lib/storage";
import { cn } from "@/lib/utils";
import { useStudyCore } from "@/state";
import {
  CURRENT_SCHEMA_VERSION,
  STUDYCORE_STORAGE_KEY,
  type ImportSummary,
  type StorageHealthStatus,
  type StudyCoreEnvelope,
  type ThemePreference,
} from "@/types";

const THEME_OPTIONS: readonly {
  value: ThemePreference;
  label: string;
  description: string;
  icon: typeof Sun;
}[] = [
  {
    value: "light",
    label: "Claro",
    description: "Papel neutro claro de alta legibilidade diurna",
    icon: Sun,
  },
  {
    value: "dark",
    label: "Escuro",
    description: "Paleta Graphite Precision de baixo brilho",
    icon: Moon,
  },
  {
    value: "system",
    label: "Sistema",
    description: "Segue automaticamente a preferência do sistema",
    icon: Monitor,
  },
] as const;

const STORAGE_STATUS_META: Record<
  Exclude<StorageHealthStatus, "loading">,
  { label: string; variant: StatusIndicatorVariant }
> = {
  ready: {
    label: "Armazenamento local ativo",
    variant: "success",
  },
  corrupted: {
    label: "Dados corrompidos preservados",
    variant: "warning",
  },
  "write-error": {
    label: "Falha ao gravar localmente",
    variant: "warning",
  },
  "storage-unavailable": {
    label: "Somente em memória nesta sessão",
    variant: "warning",
  },
};

export function SettingsView() {
  const { state, dispatch } = useStudyCore();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<{
    envelope: StudyCoreEnvelope;
    summary: ImportSummary;
  } | null>(null);

  const [demoDialogOpen, setDemoDialogOpen] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);

  if (state.status === "loading") {
    return <LoadingSkeleton label="Carregando configurações..." />;
  }

  const today = getTodayLocalDate();
  const storageMeta = STORAGE_STATUS_META[state.status];

  const handleExportJson = () => {
    const json = exportEnvelopeToJson(state.envelope);
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = getBackupFilename(today);
    link.click();
    URL.revokeObjectURL(url);
    setImportErrors([]);
    setFeedbackMessage(
      `Backup exportado com sucesso (${getBackupFilename(today)}).`,
    );
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    setFeedbackMessage(null);
    const text = await file.text();
    const validation = parseAndValidateBackupJson(text);

    if (!validation.ok) {
      setImportErrors(validation.errors);
      setPendingImport(null);
      return;
    }

    setImportErrors([]);
    setPendingImport({
      envelope: validation.envelope,
      summary: validation.summary,
    });
  };

  const handleDownloadCorruptedRaw = () => {
    if (state.corruptedRawPayload === null) {
      return;
    }
    const blob = new Blob([state.corruptedRawPayload], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = getCorruptedPayloadFilename(today);
    link.click();
    URL.revokeObjectURL(url);
  };

  const recordCounters = [
    { label: "Disciplinas", value: state.envelope.subjects.length },
    { label: "Atividades", value: state.envelope.assignments.length },
    { label: "Avaliações", value: state.envelope.assessments.length },
    { label: "Sessões", value: state.envelope.studySessions.length },
  ] as const;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Preferências e manutenção"
        title="Configurações"
        description="Gerencie a aparência da interface, backups em JSON, diagnóstico do armazenamento local e ações de manutenção."
      />

      {feedbackMessage ? (
        <AlertBanner
          variant="success"
          role="status"
          title={feedbackMessage}
        />
      ) : null}

      <section
        aria-labelledby="settings-appearance-heading"
        className="grid grid-cols-1 gap-4 border-t border-[var(--border-hairline)] pt-5 lg:grid-cols-12 lg:gap-8"
      >
        <div className="space-y-1 lg:col-span-4">
          <h3
            id="settings-appearance-heading"
            className="text-sm font-semibold tracking-tight text-[var(--text-primary)]"
          >
            Aparência
          </h3>
          <p className="text-xs leading-relaxed text-[var(--text-muted)]">
            Escolha entre o modo claro arquitetônico, o modo escuro Graphite Precision ou o tema automático do sistema.
          </p>
        </div>

        <Card className="overflow-hidden lg:col-span-8">
          <SectionHeader
            title="Tema da interface"
            meta={
              <code className="font-mono text-[11px]">{STUDYCORE_STORAGE_KEY}</code>
            }
            headingLevel="h3"
          />
          <CardContent className="grid grid-cols-1 gap-3 pt-4 sm:grid-cols-3">
            {THEME_OPTIONS.map((option) => {
              const Icon = option.icon;
              const active = state.envelope.preferences.theme === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => dispatch({ type: "SET_THEME", theme: option.value })}
                  className={cn(
                    "flex cursor-pointer flex-col items-start gap-2 rounded-md border p-3.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]",
                    active
                      ? "border-[var(--accent-primary)] bg-[var(--accent-soft-bg)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)]",
                  )}
                >
                  <div className="flex w-full items-center justify-between gap-2 text-sm font-semibold text-[var(--text-primary)]">
                    <span className="inline-flex items-center gap-2">
                      <Icon
                        className={cn(
                          "h-4 w-4",
                          active
                            ? "text-[var(--accent-text)]"
                            : "text-[var(--text-muted)]",
                        )}
                        aria-hidden="true"
                      />
                      {option.label}
                    </span>
                    {active ? <StatusIndicator variant="accent" label="Ativo" /> : null}
                  </div>
                  <span className="text-xs leading-relaxed text-[var(--text-muted)]">
                    {option.description}
                  </span>
                </button>
              );
            })}
          </CardContent>
        </Card>
      </section>

      <section
        aria-labelledby="settings-backup-heading"
        className="grid grid-cols-1 gap-4 border-t border-[var(--border-hairline)] pt-5 lg:grid-cols-12 lg:gap-8"
      >
        <div className="space-y-1 lg:col-span-4">
          <h3
            id="settings-backup-heading"
            className="text-sm font-semibold tracking-tight text-[var(--text-primary)]"
          >
            Backup e diagnóstico
          </h3>
          <p className="text-xs leading-relaxed text-[var(--text-muted)]">
            Exporte ou importe snapshots validados em JSON (schema v{CURRENT_SCHEMA_VERSION}) e acompanhe a integridade do armazenamento local.
          </p>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <Card className="overflow-hidden">
            <SectionHeader
              title="Backup e restauração (JSON)"
              description="Arquivos inválidos ou fora do contrato são rejeitados preservando integralmente seus dados atuais."
              headingLevel="h3"
            />
            <CardContent className="space-y-4 pt-4">
              <div className="flex flex-wrap gap-2.5">
                <Button variant="primary" onClick={handleExportJson}>
                  <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Exportar backup JSON
                </Button>

                <input
                  ref={fileInputRef}
                  id="backup-import-input"
                  type="file"
                  tabIndex={-1}
                  aria-label="Selecionar arquivo de backup JSON"
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  className="sr-only"
                />
                <Button
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Importar backup JSON
                </Button>
              </div>

              {importErrors.length > 0 ? (
                <AlertBanner
                  variant="danger"
                  role="alert"
                  title="Importação rejeitada — os dados atuais foram preservados intactos:"
                  description={
                    <ul className="mt-1 list-disc space-y-1 pl-5">
                      {importErrors.map((err, index) => (
                        <li key={index}>{err}</li>
                      ))}
                    </ul>
                  }
                />
              ) : null}
            </CardContent>
          </Card>

          <Card className="overflow-hidden">
            <SectionHeader
              title="Diagnóstico do armazenamento local"
              meta={
                <span className="font-mono text-[11px]">
                  {STUDYCORE_STORAGE_KEY} · Schema v{CURRENT_SCHEMA_VERSION}
                </span>
              }
              action={
                <StatusIndicator
                  variant={storageMeta.variant}
                  label={storageMeta.label}
                />
              }
              headingLevel="h3"
            />
            <CardContent className="space-y-4 pt-4">
              <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {recordCounters.map((counter) => (
                  <div
                    key={counter.label}
                    className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)]/70 px-3 py-2.5"
                  >
                    <dt className="text-[11px] font-medium text-[var(--text-muted)]">
                      {counter.label}
                    </dt>
                    <dd className="mt-1 font-mono text-base font-semibold tabular-nums text-[var(--text-primary)]">
                      {counter.value}
                    </dd>
                  </div>
                ))}
              </dl>

              {state.status === "corrupted" ? (
                <AlertBanner
                  variant="warning"
                  role="alert"
                  title="Conteúdo corrompido preservado sem sobrescrita automática."
                  description={
                    state.storageErrors.length > 0 ? (
                      <ul className="list-disc space-y-1 pl-5">
                        {state.storageErrors.map((err, index) => (
                          <li key={index}>{err}</li>
                        ))}
                      </ul>
                    ) : undefined
                  }
                  actions={
                    state.corruptedRawPayload !== null ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleDownloadCorruptedRaw}
                      >
                        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        Baixar conteúdo bruto
                      </Button>
                    ) : undefined
                  }
                />
              ) : null}
            </CardContent>
          </Card>
        </div>
      </section>

      <section
        aria-labelledby="settings-danger-heading"
        className="grid grid-cols-1 gap-4 border-t border-[var(--border-hairline)] pt-5 lg:grid-cols-12 lg:gap-8"
      >
        <div className="space-y-1 lg:col-span-4">
          <h3
            id="settings-danger-heading"
            className="text-sm font-semibold tracking-tight text-[var(--text-primary)]"
          >
            Manutenção e ações destrutivas
          </h3>
          <p className="text-xs leading-relaxed text-[var(--text-muted)]">
            Ações que substituem ou removem todos os registros locais exigem confirmação explícita antes de alterar o armazenamento.
          </p>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <Card className="overflow-hidden">
            <SectionHeader
              title="Dados demonstrativos (fictícios)"
              description="Substitui os registros atuais por um conjunto de exemplo para avaliação da interface, preservando o tema selecionado."
              headingLevel="h3"
            />
            <CardContent className="pt-4">
              <Button variant="secondary" onClick={() => setDemoDialogOpen(true)}>
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                Restaurar dados demonstrativos (fictícios)
              </Button>
            </CardContent>
          </Card>

          <Card className="overflow-hidden border-[var(--status-danger-border)]">
            <SectionHeader
              title="Zona de perigo"
              description="Apaga permanentemente todas as disciplinas, atividades, avaliações e sessões salvas neste navegador."
              headingLevel="h3"
              className="border-[var(--status-danger-border)] bg-[var(--status-danger-bg)]/45"
            />
            <CardContent className="pt-4">
              <Button variant="danger" onClick={() => setResetDialogOpen(true)}>
                <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                Apagar todos os dados
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>

      <ConfirmDialog
        open={pendingImport !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingImport(null);
          }
        }}
        title="Confirmar substituição dos dados"
        description="O arquivo de backup foi validado com sucesso. Deseja substituir todos os dados atuais pelos registros do backup?"
        details={
          pendingImport ? (
            <ul className="list-disc space-y-1 pl-5 font-mono text-xs tabular-nums text-[var(--text-secondary)]">
              <li>{pendingImport.summary.subjectsCount} disciplina(s)</li>
              <li>{pendingImport.summary.assignmentsCount} atividade(s)</li>
              <li>{pendingImport.summary.assessmentsCount} avaliação(ões)</li>
              <li>{pendingImport.summary.studySessionsCount} sessão(ões) de estudo</li>
            </ul>
          ) : null
        }
        confirmLabel="Substituir dados"
        onConfirm={() => {
          if (pendingImport) {
            dispatch({ type: "IMPORT_ENVELOPE", payload: pendingImport.envelope });
            setPendingImport(null);
            setFeedbackMessage("Backup importado e aplicado com sucesso.");
          }
        }}
      />

      <ConfirmDialog
        open={demoDialogOpen}
        onOpenChange={setDemoDialogOpen}
        title="Carregar dados demonstrativos fictícios"
        description="Esta ação substituirá os registros atuais por um conjunto de demonstração fictício (sem dados pessoais reais). Deseja continuar?"
        confirmLabel="Carregar demonstração"
        onConfirm={() => {
          dispatch({ type: "LOAD_DEMO_DATA", referenceDate: today });
          setImportErrors([]);
          setFeedbackMessage("Dados demonstrativos fictícios carregados.");
        }}
      />

      <ConfirmDialog
        open={resetDialogOpen}
        onOpenChange={setResetDialogOpen}
        title="Apagar todos os dados locais"
        description="Todas as disciplinas, atividades, avaliações e sessões de estudo serão removidas permanentemente deste navegador. Esta ação não pode ser desfeita."
        confirmLabel="Apagar tudo"
        confirmVariant="danger"
        onConfirm={() => {
          dispatch({ type: "RESET_ALL_DATA" });
          setImportErrors([]);
          setFeedbackMessage("Todos os dados locais foram apagados.");
        }}
      />
    </div>
  );
}
