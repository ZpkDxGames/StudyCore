import type {
  Assessment,
  Assignment,
  DeleteSubjectCheck,
  StudyCoreEnvelope,
  StudySession,
  SubjectDependencyCounts,
} from "@/types";

export interface DependentCollections {
  assignments: readonly Assignment[];
  assessments: readonly Assessment[];
  studySessions: readonly StudySession[];
}

export function getSubjectDependencyCounts(
  subjectId: string,
  collections: DependentCollections,
): SubjectDependencyCounts {
  let assignments = 0;
  let assessments = 0;
  let studySessions = 0;

  for (const assignment of collections.assignments) {
    if (assignment.subjectId === subjectId) {
      assignments += 1;
    }
  }
  for (const assessment of collections.assessments) {
    if (assessment.subjectId === subjectId) {
      assessments += 1;
    }
  }
  for (const session of collections.studySessions) {
    if (session.subjectId === subjectId) {
      studySessions += 1;
    }
  }

  return {
    assignments,
    assessments,
    studySessions,
    total: assignments + assessments + studySessions,
  };
}

export function canDeleteSubject(
  subjectId: string,
  collections: DependentCollections,
): DeleteSubjectCheck {
  const counts = getSubjectDependencyCounts(subjectId, collections);
  if (counts.total === 0) {
    return {
      allowed: true,
      counts,
      message: null,
    };
  }

  const parts: string[] = [];
  if (counts.assignments > 0) {
    parts.push(`${counts.assignments} atividade(s)`);
  }
  if (counts.assessments > 0) {
    parts.push(`${counts.assessments} avaliação(ões)`);
  }
  if (counts.studySessions > 0) {
    parts.push(`${counts.studySessions} sessão(ões) de estudo`);
  }

  return {
    allowed: false,
    counts,
    message: `Não é possível excluir esta disciplina porque existem registros associados (${parts.join(", ")}). Arquive a disciplina para preservá-los no histórico.`,
  };
}

function collectDuplicateIds(items: readonly { id: string }[], label: string, errors: string[]): void {
  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.id)) {
      errors.push(`ID duplicado encontrado em ${label}: "${item.id}".`);
    } else {
      seen.add(item.id);
    }
  }
}

export function validateEnvelopeIntegrity(envelope: StudyCoreEnvelope): string[] {
  const errors: string[] = [];

  collectDuplicateIds(envelope.subjects, "disciplinas", errors);
  collectDuplicateIds(envelope.assignments, "atividades", errors);
  collectDuplicateIds(envelope.assessments, "avaliações", errors);
  collectDuplicateIds(envelope.studySessions, "sessões de estudo", errors);

  const subjectIds = new Set(envelope.subjects.map((subject) => subject.id));

  for (const assignment of envelope.assignments) {
    if (!subjectIds.has(assignment.subjectId)) {
      errors.push(
        `Atividade "${assignment.title}" referencia disciplina inexistente ("${assignment.subjectId}").`,
      );
    }
  }

  for (const assessment of envelope.assessments) {
    if (!subjectIds.has(assessment.subjectId)) {
      errors.push(
        `Avaliação "${assessment.title}" referencia disciplina inexistente ("${assessment.subjectId}").`,
      );
    }
  }

  for (const session of envelope.studySessions) {
    if (!subjectIds.has(session.subjectId)) {
      errors.push(
        `Sessão de estudo em ${session.date} referencia disciplina inexistente ("${session.subjectId}").`,
      );
    }
  }

  return errors;
}
