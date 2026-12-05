import type { SchedulerCopy } from "../i18n/pt-BR";
import type { CivilDate, IsoWeekday } from "../types";

export const SCHEDULER_TIMEZONE = "America/Sao_Paulo";

/**
 * Parses a YYYY-MM-DD civil date string into UTC year/month/day integers.
 * Uses UTC arithmetic internally so results never drift across host timezones.
 */
export function parseCivilDateParts(date: CivilDate): {
  year: number;
  month: number;
  day: number;
} {
  const parts = date.split("-");
  const year = Number(parts[0] ?? 2026);
  const month = Number(parts[1] ?? 1);
  const day = Number(parts[2] ?? 1);
  return { year, month, day };
}

export function formatCivilDateParts(
  year: number,
  month: number,
  day: number,
): CivilDate {
  const y = String(year).padStart(4, "0");
  const m = String(month).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysToCivilDate(date: CivilDate, deltaDays: number): CivilDate {
  const { year, month, day } = parseCivilDateParts(date);
  const utc = Date.UTC(year, month - 1, day + deltaDays);
  const next = new Date(utc);
  return formatCivilDateParts(
    next.getUTCFullYear(),
    next.getUTCMonth() + 1,
    next.getUTCDate(),
  );
}

/** Returns ISO weekday (1 = Monday .. 7 = Sunday) for a civil date. */
export function getIsoWeekday(date: CivilDate): IsoWeekday {
  const { year, month, day } = parseCivilDateParts(date);
  const utcDay = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return (utcDay === 0 ? 7 : utcDay) as IsoWeekday;
}

/** Returns Monday of the ISO week containing the given civil date. */
export function getMondayOfWeek(date: CivilDate): CivilDate {
  const weekday = getIsoWeekday(date);
  return addDaysToCivilDate(date, -(weekday - 1));
}

/** Returns all 7 civil dates (Monday..Sunday) for the week containing `date`. */
export function getWeekDates(date: CivilDate): readonly CivilDate[] {
  const monday = getMondayOfWeek(date);
  return [
    monday,
    addDaysToCivilDate(monday, 1),
    addDaysToCivilDate(monday, 2),
    addDaysToCivilDate(monday, 3),
    addDaysToCivilDate(monday, 4),
    addDaysToCivilDate(monday, 5),
    addDaysToCivilDate(monday, 6),
  ];
}

/** Formats minutes since 00:00 as 24-hour HH:MM (e.g. 840 -> "14:00"). */
export function formatMinutes24h(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(totalMinutes)));
  const hours = Math.floor(clamped / 60);
  const minutes = clamped % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function formatTimeRange24h(
  startMinutes: number,
  endMinutes: number,
): string {
  return `${formatMinutes24h(startMinutes)}–${formatMinutes24h(endMinutes)}`;
}

export function formatDurationCompact(totalMinutes: number): string {
  if (totalMinutes <= 0) {
    return "0min";
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) {
    return `${minutes}min`;
  }
  if (minutes === 0) {
    return `${hours}h`;
  }
  return `${hours}h${String(minutes).padStart(2, "0")}`;
}

/** Formats e.g. "7–13 de dezembro" or "30 nov – 6 dez". */
export function formatWeekRangeHeading(
  weekDates: readonly CivilDate[],
  copy: SchedulerCopy,
): string {
  const first = weekDates[0];
  const last = weekDates[weekDates.length - 1];
  if (!first || !last) {
    return "";
  }
  const startParts = parseCivilDateParts(first);
  const endParts = parseCivilDateParts(last);
  const startMonthFull = copy.monthsFull[startParts.month - 1] ?? "";
  const endMonthFull = copy.monthsFull[endParts.month - 1] ?? "";

  if (startParts.month === endParts.month && startParts.year === endParts.year) {
    return `${startParts.day}–${endParts.day} de ${startMonthFull}`;
  }
  return `${startParts.day} de ${startMonthFull} – ${endParts.day} de ${endMonthFull}`;
}

/** Formats e.g. "9 de dezembro". */
export function formatDayMonthHeading(
  date: CivilDate,
  copy: SchedulerCopy,
): string {
  const { month, day } = parseCivilDateParts(date);
  const monthFull = copy.monthsFull[month - 1] ?? "";
  return `${day} de ${monthFull}`;
}

/** Formats e.g. "QUARTA, 9 DEZ". */
export function formatInspectorDateChip(
  date: CivilDate,
  copy: SchedulerCopy,
): string {
  const weekday = getIsoWeekday(date);
  const { month, day } = parseCivilDateParts(date);
  const fullName = copy.weekdaysFull[weekday].split("-")[0]?.toUpperCase() ?? "";
  const monthShort = copy.monthsShort[month - 1] ?? "";
  return `${fullName}, ${day} ${monthShort}`;
}

/** Formats e.g. "Quarta-feira, 9 de dezembro". */
export function formatAccessibleDayLabel(
  date: CivilDate,
  copy: SchedulerCopy,
): string {
  const weekday = getIsoWeekday(date);
  return `${copy.weekdaysFull[weekday]}, ${formatDayMonthHeading(date, copy)}`;
}

/**
 * Computes academic term week number relative to a semester start Monday (2026-08-24 -> week 1; 2026-12-07 -> week 16).
 */
export function getSemesterWeekNumber(
  weekMonday: CivilDate,
  semesterStartMonday: CivilDate,
): number | null {
  const start = parseCivilDateParts(semesterStartMonday);
  const target = parseCivilDateParts(weekMonday);
  const diffDays = Math.round(
    (Date.UTC(target.year, target.month - 1, target.day) -
      Date.UTC(start.year, start.month - 1, start.day)) /
      86_400_000,
  );
  const weekNum = Math.floor(diffDays / 7) + 1;
  if (weekNum < 1 || weekNum > 20) {
    return null;
  }
  return weekNum;
}
