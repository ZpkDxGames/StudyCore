"use client";

import {
  CheckCircle2,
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
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  LoadingSkeleton,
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
    description: "Fundo claro de alta legibilidade diurna",
    icon: Sun,
  },
  {
    value: "dark",
    label: "Escuro",
    description: "Paleta graphite/navy de baixo brilho",
    icon: Moon,
  },
  {
    value: "system",
    label: "Sistema",
    description: "Segue automaticamente a preferência do sistema",
    icon: Monitor,
  },
] as const;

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

  return (
    <div className="max-w-3xl space-y-5">
      {feedbackMessage ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-3 text-sm text-[var(--status-success-text)]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedbackMessage}</span>
        </div>
      ) : null}

      <Card>
        <CardHeader className="border-b border-[var(--border-subtle)] pb-3">
          <CardTitle>Aparência e tema</CardTitle>
          <CardDescription>
            Escolha o tema da interface. A preferência fica salva localmente em{" "}
            <code>{STUDYCORE_STORAGE_KEY}</code>.
          </CardDescription>
        </CardHeader>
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
                  "flex flex-col items-start gap-1.5 rounded-md border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]",
                  active
                    ? "border-[var(--accent-primary)] bg-[var(--accent-soft-bg)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)]",
                )}
              >
                <div className="flex w-full items-center justify-between gap-2 text-sm font-semibold text-[var(--text-primary)]">
                  <span className="inline-flex items-center gap-2">
                    <Icon className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                    {option.label}
                  </span>
                  {active ? <Badge variant="indigo">Ativo</Badge> : null}
                </div>
                <span className="text-xs text-[var(--text-muted)]">
                  {option.description}
                </span>
              </button>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-[var(--border-subtle)] pb-3">
          <CardTitle>Backup e restauração (JSON)</CardTitle>
          <CardDescription>
            Exporte todos os seus dados em JSON ou importe um arquivo validado pelo schema v
            {CURRENT_SCHEMA_VERSION}. Importações inválidas preservam seus dados atuais.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-4">
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" onClick={handleExportJson}>
              <Download className="h-4 w-4" aria-hidden="true" />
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
            <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
              <Upload className="h-4 w-4" aria-hidden="true" />
              Importar backup JSON
            </Button>
          </div>

          {importErrors.length > 0 ? (
            <div
              role="alert"
              className="rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-4 text-sm text-[var(--status-danger-text)]"
            >
              <p className="font-semibold">
                Importação rejeitada — os dados atuais foram preservados intactos:
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
                {importErrors.map((err, index) => (
                  <li key={index}>{err}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-[var(--border-subtle)] pb-3">
          <CardTitle>Diagnóstico do armazenamento local</CardTitle>
          <CardDescription>
            Chave persistente: <code>{STUDYCORE_STORAGE_KEY}</code> · Schema v
            {CURRENT_SCHEMA_VERSION}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 pt-4 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant={state.status === "ready" ? "success" : "warning"}>
              Estado: {state.status}
            </Badge>
            <span className="text-xs tabular-nums text-[var(--text-secondary)]">
              {state.envelope.subjects.length} disciplina(s) ·{" "}
              {state.envelope.assignments.length} atividade(s) ·{" "}
              {state.envelope.assessments.length} avaliação(ões) ·{" "}
              {state.envelope.studySessions.length} sessão(ões)
            </span>
          </div>
          {state.status === "corrupted" ? (
            <div
              role="alert"
              className="space-y-2 rounded-md border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3 text-xs text-[var(--status-warning-text)]"
            >
              <p className="font-semibold">
                Conteúdo corrompido preservado sem sobrescrita automática.
              </p>
              {state.storageErrors.length > 0 ? (
                <ul className="list-disc space-y-1 pl-5">
                  {state.storageErrors.map((err, index) => (
                    <li key={index}>{err}</li>
                  ))}
                </ul>
              ) : null}
              {state.corruptedRawPayload !== null ? (
                <div className="pt-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleDownloadCorruptedRaw}
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Baixar conteúdo bruto
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-[var(--border-subtle)] pb-3">
          <CardTitle>Dados demonstrativos (fictícios)</CardTitle>
          <CardDescription>
            Substitui os registros atuais por um conjunto de exemplo para avaliação da interface,
            preservando o tema selecionado.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <Button variant="secondary" onClick={() => setDemoDialogOpen(true)}>
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Restaurar dados demonstrativos (fictícios)
          </Button>
        </CardContent>
      </Card>

      <Card className="border-[var(--status-danger-border)]">
        <CardHeader className="border-b border-[var(--status-danger-border)] pb-3">
          <CardTitle className="text-[var(--status-danger-text)]">Zona de perigo</CardTitle>
          <CardDescription>
            Apaga permanentemente todas as disciplinas, atividades, avaliações e sessões salvas
            neste navegador.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <Button variant="danger" onClick={() => setResetDialogOpen(true)}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Apagar todos os dados
          </Button>
        </CardContent>
      </Card>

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
            <ul className="list-disc space-y-1 pl-5 text-xs tabular-nums text-[var(--text-secondary)]">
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
