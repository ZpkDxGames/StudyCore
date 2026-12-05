"use client";

import * as Dialog from "@radix-ui/react-dialog";
import {
  Archive,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Database,
  History,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useRef, useState, type FormEvent } from "react";
import {
  calculateDailyStudyBreakdown,
  calculateStudyDistributionBySubject,
  calculateWeeklyStudyMinutes,
  formatLocalDatePtBR,
  formatStudyDurationPtBR,
  formatSubjectOptionLabel,
  getActiveSubjects,
  getWeekBounds,
  isDateWithinRange,
} from "@/lib/domain";
import type {
  CreateStudySessionInput,
  StudySession,
  Subject,
  UpdateStudySessionInput,
} from "@/types";
import {
  filterAndSortStudySessions,
  validatePreviewStudySessionInput,
  type PreviewStudySessionFormErrors,
  type StudyPeriodFilterMode,
} from "../engine/academic-tools";
import type { SchedulerCopy } from "../i18n/pt-BR";
import type { CivilDate, SchedulerTheme } from "../types";
import {
  DailyWorkConfirmDialog,
  isVisibleFocusableElement,
  resolveFirstVisibleFocusable,
} from "./DailyWorkConfirmDialog";

export interface StudyLogViewProps {
  readonly copy: SchedulerCopy;
  readonly theme: SchedulerTheme;
  readonly fixtureLoaded: boolean;
  readonly subjects: readonly Subject[];
  readonly studySessions: readonly StudySession[];
  readonly selectedDate: CivilDate;
  readonly onLoadFixture: () => void;
  readonly onNavigateWeek: (deltaWeeks: -1 | 1) => void;
  readonly onJumpToToday: () => void;
  readonly onAddStudySession: (
    id: string,
    input: CreateStudySessionInput,
  ) => void;
  readonly onUpdateStudySession: (
    id: string,
    input: UpdateStudySessionInput,
  ) => void;
  readonly onDeleteStudySession: (id: string) => void;
}

const DURATION_PRESETS = [30, 45, 60, 90] as const;

