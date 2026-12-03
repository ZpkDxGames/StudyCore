"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui";
import { formatGradePtBR, formatLocalDatePtBR, formatStudyDurationPtBR } from "@/lib/domain";
import { useStudyCore } from "@/state";
import type { Subject } from "@/types";
import { RecordEditor } from "../workspaces/RecordEditor";
import { navigateWorkspace, returnToList } from "../workspaces/navigation";

const sections = { atividades: "Atividades", notas: "Notas", estudo: "Estudo" };

interface SubjectWorkspaceProps {
  subject: Subject;
  params: URLSearchParams;
  average: string;
}

export function SubjectWorkspace({ subject, params, average }: SubjectWorkspaceProps) {
  const { state } = useStudyCore();
  const { assignments, assessments, studySessions } = state.envelope;
  const record = params.get("registro");

  useEffect(() => {
    if (!record) return;
    const frame = requestAnimationFrame(() => document.getElementById("registro-" + record)?.focus());
    return () => cancelAnimationFrame(frame);
  }, [record]);

  const requestedTab = params.get("aba");
  const tab = requestedTab === "estudo" || requestedTab === "notas" ? requestedTab : "atividades";
  const canCreate = subject.status === "active" && state.status !== "corrupted";
  const belongsToSubject = (item: { subjectId: string }) => item.subjectId === subject.id;

  function getRecords() {
    if (tab === "estudo") {
      return studySessions.filter(belongsToSubject).map(session => ({
        id: session.id,
        date: session.date,
        title: formatStudyDurationPtBR(session.durationMinutes),
        detail: session.notes,
        action: null,
      }));
    }
    if (tab === "notas") {
      return assessments.filter(belongsToSubject).map(exam => ({
        id: exam.id,
        date: exam.date,
        title: exam.title,
        detail: (exam.grade === null ? "Sem nota" : "Nota " + formatGradePtBR(exam.grade))
          + " · Peso " + exam.weight.toLocaleString("pt-BR"),
        action: "avaliacao",
      }));
    }
    return assignments.filter(belongsToSubject).map(item => ({
      id: item.id,
      date: item.dueDate,
      title: item.title,
      detail: item.status === "completed" ? "Concluída" : "Pendente",
      action: "atividade",
    }));
  }
  const records = getRecords().sort((a, b) => tab === "atividades"
    ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date));

  return (
    <section className="min-w-0 space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4" aria-labelledby="subject-heading">
      <Button className="lg:hidden" variant="outline" onClick={() => returnToList({
        disciplina: null, aba: null, registro: null,
        filtro: subject.status === "archived" ? "archived" : params.get("filtro"),
      }, "disciplina-" + subject.id)}>← Lista de disciplinas</Button>

      <h2 id="subject-heading" tabIndex={-1} className="break-words text-2xl font-semibold">{subject.name}</h2>
      <div className="flex flex-wrap gap-1" aria-label="Seções da disciplina" role="group">
        {Object.entries(sections).map(([key, label]) => (
          <Button key={key} id={"aba-" + key} size="sm"
            variant={tab === key ? "primary" : "outline"} aria-pressed={tab === key}
            onClick={() => navigateWorkspace({ aba: key, registro: null })}>
            {label}
          </Button>
        ))}
      </div>

      {tab === "notas" && <p>Média ponderada · {average}</p>}
      {canCreate && (
        <div className="flex flex-wrap gap-2">
          {tab !== "estudo" && (
            <Button id="novo-registro" onClick={() => navigateWorkspace({
              acao: tab === "notas" ? "avaliacao" : "atividade",
            })}>{tab === "notas" ? "Nova avaliação" : "Nova atividade"}</Button>
          )}
          <Button id="registrar-estudo" variant="outline"
            onClick={() => navigateWorkspace({ acao: "estudo" })}>Registrar estudo</Button>
        </div>
      )}
      {records.length === 0 && <p>Nenhum registro nesta seção.</p>}
      <ul className="divide-y divide-[var(--border-subtle)]">
        {records.map(item => (
          <li key={item.id} id={"registro-" + item.id} tabIndex={-1} className="space-y-1 py-3">
            <h3 className="break-words font-semibold">{item.title}</h3>
            <p className="break-words">{formatLocalDatePtBR(item.date)}{item.detail && " · " + item.detail}</p>
            {item.action && (
              <div className="flex flex-wrap items-center gap-3">
                <Link className="underline" href={"/calendario?" + new URLSearchParams({
                  dia: item.date, registro: item.id,
                })}>Ver em Planejar</Link>
                {state.status !== "corrupted" && (
                  <Button size="sm" variant="outline" id={"editar-" + item.id}
                    onClick={() => navigateWorkspace({ acao: item.action, editar: item.id })}>Editar</Button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      {params.has("acao") && <RecordEditor params={params} subjectId={subject.id} />}
    </section>
  );
}
