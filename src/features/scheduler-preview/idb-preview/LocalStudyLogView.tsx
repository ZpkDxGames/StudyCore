"use client";

import * as Dialog from "@radix-ui/react-dialog";
import {
  AlertTriangle,
  Archive,
  BarChart3,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Database,
  History,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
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
  LocalDateString,
  StudySession,
  Subject,
  UpdateStudySessionInput,
} from "@/types";
import {
  DailyWorkConfirmDialog,
  isVisibleFocusableElement,
  resolveFirstVisibleFocusable,
} from "../components/DailyWorkConfirmDialog";
import {
  filterAndSortStudySessions,
  validatePreviewStudySessionInput,
  type PreviewStudySessionFormErrors,
  type StudyPeriodFilterMode,
} from "../engine/academic-tools";
import type { SchedulerCopy } from "../i18n/pt-BR";
import type { CivilDate, SchedulerTheme } from "../types";
import { createEmptyAcademicEnvelope } from "./controller";
import type { IdbCommitResult, IdbWorkspaceSnapshotRecord } from "./types";

export interface LocalStudyLogViewProps {
  readonly copy: SchedulerCopy;
  readonly theme: SchedulerTheme;
  readonly busy: boolean;
  readonly record: IdbWorkspaceSnapshotRecord | null;
  readonly selectedDate: CivilDate;
  readonly today: LocalDateString;
  readonly isFictionalClock: boolean;
  readonly onLoadFixture: () => void;
  readonly onOpenSubjects: () => void;
  readonly onOpenPerformance: () => void;
  readonly onNavigateWeek: (deltaWeeks: -1 | 1) => void;
  readonly onJumpToToday: () => void;
  readonly onCreateStudySession: (
    input: CreateStudySessionInput,
    expectedRevision: number,
  ) => Promise<IdbCommitResult>;
  readonly onUpdateStudySession: (
    sessionId: string,
    input: UpdateStudySessionInput,
    expectedRevision: number,
  ) => Promise<IdbCommitResult>;
  readonly onDeleteStudySession: (
    sessionId: string,
    expectedRevision: number,
  ) => Promise<IdbCommitResult>;
  readonly onRejectStaleDraft: (message: string) => Promise<void>;
}

const DURATION_PRESETS = [30, 45, 60, 90] as const;

/**
 * Persistent local-preview Estudos view backed by the single IndexedDB
 * snapshot and revision-checked atomic commits (zero optimistic success).
 * Strictly separates actual completed study sessions from planned schedule
 * blocks in Planejar: creating, editing, or deleting a session never touches
 * schedule.items or undo metadata.
 */
