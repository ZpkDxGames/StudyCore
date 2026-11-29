import type {
  Assessment,
  LocalDateString,
  PerformanceGradeData,
  PerformanceSubjectGradePoint,
  StudyCoreEnvelope,
  Subject,
  SubjectAcademicSummary,
} from "@/types";
import { isAssignmentOverdue } from "./dates";
import { getSubjectDependencyCounts } from "./integrity";

const PT_BR_GRADE_FORMATTER = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Computes the weighted average for a single subject across assessments with non-null grades.
 * Zero is treated as a valid grade. Returns null when no graded assessments exist.
 * Preserves full floating-point precision (rounding happens only on display).
 */
export function calculateSubjectAverage(
  assessments: readonly Assessment[],
  subjectId: string,
): number | null {
  let weightedSum = 0;
  let totalWeight = 0;

  for (const assessment of assessments) {
    if (assessment.subjectId !== subjectId) {
      continue;
    }
    if (assessment.grade === null || !Number.isFinite(assessment.grade)) {
      continue;
    }
    if (!Number.isFinite(assessment.weight) || assessment.weight <= 0) {
      continue;
    }

    weightedSum += assessment.grade * assessment.weight;
    totalWeight += assessment.weight;
  }

  if (totalWeight <= 0) {
    return null;
  }

  return weightedSum / totalWeight;
}

export function calculateSubjectAveragesMap(
  subjects: readonly Subject[],
  assessments: readonly Assessment[],
): Map<string, number | null> {
  const result = new Map<string, number | null>();
  for (const subject of subjects) {
    result.set(subject.id, calculateSubjectAverage(assessments, subject.id));
  }
  return result;
}

/**
 * Computes the arithmetic mean of individual averages for active subjects with at least one grade.
 * Archived subjects and active subjects without grades are excluded.
 * Preserves full floating-point precision (rounding happens only on display).
 */
export function calculateOverallAverage(
  subjects: readonly Subject[],
  assessments: readonly Assessment[],
): number | null {
  let sumOfAverages = 0;
  let count = 0;

  for (const subject of subjects) {
    if (subject.status !== "active") {
      continue;
    }
    const average = calculateSubjectAverage(assessments, subject.id);
    if (average === null) {
      continue;
    }
    sumOfAverages += average;
    count += 1;
  }

  if (count === 0) {
    return null;
  }

  return sumOfAverages / count;
}

export function countUngradedAssessments(
  assessments: readonly Assessment[],
  subjectId?: string,
): number {
  let count = 0;
  for (const assessment of assessments) {
    if (subjectId !== undefined && assessment.subjectId !== subjectId) {
      continue;
    }
    if (assessment.grade === null) {
      count += 1;
    }
  }
  return count;
}

/**
 * Formats a grade or average in pt-BR with exactly two decimal places and comma separator.
 * Null grades render as em-dash ("—"), never zero.
 */
export function formatGradePtBR(grade: number | null): string {
  if (grade === null || !Number.isFinite(grade)) {
    return "—";
  }
  const normalized = Object.is(grade, -0) || (grade < 0 && Math.abs(grade) < 0.005) ? 0 : grade;
  return PT_BR_GRADE_FORMATTER.format(normalized);
}

export function parseOptionalGradeInput(
  raw: string,
): { ok: true; value: number | null } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return { ok: true, value: null };
  }
  const normalized = trimmed.replace(",", ".");
  if (!/^-?\d+(?:\.\d+)?$/.test(normalized)) {
    return { ok: false, error: "Informe uma nota numérica válida entre 0 e 10." };
  }
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 10) {
    return { ok: false, error: "A nota deve estar entre 0,00 e 10,00." };
  }
  return { ok: true, value: parsed };
}

export function parsePositiveWeightInput(
  raw: string,
): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return { ok: false, error: "Informe o peso da avaliação." };
  }
  const normalized = trimmed.replace(",", ".");
  if (!/^-?\d+(?:\.\d+)?$/.test(normalized)) {
    return { ok: false, error: "Informe um peso numérico válido maior que zero." };
  }
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return { ok: false, error: "O peso deve ser maior que zero." };
  }
  return { ok: true, value: parsed };
}

export function calculateSubjectAcademicSummaries(
  envelope: StudyCoreEnvelope,
  today: LocalDateString,
): SubjectAcademicSummary[] {
  return envelope.subjects.map((subject) => {
    const subjectAssessments = envelope.assessments.filter(
      (item) => item.subjectId === subject.id,
    );
    const gradedCount = subjectAssessments.filter((item) => item.grade !== null).length;
    const ungradedCount = subjectAssessments.length - gradedCount;
    const average = calculateSubjectAverage(subjectAssessments, subject.id);

    const subjectAssignments = envelope.assignments.filter(
      (item) => item.subjectId === subject.id,
    );
    let pendingAssignmentsCount = 0;
    let overdueAssignmentsCount = 0;
    let completedAssignmentsCount = 0;

    for (const assignment of subjectAssignments) {
      if (assignment.status === "completed") {
        completedAssignmentsCount += 1;
      } else {
        pendingAssignmentsCount += 1;
        if (isAssignmentOverdue(assignment, today)) {
          overdueAssignmentsCount += 1;
        }
      }
    }

    let totalStudyMinutes = 0;
    for (const session of envelope.studySessions) {
      if (session.subjectId === subject.id) {
        totalStudyMinutes += session.durationMinutes;
      }
    }

    return {
      subject,
      average,
      formattedAverage: formatGradePtBR(average),
      gradedCount,
      ungradedCount,
      pendingAssignmentsCount,
      overdueAssignmentsCount,
      completedAssignmentsCount,
      totalStudyMinutes,
      dependencies: getSubjectDependencyCounts(subject.id, envelope),
    };
  });
}

export function calculatePerformanceGradeData(
  subjects: readonly Subject[],
  assessments: readonly Assessment[],
): PerformanceGradeData {
  const gradedActiveSubjects: PerformanceSubjectGradePoint[] = [];
  const ungradedActiveSubjects: Subject[] = [];
  const archivedSubjectsWithGrades: PerformanceSubjectGradePoint[] = [];

  for (const subject of subjects) {
    const subjectAssessments = assessments.filter((a) => a.subjectId === subject.id);
    const gradedCount = subjectAssessments.filter((a) => a.grade !== null).length;
    const ungradedCount = subjectAssessments.length - gradedCount;
    const average = calculateSubjectAverage(subjectAssessments, subject.id);

    if (subject.status === "archived") {
      if (average !== null) {
        archivedSubjectsWithGrades.push({
          subjectId: subject.id,
          subjectName: subject.name,
          average,
          formattedAverage: formatGradePtBR(average),
          fill: subject.color,
          gradedCount,
          ungradedCount,
        });
      }
      continue;
    }

    if (average === null) {
      ungradedActiveSubjects.push(subject);
    } else {
      gradedActiveSubjects.push({
        subjectId: subject.id,
        subjectName: subject.name,
        average,
        formattedAverage: formatGradePtBR(average),
        fill: subject.color,
        gradedCount,
        ungradedCount,
      });
    }
  }

  return {
    gradedActiveSubjects,
    ungradedActiveSubjects,
    archivedSubjectsWithGrades,
  };
}
