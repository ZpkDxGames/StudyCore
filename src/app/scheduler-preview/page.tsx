import type { Metadata } from "next";
import { SchedulerPreviewApp } from "@/features/scheduler-preview/SchedulerPreviewApp";

export const metadata: Metadata = {
  title: "Planejar (Prévia 5.0) | StudyCore",
  description:
    "Prévia isolada em memória do agendador StudyCore 5.0 (Fatia 01): grade semanal, agenda em foco e resolução de conflito com desfazer.",
};

export default function SchedulerPreviewPage() {
  return <SchedulerPreviewApp />;
}
