"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button, DatePicker, FormField, Input } from "@/components/ui";
import { createAssignmentInputSchema } from "@/lib/validation";
import { useStudyCore } from "@/state";
import type { LocalDateString } from "@/types";

export function DayAssignmentForm({ date, onCreate, onCancel }: {
  date: LocalDateString;
  onCreate: (id: string, deadline: LocalDateString) => void;
  onCancel: () => void;
}) {
  const { state, dispatch } = useStudyCore();
  const subjects = state.envelope.subjects.filter(subject => subject.status === "active");
  useEffect(() => { document.getElementById("plan-title")?.focus(); }, []);
  const [deadline, setDeadline] = useState(date);
  const [error, setError] = useState("");

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const result = createAssignmentInputSchema.safeParse({
      subjectId: fields.get("subject"), title: fields.get("title"), dueDate: deadline, priority: "medium",
    });
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "Confira os dados da atividade.");
      return;
    }
    const id = crypto.randomUUID();
    dispatch({ type: "ADD_ASSIGNMENT", id, input: result.data });
    onCreate(id, result.data.dueDate);
  }

  return <form onSubmit={save} aria-label="Planejar atividade" className="space-y-3">
    <FormField id="plan-title" label="Título" required>
      <Input id="plan-title" name="title" required maxLength={140}/>
    </FormField>
    <FormField id="plan-subject" label="Disciplina" required>
      <select id="plan-subject" name="subject" required className="study-control min-h-11 w-full min-w-0 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-sm">
        {subjects.map(subject => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
      </select>
    </FormField>
    <FormField id="plan-date" label="Prazo" required>
      <DatePicker id="plan-date" value={deadline} onValueChange={setDeadline} required/>
    </FormField>
    {error && <p role="alert">{error}</p>}
    <div className="flex flex-wrap gap-2">
      <Button type="submit" disabled={!subjects.length || state.status === "corrupted"}>Salvar atividade</Button>
      <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
    </div>
  </form>;
}
