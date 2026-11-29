import type { Subject, SubjectDisplayMeta } from "@/types";

export function isSubjectArchived(subject: Pick<Subject, "status">): boolean {
  return subject.status === "archived";
}

export function getActiveSubjects(subjects: readonly Subject[]): Subject[] {
  return subjects.filter((subject) => subject.status === "active");
}

export function getArchivedSubjects(subjects: readonly Subject[]): Subject[] {
  return subjects.filter((subject) => subject.status === "archived");
}

export function canLinkNewRecordToSubject(subject: Pick<Subject, "status">): boolean {
  return subject.status === "active";
}

export function getSubjectDisplayMeta(subject: Subject): SubjectDisplayMeta {
  const archived = isSubjectArchived(subject);
  return {
    id: subject.id,
    name: subject.name,
    color: subject.color,
    isArchived: archived,
    statusLabel: archived ? "Arquivada" : "Ativa",
  };
}

export function formatSubjectOptionLabel(
  subject: Pick<Subject, "name" | "status">,
): string {
  if (subject.status !== "archived") {
    return subject.name;
  }
  const normalized = subject.name.trim().toLowerCase();
  return normalized.endsWith("(arquivada)")
    ? subject.name
    : `${subject.name} (Arquivada)`;
}
