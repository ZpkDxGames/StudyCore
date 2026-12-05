"use client";

import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowUpRight,
  Bell,
  CalendarDays,
  Clock,
  Database,
  FileCheck2,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState, type FormEvent } from "react";
import {
  formatGradePtBR,
  formatLocalDatePtBR,
  formatSubjectOptionLabel,
  getActiveSubjects,
} from "@/lib/domain";
import type {
  Assessment,
  CreateAssessmentInput,
  Subject,
  UpdateAssessmentInput,
} from "@/types";
import { makeOccurrenceId } from "../engine/conflicts";
import {
  ASSESSMENT_REMINDER_WINDOW_DAYS,
  computeAssessmentReminders,
  formatReminderTimingPtBR,
  validateDailyAssessmentInput,
  type DailyAssessmentFormErrors,
} from "../engine/daily-work";
import { FIXTURE_TODAY } from "../engine/fixture";
import { formatTimeRange24h } from "../engine/time";
import type { SchedulerCopy } from "../i18n/pt-BR";
import type {
  AssessmentScheduleMeta,
  CivilDate,
  SchedulerTheme,
} from "../types";
import {
  DailyWorkConfirmDialog,
  isVisibleFocusableElement,
  resolveFirstVisibleFocusable,
} from "./DailyWorkConfirmDialog";

export interface AssessmentsDailyViewProps {
  readonly copy: SchedulerCopy;
  readonly theme: SchedulerTheme;
  readonly fixtureLoaded: boolean;
  readonly subjects: readonly Subject[];
  readonly assessments: readonly Assessment[];
  readonly assessmentScheduleMeta: Readonly<
    Record<string, AssessmentScheduleMeta>
  >;
  readonly selectedDate: CivilDate;
  readonly onLoadFixture: () => void;
  readonly onAddAssessment: (
    id: string,
    input: CreateAssessmentInput,
    scheduleMeta?: AssessmentScheduleMeta | null,
  ) => void;
  readonly onUpdateAssessment: (
    id: string,
    input: UpdateAssessmentInput,
    scheduleMeta?: AssessmentScheduleMeta | null,
  ) => void;
  readonly onDeleteAssessment: (id: string) => void;
  readonly onJumpToScheduleAssessment: (
    date: CivilDate,
    occurrenceId: string | null,
  ) => void;
}

type ReminderAnchorMode = "fixture_today" | "selected_date";

