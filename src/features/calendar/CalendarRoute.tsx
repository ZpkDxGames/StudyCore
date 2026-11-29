"use client";

import { useSearchParams } from "next/navigation";
import { isValidLocalDate } from "@/lib/domain";
import { CalendarView } from "./CalendarView";

export function CalendarRoute() {
  const date = useSearchParams().get("dia");
  const initialDate = date && isValidLocalDate(date) ? date : undefined;
  return <CalendarView key={initialDate ?? "today"} initialDate={initialDate} />;
}
