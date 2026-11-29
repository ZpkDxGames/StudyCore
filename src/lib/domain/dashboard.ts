import type {
  Assignment,
  AssignmentPriority,
  DashboardMetrics,
  LocalDateString,
  StudyCoreEnvelope,
} from "@/types";
import { getActiveSubjects, getArchivedSubjects } from "./archive";
import { isAssignmentOverdue } from "./dates";
import { calculateOverallAverage } from "./grades";
import { calculateWeeklyStudyMinutes } from "./study";

const PRIORITY_RANK: Record<AssignmentPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function calculateDashboardMetrics(
  envelope: StudyCoreEnvelope,
  today: LocalDateString,
  upcomingLimit = 5,
): DashboardMetrics {
  const activeSubjects = getActiveSubjects(envelope.subjects);
  const archivedSubjects = getArchivedSubjects(envelope.subjects);
  const activeSubjectIds = new Set(activeSubjects.map((subject) => subject.id));

  let pendingAssignmentsCount = 0;
  let overdueAssignmentsCount = 0;
  let archivedPendingAssignmentsCount = 0;
  const activePendingAssignments: Assignment[] = [];

  for (const assignment of envelope.assignments) {
    if (assignment.status !== "pending") {
      continue;
    }

    if (!activeSubjectIds.has(assignment.subjectId)) {
      archivedPendingAssignmentsCount += 1;
      continue;
    }

    pendingAssignmentsCount += 1;
    if (isAssignmentOverdue(assignment, today)) {
      overdueAssignmentsCount += 1;
    }
    activePendingAssignments.push(assignment);
  }

  activePendingAssignments.sort((a, b) => {
    if (a.dueDate !== b.dueDate) {
      return a.dueDate < b.dueDate ? -1 : 1;
    }
    const rankDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (rankDiff !== 0) {
      return rankDiff;
    }
    return a.title.localeCompare(b.title, "pt-BR");
  });

  const safeLimit = Math.max(0, upcomingLimit);

  return {
    activeSubjectsCount: activeSubjects.length,
    archivedSubjectsCount: archivedSubjects.length,
    pendingAssignmentsCount,
    overdueAssignmentsCount,
    archivedPendingAssignmentsCount,
    upcomingAssignments: activePendingAssignments.slice(0, safeLimit),
    overallAverage: calculateOverallAverage(envelope.subjects, envelope.assessments),
    weeklyStudyMinutes: calculateWeeklyStudyMinutes(envelope.studySessions, today),
  };
}
