import type {
  DailyStudyEntry,
  DateRange,
  LocalDateString,
  StudySession,
  Subject,
  SubjectStudySummary,
} from "@/types";
import { getWeekBounds, isDateWithinRange } from "./dates";

const WEEKDAY_SHORT_LABELS_PT_BR = [
  "Seg",
  "Ter",
  "Qua",
  "Qui",
  "Sex",
  "Sáb",
  "Dom",
] as const;

export function calculateWeeklyStudyMinutes(
  sessions: readonly StudySession[],
  referenceDate: LocalDateString,
): number {
  const { start, end } = getWeekBounds(referenceDate);
  let total = 0;

  for (const session of sessions) {
    if (!isDateWithinRange(session.date, start, end)) {
      continue;
    }
    if (!Number.isInteger(session.durationMinutes) || session.durationMinutes <= 0) {
      continue;
    }
    total += session.durationMinutes;
  }

  return total;
}

export function calculateDailyStudyBreakdown(
  sessions: readonly StudySession[],
  referenceDate: LocalDateString,
): DailyStudyEntry[] {
  const { days } = getWeekBounds(referenceDate);
  const totalsByDate = new Map<LocalDateString, number>();

  for (const day of days) {
    totalsByDate.set(day, 0);
  }

  for (const session of sessions) {
    const current = totalsByDate.get(session.date);
    if (current === undefined) {
      continue;
    }
    if (!Number.isInteger(session.durationMinutes) || session.durationMinutes <= 0) {
      continue;
    }
    totalsByDate.set(session.date, current + session.durationMinutes);
  }

  return days.map((date, index) => ({
    date,
    weekdayShortLabel: WEEKDAY_SHORT_LABELS_PT_BR[index] ?? "",
    totalMinutes: totalsByDate.get(date) ?? 0,
  }));
}

export function calculateStudyDistributionBySubject(
  subjects: readonly Subject[],
  sessions: readonly StudySession[],
  range?: DateRange,
): SubjectStudySummary[] {
  const subjectById = new Map<string, Subject>();
  for (const subject of subjects) {
    subjectById.set(subject.id, subject);
  }

  const minutesBySubjectId = new Map<string, number>();
  let totalMinutesAll = 0;

  for (const session of sessions) {
    if (range !== undefined && !isDateWithinRange(session.date, range.start, range.end)) {
      continue;
    }
    if (!Number.isInteger(session.durationMinutes) || session.durationMinutes <= 0) {
      continue;
    }
    if (!subjectById.has(session.subjectId)) {
      continue;
    }

    const previous = minutesBySubjectId.get(session.subjectId) ?? 0;
    minutesBySubjectId.set(session.subjectId, previous + session.durationMinutes);
    totalMinutesAll += session.durationMinutes;
  }

  const summaries: SubjectStudySummary[] = [];
  for (const [subjectId, totalMinutes] of minutesBySubjectId.entries()) {
    const subject = subjectById.get(subjectId);
    if (!subject) {
      continue;
    }
    summaries.push({
      subjectId,
      subjectName: subject.name,
      color: subject.color,
      isArchived: subject.status === "archived",
      totalMinutes,
      percentage: totalMinutesAll > 0 ? (totalMinutes / totalMinutesAll) * 100 : 0,
    });
  }

  summaries.sort((a, b) => {
    if (b.totalMinutes !== a.totalMinutes) {
      return b.totalMinutes - a.totalMinutes;
    }
    return a.subjectName.localeCompare(b.subjectName, "pt-BR");
  });

  return summaries;
}

export function formatStudyDurationPtBR(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return "0 min";
  }
  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / 60);
  const remaining = rounded % 60;
  if (hours === 0) {
    return `${remaining} min`;
  }
  if (remaining === 0) {
    return `${hours}h`;
  }
  return `${hours}h ${remaining}min`;
}
