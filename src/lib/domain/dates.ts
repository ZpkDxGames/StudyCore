import type { Assignment, LocalDateParts, LocalDateString, WeekBounds } from "@/types";

export const LOCAL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const DAYS_PER_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInMonth(year: number, month: number): number {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(`Invalid year/month: ${year}-${month}`);
  }
  if (month === 2 && isLeapYear(year)) {
    return 29;
  }
  const days = DAYS_PER_MONTH[month - 1];
  if (days === undefined) {
    throw new RangeError(`Invalid month index: ${month}`);
  }
  return days;
}

export function isValidLocalDate(value: string): value is LocalDateString {
  if (!LOCAL_DATE_PATTERN.test(value)) {
    return false;
  }

  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    year < 1900 ||
    year > 2100 ||
    month < 1 ||
    month > 12
  ) {
    return false;
  }

  const maxDay = getDaysInMonth(year, month);
  return day >= 1 && day <= maxDay;
}

export function parseLocalDateParts(date: LocalDateString): LocalDateParts {
  if (!isValidLocalDate(date)) {
    throw new RangeError(`Invalid local date string: "${date}"`);
  }
  const [yearStr, monthStr, dayStr] = date.split("-");
  return {
    year: Number(yearStr),
    month: Number(monthStr),
    day: Number(dayStr),
  };
}

export function formatLocalDateParts(parts: LocalDateParts): LocalDateString {
  const year = String(parts.year).padStart(4, "0");
  const month = String(parts.month).padStart(2, "0");
  const day = String(parts.day).padStart(2, "0");
  const formatted = `${year}-${month}-${day}`;
  if (!isValidLocalDate(formatted)) {
    throw new RangeError(`Invalid date parts: ${formatted}`);
  }
  return formatted;
}

export function getTodayLocalDate(now: Date = new Date()): LocalDateString {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const day = now.getDate();
  return formatLocalDateParts({ year, month, day });
}

export function compareLocalDates(a: LocalDateString, b: LocalDateString): -1 | 0 | 1 {
  if (!isValidLocalDate(a) || !isValidLocalDate(b)) {
    throw new RangeError(`Cannot compare invalid local dates: "${a}", "${b}"`);
  }
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
}

export function addDaysToLocalDate(date: LocalDateString, deltaDays: number): LocalDateString {
  if (!Number.isInteger(deltaDays)) {
    throw new RangeError(`deltaDays must be an integer, received ${deltaDays}`);
  }
  const { year, month, day } = parseLocalDateParts(date);
  const utc = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return formatLocalDateParts({
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
  });
}

/**
 * Returns 0 for Monday through 6 for Sunday.
 */
export function getWeekdayMondayIndex(date: LocalDateString): number {
  const { year, month, day } = parseLocalDateParts(date);
  const utcDay = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return (utcDay + 6) % 7;
}

/**
 * Returns the Monday-to-Sunday bounds for the local week containing referenceDate.
 */
export function getWeekBounds(referenceDate: LocalDateString): WeekBounds {
  const mondayOffset = getWeekdayMondayIndex(referenceDate);
  const start = addDaysToLocalDate(referenceDate, -mondayOffset);
  const days: LocalDateString[] = [];
  for (let offset = 0; offset < 7; offset += 1) {
    days.push(addDaysToLocalDate(start, offset));
  }
  const end = days[6];
  if (!end) {
    throw new Error("Failed to compute week end date");
  }
  return { start, end, days };
}

export function isDateWithinRange(
  date: LocalDateString,
  start: LocalDateString,
  end: LocalDateString,
): boolean {
  if (!isValidLocalDate(date) || !isValidLocalDate(start) || !isValidLocalDate(end)) {
    return false;
  }
  return date >= start && date <= end;
}

/**
 * An assignment is overdue strictly when it is pending and its dueDate is before today.
 */
export function isAssignmentOverdue(
  assignment: Pick<Assignment, "status" | "dueDate">,
  today: LocalDateString,
): boolean {
  if (assignment.status !== "pending") {
    return false;
  }
  if (!isValidLocalDate(assignment.dueDate) || !isValidLocalDate(today)) {
    return false;
  }
  return assignment.dueDate < today;
}

export function formatLocalDatePtBR(date: LocalDateString): string {
  const { year, month, day } = parseLocalDateParts(date);
  return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${String(year).padStart(4, "0")}`;
}

/**
 * Builds a Monday-to-Sunday calendar grid covering all days of the specified month.
 */
export function getMonthCalendarGrid(year: number, month: number): LocalDateString[] {
  const totalDays = getDaysInMonth(year, month);
  const firstDay = formatLocalDateParts({ year, month, day: 1 });
  const lastDay = formatLocalDateParts({ year, month, day: totalDays });
  const gridStart = getWeekBounds(firstDay).start;
  const gridEnd = getWeekBounds(lastDay).end;

  const grid: LocalDateString[] = [];
  let cursor = gridStart;
  while (cursor <= gridEnd) {
    grid.push(cursor);
    cursor = addDaysToLocalDate(cursor, 1);
  }
  return grid;
}
