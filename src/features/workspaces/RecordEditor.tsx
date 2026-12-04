"use client";

import { useRef } from "react";
import dynamic from "next/dynamic";
import { useStudyCore } from "@/state";
import { navigateWorkspace, returnWorkspace, type ContextFormProps } from "./navigation";

const Assignments = dynamic(() => import("../assignments/AssignmentsView").then(m => m.AssignmentsView));
const Assessments = dynamic(() => import("../assessments/AssessmentsView").then(m => m.AssessmentsView));
const Sessions = dynamic(() => import("../study-sessions/StudySessionsView").then(m => m.StudySessionsView));

export function RecordEditor({ params, date, subjectId }: {
  params: URLSearchParams; date?: string; subjectId?: string;
}) {
  const savedTarget = useRef<string | null>(null);
  const { state } = useStudyCore();
  const action = params.get("acao");
  if (!action || state.status === "corrupted") return null;
  const id = params.get("editar");
  if (!id && subjectId && !state.envelope.subjects.some(subject => subject.id === subjectId && subject.status === "active")) {
    return null;
  }
  const clear = { acao: null, editar: null };
  const origin = history.state?.origin ?? "";
  const props: ContextFormProps = {
    initialSubjectId: subjectId,
    initialDate: date,
    quickOrigin: () => document.getElementById(savedTarget.current ?? origin),
    onQuickClose: () => { savedTarget.current = null; returnWorkspace(clear); },
    onSaved: (saved, day, assignedSubject) => {
      savedTarget.current = "registro-" + saved;
      navigateWorkspace({ ...clear, registro: saved, ...(date ? { dia: day, mes: null } : { disciplina: assignedSubject }) }, true);
      requestAnimationFrame(() => document.getElementById("registro-" + saved)?.focus());
    },
  };
  if (action === "atividade") {
    const record = state.envelope.assignments.find(item => item.id === id);
    if (id && !record) return null;
    return <Assignments {...props} initialRecord={record} />;
  }
  if (action === "avaliacao") {
    const record = state.envelope.assessments.find(item => item.id === id);
    if (id && !record) return null;
    return <Assessments {...props} initialRecord={record} />;
  }
  return action === "estudo" ? <Sessions {...props} /> : null;
}
