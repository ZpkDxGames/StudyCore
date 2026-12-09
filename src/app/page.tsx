import type { Metadata } from "next";
import { DashboardView } from "@/features/dashboard/DashboardView";
import { getBuildStudyCoreHomeConfig } from "@/features/scheduler-preview/idb-preview/guard";
import { IdbSchedulerPreviewApp } from "@/features/scheduler-preview/idb-preview/IdbSchedulerPreviewApp";
import { ReleaseCandidateConfigErrorView } from "@/features/scheduler-preview/idb-preview/ReleaseCandidateConfigErrorView";

const buildCandidateConfig = getBuildStudyCoreHomeConfig();

export const metadata: Metadata =
  buildCandidateConfig.mode === "production-root"
    ? {
        title: "StudyCore 5.0 — Organização acadêmica",
        description:
          "Planeje a semana, acompanhe sua rotina universitária e salve seus dados neste navegador.",
      }
    : buildCandidateConfig.mode === "candidate-root-enabled"
    ? {
        title: "StudyCore 5.0 (Candidato Isolado) | StudyCore",
        description:
          "Candidato de release isolado do StudyCore 5.0 em IndexedDB com entrada legada preservada em /legado.",
      }
    : buildCandidateConfig.mode === "invalid-candidate-config"
      ? {
          title: "Candidato Isolado Bloqueado | StudyCore",
        }
      : { title: "Hoje | StudyCore" };

export default function HomePage() {
  const config = getBuildStudyCoreHomeConfig();

  if (config.mode === "production-root") {
    return (
      <IdbSchedulerPreviewApp
        routeMode="production-root"
        legacyHomeHref={config.legacyHomeHref}
      />
    );
  }

  if (config.mode === "candidate-root-enabled") {
    return (
      <IdbSchedulerPreviewApp
        routeMode="release-candidate-root"
        legacyHomeHref={config.legacyHomeHref}
      />
    );
  }

  if (config.mode === "invalid-candidate-config") {
    return <ReleaseCandidateConfigErrorView config={config} />;
  }

  return <DashboardView />;
}
