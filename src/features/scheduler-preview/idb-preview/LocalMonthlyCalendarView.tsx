"use client";

import {
  AlertTriangle,
  Archive,
  Calendar,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Database,
  FileCheck2,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  CALENDAR_WEEKDAY_HEADERS_PT_BR,
  formatGradePtBR,
  formatLocalDatePtBR,
  formatMonthYearPtBR,
  parseLocalDateParts,
  shiftYearMonth,
} from "@/lib/domain";
import type { LocalDateString } from "@/types";
import type { SchedulerCopy } from "../i18n/pt-BR";
import type { CivilDate } from "../types";
import {
  computeCalendarKeyMove,
  formatCalendarDayAriaLabelPtBR,
  formatPriorityLabelPtBR,
  selectMonthlyCalendarModel,
  shiftLocalDateByMonthsClamped,
} from "./local-overview-selectors";
import type { LocalPreviewSection } from "./LocalPreviewSidebar";
import type { IdbWorkspaceSnapshotRecord } from "./types";

export interface LocalMonthlyCalendarViewProps {
  readonly copy: SchedulerCopy;
  readonly busy: boolean;
  readonly loadingDb: boolean;
  readonly record: IdbWorkspaceSnapshotRecord | null;
  readonly today: LocalDateString;
  readonly isFictionalClock: boolean;
  readonly onLoadFixture: () => void;
  readonly onOpenSection: (section: LocalPreviewSection) => void;
  readonly onJumpToScheduleDate: (date: CivilDate) => void;
  readonly onAnnounce: (message: string) => void;
}

const WEEKDAY_FULL_NAMES_PT_BR = [
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
  "Domingo",
] as const;

function formatWeightPtBR(weight: number): string {
  return String(weight).replace(".", ",");
}

/**
 * Strictly read-only R05 Monthly Calendar view fed exclusively by the
 * committed IndexedDB snapshot in /scheduler-preview/local.
 * Preserves Planejar's weekly timetable separately; provides WAI-ARIA APG
 * grid navigation (roving tabIndex, arrow/Home/End/PageUp/PageDown keys without
 * trapping Tab), month-change announcements, leap-year & year-rollover safety,
 * and readable day details across desktop and 320–390px viewports.
 */
