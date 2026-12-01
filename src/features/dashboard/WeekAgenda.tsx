"use client";

import { AlertCircle, ArrowUpRight, CalendarDays, Check, Clock, GraduationCap, Undo2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui";
import {
  addDaysToLocalDate,
  CALENDAR_WEEKDAY_HEADERS_PT_BR,
  formatLocalDatePtBR,
  formatStudyDurationPtBR,
  getWeekdayMondayIndex,
} from "@/lib/domain";
import { cn } from "@/lib/utils";
import type { Assignment, LocalDateString, StorageHealthStatus, StudyCoreEnvelope } from "@/types";

const LONG_WEEKDAYS = [
  "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira",
  "Sexta-feira", "Sábado", "Domingo",
] as const;

const dayCount = (count: number) => count === 1 ? "1 compromisso" : `${count} compromissos`;
const dateLabel = (date: LocalDateString) =>
  `${LONG_WEEKDAYS[getWeekdayMondayIndex(date)]}, ${formatLocalDatePtBR(date)}`;

interface WeekAgendaProps {
  today: LocalDateString;
  envelope: StudyCoreEnvelope;
  /** Active pending assignments, already sorted by deadline and priority. */
  pending: readonly Assignment[];
  storageStatus: StorageHealthStatus;
  onComplete: (id: string) => void;
  onUndo: (id: string) => void;
}

export function WeekAgenda({ today, envelope, pending, storageStatus, onComplete, onUndo }: WeekAgendaProps) {
  const [selected, setSelected] = useState(today);
  const [recent, setRecent] = useState<{ id: string; title: string; kind: "complete" | "undo" } | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const days = Array.from({ length: 7 }, (_, offset) => addDaysToLocalDate(today, offset));
  const selectedDate = days.includes(selected) ? selected : today;
  const activeSubjects = new Map(
    envelope.subjects.filter((subject) => subject.status === "active").map((subject) => [subject.id, subject]),
  );
  const assessments = envelope.assessments.filter((item) => activeSubjects.has(item.subjectId));
  const overdue = pending.filter((item) => item.dueDate < today);
  const nextDue = pending.find((item) => item.dueDate > today)?.dueDate;
  const [showOverdue, setShowOverdue] = useState(false);
  const selectedAssignments = pending.filter((item) => item.dueDate === selectedDate);
  const selectedAssessments = assessments.filter((item) => item.date === selectedDate);
  const selectedMinutes = envelope.studySessions.reduce(
    (sum, item) => item.date === selectedDate ? sum + item.durationMinutes : sum,
    0,
  );

  const recentItem = recent ? envelope.assignments.find((item) => item.id === recent.id) : undefined;
  const isComplete = recent?.kind === "complete" && recentItem?.status === "completed";
  const isUndone = recent?.kind === "undo" && recentItem?.status === "pending";
  const confirmation = isComplete
    ? `Atividade concluída: ${recent.title}.`
    : isUndone ? `Atividade reaberta: ${recent.title}.` : "";
  const focusUndo = useRef(false);
  useEffect(() => {
    if (focusUndo.current && isComplete) {
      document.getElementById("agenda-undo")?.focus();
      focusUndo.current = false;
    }
  }, [isComplete, recent]);
  const writable = storageStatus === "ready";

  function focusDay() {
    tabRefs.current[days.indexOf(selectedDate)]?.focus();
  }

  function moveDay(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = event.key === "ArrowRight" ? (index + 1) % days.length
      : event.key === "ArrowLeft" ? (index + days.length - 1) % days.length
      : event.key === "Home" ? 0
      : event.key === "End" ? days.length - 1
      : null;
    if (next === null) return;
    const date = days[next];
    if (!date) return;
    event.preventDefault();
    setSelected(date);
    tabRefs.current[next]?.focus();
  }

  function assignmentRow(item: Assignment, isOverdue = false) {
    const subject = activeSubjects.get(item.subjectId);
    return (
      <li key={item.id} className="flex min-w-0 items-center justify-between gap-2 py-2.5">
        <div className="min-w-0 border-l-2 pl-2.5" style={{ borderColor: subject?.color ?? "var(--border-strong)" }}>
          <p className="break-words text-sm font-medium text-[var(--text-primary)]">{item.title}</p>
          <p className="break-words text-xs text-[var(--text-muted)]">
            {subject?.name ?? "Disciplina"}{isOverdue && ` · ${formatLocalDatePtBR(item.dueDate)}`}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="min-h-11 min-w-11 shrink-0 px-2.5"
          disabled={storageStatus === "corrupted"}
          aria-label={`Concluir atividade ${item.title}`}
          onClick={(event) => {
            if (document.activeElement === event.currentTarget) {
              focusUndo.current = true;
            }
            setRecent({ id: item.id, title: item.title, kind: "complete" });
            onComplete(item.id);
          }}
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          <span className="hidden min-[375px]:inline">Concluir</span>
        </Button>
      </li>
    );
  }

  return (
    <section aria-labelledby="semester-agenda-title" className="study-depth-panel overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
      <div className="study-ruling study-panel-header flex flex-wrap items-end justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-4 sm:px-5">
        <div className="min-w-0 space-y-0.5">
          <h2 id="semester-agenda-title" className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">Próximas entregas</h2>
        </div>
        <Link href="/atividades" className="inline-flex min-h-6 items-center rounded text-xs font-medium text-[var(--accent-text)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]">
          Ver todas as atividades
        </Link>
      </div>

      <div className="px-3 pt-3 sm:px-5">
        <div role="status" aria-atomic="true">
          {confirmation && (
            <p key={confirmation} className="study-enter mb-3 flex items-start gap-2 rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3 py-2.5 text-sm text-[var(--status-success-text)]">
              <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 break-words">{confirmation}{!writable && " Alteração na sessão, sem confirmação de gravação local."}</span>
            </p>
          )}
        </div>
        {isComplete && (
          <Button id="agenda-undo" variant="ghost" size="sm" className="mb-3 min-h-11" onClick={() => {
            focusDay();
            setRecent({ ...recent, kind: "undo" });
            onUndo(recent.id);
          }}>
            <Undo2 className="size-4" aria-hidden="true" /> Desfazer
          </Button>
        )}
        {nextDue && <section className="desk-next" aria-label="Próximo prazo futuro">
          <h3>Próximo prazo <time dateTime={nextDue}>{formatLocalDatePtBR(nextDue)}</time></h3>
          <ul>{pending.filter(item => item.dueDate === nextDue).map(item => assignmentRow(item))}</ul>
        </section>}
        {overdue.length > 0 ? (
          <section aria-labelledby="semester-overdue-title" className="mb-3 rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2">
            <h3 id="semester-overdue-title" className="flex items-center gap-1.5 text-xs font-semibold text-[var(--status-danger-text)]">
              <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
              {overdue.length === 1 ? "1 entrega atrasada" : `${overdue.length} entregas atrasadas`}
            </h3>
            <ul className="divide-y divide-[var(--status-danger-border)]">
              {(showOverdue ? overdue : overdue.slice(0, 1)).map((item) => assignmentRow(item, true))}
            </ul>
            {overdue.length > 1 && <Button size="sm" variant="ghost" aria-expanded={showOverdue} onClick={() => setShowOverdue(!showOverdue)}>{showOverdue ? "Recolher atrasos" : `Ver todos os ${overdue.length} atrasos`}</Button>}

          </section>
        ) : null}

        <div role="tablist" aria-label="Próximos sete dias" className="grid grid-cols-7 gap-0.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-0.5 sm:gap-1">
          {days.map((date, index) => {
            const isSelected = date === selectedDate;
            const shortDay = date === today ? "Hoje" : CALENDAR_WEEKDAY_HEADERS_PT_BR[getWeekdayMondayIndex(date)];
            const total = pending.filter((item) => item.dueDate === date).length
              + assessments.filter((item) => item.date === date).length;
            return (
              <button
                key={date}
                ref={(element) => { tabRefs.current[index] = element; }}
                type="button"
                role="tab"
                id={`semester-tab-${date}`}
                aria-selected={isSelected}
                aria-current={date === today ? "date" : undefined}
                aria-controls="semester-agenda-day"
                aria-label={`${shortDay} ${date.slice(-2)} ${total === 0 ? "· " : ""}${dayCount(total)}, ${dateLabel(date)}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setSelected(date)}
                onKeyDown={(event) => moveDay(event, index)}
                className={cn(
                  "study-agenda-tab study-press flex min-h-14 min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded border border-transparent px-0.5 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--focus-ring)] sm:min-h-16",
                  isSelected ? "border-[var(--accent-soft-border)] bg-[var(--accent-soft-bg)] text-[var(--accent-soft-text)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]",
                )}
              >
                <span className="text-[9px] font-medium uppercase sm:text-[10px]">{shortDay}</span>{" "}
                <span className="font-mono text-sm font-semibold tabular-nums sm:text-base">{date.slice(-2)}</span>{" "}
                <span aria-hidden="true" className={cn("min-h-3 text-[9px] tabular-nums", total === 0 && "text-[var(--text-muted)]")}>{total || "·"}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div id="semester-agenda-day" role="tabpanel" aria-labelledby={`semester-tab-${selectedDate}`} className="px-4 py-4 sm:px-5">
        <div key={selectedDate} className="study-enter">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
              <CalendarDays className="h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />
              {dateLabel(selectedDate)}
            </h3>
            <Link href={`/calendario?dia=${selectedDate}`} className="inline-flex min-h-6 items-center gap-1 rounded text-xs font-medium text-[var(--accent-text)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]">
              Abrir no calendário <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
          {selectedAssignments.length > 0 || selectedAssessments.length > 0 ? (
            <ul className="divide-y divide-[var(--border-hairline)]">
              {selectedAssignments.map((item) => assignmentRow(item))}
              {selectedAssessments.map((item) => {
                const subject = activeSubjects.get(item.subjectId);
                return (
                  <li key={`exam-${item.id}`} className="flex min-w-0 items-start gap-2.5 py-2.5">
                    <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="break-words text-sm font-medium text-[var(--text-primary)]">{item.title}</p>
                      <p className="break-words text-xs text-[var(--text-muted)]">Avaliação · {subject?.name ?? "Disciplina"}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : <p className="py-3 text-sm text-[var(--text-muted)]">Nenhuma entrega pendente ou avaliação neste dia.</p>}
          {selectedMinutes > 0 ? (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <Clock className="h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />
              {formatStudyDurationPtBR(selectedMinutes)} de estudo registrado
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
