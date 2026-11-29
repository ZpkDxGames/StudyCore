import { describe, expect, it } from "vitest";
import {
  canLinkNewRecordToSubject,
  getActiveSubjects,
  getArchivedSubjects,
  getSubjectDisplayMeta,
  isSubjectArchived,
} from "@/lib/domain";
import type { Subject } from "@/types";

const SUBJECTS: Subject[] = [
  { id: "s1", name: "Cálculo II", color: "#4F46E5", status: "active" },
  { id: "s2", name: "Algoritmos I", color: "#64748B", status: "archived" },
];

describe("archive rules", () => {
  it("separates active and archived subjects and blocks linking new records to archived ones", () => {
    expect(getActiveSubjects(SUBJECTS).map((s) => s.id)).toEqual(["s1"]);
    expect(getArchivedSubjects(SUBJECTS).map((s) => s.id)).toEqual(["s2"]);
    expect(isSubjectArchived(SUBJECTS[0]!)).toBe(false);
    expect(isSubjectArchived(SUBJECTS[1]!)).toBe(true);
    expect(canLinkNewRecordToSubject(SUBJECTS[0]!)).toBe(true);
    expect(canLinkNewRecordToSubject(SUBJECTS[1]!)).toBe(false);
  });

  it("provides clear display metadata identifying archived subjects", () => {
    expect(getSubjectDisplayMeta(SUBJECTS[0]!)).toEqual({
      id: "s1",
      name: "Cálculo II",
      color: "#4F46E5",
      isArchived: false,
      statusLabel: "Ativa",
    });
    expect(getSubjectDisplayMeta(SUBJECTS[1]!)).toEqual({
      id: "s2",
      name: "Algoritmos I",
      color: "#64748B",
      isArchived: true,
      statusLabel: "Arquivada",
    });
  });
});
