import { describe, expect, it } from "vitest";
import {
  buildCalendarMonthCells,
  createDemoEnvelope,
  formatMonthYearPtBR,
  shiftYearMonth,
} from "@/lib/domain";

describe("calendar domain helpers", () => {
  it("shifts year and month accurately across year boundaries", () => {
    expect(shiftYearMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
    expect(shiftYearMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(formatMonthYearPtBR(2026, 11)).toBe("Novembro de 2026");
  });

  it("maps assignments, assessments, overdue flags, and archived subjects to exact local calendar cells", () => {
    const today = "2026-11-29";
    const demo = createDemoEnvelope(today);
    const cells = buildCalendarMonthCells(2026, 11, demo, today);

    // 2026-11-27 is referenceDate - 2 (overdue assignment in demo)
    const overdueCell = cells.find((c) => c.date === "2026-11-27");
    expect(overdueCell).toBeDefined();
    expect(overdueCell?.assignments).toHaveLength(1);
    expect(overdueCell?.assignments[0]?.isOverdue).toBe(true);
    expect(overdueCell?.assignments[0]?.isSubjectArchived).toBe(false);

    // 2026-10-30 is referenceDate - 30 (archived subject assignment) -> visible in Nov grid (starts Oct 26)
    const archivedAssignmentCell = cells.find((c) => c.date === "2026-10-30");
    expect(archivedAssignmentCell).toBeDefined();
    expect(archivedAssignmentCell?.assignments[0]?.isSubjectArchived).toBe(true);

    // 2026-11-26 is referenceDate - 3 (assessment with grade 0)
    const zeroGradeCell = cells.find((c) => c.date === "2026-11-26");
    expect(zeroGradeCell?.assessments[0]?.grade).toBe(0);
  });
});