function generateClientId(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function AssessmentsDailyView({
  copy,
  theme,
  fixtureLoaded,
  subjects,
  assessments,
  assessmentScheduleMeta,
  selectedDate,
  onLoadFixture,
  onAddAssessment,
  onUpdateAssessment,
  onDeleteAssessment,
  onJumpToScheduleAssessment,
}: AssessmentsDailyViewProps) {
  const activeSubjects = useMemo(
    () => getActiveSubjects([...subjects]),
    [subjects],
  );
  const subjectById = useMemo(
    () => new Map(subjects.map((subject) => [subject.id, subject])),
    [subjects],
  );

  const [anchorMode, setAnchorMode] =
    useState<ReminderAnchorMode>("fixture_today");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<
    string | null
  >(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Assessment | null>(null);
  const [subjectId, setSubjectId] = useState("");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState<CivilDate>(selectedDate);
  const [weightText, setWeightText] = useState("1");
  const [errors, setErrors] = useState<DailyAssessmentFormErrors>({});

  const [deleteTarget, setDeleteTarget] = useState<Assessment | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const addButtonRef = useRef<HTMLButtonElement | null>(null);
  const subjectFilterRef = useRef<HTMLSelectElement | null>(null);
  const deleteTriggerRef = useRef<HTMLButtonElement | null>(null);
  const deleteNeighborIdsRef = useRef<{
    nextId: string | null;
    prevId: string | null;
  }>({ nextId: null, prevId: null });
  const modalTriggerRef = useRef<HTMLButtonElement | null>(null);

  const anchorDate =
    anchorMode === "selected_date" ? selectedDate : FIXTURE_TODAY;

  const reminders = useMemo(
    () =>
      computeAssessmentReminders(
        assessments,
        subjects,
        assessmentScheduleMeta,
        anchorDate,
        ASSESSMENT_REMINDER_WINDOW_DAYS,
      ),
    [assessments, subjects, assessmentScheduleMeta, anchorDate],
  );

  const filteredAssessments = useMemo(
    () =>
      [...assessments]
        .filter(
          (item) => subjectFilter === "all" || item.subjectId === subjectFilter,
        )
        .sort((a, b) => {
          if (a.date !== b.date) {
            return a.date.localeCompare(b.date);
          }
          return a.title.localeCompare(b.title, "pt-BR");
        }),
    [assessments, subjectFilter],
  );

  const activeDetailAssessment = useMemo(() => {
    if (selectedAssessmentId) {
      const match = assessments.find((item) => item.id === selectedAssessmentId);
      if (match) {
        return match;
      }
    }
    return reminders[0]?.assessment ?? filteredAssessments[0] ?? null;
  }, [selectedAssessmentId, assessments, reminders, filteredAssessments]);

  const openCreateModal = (triggerEl: HTMLButtonElement | null) => {
    modalTriggerRef.current = triggerEl;
    setEditingItem(null);
    setSubjectId(
      subjectFilter !== "all" ? subjectFilter : (activeSubjects[0]?.id ?? ""),
    );
    setTitle("");
    setDate(anchorDate);
    setWeightText("1");
    setErrors({});
    setModalOpen(true);
  };

  const openEditModal = (
    assessment: Assessment,
    triggerEl: HTMLButtonElement | null,
  ) => {
    modalTriggerRef.current = triggerEl;
    setEditingItem(assessment);
    setSubjectId(assessment.subjectId);
    setTitle(assessment.title);
    setDate(assessment.date);
    setWeightText(String(assessment.weight).replace(".", ","));
    setErrors({});
    setModalOpen(true);
  };

  const requestDeleteAssessment = (
    assessment: Assessment,
    triggerEl: HTMLButtonElement | null,
  ) => {
    const index = filteredAssessments.findIndex(
      (row) => row.id === assessment.id,
    );
    deleteTriggerRef.current = triggerEl;
    deleteNeighborIdsRef.current = {
      nextId: index >= 0 ? (filteredAssessments[index + 1]?.id ?? null) : null,
      prevId: index > 0 ? (filteredAssessments[index - 1]?.id ?? null) : null,
    };
    setDeleteTarget(assessment);
  };

  const findAssessmentRowFocusTarget = (
    id: string | null,
  ): HTMLElement | null => {
    if (!id || !containerRef.current) {
      return null;
    }
    const row = containerRef.current.querySelector<HTMLElement>(
      `[data-sc5-assessment-id="${id}"]`,
    );
    if (!row) {
      return null;
    }
    return resolveFirstVisibleFocusable([
      row.querySelector<HTMLElement>(`[data-sc5-delete-assessment="${id}"]`),
      row.querySelector<HTMLElement>("button"),
    ]);
  };

  const getDeleteReturnFocusTarget = (): HTMLElement | null => {
    if (isVisibleFocusableElement(deleteTriggerRef.current)) {
      return deleteTriggerRef.current;
    }
    const { nextId, prevId } = deleteNeighborIdsRef.current;
    return resolveFirstVisibleFocusable([
      findAssessmentRowFocusTarget(nextId),
      findAssessmentRowFocusTarget(prevId),
      addButtonRef.current,
      subjectFilterRef.current,
      containerRef.current?.querySelector<HTMLElement>(
        "[data-sc5-reminder-anchor]",
      ),
    ]);
  };

  const getModalReturnFocusTarget = (): HTMLElement | null =>
    resolveFirstVisibleFocusable([
      modalTriggerRef.current,
      addButtonRef.current,
      subjectFilterRef.current,
    ]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validateDailyAssessmentInput({
      subjectId,
      title,
      date,
      weightText,
      preservedGrade: editingItem ? editingItem.grade : null,
    });

    if (!validation.ok) {
      setErrors(validation.errors);
      return;
    }

    if (editingItem) {
      onUpdateAssessment(editingItem.id, validation.data);
      setSelectedAssessmentId(editingItem.id);
    } else {
      const id = generateClientId("asmt");
      onAddAssessment(id, validation.data, null);
      setSelectedAssessmentId(id);
    }
    setModalOpen(false);
  };

  const handleJumpToAssessment = (assessment: Assessment) => {
    const hasTimedBlock = Boolean(assessmentScheduleMeta[assessment.id]);
    onJumpToScheduleAssessment(
      assessment.date,
      hasTimedBlock ? makeOccurrenceId(assessment.id, assessment.date) : null,
    );
  };

  if (!fixtureLoaded) {
    return (
      <section
        aria-label="Avaliações e lembretes da prévia"
        data-sc5-daily-assessments="unloaded"
        className="sc5-panel flex flex-1 flex-col items-start gap-4 rounded-2xl p-5 sm:p-6"
      >
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
            {copy.brand.previewBadge}
          </p>
          <h2 className="text-xl font-semibold tracking-tight text-[var(--sc5-text)]">
            Avaliações e lembretes no aplicativo
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--sc5-text-secondary)]">
            Carregue o cenário fictício (relógio determinístico em 09/12/2026)
            para visualizar lembretes calculados nos próximos 7 dias, abrir
            detalhes reais do registro e saltar direto para a agenda — sem
            notificações de sistema e sem alterar dados reais.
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

  const activeDetailSubject = activeDetailAssessment
    ? subjectById.get(activeDetailAssessment.subjectId)
    : undefined;
  const activeDetailMeta = activeDetailAssessment
    ? (assessmentScheduleMeta[activeDetailAssessment.id] ?? null)
    : null;

  return (
    <div
      ref={containerRef}
      data-sc5-daily-assessments="loaded"
      className="flex min-w-0 flex-1 flex-col gap-4"
    >
      {/* In-app computed reminders card (next 7 days from deterministic anchor) */}
      <section
        aria-label="Lembretes de avaliações nos próximos 7 dias"
        data-sc5-assessment-reminders
        className="sc5-panel rounded-2xl p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--sc5-accent)]">
                <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Lembretes no aplicativo (próximos 7 dias)</span>
              </span>
              <span className="rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--sc5-text-secondary)]">
                Âncora: {formatLocalDatePtBR(anchorDate)}
              </span>
            </div>
            <p className="mt-1 text-xs text-[var(--sc5-text-muted)]">
              Calculados diretamente dos registros datados de avaliação — sem
              notificações push do navegador ou dispositivo.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Data de referência dos lembretes"
              className="inline-flex rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-1"
            >
              <button
                type="button"
                data-sc5-reminder-anchor="fixture_today"
                aria-pressed={anchorMode === "fixture_today"}
                onClick={() => setAnchorMode("fixture_today")}
                className={`sc5-focus-ring sc5-press min-h-11 rounded-lg px-2.5 py-1 text-xs font-semibold xl:min-h-8 ${
                  anchorMode === "fixture_today"
                    ? "sc5-raised-pill bg-[var(--sc5-surface)] text-[var(--sc5-text)]"
                    : "text-[var(--sc5-text-muted)] hover:text-[var(--sc5-text)]"
                }`}
              >
                Hoje fictício (09/12)
              </button>
              <button
                type="button"
                data-sc5-reminder-anchor="selected_date"
                aria-pressed={anchorMode === "selected_date"}
                onClick={() => setAnchorMode("selected_date")}
                className={`sc5-focus-ring sc5-press min-h-11 rounded-lg px-2.5 py-1 text-xs font-semibold tabular-nums xl:min-h-8 ${
                  anchorMode === "selected_date"
                    ? "sc5-raised-pill bg-[var(--sc5-surface)] text-[var(--sc5-text)]"
                    : "text-[var(--sc5-text-muted)] hover:text-[var(--sc5-text)]"
                }`}
              >
                Dia selecionado ({formatLocalDatePtBR(selectedDate).slice(0, 5)})
              </button>
            </div>

            <button
              ref={addButtonRef}
              type="button"
              data-sc5-add-assessment
              onClick={(event) => openCreateModal(event.currentTarget)}
              className="sc5-focus-ring sc5-press sc5-btn-primary inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-xs font-semibold text-[var(--sc5-accent-ink)] hover:bg-[var(--sc5-accent-hover)] xl:min-h-9"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Nova avaliação</span>
            </button>
          </div>
        </div>

        {reminders.length === 0 ? (
          <div
            data-sc5-reminders-empty
            className="mt-4 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-4 text-xs text-[var(--sc5-text-secondary)]"
          >
            Nenhuma avaliação agendada entre {formatLocalDatePtBR(anchorDate)} e
            os 7 dias seguintes.
          </div>
        ) : (
          <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {reminders.map((reminder) => {
              const isSelected =
                activeDetailAssessment?.id === reminder.assessment.id;
              return (
                <li
                  key={reminder.assessment.id}
                  data-sc5-reminder-id={reminder.assessment.id}
                  className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                    isSelected
                      ? "sc5-raised-pill border-[var(--sc5-accent)] bg-[var(--sc5-day-active-bg)]"
                      : "border-[var(--sc5-border)] bg-[var(--sc5-surface-raised)]"
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--sc5-text-secondary)]">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: reminder.subjectColor }}
                          aria-hidden="true"
                        />
                        <span>{reminder.subjectName}</span>
                      </span>
                      <span className="rounded-full border border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--sc5-accent-soft-ink)]">
                        {formatReminderTimingPtBR(reminder.daysUntil)}
                      </span>
                    </div>

                    <p className="mt-1.5 text-sm font-semibold text-[var(--sc5-text)]">
                      {reminder.assessment.title}
                    </p>

                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tabular-nums text-[var(--sc5-text-muted)]">
                      <span>{formatLocalDatePtBR(reminder.assessment.date)}</span>
                      {reminder.scheduleMeta ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {formatTimeRange24h(
                              reminder.scheduleMeta.startMinutes,
                              reminder.scheduleMeta.endMinutes,
                            )}
                          </span>
                        </>
                      ) : null}
                      {reminder.scheduleMeta?.location ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{reminder.scheduleMeta.location}</span>
                        </>
                      ) : null}
                      <span aria-hidden="true">·</span>
                      <span>
                        Peso {String(reminder.assessment.weight).replace(".", ",")}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-sc5-reminder-details={reminder.assessment.id}
                      aria-pressed={isSelected}
                      onClick={() =>
                        setSelectedAssessmentId(reminder.assessment.id)
                      }
                      className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] xl:min-h-9"
                    >
                      <FileCheck2
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Abrir detalhes</span>
                    </button>
                    <button
                      type="button"
                      data-sc5-reminder-schedule={reminder.assessment.id}
                      onClick={() =>
                        handleJumpToAssessment(reminder.assessment)
                      }
                      className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)] hover:text-[var(--sc5-text)] xl:min-h-9"
                    >
                      <CalendarDays
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Ver na agenda</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Main split: dated assessment records + real selected record detail inspector */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_324px]">
        <section
          aria-label="Registros de avaliações datadas"
          className="sc5-panel rounded-2xl p-4 sm:p-5"
        >
          <div className="flex flex-col gap-2.5 border-b border-[var(--sc5-border)] pb-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-base font-semibold tracking-tight text-[var(--sc5-text)]">
              Todas as avaliações ({filteredAssessments.length})
            </h2>
            <div className="flex items-center gap-2">
              <label
                htmlFor="sc5-assessment-subject-filter"
                className="shrink-0 text-xs font-semibold text-[var(--sc5-text-muted)]"
              >
                Disciplina
              </label>
              <select
                ref={subjectFilterRef}
                id="sc5-assessment-subject-filter"
                value={subjectFilter}
                onChange={(event) => setSubjectFilter(event.target.value)}
                className="sc5-focus-ring min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-1.5 text-xs font-medium text-[var(--sc5-text)] sm:w-52 xl:min-h-9"
              >
                <option value="all">Todas as disciplinas</option>
                {activeSubjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {formatSubjectOptionLabel(subject)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredAssessments.length === 0 ? (
            <p className="mt-4 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-4 text-xs text-[var(--sc5-text-secondary)]">
              Nenhuma avaliação cadastrada para o filtro selecionado.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--sc5-grid-line)]">
              {filteredAssessments.map((assessment) => {
                const subject = subjectById.get(assessment.subjectId);
                const meta = assessmentScheduleMeta[assessment.id] ?? null;
                const isSelected = activeDetailAssessment?.id === assessment.id;
                return (
                  <li
                    key={assessment.id}
                    data-sc5-assessment-id={assessment.id}
                    className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedAssessmentId(assessment.id)}
                      className={`sc5-focus-ring sc5-press flex min-h-11 min-w-0 flex-1 flex-col items-start rounded-xl px-2.5 py-2 text-left ${
                        isSelected
                          ? "bg-[var(--sc5-day-active-bg)] ring-1 ring-[var(--sc5-accent-soft-border)]"
                          : "hover:bg-[var(--sc5-surface-subtle)]"
                      }`}
                    >
                      <span className="text-sm font-semibold text-[var(--sc5-text)]">
                        {assessment.title}
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--sc5-text-muted)]">
                        <span className="font-medium text-[var(--sc5-text-secondary)]">
                          {subject?.name ?? "Disciplina"}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {formatLocalDatePtBR(assessment.date)}
                        </span>
                        {meta ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {formatTimeRange24h(
                                meta.startMinutes,
                                meta.endMinutes,
                              )}
                            </span>
                          </>
                        ) : null}
                        <span aria-hidden="true">·</span>
                        <span>
                          Peso {String(assessment.weight).replace(".", ",")}
                        </span>
                      </span>
                    </button>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        data-sc5-edit-assessment={assessment.id}
                        onClick={(event) =>
                          openEditModal(assessment, event.currentTarget)
                        }
                        className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-subtle)] xl:min-h-9"
                      >
                        <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        data-sc5-delete-assessment={assessment.id}
                        onClick={(event) =>
                          requestDeleteAssessment(assessment, event.currentTarget)
                        }
                        className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1 rounded-full border border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--sc5-conflict-heading)] hover:brightness-95 xl:min-h-9"
                      >
                        <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Excluir</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Real selected Assessment details panel */}
        <aside
          aria-label="Detalhes da avaliação selecionada"
          data-sc5-assessment-detail
          className="sc5-panel flex flex-col justify-between gap-4 rounded-2xl p-5"
        >
          {activeDetailAssessment ? (
            <div className="space-y-4">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
                  DETALHES DO REGISTRO
                </p>
                <h3 className="mt-1 text-lg font-semibold tracking-tight text-[var(--sc5-text)]">
                  {activeDetailAssessment.title}
                </h3>
                <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--sc5-text-secondary)]">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor: activeDetailSubject?.color ?? "#6C32CF",
                    }}
                    aria-hidden="true"
                  />
                  <span>{activeDetailSubject?.name ?? "Disciplina"}</span>
                </p>
              </div>

              <dl className="space-y-2.5 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--sc5-text-muted)]">Data</dt>
                  <dd className="font-semibold tabular-nums text-[var(--sc5-text)]">
                    {formatLocalDatePtBR(activeDetailAssessment.date)}
                  </dd>
                </div>
                {activeDetailMeta ? (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="inline-flex items-center gap-1 text-[var(--sc5-text-muted)]">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Horário</span>
                    </dt>
                    <dd className="font-semibold tabular-nums text-[var(--sc5-text)]">
                      {formatTimeRange24h(
                        activeDetailMeta.startMinutes,
                        activeDetailMeta.endMinutes,
                      )}
                    </dd>
                  </div>
                ) : null}
                {activeDetailMeta?.location ? (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="inline-flex items-center gap-1 text-[var(--sc5-text-muted)]">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Local</span>
                    </dt>
                    <dd className="font-semibold text-[var(--sc5-text)]">
                      {activeDetailMeta.location}
                    </dd>
                  </div>
                ) : null}
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--sc5-text-muted)]">Peso</dt>
                  <dd className="font-semibold tabular-nums text-[var(--sc5-text)]">
                    {String(activeDetailAssessment.weight).replace(".", ",")}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--sc5-text-muted)]">
                    Nota (somente leitura)
                  </dt>
                  <dd className="font-semibold tabular-nums text-[var(--sc5-text)]">
                    {activeDetailAssessment.grade === null
                      ? "Sem nota registrada"
                      : formatGradePtBR(activeDetailAssessment.grade)}
                  </dd>
                </div>
              </dl>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => handleJumpToAssessment(activeDetailAssessment)}
                  className="sc5-focus-ring sc5-press sc5-btn-primary flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-sm font-semibold text-[var(--sc5-accent-ink)] hover:bg-[var(--sc5-accent-hover)]"
                >
                  <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Ver na agenda</span>
                </button>
                <button
                  type="button"
                  onClick={(event) =>
                    openEditModal(activeDetailAssessment, event.currentTarget)
                  }
                  className="sc5-focus-ring sc5-press flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-subtle)] px-4 py-2 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-hover)]"
                >
                  <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Editar data ou peso</span>
                </button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[var(--sc5-text-secondary)]">
              Selecione uma avaliação para visualizar os detalhes do registro.
            </p>
          )}

          {/* Explicit out-of-scope parity boundary notice */}
          <div className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-3 text-[11px] leading-relaxed text-[var(--sc5-text-secondary)]">
            <p className="font-semibold text-[var(--sc5-text)]">
              Fora desta fatia (permanece no StudyCore atual)
            </p>
            <p className="mt-1">
              Lançamento de notas, médias ponderadas, desempenho, disciplinas,
              estudos e configurações continuam disponíveis nas rotas atuais sem
              migração de dados.
            </p>
            <Link
              href="/avaliacoes"
              className="sc5-focus-ring mt-2 inline-flex items-center gap-1 font-semibold text-[var(--sc5-accent)] hover:underline"
            >
              <span>Abrir notas em /avaliacoes</span>
              <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </aside>
      </div>

      {/* Create / Edit Assessment Dialog (uses existing createAssessmentInputSchema + parsePositiveWeightInput) */}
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
                    {editingItem ? "Editar avaliação" : "Nova avaliação"}
                  </Dialog.Title>
                  <Dialog.Description className="mt-1 text-xs text-[var(--sc5-text-secondary)]">
                    Cadastre ou ajuste data e peso para os lembretes e agenda em
                    memória. Lançamento de notas permanece em /avaliacoes.
                  </Dialog.Description>
                </div>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label="Fechar formulário de avaliação"
                    className="sc5-focus-ring sc5-press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </Dialog.Close>
              </div>

              <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="sc5-asmt-subject"
                    className="block text-xs font-semibold text-[var(--sc5-text)]"
                  >
                    Disciplina *
                  </label>
                  <select
                    id="sc5-asmt-subject"
                    value={subjectId}
                    onChange={(event) => setSubjectId(event.target.value)}
                    aria-invalid={Boolean(errors.subjectId)}
                    aria-describedby={
                      errors.subjectId ? "sc5-asmt-subject-error" : undefined
                    }
                    className="sc5-focus-ring mt-1 min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm text-[var(--sc5-text)]"
                  >
                    <option value="">Selecione uma disciplina</option>
                    {activeSubjects.map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {formatSubjectOptionLabel(subject)}
                      </option>
                    ))}
                  </select>
                  {errors.subjectId ? (
                    <p
                      id="sc5-asmt-subject-error"
                      role="alert"
                      className="mt-1 text-xs font-medium text-[var(--sc5-conflict-heading)]"
                    >
                      {errors.subjectId}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="sc5-asmt-title"
                    className="block text-xs font-semibold text-[var(--sc5-text)]"
                  >
                    Título *
                  </label>
                  <input
                    id="sc5-asmt-title"
                    type="text"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Ex.: Prova 2 — Cálculo II"
                    aria-invalid={Boolean(errors.title)}
                    aria-describedby={
                      errors.title ? "sc5-asmt-title-error" : undefined
                    }
                    className="sc5-focus-ring mt-1 min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm text-[var(--sc5-text)]"
                  />
                  {errors.title ? (
                    <p
                      id="sc5-asmt-title-error"
                      role="alert"
                      className="mt-1 text-xs font-medium text-[var(--sc5-conflict-heading)]"
                    >
                      {errors.title}
                    </p>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="sc5-asmt-date"
                      className="block text-xs font-semibold text-[var(--sc5-text)]"
                    >
                      Data (AAAA-MM-DD) *
                    </label>
                    <input
                      id="sc5-asmt-date"
                      type="date"
                      value={date}
                      onChange={(event) => setDate(event.target.value)}
                      aria-invalid={Boolean(errors.date)}
                      aria-describedby={
                        errors.date ? "sc5-asmt-date-error" : undefined
                      }
                      className="sc5-focus-ring mt-1 min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm tabular-nums text-[var(--sc5-text)]"
                    />
                    {errors.date ? (
                      <p
                        id="sc5-asmt-date-error"
                        role="alert"
                        className="mt-1 text-xs font-medium text-[var(--sc5-conflict-heading)]"
                      >
                        {errors.date}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="sc5-asmt-weight"
                      className="block text-xs font-semibold text-[var(--sc5-text)]"
                    >
                      Peso (&gt; 0) *
                    </label>
                    <input
                      id="sc5-asmt-weight"
                      type="text"
                      inputMode="decimal"
                      value={weightText}
                      onChange={(event) => setWeightText(event.target.value)}
                      placeholder="Ex.: 2 ou 1,5"
                      aria-invalid={Boolean(errors.weight)}
                      aria-describedby={
                        errors.weight ? "sc5-asmt-weight-error" : undefined
                      }
                      className="sc5-focus-ring mt-1 min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm tabular-nums text-[var(--sc5-text)]"
                    />
                    {errors.weight ? (
                      <p
                        id="sc5-asmt-weight-error"
                        role="alert"
                        className="mt-1 text-xs font-medium text-[var(--sc5-conflict-heading)]"
                      >
                        {errors.weight}
                      </p>
                    ) : null}
                  </div>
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
                    {editingItem ? "Salvar alterações" : "Criar avaliação"}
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
        title="Excluir avaliação?"
        description={
          deleteTarget
            ? `A avaliação "${deleteTarget.title}" será removida dos lembretes e da agenda nesta sessão em memória.`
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
            onDeleteAssessment(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