export function LocalStudyLogView({
  copy,
  theme,
  busy,
  record,
  selectedDate,
  today,
  isFictionalClock,
  onLoadFixture,
  onOpenSubjects,
  onOpenPerformance,
  onNavigateWeek,
  onJumpToToday,
  onCreateStudySession,
  onUpdateStudySession,
  onDeleteStudySession,
  onRejectStaleDraft,
}: LocalStudyLogViewProps) {
  const currentRevision = record?.revision ?? 0;
  const academic = useMemo(
    () => record?.academic ?? createEmptyAcademicEnvelope(),
    [record],
  );
  const subjects = academic.subjects;
  const studySessions = academic.studySessions;

  const activeSubjects = useMemo(
    () => getActiveSubjects([...subjects]),
    [subjects],
  );
  const subjectById = useMemo(
    () => new Map(subjects.map((subject) => [subject.id, subject])),
    [subjects],
  );

  // Filter dropdown includes active subjects plus archived subjects with historical sessions
  const filterSubjects = useMemo(() => {
    const referencedIds = new Set(studySessions.map((item) => item.subjectId));
    return subjects.filter(
      (subject) =>
        subject.status === "active" || referencedIds.has(subject.id),
    );
  }, [studySessions, subjects]);

  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [periodFilter, setPeriodFilter] =
    useState<StudyPeriodFilterMode>("selected_week");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<StudySession | null>(
    null,
  );
  const [formAnchorRevision, setFormAnchorRevision] = useState<number | null>(
    null,
  );
  const [staleSubmitRejected, setStaleSubmitRejected] = useState(false);
  const [subjectId, setSubjectId] = useState("");
  const [date, setDate] = useState<CivilDate>(selectedDate);
  const [durationText, setDurationText] = useState("60");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<PreviewStudySessionFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pendingModalFocusSeq, setPendingModalFocusSeq] = useState(0);

  const [deleteTarget, setDeleteTarget] = useState<{
    readonly session: StudySession;
    readonly expectedRevision: number;
  } | null>(null);
  const [pendingDeleteFocusSeq, setPendingDeleteFocusSeq] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const addButtonRef = useRef<HTMLButtonElement | null>(null);
  const clearFiltersButtonRef = useRef<HTMLButtonElement | null>(null);
  const deleteTriggerRef = useRef<HTMLButtonElement | null>(null);
  const deleteNeighborIdsRef = useRef<{
    nextId: string | null;
    prevId: string | null;
  }>({ nextId: null, prevId: null });
  const modalTriggerRef = useRef<HTMLButtonElement | null>(null);
  const modalAlertRef = useRef<HTMLDivElement | null>(null);
  const modalCloseButtonRef = useRef<HTMLButtonElement | null>(null);
  const staleRecoverButtonRef = useRef<HTMLButtonElement | null>(null);
  const formAnchorRevisionRef = useRef<number | null>(null);
  const submittingRef = useRef(false);
  const deleteSubmittingRef = useRef(false);
  const handledDeleteFocusSeqRef = useRef(0);
  const handledModalFocusSeqRef = useRef(0);

  const isDraftStale =
    modalOpen &&
    formAnchorRevision !== null &&
    (formAnchorRevision !== currentRevision || staleSubmitRejected);
  const editedSessionRemoved =
    isDraftStale &&
    editingSession !== null &&
    !studySessions.some((item) => item.id === editingSession.id);

  const staleDraftMessage = isDraftStale
    ? editedSessionRemoved
      ? `Este formulário foi aberto na revisão #${formAnchorRevision}, mas os dados avançaram para a revisão #${currentRevision} e esta sessão não existe mais. Feche para revisar o histórico atualizado.`
      : `Este formulário foi aberto na revisão #${formAnchorRevision}, mas os dados avançaram para a revisão #${currentRevision}. Feche e reabra os dados atuais antes de salvar para evitar sobrescrever alterações recentes.`
    : null;

  const activeModalAlert = staleDraftMessage ?? submitError;
  const isDeleteDialogStale =
    deleteTarget !== null && deleteTarget.expectedRevision !== currentRevision;

  const effectiveSubjectFilter = useMemo(() => {
    if (subjectFilter === "all") {
      return "all";
    }
    return filterSubjects.some((subject) => subject.id === subjectFilter)
      ? subjectFilter
      : "all";
  }, [filterSubjects, subjectFilter]);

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
        subjectId: effectiveSubjectFilter,
        period: periodFilter,
        referenceDate: selectedDate,
      }),
    [studySessions, effectiveSubjectFilter, periodFilter, selectedDate],
  );

  const filteredMinutesTotal = useMemo(
    () =>
      filteredSessions.reduce(
        (sum, session) => sum + session.durationMinutes,
        0,
      ),
    [filteredSessions],
  );

  // Active subjects only on create; on edit, keep current archived subject if historical
  const modalSubjectOptions: readonly Subject[] = useMemo(() => {
    if (!editingSession) {
      return activeSubjects;
    }
    const existingSubject = subjectById.get(editingSession.subjectId);
    if (
      existingSubject &&
      existingSubject.status === "archived" &&
      !activeSubjects.some((s) => s.id === existingSubject.id)
    ) {
      return [existingSubject, ...activeSubjects];
    }
    return activeSubjects;
  }, [activeSubjects, editingSession, subjectById]);

  const findSessionRowFocusTarget = useCallback(
    (id: string | null): HTMLElement | null => {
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
        row.querySelector<HTMLElement>(`[data-sc5-edit-session="${id}"]`),
        row.querySelector<HTMLElement>("button"),
      ]);
    },
    [],
  );

  const getDeleteReturnFocusTarget = useCallback((): HTMLElement | null => {
    if (isVisibleFocusableElement(deleteTriggerRef.current)) {
      return deleteTriggerRef.current;
    }
    const { nextId, prevId } = deleteNeighborIdsRef.current;
    return resolveFirstVisibleFocusable([
      findSessionRowFocusTarget(nextId),
      findSessionRowFocusTarget(prevId),
      clearFiltersButtonRef.current,
      addButtonRef.current,
      containerRef.current?.querySelector<HTMLElement>(
        "[data-sc5-study-period]",
      ),
    ]);
  }, [findSessionRowFocusTarget]);

  const getModalReturnFocusTarget = useCallback(
    (): HTMLElement | null =>
      resolveFirstVisibleFocusable([
        modalTriggerRef.current,
        clearFiltersButtonRef.current,
        addButtonRef.current,
        containerRef.current?.querySelector<HTMLElement>(
          "[data-sc5-study-period]",
        ),
      ]),
    [],
  );

  // Commit-synchronized focus return after delete dialog closes and busy clears.
  useEffect(() => {
    if (
      pendingDeleteFocusSeq === 0 ||
      pendingDeleteFocusSeq <= handledDeleteFocusSeqRef.current
    ) {
      return;
    }
    if (busy || deleteTarget !== null) {
      return;
    }
    const target = getDeleteReturnFocusTarget();
    if (target) {
      target.focus({ preventScroll: true });
    }
    handledDeleteFocusSeqRef.current = pendingDeleteFocusSeq;
  }, [busy, deleteTarget, getDeleteReturnFocusTarget, pendingDeleteFocusSeq]);

  // Commit-synchronized focus inside modal when a stale or rejected submit finishes.
  useEffect(() => {
    if (
      pendingModalFocusSeq === 0 ||
      pendingModalFocusSeq <= handledModalFocusSeqRef.current
    ) {
      return;
    }
    if (busy || !modalOpen) {
      return;
    }
    const target = resolveFirstVisibleFocusable([
      staleRecoverButtonRef.current,
      modalAlertRef.current,
      modalCloseButtonRef.current,
    ]);
    if (target) {
      target.focus({ preventScroll: true });
    }
    handledModalFocusSeqRef.current = pendingModalFocusSeq;
  }, [busy, modalOpen, pendingModalFocusSeq]);

  const closeModal = useCallback(() => {
    formAnchorRevisionRef.current = null;
    setFormAnchorRevision(null);
    setStaleSubmitRejected(false);
    setSubmitError(null);
    setErrors({});
    setModalOpen(false);
  }, []);

  const openCreateModal = (triggerEl: HTMLButtonElement | null) => {
    const anchorRevision = record?.revision ?? 0;
    modalTriggerRef.current = triggerEl;
    formAnchorRevisionRef.current = anchorRevision;
    setFormAnchorRevision(anchorRevision);
    setStaleSubmitRejected(false);
    setEditingSession(null);
    const defaultSubject =
      effectiveSubjectFilter !== "all" &&
      subjectById.get(effectiveSubjectFilter)?.status === "active"
        ? effectiveSubjectFilter
        : (activeSubjects[0]?.id ?? "");
    setSubjectId(defaultSubject);
    setDate(selectedDate);
    setDurationText("60");
    setNotes("");
    setErrors({});
    setSubmitError(null);
    setModalOpen(true);
  };

  const openEditModal = (
    session: StudySession,
    triggerEl: HTMLButtonElement | null,
  ) => {
    const anchorRevision = record?.revision ?? 0;
    modalTriggerRef.current = triggerEl;
    formAnchorRevisionRef.current = anchorRevision;
    setFormAnchorRevision(anchorRevision);
    setStaleSubmitRejected(false);
    setEditingSession(session);
    setSubjectId(session.subjectId);
    setDate(session.date);
    setDurationText(String(session.durationMinutes));
    setNotes(session.notes ?? "");
    setErrors({});
    setSubmitError(null);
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
    setDeleteTarget({
      session,
      expectedRevision: record?.revision ?? 0,
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || submittingRef.current) {
      return;
    }

    const anchoredRevision =
      formAnchorRevisionRef.current ?? formAnchorRevision ?? currentRevision;

    if (isDraftStale || anchoredRevision !== currentRevision) {
      const staleMsg =
        staleDraftMessage ??
        `Este formulário foi aberto na revisão #${anchoredRevision}, mas os dados avançaram para a revisão #${currentRevision}. Feche e reabra os dados atuais antes de salvar para evitar sobrescrever alterações recentes.`;
      setErrors({});
      setStaleSubmitRejected(true);
      setSubmitError(staleMsg);
      await onRejectStaleDraft(staleMsg);
      setPendingModalFocusSeq((seq) => seq + 1);
      return;
    }

    setSubmitError(null);

    const validated = validatePreviewStudySessionInput(
      {
        subjectId,
        date,
        durationText,
        notes,
      },
      subjects,
      editingSession?.subjectId ?? null,
    );

    if (!validated.ok) {
      setErrors(validated.errors);
      return;
    }

    setErrors({});
    submittingRef.current = true;
    try {
      if (editingSession) {
        const res = await onUpdateStudySession(
          editingSession.id,
          {
            subjectId: validated.data.subjectId,
            date: validated.data.date,
            durationMinutes: validated.data.durationMinutes,
            notes: validated.data.notes ?? "",
          },
          anchoredRevision,
        );
        if (!res.ok) {
          if (res.reason === "stale-revision") {
            setStaleSubmitRejected(true);
            const actual = res.actualRevision ?? currentRevision;
            setSubmitError(
              `Este formulário foi aberto na revisão #${anchoredRevision}, mas os dados avançaram para a revisão #${actual}. Feche e reabra os dados atuais antes de salvar para evitar sobrescrever alterações recentes.`,
            );
          } else {
            setSubmitError(
              res.errors[0] ??
                "Não foi possível atualizar a sessão de estudo no IndexedDB.",
            );
          }
          setPendingModalFocusSeq((seq) => seq + 1);
          return;
        }
        closeModal();
        return;
      }

      const res = await onCreateStudySession(validated.data, anchoredRevision);
      if (!res.ok) {
        if (res.reason === "stale-revision") {
          setStaleSubmitRejected(true);
          const actual = res.actualRevision ?? currentRevision;
          setSubmitError(
            `Este formulário foi aberto na revisão #${anchoredRevision}, mas os dados avançaram para a revisão #${actual}. Feche e reabra os dados atuais antes de salvar para evitar sobrescrever alterações recentes.`,
          );
        } else {
          setSubmitError(
            res.errors[0] ??
              "Não foi possível registrar a sessão de estudo no IndexedDB.",
          );
        }
        setPendingModalFocusSeq((seq) => seq + 1);
        return;
      }
      closeModal();
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <div
      ref={containerRef}
      data-sc5-idb-section="study"
      data-sc5-local-study={studySessions.length > 0 ? "loaded" : "empty"}
      className="flex min-w-0 flex-1 flex-col gap-4"
    >
      {/* KPI summary + week switcher + primary actions */}
      <section
        aria-label="Resumo e navegação semanal de estudos"
        className="sc5-panel flex flex-col gap-3 rounded-2xl p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight text-[var(--sc5-text)]">
              Sessões de estudo realizadas
            </h2>
            <p className="mt-0.5 text-xs font-medium text-[var(--sc5-text-muted)]">
              {isFictionalClock
                ? `Semana civil Seg–Dom (cenário fictício, hoje ${formatLocalDatePtBR(today)}): `
                : `Semana civil Seg–Dom (hoje ${formatLocalDatePtBR(today)}): `}
              <strong className="tabular-nums text-[var(--sc5-text)]">
                {formatLocalDatePtBR(weekBounds.start)}–
                {formatLocalDatePtBR(weekBounds.end)}
              </strong>{" "}
              · Separado dos blocos planejados em <em>Planejar</em>; editar ou
              excluir uma sessão nunca altera sua agenda.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Navegar semanas em Estudos"
              className="sc5-control-group inline-flex items-center rounded-full p-1"
            >
              <button
                type="button"
                aria-label={copy.controls.prevWeek}
                data-sc5-study-prev-week
                onClick={() => onNavigateWeek(-1)}
                className="sc5-focus-ring sc5-press inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)] xl:h-9 xl:w-9"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-sc5-study-jump-today
                onClick={onJumpToToday}
                className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center justify-center rounded-full px-3 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] xl:min-h-9"
              >
                {copy.controls.today}
              </button>
              <button
                type="button"
                aria-label={copy.controls.nextWeek}
                data-sc5-study-next-week
                onClick={() => onNavigateWeek(1)}
                className="sc5-focus-ring sc5-press inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)] xl:h-9 xl:w-9"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {activeSubjects.length === 0 ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={onOpenSubjects}
                  className="sc5-focus-ring sc5-press inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-xs font-semibold text-[var(--sc5-accent-ink)] hover:bg-[var(--sc5-accent-hover)] disabled:opacity-50"
                >
                  <BookOpen
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Cadastrar disciplina</span>
                </button>
                {subjects.length === 0 ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onLoadFixture}
                    className="sc5-focus-ring sc5-press inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-4 py-2 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] disabled:opacity-50"
                  >
                    <Database
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{copy.controls.loadFixture}</span>
                  </button>
                ) : null}
              </>
            ) : (
              <button
                ref={addButtonRef}
                type="button"
                disabled={busy}
                data-sc5-add-session
                onClick={(event) => openCreateModal(event.currentTarget)}
                className="sc5-focus-ring sc5-press sc5-btn-primary inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-xs font-semibold text-[var(--sc5-accent-ink)] hover:bg-[var(--sc5-accent-hover)] disabled:opacity-50 sm:text-sm"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Registrar sessão</span>
              </button>
            )}
          </div>
        </div>

        {/* Metrics derived purely from persisted studySessions */}
        <dl className="grid grid-cols-1 gap-2.5 border-t border-[var(--sc5-border)] pt-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3.5 py-2.5">
            <dt className="text-[11px] font-semibold text-[var(--sc5-text-muted)]">
              Estudado na semana (Seg–Dom)
            </dt>
            <dd
              data-sc5-study-weekly-total
              className="mt-0.5 text-lg font-bold tabular-nums text-[var(--sc5-text)]"
            >
              {formatStudyDurationPtBR(weeklyMinutes)}
              <span className="ml-1.5 text-xs font-medium text-[var(--sc5-text-muted)]">
                ({weeklyMinutes} min · {weeklySessionsCount}{" "}
                {weeklySessionsCount === 1 ? "sessão" : "sessões"})
              </span>
            </dd>
          </div>
          <div className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3.5 py-2.5">
            <dt className="text-[11px] font-semibold text-[var(--sc5-text-muted)]">
              Total acumulado (histórico)
            </dt>
            <dd
              data-sc5-study-alltime-total
              className="mt-0.5 text-sm font-semibold tabular-nums text-[var(--sc5-text)]"
            >
              {formatStudyDurationPtBR(totalAllTimeMinutes)} (
              {totalAllTimeMinutes} min · {studySessions.length}{" "}
              {studySessions.length === 1 ? "sessão" : "sessões"})
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3.5 py-2.5">
            <div className="min-w-0">
              <dt className="text-[11px] font-semibold text-[var(--sc5-text-muted)]">
                Gráficos e médias
              </dt>
              <dd className="mt-0.5 text-xs font-medium text-[var(--sc5-text-secondary)]">
                Alimentam Desempenho automaticamente
              </dd>
            </div>
            <button
              type="button"
              data-sc5-study-open-performance
              onClick={onOpenPerformance}
              className="sc5-focus-ring sc5-press inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-hover)]"
            >
              <BarChart3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Ver Desempenho</span>
            </button>
          </div>
        </dl>

        {/* Period & subject filters */}
        <div className="flex flex-col gap-2.5 border-t border-[var(--sc5-border)] pt-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="group"
            aria-label="Filtrar sessões por período"
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              data-sc5-study-period="selected_week"
              aria-pressed={periodFilter === "selected_week"}
              onClick={() => setPeriodFilter("selected_week")}
              className={`sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors xl:min-h-9 ${
                periodFilter === "selected_week"
                  ? "sc5-raised-pill border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)]"
                  : "border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)]"
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Semana selecionada</span>
              <span className="rounded-full bg-[var(--sc5-surface)] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[var(--sc5-text-muted)]">
                {weeklySessionsCount}
              </span>
            </button>
            <button
              type="button"
              data-sc5-study-period="all_time"
              aria-pressed={periodFilter === "all_time"}
              onClick={() => setPeriodFilter("all_time")}
              className={`sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors xl:min-h-9 ${
                periodFilter === "all_time"
                  ? "sc5-raised-pill border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)]"
                  : "border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)]"
              }`}
            >
              <History className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Todo o histórico</span>
              <span className="rounded-full bg-[var(--sc5-surface)] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[var(--sc5-text-muted)]">
                {studySessions.length}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="sc5-idb-study-subject-filter"
              className="shrink-0 text-xs font-semibold text-[var(--sc5-text-muted)]"
            >
              Disciplina
            </label>
            <select
              id="sc5-idb-study-subject-filter"
              value={effectiveSubjectFilter}
              onChange={(event) => setSubjectFilter(event.target.value)}
              className="sc5-focus-ring min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-1.5 text-xs font-medium text-[var(--sc5-text)] sm:w-56 xl:min-h-9"
            >
              <option value="all">Todas as disciplinas</option>
              {filterSubjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {formatSubjectOptionLabel(subject)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Main split: persisted session log + Seg–Dom breakdown & subject distribution */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.25fr)_360px]">
        <section
          aria-label="Histórico de sessões de estudo"
          className="sc5-panel rounded-2xl p-4 sm:p-5"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--sc5-border)] pb-2.5">
            <h3 className="text-sm font-semibold text-[var(--sc5-text)]">
              {periodFilter === "selected_week"
                ? `Sessões da semana (${formatLocalDatePtBR(weekBounds.start)}–${formatLocalDatePtBR(weekBounds.end)})`
                : "Todas as sessões registradas"}
            </h3>
            <span
              data-sc5-study-filtered-total
              className="rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--sc5-text-secondary)]"
            >
              {filteredSessions.length}{" "}
              {filteredSessions.length === 1 ? "registro" : "registros"} ·{" "}
              {filteredMinutesTotal} min (
              {formatStudyDurationPtBR(filteredMinutesTotal)})
            </span>
          </div>

          {filteredSessions.length === 0 ? (
            <div
              data-sc5-study-empty
              className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-6 text-center"
            >
              <p className="text-sm font-semibold text-[var(--sc5-text)]">
                {studySessions.length === 0
                  ? activeSubjects.length === 0
                    ? "Cadastre ou reative uma disciplina para registrar sessões"
                    : "Nenhuma sessão de estudo registrada"
                  : "Nenhuma sessão corresponde ao período e filtro atuais"}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
                {studySessions.length === 0
                  ? activeSubjects.length === 0
                    ? "Sessões de estudo precisam de uma disciplina ativa. Disciplinas arquivadas preservam apenas sessões históricas."
                    : "Registre sessões realmente concluídas (1 a 1440 minutos) no IndexedDB isolado. Blocos planejados em Planejar não entram nesta contagem."
                  : "Navegue para outra semana ou alterne para Todo o histórico para visualizar demais sessões."}
              </p>
              {studySessions.length > 0 ? (
                <button
                  ref={clearFiltersButtonRef}
                  type="button"
                  data-sc5-clear-study-filters
                  onClick={() => {
                    setSubjectFilter("all");
                    setPeriodFilter("all_time");
                  }}
                  className="sc5-focus-ring sc5-press mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-4 py-2 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-hover)]"
                >
                  <RotateCcw
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Mostrar todo o histórico</span>
                </button>
              ) : null}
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
                    className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--sc5-text)]">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor: subject?.color ?? "#6C32CF",
                            }}
                            aria-hidden="true"
                          />
                          <span>
                            {subject
                              ? formatSubjectOptionLabel(subject)
                              : "Disciplina"}
                          </span>
                        </span>
                        <span
                          data-sc5-session-duration={session.id}
                          className="inline-flex items-center gap-1 rounded-full border border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[var(--sc5-accent-soft-ink)]"
                        >
                          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>
                            {formatStudyDurationPtBR(session.durationMinutes)} (
                            {session.durationMinutes} min)
                          </span>
                        </span>
                        {isArchived ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--sc5-text-muted)]">
                            <Archive
                              className="h-3 w-3 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Histórico arquivado</span>
                          </span>
                        ) : null}
                      </div>

                      <p className="text-xs font-medium tabular-nums text-[var(--sc5-text-muted)]">
                        Data: {formatLocalDatePtBR(session.date)}
                      </p>

                      {session.notes ? (
                        <p className="break-words text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
                          {session.notes}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        data-sc5-edit-session={session.id}
                        onClick={(event) =>
                          openEditModal(session, event.currentTarget)
                        }
                        className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)] disabled:opacity-50 xl:min-h-9"
                      >
                        <Pencil
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Editar</span>
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        data-sc5-delete-session={session.id}
                        onClick={(event) =>
                          requestDeleteSession(session, event.currentTarget)
                        }
                        className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1 rounded-full border border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--sc5-conflict-heading)] hover:brightness-95 disabled:opacity-50 xl:min-h-9"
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

        {/* Weekly Seg–Dom breakdown & distribution by subject */}
        <aside
          aria-label="Distribuição semanal de estudos"
          className="sc5-panel flex flex-col gap-5 rounded-2xl p-5"
        >
          <div>
            <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
              RITMO DIÁRIO (SEG–DOM)
            </p>
            <p className="mt-0.5 text-xs tabular-nums text-[var(--sc5-text-secondary)]">
              {formatLocalDatePtBR(weekBounds.start)}–
              {formatLocalDatePtBR(weekBounds.end)}
            </p>
            <ul
              data-sc5-study-daily-breakdown
              className="mt-3 space-y-2 text-xs"
            >
              {weeklyDailyBreakdown.map((day) => {
                const widthPct =
                  maxDailyMinutes > 0
                    ? Math.round((day.totalMinutes / maxDailyMinutes) * 100)
                    : 0;
                return (
                  <li
                    key={day.date}
                    data-sc5-study-day-row={day.date}
                    className="space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 tabular-nums">
                      <span className="font-semibold text-[var(--sc5-text)]">
                        {day.weekdayShortLabel}{" "}
                        <span className="font-normal text-[var(--sc5-text-muted)]">
                          ({formatLocalDatePtBR(day.date).slice(0, 5)})
                        </span>
                      </span>
                      <span className="font-semibold text-[var(--sc5-text-secondary)]">
                        {day.totalMinutes} min
                      </span>
                    </div>
                    <div
                      aria-hidden="true"
                      className="h-2 w-full overflow-hidden rounded-full bg-[var(--sc5-chart-track)]"
                    >
                      <div
                        className="sc5-bar-fill h-full rounded-full bg-[var(--sc5-accent)]"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="border-t border-[var(--sc5-border)] pt-4">
            <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
              DISTRIBUIÇÃO POR DISCIPLINA NA SEMANA
            </p>
            {weeklyDistribution.length === 0 ? (
              <p
                data-sc5-study-distribution-empty
                className="mt-2 text-xs text-[var(--sc5-text-secondary)]"
              >
                Sem sessões registradas nesta semana.
              </p>
            ) : (
              <ul
                data-sc5-study-distribution-list
                className="mt-2.5 space-y-2.5 text-xs"
              >
                {weeklyDistribution.map((entry) => (
                  <li
                    key={entry.subjectId}
                    data-sc5-study-distribution-row={entry.subjectId}
                    className="space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1.5 font-semibold text-[var(--sc5-text)]">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: entry.color }}
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          {entry.subjectName}
                          {entry.isArchived ? " (arquivada)" : ""}
                        </span>
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums text-[var(--sc5-text-secondary)]">
                        {entry.totalMinutes} min ({Math.round(entry.percentage)}
                        %)
                      </span>
                    </div>
                    <div
                      aria-hidden="true"
                      className="h-2 w-full overflow-hidden rounded-full bg-[var(--sc5-chart-track)]"
                    >
                      <div
                        className="sc5-bar-fill h-full rounded-full"
                        style={{
                          width: `${Math.min(100, Math.round(entry.percentage))}%`,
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

      {/* Create / Edit Study Session Modal */}
      <Dialog.Root
        open={modalOpen}
        onOpenChange={(open) => {
          if (!busy) {
            if (!open) {
              closeModal();
            } else {
              setModalOpen(true);
            }
          }
        }}
      >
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
                    Registre tempo efetivamente estudado (inteiro entre 1 e 1440
                    minutos). Não altera blocos planejados em Planejar.
                  </Dialog.Description>
                </div>
                <Dialog.Close asChild>
                  <button
                    ref={modalCloseButtonRef}
                    type="button"
                    disabled={busy}
                    aria-label="Fechar formulário de sessão de estudo"
                    className="sc5-focus-ring sc5-press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)] disabled:opacity-50"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </Dialog.Close>
              </div>

              {activeModalAlert ? (
                <div
                  ref={modalAlertRef}
                  tabIndex={-1}
                  role="alert"
                  data-sc5-stale-draft-alert={isDraftStale ? "true" : undefined}
                  className="mt-3 flex flex-col gap-2.5 rounded-xl border border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] p-3 text-xs font-medium text-[var(--sc5-conflict-ink)] focus:outline-none"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sc5-conflict-heading)]"
                      aria-hidden="true"
                    />
                    <span>{activeModalAlert}</span>
                  </div>
                  {isDraftStale ? (
                    <div className="flex flex-wrap justify-end">
                      <button
                        ref={staleRecoverButtonRef}
                        type="button"
                        disabled={busy}
                        data-sc5-stale-draft-recover
                        onClick={closeModal}
                        className="sc5-focus-ring sc5-press inline-flex min-h-9 items-center justify-center rounded-full border border-[var(--sc5-conflict-border)] bg-[var(--sc5-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] disabled:opacity-50"
                      >
                        Fechar e revisar
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <form
                onSubmit={(event) => {
                  void handleSubmit(event);
                }}
                className="mt-4 space-y-4"
                noValidate
              >
                <div>
                  <label
                    htmlFor="sc5-idb-study-subject"
                    className="block text-xs font-semibold text-[var(--sc5-text)]"
                  >
                    Disciplina *
                  </label>
                  <select
                    id="sc5-idb-study-subject"
                    value={subjectId}
                    onChange={(event) => setSubjectId(event.target.value)}
                    aria-invalid={Boolean(errors.subjectId)}
                    aria-describedby={
                      errors.subjectId
                        ? "sc5-idb-study-subject-error"
                        : undefined
                    }
                    className="sc5-focus-ring mt-1 min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm text-[var(--sc5-text)]"
                  >
                    <option value="">Selecione uma disciplina</option>
                    {modalSubjectOptions.map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.status === "archived"
                          ? `${formatSubjectOptionLabel(subject)} — vínculo atual`
                          : formatSubjectOptionLabel(subject)}
                      </option>
                    ))}
                  </select>
                  {errors.subjectId ? (
                    <p
                      id="sc5-idb-study-subject-error"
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
                      htmlFor="sc5-idb-study-date"
                      className="block text-xs font-semibold text-[var(--sc5-text)]"
                    >
                      Data (AAAA-MM-DD) *
                    </label>
                    <input
                      id="sc5-idb-study-date"
                      type="date"
                      value={date}
                      onChange={(event) => setDate(event.target.value)}
                      aria-invalid={Boolean(errors.date)}
                      aria-describedby={
                        errors.date ? "sc5-idb-study-date-error" : undefined
                      }
                      className="sc5-focus-ring mt-1 min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm tabular-nums text-[var(--sc5-text)]"
                    />
                    {errors.date ? (
                      <p
                        id="sc5-idb-study-date-error"
                        role="alert"
                        className="mt-1 text-xs font-medium text-[var(--sc5-conflict-heading)]"
                      >
                        {errors.date}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="sc5-idb-study-duration"
                      className="block text-xs font-semibold text-[var(--sc5-text)]"
                    >
                      Duração (1 a 1440 min) *
                    </label>
                    <input
                      id="sc5-idb-study-duration"
                      type="text"
                      inputMode="numeric"
                      value={durationText}
                      onChange={(event) => setDurationText(event.target.value)}
                      placeholder="Ex.: 60"
                      aria-invalid={Boolean(errors.durationMinutes)}
                      aria-describedby={
                        errors.durationMinutes
                          ? "sc5-idb-study-duration-error"
                          : undefined
                      }
                      className="sc5-focus-ring mt-1 min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm tabular-nums text-[var(--sc5-text)]"
                    />
                    {errors.durationMinutes ? (
                      <p
                        id="sc5-idb-study-duration-error"
                        role="alert"
                        className="mt-1 text-xs font-medium text-[var(--sc5-conflict-heading)]"
                      >
                        {errors.durationMinutes}
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Quick duration presets */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-[var(--sc5-text-muted)]">
                    Atalhos:
                  </span>
                  {DURATION_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      data-sc5-study-preset={preset}
                      onClick={() => setDurationText(String(preset))}
                      className={`sc5-focus-ring sc5-press inline-flex min-h-9 items-center rounded-full border px-2.5 py-1 text-xs font-semibold tabular-nums ${
                        durationText.trim() === String(preset)
                          ? "border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)]"
                          : "border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)]"
                      }`}
                    >
                      {preset} min
                    </button>
                  ))}
                </div>

                <div>
                  <label
                    htmlFor="sc5-idb-study-notes"
                    className="block text-xs font-semibold text-[var(--sc5-text)]"
                  >
                    Anotações (opcional, máx. 500 caracteres)
                  </label>
                  <textarea
                    id="sc5-idb-study-notes"
                    rows={3}
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Ex.: Exercícios de árvores balanceadas e revisão de provas."
                    aria-invalid={Boolean(errors.notes)}
                    aria-describedby={
                      errors.notes ? "sc5-idb-study-notes-error" : undefined
                    }
                    className="sc5-focus-ring mt-1 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm text-[var(--sc5-text)]"
                  />
                  {errors.notes ? (
                    <p
                      id="sc5-idb-study-notes-error"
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
                      disabled={busy}
                      className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-subtle)] px-4 py-2 text-sm font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-hover)] disabled:opacity-50"
                    >
                      Cancelar
                    </button>
                  </Dialog.Close>
                  <button
                    type="submit"
                    disabled={busy}
                    className="sc5-focus-ring sc5-press sc5-btn-primary inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--sc5-accent)] px-5 py-2 text-sm font-semibold text-[var(--sc5-accent-ink)] hover:bg-[var(--sc5-accent-hover)] disabled:opacity-50"
                  >
                    {editingSession ? "Salvar sessão" : "Registrar sessão"}
                  </button>
                </div>
              </form>
            </Dialog.Content>
          </div>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Destructive confirmation dialog (Radix AlertDialog) */}
      <DailyWorkConfirmDialog
        open={deleteTarget !== null}
        theme={theme}
        title="Excluir sessão de estudo?"
        description={
          deleteTarget
            ? `A sessão de ${deleteTarget.session.durationMinutes} min em ${formatLocalDatePtBR(deleteTarget.session.date)} será removida permanentemente do IndexedDB isolado (blocos planejados em Planejar não são alterados).${
                isDeleteDialogStale
                  ? ` Atenção: os dados já avançaram da revisão #${deleteTarget.expectedRevision} para a revisão #${currentRevision}. Esta confirmação está desatualizada e não será aplicada; feche para revisar os registros atuais.`
                  : ""
              }`
            : ""
        }
        confirmLabel="Confirmar exclusão"
        getReturnFocusTarget={getDeleteReturnFocusTarget}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
            setPendingDeleteFocusSeq((seq) => seq + 1);
          }
        }}
        onConfirm={() => {
          if (deleteTarget && !deleteSubmittingRef.current) {
            deleteSubmittingRef.current = true;
            const targetId = deleteTarget.session.id;
            const anchoredRevision = deleteTarget.expectedRevision;
            setDeleteTarget(null);
            setPendingDeleteFocusSeq((seq) => seq + 1);
            void onDeleteStudySession(targetId, anchoredRevision).finally(
              () => {
                deleteSubmittingRef.current = false;
              },
            );
          }
        }}
      />
    </div>
  );
}
