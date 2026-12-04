"use client";

import { CalendarDays, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { usePanelMotion } from "../workspaces/usePanelMotion";
import { RecordEditor } from "../workspaces/RecordEditor";
import { useWorkspaceParams, navigateWorkspace, returnToList } from "../workspaces/navigation";
import {
  Badge,
  Button,
  Card,
  CardContent,
  LoadingSkeleton,
} from "@/components/ui";
import {
  addDaysToLocalDate,
  formatLocalDateParts,
  getWeekdayMondayIndex,
  getDaysInMonth,
  isValidLocalDate,
  buildCalendarMonthCells,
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

export function CalendarView({ initialDate }: { initialDate?: LocalDateString } = {}) {
  const { state } = useStudyCore();
  const today = getTodayLocalDate();
  const params = useWorkspaceParams();
  const day = params.get("dia") ?? "";
  const selectedDate = isValidLocalDate(day) ? day : initialDate ?? today;
  const month = params.get("mes") ?? "";
  const cursor = parseLocalDateParts(isValidLocalDate(month) ? month : selectedDate);
  const detail = (isValidLocalDate(day) || Boolean(initialDate)) && !isValidLocalDate(month);
  const [keyboardDate, setKeyboardDate] = useState<string>();
  const record = params.get("registro");
  const monthPanel = usePanelMotion(cursor.year + "-" + String(cursor.month).padStart(2, "0"), "month");
  const agendaPanel = usePanelMotion(selectedDate, "detail");
  useEffect(() => {
    if (!record || state.status === "loading") return;
    const frame = requestAnimationFrame(() => document.getElementById("registro-" + record)?.focus());
    return () => cancelAnimationFrame(frame);
  }, [record, state.status]);

  function selectDate(date: string) {
    setKeyboardDate(date);
    navigateWorkspace({ dia: date, mes: null, registro: null });
    requestAnimationFrame(() => document.getElementById("agenda-heading")?.focus({preventScroll: window.innerWidth >= 768}));
  }
  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, date: string) {
    const weekday = getWeekdayMondayIndex(date);
    const offsets: Record<string, number> = {
      ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7, Home: -weekday, End: 6 - weekday,
    };
    const step = offsets[event.key];
    const page = event.key === "PageUp" || event.key === "PageDown";
    if (step === undefined && !page) return;
    event.preventDefault();
    let next: string;
    try {
      if (step !== undefined) next = addDaysToLocalDate(date, step);
      else {
        const parts = parseLocalDateParts(date);
        const month = shiftYearMonth(parts.year, parts.month, event.key === "PageUp" ? -1 : 1);
        next = formatLocalDateParts({ ...month, day: Math.min(parts.day, getDaysInMonth(month.year, month.month)) });
      }
    } catch {
      return;
    }
    if (!document.getElementById("dia-" + next) || page) {
      flushSync(() => navigateWorkspace({ mes: next }, true));
    }
    document.getElementById("dia-" + next)?.focus();
  }

  function moveMonth(delta: number) {
    const next = shiftYearMonth(cursor.year, cursor.month, delta);
    navigateWorkspace({ mes: formatLocalDateParts({ ...next, day: 1 }), registro: null });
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
  const tabStop = cells.some(cell => cell.date === keyboardDate) ? keyboardDate : selectedCell?.date;
  const loggedMinutes = state.envelope.studySessions.reduce(
    (total, session) => session.date === selectedCell?.date ? total + session.durationMinutes : total,
    0,
  );

  const canCreate = state.status !== "corrupted" && state.envelope.subjects.some(s => s.status === "active");
  function recordActions(id: string, subjectId: string, kind: "atividade" | "avaliacao") {
    return <div className="mt-2 flex flex-wrap items-center gap-3">
      <Link className="underline" href={"/disciplinas?" + new URLSearchParams({disciplina: subjectId, aba:kind === "atividade" ? "atividades" : "notas", registro:id})}>Abrir disciplina</Link>
      {state.status !== "corrupted" && <Button size="sm" variant="outline" id={"editar-"+id} onClick={() => navigateWorkspace({acao:kind, editar:id})}>Editar</Button>}
    </div>;
  }

  return (
    <div className="planner-workspace">
      <header className={cn("calendar-mast", detail && "calendar-mast-detail")}>
        <div>
          <p className="work-label"><CalendarDays size={15} aria-hidden="true" /> Calendário mensal</p>
          <h2 aria-live="polite">{formatMonthYearPtBR(cursor.year, cursor.month)}</h2>
        </div>
        <div role="group" aria-label="Navegação do calendário" className="flex flex-wrap items-center gap-2">
          <Button
            className="min-h-10"
            variant="outline"
            onClick={() => moveMonth(-1)}
            disabled={cursor.year === 1900 && cursor.month === 1}
            aria-label="Mês anterior"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button className="min-h-10" variant="secondary" onClick={() => selectDate(today)}>
            Hoje
          </Button>
          <Button
            className="min-h-10"
            variant="outline"
            onClick={() => moveMonth(1)}
            disabled={cursor.year === 2100 && cursor.month === 12}
            aria-label="Próximo mês"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </header>

      <div className="planner-columns">
        <Card className={cn("month-sheet min-w-0", detail && "hidden md:block")}>
          <CardContent className="month-content">
            <div className="month-summary">
              <span><strong>{cells.reduce((n,c) => n + (c.isCurrentMonth ? c.assignments.length : 0), 0)}</strong> atividades</span>
              <span><strong>{cells.reduce((n,c) => n + (c.isCurrentMonth ? c.assessments.length : 0), 0)}</strong> avaliações</span>
            </div>
            <div ref={monthPanel} role="grid" aria-label={formatMonthYearPtBR(cursor.year, cursor.month)}>
            <div role="row" className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              {CALENDAR_WEEKDAY_HEADERS_PT_BR.map((label) => (
                <div role="columnheader" key={label} className="py-1.5">
                  {label}
                </div>
              ))}
            </div>

            {Array.from({ length: Math.ceil(cells.length / 7) }, (_, week) => (
              <div key={week} role="row" className="mt-1 grid grid-cols-7 gap-1">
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
                  [cell.dayOfMonth, totalEvents || "", ...previews.map(item => item.title), hiddenCount > 0 ? "+" + hiddenCount + " mais" : ""].filter(Boolean).join(" "),
                  formatLocalDatePtBR(cell.date),
                  totalEvents === 1 ? "1 compromisso" : `${totalEvents} compromissos`,
                  hasOverdue ? "com entrega atrasada" : null,
                ].filter(Boolean).join(", ");

                return (
                  <div key={cell.date} role="gridcell" aria-selected={isSelected}>
                  <button
                    type="button"
                    id={"dia-"+cell.date}
                    tabIndex={cell.date === tabStop ? 0 : -1}
                    onFocus={() => setKeyboardDate(cell.date)}
                    onKeyDown={event => moveFocus(event, cell.date)}
                    onClick={() => selectDate(cell.date)}
                    aria-pressed={isSelected}
                    aria-current={cell.isToday ? "date" : undefined}
                    aria-label={dayLabel}
                    className={cn(
                      "flex h-full w-full min-h-14 min-w-0 flex-col items-start gap-1 rounded-md border p-0.5 text-left transition-colors sm:min-h-20 sm:p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]",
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
                          "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] sm:h-6 sm:w-6 sm:text-xs font-medium tabular-nums",
                          cell.isToday &&
                            "bg-[var(--accent-primary)] font-semibold text-white",
                        )}
                      >
                        {cell.dayOfMonth}
                      </span>
                      {hasOverdue ? (
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--status-danger-solid)] sm:h-2 sm:w-2"
                          title="Possui entrega atrasada"
                          aria-hidden="true"
                        />
                      ) : null}
                    </div>

                    {" "}{totalEvents > 0 ? (
                      <div aria-hidden="true" className="w-full min-w-0">
                        <span className="mx-auto block w-fit rounded bg-[var(--bg-surface-subtle)] px-1 font-mono text-[10px] font-medium tabular-nums text-[var(--text-secondary)]">
                          {totalEvents}
                        </span>
                        {" "}<div className="hidden space-y-0.5 lg:block">
                          {previews.map((item) => (
                            <div
                              key={`${item.type}-${item.id}`}
                              className={cn(
                                "truncate rounded px-1.5 py-0.5 text-[11px] font-medium",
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
                            <span className="block px-1 text-[10px] text-[var(--text-muted)]">
                              +{hiddenCount} mais
                            </span>
                          ) : null}
                        </div>
                      </div>
                    ) : null}
                  </button></div>
                );
              })}
              </div>
            ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--border-subtle)] px-1 pt-3 text-xs text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--accent-primary)]" />Hoje</span>
              <span className="inline-flex items-center gap-1.5 lg:hidden">Número de compromissos</span>
              <span className="hidden items-center gap-1.5 lg:inline-flex"><span aria-hidden="true" className="h-2 w-2 rounded-sm bg-[var(--accent-soft-bg)] ring-1 ring-[var(--accent-soft-border)]" />Avaliação</span>
              <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--status-danger-solid)]" />Entrega atrasada</span>
            </div>
          </CardContent>
        </Card>

        <Card className={cn("agenda-sheet min-w-0 self-start", !detail && "hidden md:block")}>
          <div className="p-3 md:hidden"><Button variant="outline" onClick={() => returnToList({ dia: selectedDate, mes: selectedDate, registro: null }, "dia-" + selectedDate)}>← Calendário</Button></div>
          <header className="agenda-date">
            <div className="date-leaf" aria-hidden="true"><small>{new Intl.DateTimeFormat("pt-BR", {month:"short"}).format(new Date((selectedCell?.date ?? selectedDate) + "T12:00:00")).replace(".", "")}</small><strong>{(selectedCell?.date ?? selectedDate).slice(-2)}</strong></div>
            <div><p className="work-label">Agenda do dia</p><h2>{new Intl.DateTimeFormat("pt-BR", {weekday:"long"}).format(new Date((selectedCell?.date ?? selectedDate) + "T12:00:00"))}</h2><time>{formatLocalDatePtBR(selectedCell?.date ?? selectedDate)}</time></div>
          </header>
          <CardContent className="agenda-content space-y-4">
            <div id="agenda-heading" role="group" tabIndex={-1} aria-label={"Agenda de "+formatLocalDatePtBR(selectedDate)} className="flex flex-wrap gap-2">
              {canCreate ? <><Button id="agendar-atividade" onClick={() => navigateWorkspace({ dia:selectedCell?.date ?? selectedDate, acao:"atividade" })}>Nova atividade</Button>
                <Button id="agendar-avaliacao" variant="outline" onClick={() => navigateWorkspace({ dia:selectedCell?.date ?? selectedDate, acao:"avaliacao" })}>Nova avaliação</Button></> : <Link href="/disciplinas" className="underline">Ver disciplinas</Link>}
            </div>
            <div ref={agendaPanel} className="agenda-entries space-y-4">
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
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Atividades ({selectedCell.assignments.length})
                    </h3>
                    <ul className="space-y-2">
                      {selectedCell.assignments.map((item) => (
                        <li
                          key={item.id}
                          data-current={record === item.id || undefined}
                          id={"registro-" + item.id}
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
                          {recordActions(item.id, item.subjectId, "atividade")}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {selectedCell.assessments.length > 0 ? (
                  <div className="space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Avaliações ({selectedCell.assessments.length})
                    </h3>
                    <ul className="space-y-2">
                      {selectedCell.assessments.map((item) => (
                        <li
                          key={item.id}
                          data-current={record === item.id || undefined}
                          id={"registro-" + item.id}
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
                          {recordActions(item.id, item.subjectId, "avaliacao")}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </>
            )}
            </div>
          </CardContent>
        </Card>
      </div>
      {params.has("acao") && <RecordEditor params={params} date={selectedDate} />}
    </div>
  );
}
