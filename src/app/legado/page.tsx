import type { Metadata } from "next";
import { DashboardView } from "@/features/dashboard/DashboardView";

export const metadata: Metadata = {
  title: "Hoje (Legado) | StudyCore",
  description:
    "Entrada explícita na mesma origem para o StudyCore legado (armazenamento local studycore:v1), preservada para revisão e rollback não destrutivo.",
};

export default function LegacyHomePage() {
  return <DashboardView />;
}
