"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { AlertBanner, Button } from "@/components/ui";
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
    <AlertBanner
      variant="warning"
      role="alert"
      className="mb-5"
      title={title}
      description={
        <div className="space-y-1">
          {state.storageErrors.length > 0 ? (
            <ul className="list-disc pl-5 leading-relaxed">
              {state.storageErrors.map((err, index) => (
                <li key={index}>{err}</li>
              ))}
            </ul>
          ) : null}
          <p className="opacity-90">
            {state.status === "corrupted"
              ? "Os dados originais foram preservados sem sobrescrita. Baixe o conteúdo ou importe um backup válido em Configurações."
              : "Suas alterações atuais permanecem em memória nesta sessão. Exporte um backup JSON para não perdê-las."}
          </p>
        </div>
      }
      actions={
        <>
          {state.status === "corrupted" && state.corruptedRawPayload !== null ? (
            <Button size="sm" variant="outline" onClick={handleDownloadCorrupted}>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Baixar conteúdo bruto
            </Button>
          ) : null}
          <Link
            href="/configuracoes"
            className="inline-flex h-8 items-center rounded-md bg-[var(--accent-primary)] px-3 text-xs font-medium text-white transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          >
            Ir para Configurações
          </Link>
        </>
      }
    />
  );
}
