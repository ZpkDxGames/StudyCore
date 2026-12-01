import { Suspense } from "react";
import { LoadingSkeleton } from "@/components/ui";
import { CalendarRoute } from "@/features/calendar/CalendarRoute";

export const metadata = { title: "Calendário | StudyCore" };

export default function CalendarPage() {
  return (
    <Suspense fallback={<LoadingSkeleton label="Carregando calendário..." />}>
      <CalendarRoute />
    </Suspense>
  );
}
