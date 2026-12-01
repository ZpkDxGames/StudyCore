"use client";

import { CalendarDays, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import Link from "next/link";
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  LoadingSkeleton,
  PageHeader,
  SectionHeader,
} from "@/components/ui";
import {
  addDaysToLocalDate,
  buildCalendarMonthCells,
  formatLocalDateParts,
  getDaysInMonth,
  getWeekdayMondayIndex,
  CALENDAR_WEEKDAY_HEADERS_PT_BR,
  formatGradePtBR,
  formatLocalDatePtBR,
  formatMonthYearPtBR,
  formatStudyDurationPtBR,
  getTodayLocalDate,
  parseLocalDateParts,
  shiftYearMonth,
} from "@/lib/domain";
import { cn } from "@/lib/utils";
import { useStudyCore } from "@/state";
import type { LocalDateString } from "@/types";

import { announce } from "@/components/layout/action-events";
import { DayAssignmentForm } from "./DayAssignmentForm";
import styles from "./calendar.module.css";

export function CalendarView({ initialDate }: { initialDate?: LocalDateString } = {}) {
  const { state } = useStudyCore();
  const today = getTodayLocalDate();
  const [selectedDate, setSelectedDate] = useState(initialDate ?? today);
  const [cursor, setCursor] = useState(() => parseLocalDateParts(initialDate ?? today));
  const [planning, setPlanning] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const reported = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!createdId || reported.current === createdId) return;
    const assignment = state.envelope.assignments.find(item => item.id === createdId);
    const destination = document.getElementById(`planned-${createdId}`);
    if (assignment && destination) {
      destination.focus();
      announce(`Atividade cadastrada: ${assignment.title}, prazo ${formatLocalDatePtBR(assignment.dueDate)}.`);
      reported.current = createdId;
    }
  }, [createdId, state.envelope.assignments]);

  const grid = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(false);
  const [direction, setDirection] = useState<string | undefined>();

  function selectDay(date: LocalDateString, focus = false, followMonth = true) {
    const target = parseLocalDateParts(date);
    if (followMonth && (target.month !== cursor.month || target.year !== cursor.year)) {
      setCursor(target);
      setDirection(date > selectedDate ? styles.forward : styles.backward);
    }
    setPlanning(false);
    moveFocus.current = focus;
    setSelectedDate(date);
  }

  useLayoutEffect(() => {
    if (moveFocus.current) {
      grid.current?.querySelector<HTMLButtonElement>('button[tabindex="0"]')?.focus();
      moveFocus.current = false;
    }
  }, [selectedDate]);

  function changeMonth(delta: number, focus = false) {
    const next = shiftYearMonth(cursor.year, cursor.month, delta);
    selectDay(formatLocalDateParts({ ...next, day: Math.min(parseLocalDateParts(selectedDate).day, getDaysInMonth(next.year, next.month)) }), focus);
  }

  function moveDay(event: KeyboardEvent<HTMLButtonElement>) {
    const weekday = getWeekdayMondayIndex(selectedDate);
    const offsets: Record<string, number> = {
      ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -weekday, End: 6 - weekday,
    };
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "PageUp" || event.key === "PageDown") {
      event.preventDefault();
      changeMonth((event.key === "PageUp" ? -1 : 1) * (event.shiftKey ? 12 : 1), true);
    } else if (offsets[event.key] !== undefined) {
      event.preventDefault();
      selectDay(addDaysToLocalDate(selectedDate, offsets[event.key]!), true);
    }
  }

  if (state.status === "loading") {
    return <LoadingSkeleton label="Carregando calendário..." />;
  }

  const cells = buildCalendarMonthCells(
    cursor.year,
    cursor.month,
    state.envelope,
    today,
  );
  const selectedCell =
    cells.find((cell) => cell.date === selectedDate) ??
    cells.find((cell) => cell.isCurrentMonth) ??
    cells[0];
  const loggedMinutes = state.envelope.studySessions.reduce(
    (total, session) => session.date === selectedCell?.date ? total + session.durationMinutes : total,
    0,
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Organização acadêmica"
        title="Planejamento mensal"
        description="Veja prazos e avaliações do mês e selecione um dia para consultar a agenda."
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:px-4">
        <h2 aria-live="polite" className="text-lg font-semibold tracking-tight first-letter:uppercase text-[var(--text-primary)] sm:text-xl">
          {formatMonthYearPtBR(cursor.year, cursor.month)}
        </h2>
        <div role="group" aria-label="Navegação do calendário" className="flex flex-wrap items-center gap-2">
          <Button
            className="min-h-11"
            variant="outline"
            onClick={() => changeMonth(-1)}
            aria-label="Mês anterior"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button className="min-h-11" variant="secondary" onClick={() => selectDay(today)}>
            Hoje
          </Button>
          <Button
            className="min-h-11"
            variant="outline"
            onClick={() => changeMonth(1)}
            aria-label="Próximo mês"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="min-w-0 xl:col-span-2">
          <CardContent className="p-2 sm:p-4">
            <div role="grid" className={styles.grid} aria-label={formatMonthYearPtBR(cursor.year, cursor.month)} ref={grid}>
            <div role="row" className="grid grid-cols-7 gap-1 text-center text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              {CALENDAR_WEEKDAY_HEADERS_PT_BR.map((label) => (
                <div role="columnheader" key={label} className="py-1.5">
                  {label}
                </div>
              ))}
            </div>

            <div role="rowgroup" key={`${cursor.year}-${cursor.month}`} className={direction}>
              {Array.from({ length: cells.length / 7 }, (_, week) => (
                <div role="row" key={week} className="mt-1 grid grid-cols-7 gap-1">
              {cells.slice(week * 7, week * 7 + 7).map((cell) => {
                const totalEvents =
                  cell.assignments.length + cell.assessments.length;
                const isSelected = selectedCell?.date === cell.date;
                const hasOverdue = cell.assignments.some((item) => item.isOverdue);
                const previews = [
                  ...cell.assignments.slice(0, cell.assessments.length > 0 ? 1 : 2)
                    .map((item) => ({ ...item, type: "assignment" as const })),
                  ...cell.assessments.slice(0, cell.assignments.length > 0 ? 1 : 2)
                    .map((item) => ({ ...item, type: "assessment" as const })),
                ];
                const hiddenCount = totalEvents - previews.length;
                const dayLabel = [
                  [cell.dayOfMonth, totalEvents || "", ...previews.map(item => item.title), hiddenCount > 0 ? `+${hiddenCount} mais` : ""].filter(Boolean).join(" "),
                  formatLocalDatePtBR(cell.date),
                  totalEvents === 1 ? "1 compromisso" : `${totalEvents} compromissos`,
                  hasOverdue ? "com entrega atrasada" : null,
                ].filter(Boolean).join(", ");

                return (
                  <div role="gridcell" aria-selected={isSelected} key={cell.date}>
                  <button
                    tabIndex={isSelected ? 0 : -1}
                    onKeyDown={moveDay}
                    type="button"
                    onClick={() => selectDay(cell.date, true, false)}
                    aria-pressed={isSelected}
                    aria-current={cell.isToday ? "date" : undefined}
                    aria-label={dayLabel}
                    className={cn(
                      "h-full w-full flex min-h-11 min-w-0 flex-col items-start gap-1 rounded-md border p-0.5 text-left transition-colors sm:min-h-20 sm:p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]",
                      cell.isCurrentMonth
                        ? "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]",
                      isSelected &&
                        "border-[var(--accent-primary)] bg-[var(--accent-soft-bg)] ring-1 ring-[var(--accent-primary)]",
                    )}
                  >
                    <div className="flex w-full min-w-0 items-center justify-between gap-0.5 sm:gap-1">
                      <span
                        className={cn(
                          "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs sm:h-6 sm:w-6 sm:text-xs font-medium tabular-nums",
                          cell.isToday &&
                            "bg-[var(--accent-primary)] font-semibold text-white",
                        )}
                      >
                        {cell.dayOfMonth}{" "}
                      </span>
                      {hasOverdue ? (
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--status-danger-solid)] sm:h-2 sm:w-2"
                          title="Possui entrega atrasada"
                          aria-hidden="true"
                        />
                      ) : null}
                    </div>

                    <div className="w-full min-w-0">
                      {totalEvents > 0 && <>
                        <span className="mx-auto block w-fit rounded bg-[var(--bg-surface-subtle)] px-1 font-mono text-xs font-medium tabular-nums text-[var(--text-secondary)]">
                          {totalEvents}{" "}
                        </span>
                        <div className="hidden space-y-0.5 lg:block">
                          {previews.map((item) => (
                            <div
                              key={`${item.type}-${item.id}`}
                              className={cn(
                                "truncate rounded px-1.5 py-0.5 text-xs font-medium",
                                item.type === "assessment"
                                  ? "bg-[var(--accent-soft-bg)] text-[var(--accent-soft-text)]"
                                  : "bg-[var(--bg-surface-subtle)] text-[var(--text-primary)]",
                              )}
                            >
                              <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: item.subjectColor }} />
                              {item.title}{" "}
                            </div>
                          ))}
                          {hiddenCount > 0 ? (
                            <span className="block px-1 text-xs text-[var(--text-muted)]">
                              +{hiddenCount} mais
                            </span>
                          ) : null}
                        </div>
                      </>}
                    </div>
                  </button>
                  </div>
                );
              })}
                </div>
              ))}
            </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--border-subtle)] px-1 pt-3 text-xs text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--accent-primary)]" />Hoje</span>
              <span className="inline-flex items-center gap-1.5 lg:hidden">Número de compromissos</span>
              <span className="hidden items-center gap-1.5 lg:inline-flex"><span aria-hidden="true" className="h-2 w-2 rounded-sm bg-[var(--accent-soft-bg)] ring-1 ring-[var(--accent-soft-border)]" />Avaliação</span>
              <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--status-danger-solid)]" />Entrega atrasada</span>
            </div>
          </CardContent>
        </Card>

        <Card className="min-w-0 self-start [overflow-wrap:anywhere] max-xl:order-first">
          <SectionHeader
            title="Agenda do dia"
            description={formatLocalDatePtBR(selectedDate)}
            action={<CalendarDays className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />}
          />
          <CardContent className="space-y-4 pt-4">
            <Button id="plan-trigger" aria-expanded={planning} disabled={state.status === "corrupted" || !state.envelope.subjects.some(subject => subject.status === "active")}
              onClick={() => setPlanning(open => !open)}>Planejar atividade</Button>
            {!state.envelope.subjects.some(subject => subject.status === "active") && <p className="text-sm">Para planejar uma atividade, <Link className="underline" href="/disciplinas">adicione uma disciplina ativa</Link>.</p>}
            {planning && <DayAssignmentForm date={selectedDate} onCancel={() => {
              setPlanning(false);
              document.getElementById("plan-trigger")?.focus();
            }} onCreate={(id, deadline) => {
              selectDay(deadline);
              setCreatedId(id);
            }}/>}
            {loggedMinutes > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 py-2.5">
                <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]">
                  <Clock className="h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                  {formatStudyDurationPtBR(loggedMinutes)} de estudo registrado
                </p>
                <Link href="/estudos" className="rounded text-xs font-medium text-[var(--accent-text)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]">Ver histórico</Link>
              </div>
            ) : null}
            {!selectedCell ||
            (selectedCell.assignments.length === 0 &&
              selectedCell.assessments.length === 0) ? (
              <p className="rounded-md border border-dashed border-[var(--border-strong)] p-4 text-xs text-[var(--text-muted)]">
                Nenhum compromisso registrado nesta data.
              </p>
            ) : (
              <>
                {selectedCell.assignments.length > 0 ? (
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Atividades ({selectedCell.assignments.length})
                    </h3>
                    <ul className="space-y-2">
                      {selectedCell.assignments.map((item) => (
                        <li
                          key={item.id}
                          id={`planned-${item.id}`}
                          tabIndex={-1}
                          className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3 text-sm"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="inline-block h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: item.subjectColor }}
                              aria-hidden="true"
                            />
                            <span className="font-medium text-[var(--text-primary)]">
                              {item.title}
                            </span>
                            {item.isOverdue ? (
                              <Badge variant="danger">Atrasada</Badge>
                            ) : item.status === "completed" ? (
                              <Badge variant="success">Concluída</Badge>
                            ) : (
                              <Badge variant="indigo">Pendente</Badge>
                            )}
                            {item.isSubjectArchived ? (
                              <Badge variant="archived">Arquivada</Badge>
                            ) : null}
                          </div>
                          <p className="mt-1 text-xs text-[var(--text-muted)]">
                            {item.subjectName}
                          </p>
                          {item.description ? (
                            <p className="mt-1 text-xs text-[var(--text-secondary)]">
                              {item.description}
                            </p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {selectedCell.assessments.length > 0 ? (
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Avaliações ({selectedCell.assessments.length})
                    </h3>
                    <ul className="space-y-2">
                      {selectedCell.assessments.map((item) => (
                        <li
                          key={item.id}
                          className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3 text-sm"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="inline-block h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: item.subjectColor }}
                              aria-hidden="true"
                            />
                            <span className="font-medium text-[var(--text-primary)]">
                              {item.title}
                            </span>
                            <Badge variant="indigo" className="tabular-nums">
                              Nota: {formatGradePtBR(item.grade)}
                            </Badge>
                            {item.isSubjectArchived ? (
                              <Badge variant="archived">Arquivada</Badge>
                            ) : null}
                          </div>
                          <p className="mt-1 text-xs text-[var(--text-muted)]">
                            {item.subjectName} · Peso:{" "}
                            <span className="tabular-nums">
                              {String(item.weight).replace(".", ",")}
                            </span>
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