function generateClientId(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function StudyLogView({
  copy,
  theme,
  fixtureLoaded,
  subjects,
  studySessions,
  selectedDate,
  onLoadFixture,
  onNavigateWeek,
  onJumpToToday,
  onAddStudySession,
  onUpdateStudySession,
  onDeleteStudySession,
}: StudyLogViewProps) {
  const activeSubjects = useMemo(() => getActiveSubjects(subjects), [subjects]);
  const subjectById = useMemo(
    () => new Map(subjects.map((subject) => [subject.id, subject])),
    [subjects],
  );

  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [periodFilter, setPeriodFilter] =
    useState<StudyPeriodFilterMode>("selected_week");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<StudySession | null>(
    null,
  );
  const [subjectId, setSubjectId] = useState("");
  const [date, setDate] = useState<CivilDate>(selectedDate);
  const [durationText, setDurationText] = useState("60");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<PreviewStudySessionFormErrors>({});

  const [deleteTarget, setDeleteTarget] = useState<StudySession | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const addButtonRef = useRef<HTMLButtonElement | null>(null);
  const modalTriggerRef = useRef<HTMLButtonElement | null>(null);
  const deleteTriggerRef = useRef<HTMLButtonElement | null>(null);
  const deleteNeighborIdsRef = useRef<{
    nextId: string | null;
    prevId: string | null;
  }>({ nextId: null, prevId: null });

  const weekBounds = useMemo(() => getWeekBounds(selectedDate), [selectedDate]);

  const weeklyMinutes = useMemo(
    () => calculateWeeklyStudyMinutes(studySessions, selectedDate),
    [studySessions, selectedDate],
  );
  const weeklySessionsCount = useMemo(
    () =>
      studySessions.filter((session) =>
        isDateWithinRange(session.date, weekBounds.start, weekBounds.end),
      ).length,
    [studySessions, weekBounds],
  );
  const totalAllTimeMinutes = useMemo(
    () =>
      studySessions.reduce((sum, session) => sum + session.durationMinutes, 0),
    [studySessions],
  );
  const weeklyDailyBreakdown = useMemo(
    () => calculateDailyStudyBreakdown(studySessions, selectedDate),
    [studySessions, selectedDate],
  );
  const maxDailyMinutes = useMemo(
    () => Math.max(...weeklyDailyBreakdown.map((day) => day.totalMinutes), 0),
    [weeklyDailyBreakdown],
  );
  const weeklyDistribution = useMemo(
    () =>
      calculateStudyDistributionBySubject(subjects, studySessions, {
        start: weekBounds.start,
        end: weekBounds.end,
      }),
    [subjects, studySessions, weekBounds],
  );

  const filteredSessions = useMemo(
    () =>
      filterAndSortStudySessions(studySessions, {
        subjectId: subjectFilter,
        period: periodFilter,
        referenceDate: selectedDate,
      }),
    [studySessions, subjectFilter, periodFilter, selectedDate],
  );

  const selectableSubjectsForForm = useMemo(() => {
    if (!editingSession) {
      return activeSubjects;
    }
    const existingSubject = subjectById.get(editingSession.subjectId);
    if (existingSubject && existingSubject.status === "archived") {
      return [existingSubject, ...activeSubjects];
    }
    return activeSubjects;
  }, [editingSession, subjectById, activeSubjects]);

  const openCreateModal = (triggerEl: HTMLButtonElement | null) => {
    modalTriggerRef.current = triggerEl;
    setEditingSession(null);
    const defaultSubject =
      subjectFilter !== "all" &&
      subjectById.get(subjectFilter)?.status === "active"
        ? subjectFilter
        : (activeSubjects[0]?.id ?? "");
    setSubjectId(defaultSubject);
    setDate(selectedDate);
    setDurationText("60");
    setNotes("");
    setErrors({});
    setModalOpen(true);
  };

  const openEditModal = (
    session: StudySession,
    triggerEl: HTMLButtonElement | null,
  ) => {
    modalTriggerRef.current = triggerEl;
    setEditingSession(session);
    setSubjectId(session.subjectId);
    setDate(session.date);
    setDurationText(String(session.durationMinutes));
    setNotes(session.notes ?? "");
    setErrors({});
    setModalOpen(true);
  };

  const requestDeleteSession = (
    session: StudySession,
    triggerEl: HTMLButtonElement | null,
  ) => {
    const index = filteredSessions.findIndex((row) => row.id === session.id);
    deleteTriggerRef.current = triggerEl;
    deleteNeighborIdsRef.current = {
      nextId: index >= 0 ? (filteredSessions[index + 1]?.id ?? null) : null,
      prevId: index > 0 ? (filteredSessions[index - 1]?.id ?? null) : null,
    };
    setDeleteTarget(session);
  };

  const findSessionRowFocusTarget = (id: string | null): HTMLElement | null => {
    if (!id || !containerRef.current) {
      return null;
    }
    const row = containerRef.current.querySelector<HTMLElement>(
      `[data-sc5-session-id="${id}"]`,
    );
    if (!row) {
      return null;
    }
    return resolveFirstVisibleFocusable([
      row.querySelector<HTMLElement>(`[data-sc5-delete-session="${id}"]`),
      row.querySelector<HTMLElement>("button"),
    ]);
  };

  const getDeleteReturnFocusTarget = (): HTMLElement | null => {
    if (isVisibleFocusableElement(deleteTriggerRef.current)) {
      return deleteTriggerRef.current;
    }
    const { nextId, prevId } = deleteNeighborIdsRef.current;
    return resolveFirstVisibleFocusable([
      findSessionRowFocusTarget(nextId),
      findSessionRowFocusTarget(prevId),
      addButtonRef.current,
      containerRef.current?.querySelector<HTMLElement>(
        "[data-sc5-study-period]",
      ),
    ]);
  };

  const getModalReturnFocusTarget = (): HTMLElement | null =>
    resolveFirstVisibleFocusable([
      modalTriggerRef.current,
      addButtonRef.current,
    ]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validatePreviewStudySessionInput(
      { subjectId, date, durationText, notes },
      subjects,
      editingSession?.subjectId ?? null,
    );
    if (!validation.ok) {
      setErrors(validation.errors);
      return;
    }

    if (editingSession) {
      onUpdateStudySession(editingSession.id, validation.data);
    } else {
      onAddStudySession(generateClientId("sess"), validation.data);
    }
    setModalOpen(false);
  };

  if (!fixtureLoaded) {
    return (
      <section
        aria-label="Registro de estudos da prévia"
        data-sc5-academic-study="unloaded"
        className="sc5-panel flex flex-1 flex-col items-start gap-4 rounded-2xl p-5 sm:p-6"
      >
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
            {copy.brand.previewBadge}
          </p>
          <h2 className="text-xl font-semibold tracking-tight text-[var(--sc5-text)]">
            Registro manual de sessões de estudo
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--sc5-text-secondary)]">
            Carregue o cenário fictício para registrar, editar e excluir sessões
            reais em minutos, separadas dos blocos planejados em Planejar, com
            limites semanais (segunda a domingo) e distribuição por disciplina.
          </p>
        </div>

        <button
          type="button"
          onClick={onLoadFixture}
          className="sc5-focus-ring sc5-press sc5-btn-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--sc5-accent)] px-5 py-2.5 text-sm font-semibold text-[var(--sc5-accent-ink)] hover:bg-[var(--sc5-accent-hover)]"
        >
          <Database className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{copy.controls.loadFixture}</span>
        </button>
      </section>
    );
  }

  return (
    <div
      ref={containerRef}
      data-sc5-academic-study="loaded"
      className="flex min-w-0 flex-1 flex-col gap-4"
    >
      {/* Top bar: week selector + primary Register CTA + summary KPIs */}
      <section
        aria-label="Resumo semanal e ações de estudo"
        className="sc5-panel flex flex-col gap-3 rounded-2xl p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight text-[var(--sc5-text)]">
              Sessões concluídas ({formatLocalDatePtBR(weekBounds.start)}–
              {formatLocalDatePtBR(weekBounds.end)})
            </h2>
            <p className="mt-0.5 text-xs font-medium text-[var(--sc5-text-muted)]">
              Separado dos blocos planejados em Planejar: apenas sessões
              registradas manualmente entram no tempo estudado.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Navegar semanas no registro de estudos"
              className="sc5-control-group inline-flex items-center rounded-full p-1"
            >
              <button
                type="button"
                aria-label={copy.controls.prevWeek}
                onClick={() => onNavigateWeek(-1)}
                className="sc5-focus-ring sc5-press inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)] xl:h-9 xl:w-9"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onJumpToToday}
                className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center justify-center rounded-full px-3 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] xl:min-h-9"
              >
                {copy.controls.today}
              </button>
              <button
                type="button"
                aria-label={copy.controls.nextWeek}
                onClick={() => onNavigateWeek(1)}
                className="sc5-focus-ring sc5-press inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)] xl:h-9 xl:w-9"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <button
              ref={addButtonRef}
              type="button"
              data-sc5-add-session
              disabled={activeSubjects.length === 0}
              onClick={(event) => openCreateModal(event.currentTarget)}
              className="sc5-focus-ring sc5-press sc5-btn-primary inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-xs font-semibold text-[var(--sc5-accent-ink)] hover:bg-[var(--sc5-accent-hover)] disabled:opacity-50 sm:text-sm"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Registrar estudo</span>
            </button>
          </div>
        </div>

        <dl className="grid grid-cols-1 gap-2.5 border-t border-[var(--sc5-border)] pt-3 sm:grid-cols-3">
          <div
            className="sc5-kpi-card rounded-xl border px-3.5 py-2.5"
            style={{
              backgroundColor: "var(--sc5-kpi-sky-bg)",
              borderColor: "var(--sc5-kpi-sky-border)",
            }}
          >
            <dt className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--sc5-text-secondary)]">
              <Clock
                className="h-3.5 w-3.5"
                style={{ color: "var(--sc5-kpi-sky-accent)" }}
                aria-hidden="true"
              />
              <span>Total na semana (Seg–Dom)</span>
            </dt>
            <dd
              data-sc5-study-weekly-total
              className="mt-1 text-lg font-bold tabular-nums text-[var(--sc5-text)]"
            >
              {formatStudyDurationPtBR(weeklyMinutes)}{" "}
              <span className="text-xs font-medium text-[var(--sc5-text-muted)]">
                ({weeklyMinutes} min)
              </span>
            </dd>
          </div>

          <div
            className="sc5-kpi-card rounded-xl border px-3.5 py-2.5"
            style={{
              backgroundColor: "var(--sc5-kpi-sage-bg)",
              borderColor: "var(--sc5-kpi-sage-border)",
            }}
          >
            <dt className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--sc5-text-secondary)]">
              <CalendarDays
                className="h-3.5 w-3.5"
                style={{ color: "var(--sc5-kpi-sage-accent)" }}
                aria-hidden="true"
              />
              <span>Sessões na semana</span>
            </dt>
            <dd className="mt-1 text-lg font-bold tabular-nums text-[var(--sc5-text)]">
              {weeklySessionsCount}
            </dd>
          </div>

          <div
            className="sc5-kpi-card rounded-xl border px-3.5 py-2.5"
            style={{
              backgroundColor: "var(--sc5-kpi-indigo-bg)",
              borderColor: "var(--sc5-kpi-indigo-border)",
            }}
          >
            <dt className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--sc5-text-secondary)]">
              <History
                className="h-3.5 w-3.5"
                style={{ color: "var(--sc5-kpi-indigo-accent)" }}
                aria-hidden="true"
              />
              <span>Total acumulado</span>
            </dt>
            <dd
              data-sc5-study-alltime-total
              className="mt-1 text-lg font-bold tabular-nums text-[var(--sc5-text)]"
            >
              {formatStudyDurationPtBR(totalAllTimeMinutes)}{" "}
              <span className="text-xs font-medium text-[var(--sc5-text-muted)]">
                ({studySessions.length} sessão(ões))
              </span>
            </dd>
          </div>
        </dl>
      </section>

      {/* Desktop split: Left = Session log + filters; Right = Weekly daily breakdown + subject distribution */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.35fr)_340px]">
        <section
          aria-label="Histórico de sessões de estudo"
          className="sc5-panel flex flex-col gap-3 rounded-2xl p-4 sm:p-5"
        >
          <div className="flex flex-col gap-2.5 border-b border-[var(--sc5-border)] pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="group"
              aria-label="Filtrar período do histórico"
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                data-sc5-study-period="selected_week"
                aria-pressed={periodFilter === "selected_week"}
                onClick={() => setPeriodFilter("selected_week")}
                className={`sc5-focus-ring sc5-press inline-flex min-h-11 items-center rounded-full border px-3 py-1.5 text-xs font-semibold xl:min-h-9 ${
                  periodFilter === "selected_week"
                    ? "sc5-raised-pill border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)]"
                    : "border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)]"
                }`}
              >
                Semana selecionada
              </button>
              <button
                type="button"
                data-sc5-study-period="all_time"
                aria-pressed={periodFilter === "all_time"}
                onClick={() => setPeriodFilter("all_time")}
                className={`sc5-focus-ring sc5-press inline-flex min-h-11 items-center rounded-full border px-3 py-1.5 text-xs font-semibold xl:min-h-9 ${
                  periodFilter === "all_time"
                    ? "sc5-raised-pill border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)]"
                    : "border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)]"
                }`}
              >
                Todo o histórico
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="sc5-study-subject-filter"
                className="shrink-0 text-xs font-semibold text-[var(--sc5-text-muted)]"
              >
                Disciplina
              </label>
              <select
                id="sc5-study-subject-filter"
                value={subjectFilter}
                onChange={(event) => setSubjectFilter(event.target.value)}
                className="sc5-focus-ring min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-1.5 text-xs font-medium text-[var(--sc5-text)] sm:w-52 xl:min-h-9"
              >
                <option value="all">Todas as disciplinas</option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {formatSubjectOptionLabel(subject)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredSessions.length === 0 ? (
            <div
              data-sc5-study-empty
              className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-6 text-center"
            >
              <p className="text-sm font-semibold text-[var(--sc5-text)]">
                Nenhuma sessão registrada neste recorte
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
                {periodFilter === "selected_week"
                  ? "Use Registrar estudo para lançar minutos reais nesta semana ou alterne para Todo o histórico."
                  : "Registre sua primeira sessão concluída para acompanhar o ritmo semanal."}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--sc5-grid-line)]">
              {filteredSessions.map((session) => {
                const subject = subjectById.get(session.subjectId);
                const isArchived = subject?.status === "archived";
                return (
                  <li
                    key={session.id}
                    data-sc5-session-id={session.id}
                    className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: subject?.color ?? "#4F46E5" }}
                          aria-hidden="true"
                        />
                        <span className="break-words text-sm font-semibold text-[var(--sc5-text)]">
                          {subject?.name ?? "Disciplina"}
                        </span>
                        {isArchived ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--sc5-text-secondary)]">
                            <Archive
                              className="h-2.5 w-2.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Arquivada</span>
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums text-[var(--sc5-text-muted)]">
                        <span className="font-semibold text-[var(--sc5-text-secondary)]">
                          {formatStudyDurationPtBR(session.durationMinutes)} (
                          {session.durationMinutes} min)
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatLocalDatePtBR(session.date)}</span>
                      </p>
                      {session.notes ? (
                        <p className="mt-1 break-words text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
                          {session.notes}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                      <button
                        type="button"
                        data-sc5-edit-session={session.id}
                        onClick={(event) =>
                          openEditModal(session, event.currentTarget)
                        }
                        className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)] xl:min-h-9"
                      >
                        <Pencil
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        data-sc5-delete-session={session.id}
                        onClick={(event) =>
                          requestDeleteSession(session, event.currentTarget)
                        }
                        className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1 rounded-full border border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--sc5-conflict-heading)] hover:brightness-95 xl:min-h-9"
                      >
                        <Trash2
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Excluir</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Right rail: Selected-week Mon-Sun breakdown + subject distribution */}
        <aside
          aria-label="Distribuição semanal de estudos"
          data-sc5-study-summary-panel
          className="sc5-panel flex flex-col gap-5 rounded-2xl p-5"
        >
          <div>
            <h3 className="text-xs font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
              Minutos na semana (Seg–Dom)
            </h3>
            <ul className="mt-3 space-y-2">
              {weeklyDailyBreakdown.map((day) => {
                const widthPct =
                  maxDailyMinutes > 0
                    ? Math.round((day.totalMinutes / maxDailyMinutes) * 100)
                    : 0;
                return (
                  <li
                    key={day.date}
                    data-sc5-study-day={day.date}
                    className="grid grid-cols-[44px_minmax(0,1fr)_54px] items-center gap-2 text-xs"
                  >
                    <span className="font-semibold text-[var(--sc5-text-secondary)]">
                      {day.weekdayShortLabel}
                    </span>
                    <div
                      className="h-2.5 overflow-hidden rounded-full bg-[var(--sc5-surface-subtle)]"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full rounded-full bg-[var(--sc5-accent)]"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <span className="text-right font-semibold tabular-nums text-[var(--sc5-text)]">
                      {day.totalMinutes} min
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="border-t border-[var(--sc5-border)] pt-4">
            <h3 className="text-xs font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
              Distribuição na semana por disciplina
            </h3>
            {weeklyDistribution.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--sc5-text-secondary)]">
                Sem minutos registrados nesta semana.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {weeklyDistribution.map((entry) => (
                  <li
                    key={entry.subjectId}
                    data-sc5-study-dist-subject={entry.subjectId}
                    className="space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate font-semibold text-[var(--sc5-text)]">
                        {entry.subjectName}
                        {entry.isArchived ? " (Arquivada)" : ""}
                      </span>
                      <span className="shrink-0 tabular-nums text-[var(--sc5-text-secondary)]">
                        {formatStudyDurationPtBR(entry.totalMinutes)} ·{" "}
                        {Math.round(entry.percentage)}%
                      </span>
                    </div>
                    <div
                      className="h-2 overflow-hidden rounded-full bg-[var(--sc5-surface-subtle)]"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(4, Math.round(entry.percentage))}%`,
                          backgroundColor: entry.color,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>

      {/* Create / Edit Study Session Dialog */}
      <Dialog.Root open={modalOpen} onOpenChange={setModalOpen}>
        <Dialog.Portal>
          <div className="sc5-root" data-sc5-theme={theme}>
            <Dialog.Overlay className="sc5-sheet-overlay fixed inset-0 z-50 bg-slate-950/60" />
            <Dialog.Content
              onCloseAutoFocus={(event) => {
                const target = getModalReturnFocusTarget();
                if (target) {
                  event.preventDefault();
                  target.focus({ preventScroll: true });
                }
              }}
              className="sc5-panel fixed top-1/2 left-1/2 z-50 max-h-[88dvh] w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl p-5 text-[var(--sc5-text)] focus:outline-none"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Dialog.Title className="text-lg font-semibold tracking-tight text-[var(--sc5-text)]">
                    {editingSession
                      ? "Editar sessão de estudo"
                      : "Registrar sessão de estudo"}
                  </Dialog.Title>
                  <Dialog.Description className="mt-1 text-xs text-[var(--sc5-text-secondary)]">
                    Informe disciplina ativa, data e duração inteira positiva em
                    minutos (1 a 1440).
                  </Dialog.Description>
                </div>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label="Fechar formulário de estudo"
                    className="sc5-focus-ring sc5-press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </Dialog.Close>
              </div>

              <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="sc5-study-subject"
                    className="block text-xs font-semibold text-[var(--sc5-text)]"
                  >
                    Disciplina *
                  </label>
                  <select
                    id="sc5-study-subject"
                    value={subjectId}
                    onChange={(event) => setSubjectId(event.target.value)}
                    aria-invalid={Boolean(errors.subjectId)}
                    aria-describedby={
                      errors.subjectId ? "sc5-study-subject-error" : undefined
                    }
                    className="sc5-focus-ring mt-1 min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm text-[var(--sc5-text)]"
                  >
                    <option value="">Selecione uma disciplina</option>
                    {selectableSubjectsForForm.map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {formatSubjectOptionLabel(subject)}
                      </option>
                    ))}
                  </select>
                  {errors.subjectId ? (
                    <p
                      id="sc5-study-subject-error"
                      role="alert"
                      className="mt-1 text-xs font-medium text-[var(--sc5-conflict-heading)]"
                    >
                      {errors.subjectId}
                    </p>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="sc5-study-date"
                      className="block text-xs font-semibold text-[var(--sc5-text)]"
                    >
                      Data (AAAA-MM-DD) *
                    </label>
                    <input
                      id="sc5-study-date"
                      type="date"
                      value={date}
                      onChange={(event) => setDate(event.target.value)}
                      aria-invalid={Boolean(errors.date)}
                      aria-describedby={
                        errors.date ? "sc5-study-date-error" : undefined
                      }
                      className="sc5-focus-ring mt-1 min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm tabular-nums text-[var(--sc5-text)]"
                    />
                    {errors.date ? (
                      <p
                        id="sc5-study-date-error"
                        role="alert"
                        className="mt-1 text-xs font-medium text-[var(--sc5-conflict-heading)]"
                      >
                        {errors.date}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="sc5-study-duration"
                      className="block text-xs font-semibold text-[var(--sc5-text)]"
                    >
                      Duração (minutos) *
                    </label>
                    <input
                      id="sc5-study-duration"
                      type="text"
                      inputMode="numeric"
                      value={durationText}
                      onChange={(event) => setDurationText(event.target.value)}
                      placeholder="Ex.: 60"
                      aria-invalid={Boolean(errors.durationMinutes)}
                      aria-describedby={
                        errors.durationMinutes
                          ? "sc5-study-duration-error"
                          : undefined
                      }
                      className="sc5-focus-ring mt-1 min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm tabular-nums text-[var(--sc5-text)]"
                    />
                    {errors.durationMinutes ? (
                      <p
                        id="sc5-study-duration-error"
                        role="alert"
                        className="mt-1 text-xs font-medium text-[var(--sc5-conflict-heading)]"
                      >
                        {errors.durationMinutes}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div
                  role="group"
                  aria-label="Atalhos de duração em minutos"
                  className="flex flex-wrap items-center gap-1.5"
                >
                  {DURATION_PRESETS.map((minutes) => (
                    <button
                      key={minutes}
                      type="button"
                      onClick={() => setDurationText(String(minutes))}
                      className="sc5-focus-ring sc5-press inline-flex min-h-9 items-center rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3 text-xs font-semibold tabular-nums text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)] hover:text-[var(--sc5-text)]"
                    >
                      {minutes} min
                    </button>
                  ))}
                </div>

                <div>
                  <label
                    htmlFor="sc5-study-notes"
                    className="block text-xs font-semibold text-[var(--sc5-text)]"
                  >
                    Anotações (opcional)
                  </label>
                  <textarea
                    id="sc5-study-notes"
                    rows={3}
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Tópicos estudados ou exercícios resolvidos"
                    aria-invalid={Boolean(errors.notes)}
                    aria-describedby={
                      errors.notes ? "sc5-study-notes-error" : undefined
                    }
                    className="sc5-focus-ring mt-1 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm text-[var(--sc5-text)]"
                  />
                  {errors.notes ? (
                    <p
                      id="sc5-study-notes-error"
                      role="alert"
                      className="mt-1 text-xs font-medium text-[var(--sc5-conflict-heading)]"
                    >
                      {errors.notes}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-subtle)] px-4 py-2 text-sm font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-hover)]"
                    >
                      Cancelar
                    </button>
                  </Dialog.Close>
                  <button
                    type="submit"
                    className="sc5-focus-ring sc5-press sc5-btn-primary inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--sc5-accent)] px-5 py-2 text-sm font-semibold text-[var(--sc5-accent-ink)] hover:bg-[var(--sc5-accent-hover)]"
                  >
                    {editingSession ? "Salvar alterações" : "Salvar sessão"}
                  </button>
                </div>
              </form>
            </Dialog.Content>
          </div>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Delete confirmation dialog */}
      <DailyWorkConfirmDialog
        open={deleteTarget !== null}
        theme={theme}
        title="Excluir sessão de estudo?"
        description={
          deleteTarget
            ? `A sessão de ${deleteTarget.durationMinutes} min em ${formatLocalDatePtBR(deleteTarget.date)} será removida do histórico e dos totais semanais desta prévia.`
            : ""
        }
        confirmLabel="Confirmar exclusão"
        getReturnFocusTarget={getDeleteReturnFocusTarget}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
          }
        }}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteStudySession(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
