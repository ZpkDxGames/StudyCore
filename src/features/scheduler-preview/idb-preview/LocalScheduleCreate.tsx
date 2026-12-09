"use client";

import * as Dialog from "@radix-ui/react-dialog";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { Plus } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import type { Subject } from "@/types";
import type { SchedulerTheme } from "../types";
import type { CreateTimedScheduleInput } from "./controller";

interface LocalScheduleCreateProps {
  readonly selectedDate: string;
  readonly revision: number;
  readonly subjects?: readonly Subject[];
  readonly busy?: boolean;
  readonly theme?: SchedulerTheme;
  readonly onCreate: (
    input: CreateTimedScheduleInput,
    expectedRevision: number,
  ) => Promise<string | null>;
}

const fieldStyle = "sc5-focus-ring min-h-11 w-full min-w-0 rounded-lg border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-2.5 text-sm text-[var(--sc5-text)]";
const labelStyle = "grid min-w-0 gap-1.5 text-sm font-medium";
const buttonStyle = "sc5-focus-ring sc5-press inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold disabled:opacity-50";

function minutes(value: string): number {
  if (!/^\d{2}:\d{2}$/.test(value)) return NaN;
  const [hours = NaN, mins = NaN] = value.split(":").map(Number);
  return hours * 60 + mins;
}

