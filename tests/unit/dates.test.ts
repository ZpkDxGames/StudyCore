import { describe, expect, it } from "vitest";
import {
  addDaysToLocalDate,
  compareLocalDates,
  formatLocalDatePtBR,
  getMonthCalendarGrid,
  getTodayLocalDate,
  getWeekBounds,
  isAssignmentOverdue,
  isValidLocalDate,
} from "@/lib/domain";

describe("dates domain", () => {
  it("validates real calendar dates and rejects impossible ones", () => {
    expect(isValidLocalDate("2026-11-29")).toBe(true);
    expect(isValidLocalDate("2024-02-29")).toBe(true);
    expect(isValidLocalDate("2026-02-29")).toBe(false);
    expect(isValidLocalDate("2026-02-30")).toBe(false);
    expect(isValidLocalDate("2026-04-31")).toBe(false);
    expect(isValidLocalDate("2026-13-01")).toBe(false);
    expect(isValidLocalDate("2026-00-10")).toBe(false);
    expect(isValidLocalDate("29/11/2026")).toBe(false);
    expect(isValidLocalDate("2026-1-1")).toBe(false);
  });

  it("compares and adds days across month, year, and leap boundaries without timezone drift", () => {
    expect(compareLocalDates("2026-11-28", "2026-11-29")).toBe(-1);
    expect(compareLocalDates("2026-11-29", "2026-11-29")).toBe(0);
    expect(compareLocalDates("2026-12-01", "2026-11-30")).toBe(1);

    expect(addDaysToLocalDate("2026-11-29", 2)).toBe("2026-12-01");
    expect(addDaysToLocalDate("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysToLocalDate("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDaysToLocalDate("2026-02-28", 1)).toBe("2026-03-01");
    expect(addDaysToLocalDate("2026-01-01", -1)).toBe("2025-12-31");
  });

  it("computes Monday-to-Sunday week bounds for Monday, mid-week, Sunday, and year boundaries", () => {
    // 2026-11-29 is a Sunday -> week is 2026-11-23 (Mon) to 2026-11-29 (Sun)
    const sundayWeek = getWeekBounds("2026-11-29");
    expect(sundayWeek.start).toBe("2026-11-23");
    expect(sundayWeek.end).toBe("2026-11-29");
    expect(sundayWeek.days).toHaveLength(7);

    // 2026-11-23 is a Monday
    const mondayWeek = getWeekBounds("2026-11-23");
    expect(mondayWeek.start).toBe("2026-11-23");
    expect(mondayWeek.end).toBe("2026-11-29");

    // 2026-12-31 is Thursday -> week crosses into 2027-01-03 (Sunday)
    const yearBoundaryWeek = getWeekBounds("2026-12-31");
    expect(yearBoundaryWeek.start).toBe("2026-12-28");
    expect(yearBoundaryWeek.end).toBe("2027-01-03");
  });

  it("identifies overdue assignments strictly for pending assignments before today", () => {
    const today = "2026-11-29";
    expect(isAssignmentOverdue({ status: "pending", dueDate: "2026-11-28" }, today)).toBe(true);
    expect(isAssignmentOverdue({ status: "pending", dueDate: "2026-11-29" }, today)).toBe(false);
    expect(isAssignmentOverdue({ status: "pending", dueDate: "2026-11-30" }, today)).toBe(false);
    expect(isAssignmentOverdue({ status: "completed", dueDate: "2026-11-20" }, today)).toBe(false);
  });

  it("formats local dates in pt-BR and builds full Monday-to-Sunday month grids", () => {
    expect(formatLocalDatePtBR("2026-11-29")).toBe("29/11/2026");

    const localSample = new Date(2026, 10, 29, 23, 45, 0);
    expect(getTodayLocalDate(localSample)).toBe("2026-11-29");

    // November 2026 starts on Sunday (2026-11-01) -> grid starts Monday 2026-10-26
    const grid = getMonthCalendarGrid(2026, 11);
    expect(grid[0]).toBe("2026-10-26");
    expect(grid[grid.length - 1]).toBe("2026-12-06");
    expect(grid.length % 7).toBe(0);
  });
});