export function LocalMonthlyCalendarView({
  copy,
  busy,
  loadingDb,
  record,
  today,
  isFictionalClock,
  onLoadFixture,
  onOpenSection,
  onJumpToScheduleDate,
  onAnnounce,
}: LocalMonthlyCalendarViewProps) {
  const initialParts = parseLocalDateParts(today);
  const [viewYear, setViewYear] = useState<number>(initialParts.year);
  const [viewMonth, setViewMonth] = useState<number>(initialParts.month);
  const [selectedDate, setSelectedDate] = useState<LocalDateString>(today);
  const [focusRequestSeq, setFocusRequestSeq] = useState(0);

  const gridRef = useRef<HTMLDivElement | null>(null);
  const pendingFocusDateRef = useRef<LocalDateString | null>(null);
  const handledFocusSeqRef = useRef(0);

  const currentRevision = record?.revision ?? 0;

  const model = useMemo(
    () =>
      selectMonthlyCalendarModel(
        record,
        viewYear,
        viewMonth,
        today,
        selectedDate,
      ),
    [record, viewYear, viewMonth, today, selectedDate],
  );

  // Determine the single roving tabIndex={0} day button inside the grid
  const activeRovingDate: LocalDateString = useMemo(() => {
    if (model.cells.some((cell) => cell.date === selectedDate)) {
      return selectedDate;
    }
    return model.selectedCell?.date ?? model.cells[0]?.date ?? today;
  }, [model.cells, model.selectedCell, selectedDate, today]);

  // Commit-synchronized DOM focus movement inside the APG calendar grid after keyboard nav
  useEffect(() => {
    if (
      focusRequestSeq === 0 ||
      focusRequestSeq <= handledFocusSeqRef.current
    ) {
      return;
    }
    const targetDate = pendingFocusDateRef.current;
    if (!targetDate || !gridRef.current) {
      return;
    }
    const btn = gridRef.current.querySelector<HTMLButtonElement>(
      `[data-sc5-month-day-btn="${targetDate}"]`,
    );
    if (btn && btn.isConnected) {
      btn.focus({ preventScroll: false });
      handledFocusSeqRef.current = focusRequestSeq;
      pendingFocusDateRef.current = null;
    }
  }, [focusRequestSeq, viewYear, viewMonth, selectedDate]);

  const handleShiftMonth = useCallback(
    (deltaMonths: -1 | 1) => {
      const next = shiftYearMonth(viewYear, viewMonth, deltaMonths);
      const nextSelected = shiftLocalDateByMonthsClamped(
        selectedDate,
        deltaMonths,
      );
      setViewYear(next.year);
      setViewMonth(next.month);
      setSelectedDate(nextSelected);
      onAnnounce(
        `Calendário mensal: ${formatMonthYearPtBR(next.year, next.month)}. Dia selecionado ${formatLocalDatePtBR(nextSelected)}.`,
      );
    },
    [onAnnounce, selectedDate, viewMonth, viewYear],
  );

  const handleJumpToday = useCallback(() => {
    const todayParts = parseLocalDateParts(today);
    setViewYear(todayParts.year);
    setViewMonth(todayParts.month);
    setSelectedDate(today);
    onAnnounce(
      `Calendário mensal voltou para Hoje: ${formatLocalDatePtBR(today)} (${formatMonthYearPtBR(todayParts.year, todayParts.month)}).`,
    );
  }, [onAnnounce, today]);

  const handleSelectDay = useCallback(
    (date: LocalDateString) => {
      const parts = parseLocalDateParts(date);
      const monthChanged = parts.year !== viewYear || parts.month !== viewMonth;
      setSelectedDate(date);
      if (monthChanged) {
        setViewYear(parts.year);
        setViewMonth(parts.month);
        onAnnounce(
          `Calendário mensal: ${formatMonthYearPtBR(parts.year, parts.month)}. Dia selecionado ${formatLocalDatePtBR(date)}.`,
        );
      }
    },
    [onAnnounce, viewMonth, viewYear],
  );

  const handleDayKeyDown = useCallback(
    (
      event: KeyboardEvent<HTMLButtonElement>,
      cellDate: LocalDateString,
    ) => {
      const nextDate = computeCalendarKeyMove(
        cellDate,
        event.key,
        event.shiftKey,
      );
      if (!nextDate) {
        return;
      }
      event.preventDefault();
      const nextParts = parseLocalDateParts(nextDate);
      const monthChanged =
        nextParts.year !== viewYear || nextParts.month !== viewMonth;
      setSelectedDate(nextDate);
      if (monthChanged) {
        setViewYear(nextParts.year);
        setViewMonth(nextParts.month);
        onAnnounce(
          `Calendário mensal: ${formatMonthYearPtBR(nextParts.year, nextParts.month)}. Dia selecionado ${formatLocalDatePtBR(nextDate)}.`,
        );
      }
      pendingFocusDateRef.current = nextDate;
      setFocusRequestSeq((seq) => seq + 1);
    },
    [onAnnounce, viewMonth, viewYear],
  );

  if (loadingDb) {
    return (
      <section
        aria-label="Carregando Calendário mensal"
        aria-busy="true"
        data-sc5-idb-section="calendar"
        data-sc5-month-calendar-loading="true"
        className="sc5-panel flex min-w-0 flex-1 flex-col gap-3 rounded-2xl p-5 sm:p-6"
      >
        <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
          CARREGANDO SNAPSHOT CONFIRMADO
        </p>
        <h2 className="text-lg font-semibold tracking-tight text-[var(--sc5-text)]">
          Carregando calendário mensal do IndexedDB isolado…
        </h2>
        <p className="text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
          Aguardando a leitura inicial confirmada antes de exibir entregas e
          avaliações no mês.
        </p>
      </section>
    );
  }

  const selectedCell = model.selectedCell;
  const selectedDayAssignments = selectedCell?.assignments ?? [];
  const selectedDayAssessments = selectedCell?.assessments ?? [];
  const selectedDayTotal =
    selectedDayAssignments.length + selectedDayAssessments.length;

  return (
    <div
      data-sc5-idb-section="calendar"
      data-sc5-local-month-calendar={
        model.hasAnyAcademicEvents ? "loaded" : "empty"
      }
      className="flex min-w-0 flex-1 flex-col gap-4"
    >
      {/* Month header + controls */}
      <section
        aria-label="Controles do calendário mensal"
        className="sc5-panel flex flex-col gap-3 rounded-2xl p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2
              data-sc5-month-heading
              className="text-lg font-semibold tracking-tight text-[var(--sc5-text)]"
            >
              {model.monthLabel}
            </h2>
            <p className="mt-0.5 text-xs font-medium text-[var(--sc5-text-muted)]">
              <span data-sc5-month-event-summary className="tabular-nums">
                {model.monthAssignmentsCount}{" "}
                {model.monthAssignmentsCount === 1 ? "entrega" : "entregas"} ·{" "}
                {model.monthAssessmentsCount}{" "}
                {model.monthAssessmentsCount === 1 ? "avaliação" : "avaliações"}{" "}
                neste mês
              </span>{" "}
              · Revisão #{currentRevision} (somente leitura ·{" "}
              {isFictionalClock
                ? `hoje fictício ${formatLocalDatePtBR(today)}`
                : `hoje ${formatLocalDatePtBR(today)}`}
              ). A grade semanal permanece intacta em <em>Planejar</em>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Navegação de mês"
              className="sc5-control-group inline-flex items-center rounded-full p-1"
            >
              <button
                type="button"
                aria-label="Mês anterior"
                data-sc5-month-prev
                onClick={() => handleShiftMonth(-1)}
                className="sc5-focus-ring sc5-press inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)] xl:h-9 xl:w-9"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-sc5-month-today
                onClick={handleJumpToday}
                className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center justify-center rounded-full px-3 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] xl:min-h-9"
              >
                Hoje
              </button>
              <button
                type="button"
                aria-label="Próximo mês"
                data-sc5-month-next
                onClick={() => handleShiftMonth(1)}
                className="sc5-focus-ring sc5-press inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)] xl:h-9 xl:w-9"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Non-color-only legend + keyboard hint */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--sc5-border)] pt-2.5 text-[11px] text-[var(--sc5-text-muted)]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1 font-semibold text-[var(--sc5-text-secondary)]">
              <CheckSquare
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: "var(--sc5-kpi-amber-accent)" }}
                aria-hidden="true"
              />
              <span>E = Entregas (Atividades)</span>
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-[var(--sc5-text-secondary)]">
              <FileCheck2
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: "var(--sc5-kpi-violet-accent)" }}
                aria-hidden="true"
              />
              <span>A = Avaliações</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--sc5-text-secondary)]">
              <span
                aria-hidden="true"
                className="inline-block h-3 w-3 shrink-0 rounded border border-dashed border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-subtle)]"
              />
              <span>Borda tracejada = outro mês</span>
            </span>
          </div>
          <span>
            Teclado na grade: Setas, Home/End (semana), PageUp/PageDown (mês)
          </span>
        </div>
      </section>

      {/* Main split: APG Month Grid + Readable Selected-Day Agenda */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.35fr)_390px]">
        {/* Month Grid (WAI-ARIA APG grid pattern with roving tabIndex) */}
        <section
          aria-label={`Grade mensal de ${model.monthLabel}`}
          className="sc5-panel min-w-0 rounded-2xl p-3 sm:p-4"
        >
          <div
            ref={gridRef}
            role="grid"
            aria-label={`Calendário mensal de ${model.monthLabel}`}
            data-sc5-month-grid={`${model.year}-${String(model.month).padStart(2, "0")}`}
            className="w-full min-w-0"
          >
            {/* Weekday headers (Mon–Sun) */}
            <div role="row" className="mb-1.5 grid grid-cols-7 gap-1 sm:gap-1.5">
              {CALENDAR_WEEKDAY_HEADERS_PT_BR.map((shortLabel, idx) => (
                <div
                  key={shortLabel}
                  role="columnheader"
                  aria-label={WEEKDAY_FULL_NAMES_PT_BR[idx] ?? shortLabel}
                  className="py-1 text-center text-[11px] font-semibold tracking-[0.04em] uppercase text-[var(--sc5-text-muted)]"
                >
                  {shortLabel}
                </div>
              ))}
            </div>

            {/* Week rows */}
            <div className="space-y-1 sm:space-y-1.5">
              {model.weeks.map((week, weekIdx) => (
                <div
                  key={week[0]?.date ?? weekIdx}
                  role="row"
                  className="grid grid-cols-7 gap-1 sm:gap-1.5"
                >
                  {week.map((cell) => {
                    const isSelected = selectedCell?.date === cell.date;
                    const isRovingActive = activeRovingDate === cell.date;
                    const assignCount = cell.assignments.length;
                    const assessCount = cell.assessments.length;
                    const hasOverdue = cell.assignments.some(
                      (item) => item.isOverdue,
                    );

                    return (
                      <div
                        key={cell.date}
                        role="gridcell"
                        aria-selected={isSelected}
                        data-sc5-month-cell={cell.date}
                        data-sc5-month-in-current={
                          cell.isCurrentMonth ? "true" : "false"
                        }
                        className="grid min-w-0"
                      >
                        <button
                          type="button"
                          tabIndex={isRovingActive ? 0 : -1}
                          aria-label={formatCalendarDayAriaLabelPtBR(cell)}
                          aria-current={cell.isToday ? "date" : undefined}
                          data-sc5-month-day-btn={cell.date}
                          onClick={() => handleSelectDay(cell.date)}
                          onKeyDown={(event) =>
                            handleDayKeyDown(event, cell.date)
                          }
                          className={`sc5-focus-ring col-start-1 row-start-1 flex min-h-14 w-full min-w-0 flex-col items-start justify-start rounded-xl border p-1.5 text-left transition-colors sm:min-h-20 sm:p-2 ${
                            isSelected
                              ? "border-[var(--sc5-accent)] bg-[var(--sc5-day-active-bg)] ring-1 ring-[var(--sc5-accent)]"
                              : cell.isToday
                                ? "border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)]"
                                : cell.isCurrentMonth
                                  ? "border-[var(--sc5-border)] bg-[var(--sc5-surface-raised)] hover:bg-[var(--sc5-surface-subtle)]"
                                  : "border-dashed border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-subtle)] hover:bg-[var(--sc5-surface-hover)]"
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-0.5">
                            <span
                              className={`text-xs tabular-nums leading-none sm:text-sm ${
                                isSelected || cell.isToday
                                  ? "font-bold text-[var(--sc5-accent-soft-ink)]"
                                  : cell.isCurrentMonth
                                    ? "font-bold text-[var(--sc5-text)]"
                                    : "font-medium italic text-[var(--sc5-text-secondary)]"
                              }`}
                            >
                              {cell.dayOfMonth}
                            </span>
                          </div>
                        </button>

                        {/* Decorative "Hoje" badge kept outside the button so visible button text is strictly the day number on desktop and mobile (WCAG 2.5.3); semantic "Hoje" remains in aria-label and aria-current="date" */}
                        {cell.isToday ? (
                          <span
                            aria-hidden="true"
                            data-sc5-month-today-badge={cell.date}
                            className="pointer-events-none col-start-1 row-start-1 m-1.5 hidden self-start justify-self-end rounded-full bg-[var(--sc5-accent)] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[var(--sc5-accent-ink)] sm:m-2 sm:inline"
                          >
                            Hoje
                          </span>
                        ) : null}

                        {/* Decorative abbreviated indicators kept outside the button so visible button text matches aria-label verbatim (WCAG 2.5.3); full counts & types are announced via aria-label */}
                        {assignCount > 0 || assessCount > 0 ? (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none col-start-1 row-start-1 mt-6 flex w-full flex-wrap content-end items-end gap-0.5 self-end px-1.5 pb-1.5 pt-0 sm:mt-8 sm:gap-1 sm:px-2 sm:pb-2 sm:pt-0"
                          >
                            {assignCount > 0 ? (
                              <span
                                data-sc5-month-cell-assignments={cell.date}
                                className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[9px] font-bold tabular-nums leading-none sm:text-[10px] ${
                                  hasOverdue
                                    ? "border border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] text-[var(--sc5-conflict-heading)]"
                                    : "border border-[var(--sc5-kpi-amber-border)] bg-[var(--sc5-kpi-amber-bg)] text-[var(--sc5-text)]"
                                }`}
                              >
                                <span>E{assignCount}</span>
                              </span>
                            ) : null}
                            {assessCount > 0 ? (
                              <span
                                data-sc5-month-cell-assessments={cell.date}
                                className="inline-flex items-center gap-0.5 rounded border border-[var(--sc5-kpi-violet-border)] bg-[var(--sc5-kpi-violet-bg)] px-1 py-0.5 text-[9px] font-bold tabular-nums leading-none text-[var(--sc5-text)] sm:text-[10px]"
                              >
                                <span>A{assessCount}</span>
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {!model.hasAnyAcademicEvents ? (
            <div
              data-sc5-month-global-empty
              className="mt-3.5 flex flex-col gap-2 rounded-xl border border-dashed border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-subtle)] p-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <p className="text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
                Nenhuma entrega ou avaliação registrada neste banco isolado.
                Cadastre em Atividades/Avaliações ou carregue o cenário fictício
                opcional.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={onLoadFixture}
                className="sc5-focus-ring sc5-press inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-hover)] disabled:opacity-50 xl:min-h-9"
              >
                <Database className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{copy.controls.loadFixture}</span>
              </button>
            </div>
          ) : null}
        </section>

        {/* Selected-day agenda & readable details */}
        <aside
          aria-label="Agenda e detalhes do dia selecionado"
          data-sc5-calendar-day-panel
          className="sc5-panel flex min-w-0 flex-col gap-4 rounded-2xl p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--sc5-border)] pb-3">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
                DETALHES DO DIA
              </p>
              <h3
                data-sc5-calendar-selected-date
                className="mt-0.5 text-lg font-semibold tabular-nums tracking-tight text-[var(--sc5-text)]"
              >
                {selectedCell ? formatLocalDatePtBR(selectedCell.date) : "—"}
              </h3>
              <p className="mt-0.5 text-xs text-[var(--sc5-text-muted)]">
                {selectedDayTotal === 0
                  ? "Nenhum registro nesta data"
                  : `${selectedDayTotal} ${selectedDayTotal === 1 ? "registro" : "registros"} (${selectedDayAssignments.length} ${selectedDayAssignments.length === 1 ? "entrega" : "entregas"}, ${selectedDayAssessments.length} ${selectedDayAssessments.length === 1 ? "avaliação" : "avaliações"})`}
              </p>
            </div>

            {selectedCell ? (
              <button
                type="button"
                data-sc5-calendar-jump-plan
                onClick={() => onJumpToScheduleDate(selectedCell.date)}
                className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] xl:min-h-9"
              >
                <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Ver em Planejar</span>
              </button>
            ) : null}
          </div>

          {selectedDayTotal === 0 ? (
            <div
              data-sc5-calendar-day-empty
              className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-4 text-center"
            >
              <CalendarDays
                className="mx-auto h-5 w-5 text-[var(--sc5-text-muted)]"
                aria-hidden="true"
              />
              <p className="mt-2 text-sm font-semibold text-[var(--sc5-text)]">
                Sem entregas ou avaliações neste dia
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
                Selecione outra data com indicadores E/A ou registre novos itens
                nas seções Atividades e Avaliações.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Day Assignments */}
              {selectedDayAssignments.length > 0 ? (
                <div className="space-y-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
                    <CheckSquare
                      className="h-3.5 w-3.5 shrink-0"
                      style={{ color: "var(--sc5-kpi-amber-accent)" }}
                      aria-hidden="true"
                    />
                    <span>Entregas ({selectedDayAssignments.length})</span>
                  </p>
                  <ul
                    data-sc5-calendar-day-assignments
                    className="space-y-2.5"
                  >
                    {selectedDayAssignments.map((item) => (
                      <li
                        key={item.id}
                        data-sc5-calendar-assignment-id={item.id}
                        className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-1.5">
                          <p className="min-w-0 flex-1 break-words text-sm font-semibold text-[var(--sc5-text)]">
                            {item.title}
                          </p>
                          {item.status === "completed" ? (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--sc5-resolved-border)] bg-[var(--sc5-resolved-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--sc5-resolved-heading)]">
                              <CheckCircle2
                                className="h-3 w-3 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Concluída</span>
                            </span>
                          ) : item.isOverdue ? (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--sc5-conflict-heading)]">
                              <AlertTriangle
                                className="h-3 w-3 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Atrasada</span>
                            </span>
                          ) : (
                            <span className="inline-flex shrink-0 items-center rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--sc5-text-secondary)]">
                              Pendente
                            </span>
                          )}
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--sc5-text-muted)]">
                          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--sc5-text-secondary)]">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: item.subjectColor }}
                              aria-hidden="true"
                            />
                            <span className="break-words">
                              {item.subjectName}
                            </span>
                          </span>
                          {item.isSubjectArchived ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface)] px-1.5 py-0.5 text-[10px] font-semibold">
                              <Archive
                                className="h-2.5 w-2.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Arquivada</span>
                            </span>
                          ) : null}
                          <span aria-hidden="true">·</span>
                          <span>
                            Prioridade {formatPriorityLabelPtBR(item.priority)}
                          </span>
                        </div>

                        {item.description ? (
                          <p className="mt-2 break-words text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
                            {item.description}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {/* Day Assessments */}
              {selectedDayAssessments.length > 0 ? (
                <div className="space-y-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
                    <FileCheck2
                      className="h-3.5 w-3.5 shrink-0"
                      style={{ color: "var(--sc5-kpi-violet-accent)" }}
                      aria-hidden="true"
                    />
                    <span>Avaliações ({selectedDayAssessments.length})</span>
                  </p>
                  <ul
                    data-sc5-calendar-day-assessments
                    className="space-y-2.5"
                  >
                    {selectedDayAssessments.map((item) => (
                      <li
                        key={item.id}
                        data-sc5-calendar-assessment-id={item.id}
                        className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-1.5">
                          <p className="min-w-0 flex-1 break-words text-sm font-semibold text-[var(--sc5-text)]">
                            {item.title}
                          </p>
                          {item.grade !== null ? (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--sc5-resolved-border)] bg-[var(--sc5-resolved-surface)] px-2 py-0.5 text-[10px] font-semibold tabular-nums text-[var(--sc5-resolved-heading)]">
                              <span>Nota {formatGradePtBR(item.grade)}</span>
                            </span>
                          ) : (
                            <span className="inline-flex shrink-0 items-center rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--sc5-text-secondary)]">
                              Sem nota (—)
                            </span>
                          )}
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--sc5-text-muted)]">
                          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--sc5-text-secondary)]">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: item.subjectColor }}
                              aria-hidden="true"
                            />
                            <span className="break-words">
                              {item.subjectName}
                            </span>
                          </span>
                          {item.isSubjectArchived ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface)] px-1.5 py-0.5 text-[10px] font-semibold">
                              <Archive
                                className="h-2.5 w-2.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Arquivada</span>
                            </span>
                          ) : null}
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            Peso {formatWeightPtBR(item.weight)}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          )}

          {/* 5.0 navigation shortcuts */}
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--sc5-border)] pt-3">
            <button
              type="button"
              data-sc5-calendar-open-assignments
              onClick={() => onOpenSection("assignments")}
              className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)] xl:min-h-9"
            >
              <CheckSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Abrir Atividades</span>
            </button>
            <button
              type="button"
              data-sc5-calendar-open-assessments
              onClick={() => onOpenSection("assessments")}
              className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)] xl:min-h-9"
            >
              <FileCheck2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Abrir Avaliações</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
