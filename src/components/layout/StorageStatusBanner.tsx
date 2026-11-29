"use client";

import { AlertTriangle, Download } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui";
import { getTodayLocalDate } from "@/lib/domain";
import { getCorruptedPayloadFilename } from "@/lib/storage";
import { useStudyCore } from "@/state";
import { STUDYCORE_STORAGE_KEY } from "@/types";

export function StorageStatusBanner() {
  const { state } = useStudyCore();

  if (state.status === "loading" || state.status === "ready") {
    return null;
  }

  const handleDownloadCorrupted = () => {
    if (state.corruptedRawPayload === null) {
      return;
    }
    const blob = new Blob([state.corruptedRawPayload], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = getCorruptedPayloadFilename(getTodayLocalDate());
    link.click();
    URL.revokeObjectURL(url);
  };

  const title =
    state.status === "corrupted"
      ? `Dados inválidos detectados em ${STUDYCORE_STORAGE_KEY}`
      : state.status === "write-error"
        ? "Falha ao gravar no armazenamento local"
        : "Armazenamento local indisponível";

  return (
    <div
      role="alert"
      className="mb-5 rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-4 text-[var(--status-warning-text)]"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="space-y-1 text-sm">
            <p className="font-semibold">{title}</p>
            {state.storageErrors.length > 0 ? (
              <ul className="list-disc pl-5 text-xs leading-relaxed">
                {state.storageErrors.map((err, index) => (
                  <li key={index}>{err}</li>
                ))}
              </ul>
            ) : null}
            <p className="text-xs opacity-90">
              {state.status === "corrupted"
                ? "Os dados originais foram preservados sem sobrescrita. Baixe o conteúdo ou importe um backup válido em Configurações."
                : "Suas alterações atuais permanecem em memória nesta sessão. Exporte um backup JSON para não perdê-las."}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {state.status === "corrupted" && state.corruptedRawPayload !== null ? (
            <Button size="sm" variant="outline" onClick={handleDownloadCorrupted}>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Baixar conteúdo bruto
            </Button>
          ) : null}
          <Link
            href="/configuracoes"
            className="inline-flex h-8 items-center rounded-md bg-[var(--accent-primary)] px-3 text-xs font-medium text-white hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          >
            Ir para Configurações
          </Link>
        </div>
      </div>
    </div>
  );
}