export function LocalScheduleCreate({
  selectedDate,
  revision,
  subjects = [],
  busy = false,
  theme,
  onCreate,
}: LocalScheduleCreateProps) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<CreateTimedScheduleInput["kind"]>("class");
  const [weekly, setWeekly] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [draftRevision, setDraftRevision] = useState(revision);
  const saving = useRef(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const alertRef = useRef<HTMLParagraphElement>(null);
  const stale = open && draftRevision !== revision;

  function onOpenChange(nextOpen: boolean) {
    if (saving.current) return;
    if (nextOpen) {
      setDraftRevision(revision);
      setError(null);
      setNotice("");
      setKind("class");
      setWeekly(false);
    }
    setOpen(nextOpen);
  }

  function showError(message: string) {
    setError(message);
    requestAnimationFrame(() => alertRef.current?.focus());
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || saving.current || stale) return;

    const data = new FormData(event.currentTarget);
    const title = String(data.get("title") ?? "").trim();
    const date = String(data.get("date") ?? "");
    const startMinutes = minutes(String(data.get("start") ?? ""));
    const endMinutes = minutes(String(data.get("end") ?? ""));
    const subjectId = String(data.get("subject") ?? "");
    const location = String(data.get("location") ?? "").trim();
    const repeatUntil = kind === "class" && weekly ? String(data.get("repeatUntil") ?? "") : undefined;

    if (!title) {
      showError("Informe o nome do horário.");
      return;
    }
    if (!Number.isFinite(startMinutes) || !Number.isFinite(endMinutes) || startMinutes >= endMinutes) {
      showError("O horário final precisa ser posterior ao horário inicial.");
      return;
    }
    if (repeatUntil !== undefined && repeatUntil < date) {
      showError("A repetição não pode terminar antes da primeira aula.");
      return;
    }

    saving.current = true;
    setPending(true);
    setError(null);
    try {
      const message = await onCreate({
        kind, title, date, startMinutes, endMinutes,
        ...(repeatUntil !== undefined ? { repeatUntil } : {}),
        ...(subjectId ? { subjectId } : {}),
        ...(location ? { location } : {}),
      }, draftRevision);
      if (message !== null) {
        showError(message);
      } else {
        setNotice(`Horário salvo na agenda: ${title}.`);
        setOpen(false);
      }
    } catch {
      showError("Não foi possível salvar o horário. Tente novamente.");
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>
        <button type="button" disabled={busy} data-sc5-schedule-create-trigger
          className={`${buttonStyle} border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-hover)]`}>
          <Plus className="size-4" aria-hidden="true" /> Novo horário
        </button>
      </Dialog.Trigger>
      <p role="status" className="sr-only">{notice}</p>
      <Dialog.Portal>
        <div className="sc5-root" data-sc5-theme={theme}>
          <Dialog.Overlay className="sc5-sheet-overlay fixed inset-0 z-50 bg-slate-950/60" />
          <Dialog.Content
            onOpenAutoFocus={(event) => {
              if (titleRef.current) {
                event.preventDefault();
                titleRef.current.focus();
              }
            }}
            onEscapeKeyDown={(event) => { if (saving.current) event.preventDefault(); }}
            onInteractOutside={(event) => { if (saving.current) event.preventDefault(); }}
            className="sc5-panel fixed top-1/2 left-1/2 z-50 max-h-[88dvh] w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl p-4 text-[var(--sc5-text)] sm:p-5"
          >
            <Dialog.Title className="text-lg font-semibold">Novo horário</Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-[var(--sc5-text-secondary)]">
              Adicione uma aula ou planeje um bloco de estudo que você pode mover na agenda.
            </Dialog.Description>
            <form onSubmit={submit} className="mt-4 grid gap-3">
              {stale || error ? (
                <p ref={alertRef} tabIndex={-1} role="alert" className="rounded-lg border border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] p-2.5 text-sm text-[var(--sc5-conflict-ink)]">
                  {stale ? "A agenda mudou desde que você abriu o formulário. Feche e abra novamente para salvar na revisão mais recente." : error}
                </p>
              ) : null}
              <fieldset disabled={pending} className="grid min-w-0 gap-3">
                <legend className="sr-only">Dados do horário</legend>
                <label className={labelStyle}>
                  Nome
                  <input ref={titleRef} name="title" className={fieldStyle} required maxLength={140} />
                </label>
                <label className={labelStyle}>
                  Tipo de horário
                  <select name="kind" value={kind} onChange={(event) => setKind(event.target.value === "study" ? "study" : "class")} className={fieldStyle}>
                    <option value="class">Aula</option>
                    <option value="study">Bloco de estudo</option>
                  </select>
                </label>
                {subjects.some((subject) => subject.status === "active") ? (
                  <label className={labelStyle}>
                    Disciplina (opcional)
                    <select name="subject" className={fieldStyle}>
                      <option value="">Sem disciplina</option>
                      {subjects.filter((subject) => subject.status === "active").map((subject) => (
                        <option key={subject.id} value={subject.id}>{subject.name}</option>
                      ))}
                    </select>
                  </label>
                ) : null}
                <label className={labelStyle}>
                  {kind === "class" && weekly ? "Data da primeira aula" : "Data"}
                  <input name="date" type="date" defaultValue={selectedDate} className={fieldStyle} required />
                </label>
                <div className="grid min-w-0 grid-cols-2 gap-2.5">
                  <label className={labelStyle}>Início
                    <input name="start" type="time" className={fieldStyle} required />
                  </label>
                  <label className={labelStyle}>Fim
                    <input name="end" type="time" className={fieldStyle} required />
                  </label>
                </div>
                {kind === "class" ? (
                  <>
                    <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
                      <input type="checkbox" checked={weekly} onChange={(event) => setWeekly(event.target.checked)} className="sc5-focus-ring size-5" />
                      Repetir semanalmente no mesmo dia
                    </label>
                    {weekly ? (
                      <label className={labelStyle}>Repetir até
                        <input name="repeatUntil" type="date" className={fieldStyle} required />
                      </label>
                    ) : null}
                  </>
                ) : null}
                <label className={labelStyle}>Local (opcional)
                  <input name="location" className={fieldStyle} maxLength={100} />
                </label>
              </fieldset>
              <div className="flex flex-wrap justify-end gap-2">
                <Dialog.Close asChild>
                  <button type="button" disabled={pending} className={`${buttonStyle} border-[var(--sc5-border)] text-[var(--sc5-text)]`}>Cancelar</button>
                </Dialog.Close>
                <button type="submit" disabled={pending || busy || stale} className={`${buttonStyle} border-[var(--sc5-border)] bg-[var(--sc5-surface-hover)] text-[var(--sc5-text)]`}>
                  {pending ? "Salvando…" : "Salvar horário"}
                </button>
              </div>
            </form>
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

interface LocalScheduleDeleteProps {
  readonly itemId: string;
  readonly title: string;
  readonly revision: number;
  readonly theme?: SchedulerTheme;
  readonly busy?: boolean;
  readonly onDelete: (itemId: string, expectedRevision: number) => Promise<string | null>;
}

export function LocalScheduleDelete({
  itemId, title, revision, theme, busy = false, onDelete,
}: LocalScheduleDeleteProps) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftRevision, setDraftRevision] = useState(revision);
  const saving = useRef(false);
  const stale = open && draftRevision !== revision;

  async function confirm(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    if (busy || stale || saving.current) return;
    saving.current = true;
    setPending(true);
    setError(null);
    try {
      const message = await onDelete(itemId, draftRevision);
      if (message === null) setOpen(false);
      else setError(message);
    } catch {
      setError("Não foi possível excluir o horário. Tente novamente.");
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  return (
    <AlertDialog.Root open={open} onOpenChange={(next) => {
      if (saving.current) return;
      if (next) {
        setDraftRevision(revision);
        setError(null);
      }
      setOpen(next);
    }}>
      <AlertDialog.Trigger asChild>
        <button type="button" disabled={busy} data-sc5-schedule-delete-trigger className={`${buttonStyle} border-[var(--sc5-conflict-border)] text-[var(--sc5-conflict-ink)]`}>Excluir horário</button>
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <div className="sc5-root" data-sc5-theme={theme}>
          <AlertDialog.Overlay className="sc5-sheet-overlay fixed inset-0 z-50 bg-slate-950/60" />
          <AlertDialog.Content
            onEscapeKeyDown={(event) => { if (saving.current) event.preventDefault(); }}
            className="sc5-panel fixed top-1/2 left-1/2 z-50 max-h-[88dvh] w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl p-5 text-[var(--sc5-text)]"
          >
            <AlertDialog.Title className="text-lg font-semibold">Excluir horário?</AlertDialog.Title>
            <AlertDialog.Description className="mt-2 break-words text-sm text-[var(--sc5-text-secondary)]">
              O horário “{title}” será excluído da agenda. Se ele se repetir, todas as ocorrências serão excluídas.
            </AlertDialog.Description>
            {stale || error ? (
              <p role="alert" className="mt-3 text-sm text-[var(--sc5-conflict-ink)]">
                {stale ? "A agenda mudou. Cancele e confira a revisão atual antes de excluir." : error}
              </p>
            ) : null}
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <AlertDialog.Cancel asChild>
                <button type="button" disabled={pending} className={`${buttonStyle} border-[var(--sc5-border)] text-[var(--sc5-text)]`}>Cancelar</button>
              </AlertDialog.Cancel>
              <AlertDialog.Action asChild>
                <button type="button" onClick={confirm} disabled={busy || pending || stale} className={`${buttonStyle} border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] text-[var(--sc5-conflict-ink)]`}>
                  {pending ? "Excluindo…" : "Excluir horário"}
                </button>
              </AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </div>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
