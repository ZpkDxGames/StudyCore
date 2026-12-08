"use client";

import * as Dialog from "@radix-ui/react-dialog";
import {
  AlertTriangle,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Database,
  FileCheck2,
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
  calculateOverallAverage,
  calculateSubjectAverage,
  canLinkNewRecordToSubject,
  countUngradedAssessments,
  formatGradePtBR,
  formatLocalDatePtBR,
  formatSubjectOptionLabel,
  getActiveSubjects,
  parseOptionalGradeInput,
  parsePositiveWeightInput,
} from "@/lib/domain";
import { createAssessmentInputSchema } from "@/lib/validation";
import type {
  Assessment,
  CreateAssessmentInput,
  LocalDateString,
  Subject,
  UpdateAssessmentInput,
} from "@/types";
import {
  DailyWorkConfirmDialog,
  isVisibleFocusableElement,
  resolveFirstVisibleFocusable,
} from "../components/DailyWorkConfirmDialog";
import {
  ASSESSMENT_REMINDER_WINDOW_DAYS,
  computeAssessmentReminders,
  formatReminderTimingPtBR,
} from "../engine/daily-work";
import type { SchedulerCopy } from "../i18n/pt-BR";
import type { CivilDate, SchedulerTheme } from "../types";
import { createEmptyAcademicEnvelope } from "./controller";
import type { IdbCommitResult, IdbWorkspaceSnapshotRecord } from "./types";

type AssessmentGradeFilter = "all" | "graded" | "ungraded";

interface LocalAssessmentFormErrors {
  subjectId?: string;
  title?: string;
  date?: string;
  grade?: string;
  weight?: string;
}

interface SubjectGradeSummaryRow {
  readonly subject: Subject;
  readonly formattedAverage: string;
  readonly hasAverage: boolean;
  readonly gradedCount: number;
  readonly ungradedCount: number;
}

export interface LocalAssessmentsViewProps {
  readonly copy: SchedulerCopy;
  readonly theme: SchedulerTheme;
  readonly busy: boolean;
  readonly record: IdbWorkspaceSnapshotRecord | null;
  readonly selectedDate: CivilDate;
  readonly today: LocalDateString;
  readonly isFictionalClock: boolean;
  readonly onLoadFixture: () => void;
  readonly onOpenSubjects: () => void;
  readonly onJumpToScheduleDate: (date: CivilDate) => void;
  readonly onCreateAssessment: (
    input: CreateAssessmentInput,
    expectedRevision: number,
  ) => Promise<IdbCommitResult>;
  readonly onUpdateAssessment: (
    assessmentId: string,
    input: UpdateAssessmentInput,
    expectedRevision: number,
  ) => Promise<IdbCommitResult>;
  readonly onDeleteAssessment: (
    assessmentId: string,
    expectedRevision: number,
  ) => Promise<IdbCommitResult>;
  readonly onRejectStaleDraft: (message: string) => Promise<void>;
}

const EMPTY_SCHEDULE_META = {};

function formatWeightPtBR(weight: number): string {
  return String(weight).replace(".", ",");
}

/**
 * Persistent local-preview Avaliações view backed by the single IndexedDB
 * snapshot and revision-checked atomic commits (zero optimistic success).
 * Reuses existing domain calculations/parsers and derives in-app reminders
 * directly from persisted Assessment records without inventing schema fields.
 */
export function LocalAssessmentsView({
  copy,
  theme,
  busy,
  record,
  selectedDate,
  today,
  isFictionalClock,
  onLoadFixture,
  onOpenSubjects,
  onJumpToScheduleDate,
  onCreateAssessment,
  onUpdateAssessment,
  onDeleteAssessment,
  onRejectStaleDraft,
}: LocalAssessmentsViewProps) {
  const currentRevision = record?.revision ?? 0;
  const academic = useMemo(
    () => record?.academic ?? createEmptyAcademicEnvelope(),
    [record],
  );
  const subjects = academic.subjects;
  const assessments = academic.assessments;

  const activeSubjects = useMemo(
    () => getActiveSubjects([...subjects]),
    [subjects],
  );
  const subjectById = useMemo(
    () => new Map(subjects.map((subject) => [subject.id, subject])),
    [subjects],
  );

  // Filter dropdown includes active subjects plus archived subjects with historical assessments
  const filterSubjects = useMemo(() => {
    const referencedIds = new Set(assessments.map((item) => item.subjectId));
    return subjects.filter(
      (subject) =>
        subject.status === "active" || referencedIds.has(subject.id),
    );
  }, [assessments, subjects]);

  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [gradeFilter, setGradeFilter] = useState<AssessmentGradeFilter>("all");
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<
    string | null
  >(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Assessment | null>(null);
  const [formAnchorRevision, setFormAnchorRevision] = useState<number | null>(
    null,
  );
  const [staleSubmitRejected, setStaleSubmitRejected] = useState(false);
  const [subjectId, setSubjectId] = useState("");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState<CivilDate>(selectedDate);
  const [gradeText, setGradeText] = useState("");
  const [weightText, setWeightText] = useState("1");
  const [errors, setErrors] = useState<LocalAssessmentFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pendingModalFocusSeq, setPendingModalFocusSeq] = useState(0);

  const [deleteTarget, setDeleteTarget] = useState<{
    readonly assessment: Assessment;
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
  const handledDeleteFocusSeqRef = useRef(0);
  const handledModalFocusSeqRef = useRef(0);

  const isDraftStale =
    modalOpen &&
    formAnchorRevision !== null &&
    (formAnchorRevision !== currentRevision || staleSubmitRejected);
  const editedItemRemoved =
    isDraftStale &&
    editingItem !== null &&
    !assessments.some((item) => item.id === editingItem.id);

  const staleDraftMessage = isDraftStale
    ? editedItemRemoved
      ? `Este formulário foi aberto na revisão #${formAnchorRevision}, mas os dados avançaram para a revisão #${currentRevision} e esta avaliação não existe mais. Feche para revisar a lista atualizada.`
      : `Este formulário foi aberto na revisão #${formAnchorRevision}, mas os dados avançaram para a revisão #${currentRevision}. Feche e reabra os dados atuais antes de salvar para evitar sobrescrever alterações recentes.`
    : null;

  const activeModalAlert = staleDraftMessage ?? submitError;
  const isDeleteDialogStale =
    deleteTarget !== null && deleteTarget.expectedRevision !== currentRevision;

  // Derived in-app reminders ONLY (next 7 days from reference today; zero external notifications)
  const reminders = useMemo(
    () =>
      computeAssessmentReminders(
        assessments,
        subjects,
        EMPTY_SCHEDULE_META,
        today,
        ASSESSMENT_REMINDER_WINDOW_DAYS,
      ),
    [assessments, subjects, today],
  );

  const ungradedCount = useMemo(
    () => countUngradedAssessments(assessments),
    [assessments],
  );
  const gradedCount = assessments.length - ungradedCount;

  const overallAverage = useMemo(
    () => calculateOverallAverage(subjects, assessments),
    [subjects, assessments],
  );

  const subjectSummaries: readonly SubjectGradeSummaryRow[] = useMemo(() => {
    return filterSubjects.map((subject) => {
      const subjectAssessments = assessments.filter(
        (item) => item.subjectId === subject.id,
      );
      const graded = subjectAssessments.filter(
        (item) => item.grade !== null,
      ).length;
      const ungraded = subjectAssessments.length - graded;
      const average = calculateSubjectAverage(subjectAssessments, subject.id);
      return {
        subject,
        formattedAverage: formatGradePtBR(average),
        hasAverage: average !== null,
        gradedCount: graded,
        ungradedCount: ungraded,
      };
    });
  }, [assessments, filterSubjects]);

  const effectiveSubjectFilter = useMemo(() => {
    if (subjectFilter === "all") {
      return "all";
    }
    return filterSubjects.some((subject) => subject.id === subjectFilter)
      ? subjectFilter
      : "all";
  }, [filterSubjects, subjectFilter]);

  const filteredAssessments = useMemo(() => {
    return [...assessments]
      .filter((item) => {
        if (
          effectiveSubjectFilter !== "all" &&
          item.subjectId !== effectiveSubjectFilter
        ) {
          return false;
        }
        if (gradeFilter === "graded") {
          return item.grade !== null;
        }
        if (gradeFilter === "ungraded") {
          return item.grade === null;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.date !== b.date) {
          return b.date.localeCompare(a.date);
        }
        return a.title.localeCompare(b.title, "pt-BR");
      });
  }, [assessments, effectiveSubjectFilter, gradeFilter]);

  const activeDetailAssessment = useMemo(() => {
    if (selectedAssessmentId) {
      const match = assessments.find(
        (item) => item.id === selectedAssessmentId,
      );
      if (match) {
        return match;
      }
    }
    return reminders[0]?.assessment ?? filteredAssessments[0] ?? null;
  }, [assessments, filteredAssessments, reminders, selectedAssessmentId]);

  const activeDetailSubject = activeDetailAssessment
    ? subjectById.get(activeDetailAssessment.subjectId)
    : undefined;

  // Modal selectable subjects: active subjects only on create;
  // on edit, allow preserving the current archived subject while preventing
  // linking to any other archived subject.
  const modalSubjectOptions: readonly Subject[] = useMemo(() => {
    if (!editingItem) {
      return activeSubjects;
    }
    const currentSubject = subjectById.get(editingItem.subjectId);
    if (
      currentSubject &&
      currentSubject.status === "archived" &&
      !activeSubjects.some((s) => s.id === currentSubject.id)
    ) {
      return [currentSubject, ...activeSubjects];
    }
    return activeSubjects;
  }, [activeSubjects, editingItem, subjectById]);

  const findAssessmentRowFocusTarget = useCallback(
    (id: string | null): HTMLElement | null => {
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
        row.querySelector<HTMLElement>(`[data-sc5-edit-assessment="${id}"]`),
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
      findAssessmentRowFocusTarget(nextId),
      findAssessmentRowFocusTarget(prevId),
      clearFiltersButtonRef.current,
      addButtonRef.current,
      containerRef.current?.querySelector<HTMLElement>(
        "[data-sc5-assessment-filter]",
      ),
    ]);
  }, [findAssessmentRowFocusTarget]);

  const getModalReturnFocusTarget = useCallback(
    (): HTMLElement | null =>
      resolveFirstVisibleFocusable([
        modalTriggerRef.current,
        clearFiltersButtonRef.current,
        addButtonRef.current,
        containerRef.current?.querySelector<HTMLElement>(
          "[data-sc5-assessment-filter]",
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
    setEditingItem(null);
    const filteredActive =
      effectiveSubjectFilter !== "all" &&
      activeSubjects.some((s) => s.id === effectiveSubjectFilter)
        ? effectiveSubjectFilter
        : (activeSubjects[0]?.id ?? "");
    setSubjectId(filteredActive);
    setTitle("");
    setDate(selectedDate);
    setGradeText("");
    setWeightText("1");
    setErrors({});
    setSubmitError(null);
    setModalOpen(true);
  };

  const openEditModal = (
    assessment: Assessment,
    triggerEl: HTMLButtonElement | null,
  ) => {
    const anchorRevision = record?.revision ?? 0;
    modalTriggerRef.current = triggerEl;
    formAnchorRevisionRef.current = anchorRevision;
    setFormAnchorRevision(anchorRevision);
    setStaleSubmitRejected(false);
    setEditingItem(assessment);
    setSubjectId(assessment.subjectId);
    setTitle(assessment.title);
    setDate(assessment.date);
    setGradeText(
      assessment.grade === null ? "" : formatGradePtBR(assessment.grade),
    );
    setWeightText(formatWeightPtBR(assessment.weight));
    setErrors({});
    setSubmitError(null);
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
    setDeleteTarget({
      assessment,
      expectedRevision: record?.revision ?? 0,
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) {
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

    const nextErrors: LocalAssessmentFormErrors = {};
    const gradeResult = parseOptionalGradeInput(gradeText);
    if (!gradeResult.ok) {
      nextErrors.grade = gradeResult.error;
    }

    const weightResult = parsePositiveWeightInput(weightText);
    if (!weightResult.ok) {
      nextErrors.weight = weightResult.error;
    }

    if (!gradeResult.ok || !weightResult.ok) {
      setErrors(nextErrors);
      return;
    }

    const parsed = createAssessmentInputSchema.safeParse({
      subjectId,
      title,
      date,
      grade: gradeResult.value,
      weight: weightResult.value,
    });

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === "subjectId" && !nextErrors.subjectId) {
          nextErrors.subjectId = "Selecione uma disciplina.";
        } else if (field === "title" && !nextErrors.title) {
          nextErrors.title = issue.message;
        } else if (field === "date" && !nextErrors.date) {
          nextErrors.date = issue.message;
        } else if (field === "grade" && !nextErrors.grade) {
          nextErrors.grade = issue.message;
        } else if (field === "weight" && !nextErrors.weight) {
          nextErrors.weight = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    const chosenSubject = subjectById.get(parsed.data.subjectId);
    if (!chosenSubject) {
      setErrors({ subjectId: "Selecione uma disciplina válida." });
      return;
    }
    if (
      !canLinkNewRecordToSubject(chosenSubject) &&
      chosenSubject.id !== editingItem?.subjectId
    ) {
      setErrors({
        subjectId:
          "Disciplinas arquivadas não aceitam novos vínculos de avaliações.",
      });
      return;
    }

    setErrors({});

    if (editingItem) {
      const res = await onUpdateAssessment(
        editingItem.id,
        {
          subjectId: parsed.data.subjectId,
          title: parsed.data.title,
          date: parsed.data.date,
          grade: parsed.data.grade,
          weight: parsed.data.weight,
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
            res.errors[0] ?? "Não foi possível salvar a avaliação no IndexedDB.",
          );
        }
        setPendingModalFocusSeq((seq) => seq + 1);
        return;
      }
      setSelectedAssessmentId(editingItem.id);
      closeModal();
      return;
    }

    const res = await onCreateAssessment(parsed.data, anchoredRevision);
    if (!res.ok) {
      if (res.reason === "stale-revision") {
        setStaleSubmitRejected(true);
        const actual = res.actualRevision ?? currentRevision;
        setSubmitError(
          `Este formulário foi aberto na revisão #${anchoredRevision}, mas os dados avançaram para a revisão #${actual}. Feche e reabra os dados atuais antes de salvar para evitar sobrescrever alterações recentes.`,
        );
      } else {
        setSubmitError(
          res.errors[0] ?? "Não foi possível criar a avaliação no IndexedDB.",
        );
      }
      setPendingModalFocusSeq((seq) => seq + 1);
      return;
    }
    const created =
      res.record.academic.assessments[
        res.record.academic.assessments.length - 1
      ];
    if (created) {
      setSelectedAssessmentId(created.id);
    }
    closeModal();
  };

  const filterTabs: readonly {
    readonly value: AssessmentGradeFilter;
    readonly label: string;
    readonly count: number;
  }[] = [
    { value: "all", label: "Todas", count: assessments.length },
    { value: "graded", label: "Com nota", count: gradedCount },
    { value: "ungraded", label: "Sem nota", count: ungradedCount },
  ];

  return (
    <div
      ref={containerRef}
      data-sc5-idb-section="assessments"
      data-sc5-local-assessments={assessments.length > 0 ? "loaded" : "empty"}
      className="flex min-w-0 flex-1 flex-col gap-4"
    >
      {/* KPI summary + primary actions */}
      <section
        aria-label="Resumo e filtros de avaliações"
        className="sc5-panel flex flex-col gap-3 rounded-2xl p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight text-[var(--sc5-text)]">
              Avaliações, notas e médias ponderadas
            </h2>
            <p className="mt-0.5 text-xs font-medium text-[var(--sc5-text-muted)]">
              {isFictionalClock
                ? `Data de referência (cenário fictício): ${formatLocalDatePtBR(today)}`
                : `Data local de referência: ${formatLocalDatePtBR(today)}`}{" "}
              · Nota <strong className="text-[var(--sc5-text)]">0,00</strong>{" "}
              entra na média ponderada; nota vazia permanece como{" "}
              <strong className="text-[var(--sc5-text)]">sem nota (—)</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeSubjects.length === 0 ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={onOpenSubjects}
                  className="sc5-focus-ring sc5-press inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-xs font-semibold text-[var(--sc5-accent-ink)] hover:bg-[var(--sc5-accent-hover)] disabled:opacity-50"
                >
                  <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Cadastrar disciplina</span>
                </button>
                {subjects.length === 0 ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onLoadFixture}
                    className="sc5-focus-ring sc5-press inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-4 py-2 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] disabled:opacity-50"
                  >
                    <Database className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{copy.controls.loadFixture}</span>
                  </button>
                ) : null}
              </>
            ) : (
              <button
                ref={addButtonRef}
                type="button"
                disabled={busy}
                data-sc5-add-assessment
                onClick={(event) => openCreateModal(event.currentTarget)}
                className="sc5-focus-ring sc5-press sc5-btn-primary inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-xs font-semibold text-[var(--sc5-accent-ink)] hover:bg-[var(--sc5-accent-hover)] disabled:opacity-50 sm:text-sm"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Nova avaliação</span>
              </button>
            )}
          </div>
        </div>

        {/* Summary metrics derived from persisted records */}
        <dl className="grid grid-cols-1 gap-2.5 border-t border-[var(--sc5-border)] pt-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3.5 py-2.5">
            <dt className="text-[11px] font-semibold text-[var(--sc5-text-muted)]">
              Média geral (disciplinas ativas)
            </dt>
            <dd
              data-sc5-overall-average
              className="mt-0.5 text-lg font-bold tabular-nums text-[var(--sc5-text)]"
            >
              {formatGradePtBR(overallAverage)}
            </dd>
          </div>
          <div className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3.5 py-2.5">
            <dt className="text-[11px] font-semibold text-[var(--sc5-text-muted)]">
              Avaliações registradas
            </dt>
            <dd className="mt-0.5 text-sm font-semibold tabular-nums text-[var(--sc5-text)]">
              {assessments.length} total · {gradedCount} com nota ·{" "}
              {ungradedCount} sem nota
            </dd>
          </div>
          <div className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3.5 py-2.5">
            <dt className="text-[11px] font-semibold text-[var(--sc5-text-muted)]">
              Lembretes (próximos 7 dias)
            </dt>
            <dd
              data-sc5-reminders-count
              className="mt-0.5 text-sm font-semibold tabular-nums text-[var(--sc5-text)]"
            >
              {reminders.length}{" "}
              {reminders.length === 1
                ? "avaliação próxima"
                : "avaliações próximas"}
            </dd>
          </div>
        </dl>

        {/* Filter bar */}
        <div className="flex flex-col gap-2.5 border-t border-[var(--sc5-border)] pt-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="group"
            aria-label="Filtrar avaliações por situação da nota"
            className="flex flex-wrap items-center gap-1.5"
          >
            {filterTabs.map((tab) => {
              const active = gradeFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  data-sc5-assessment-filter={tab.value}
                  aria-pressed={active}
                  onClick={() => setGradeFilter(tab.value)}
                  className={`sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors xl:min-h-9 ${
                    active
                      ? "sc5-raised-pill border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)]"
                      : "border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="rounded-full bg-[var(--sc5-surface)] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[var(--sc5-text-muted)]">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="sc5-idb-assessment-subject-filter"
              className="shrink-0 text-xs font-semibold text-[var(--sc5-text-muted)]"
            >
              Disciplina
            </label>
            <select
              id="sc5-idb-assessment-subject-filter"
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

      {/* In-app computed reminders card (derived purely from persisted dated assessments) */}
      <section
        aria-label="Lembretes de avaliações nos próximos 7 dias"
        data-sc5-assessment-reminders
        className="sc5-panel rounded-2xl p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--sc5-accent)]">
              <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Lembretes no aplicativo (próximos 7 dias)</span>
            </span>
            <span className="rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--sc5-text-secondary)]">
              Referência: {formatLocalDatePtBR(today)}
            </span>
          </div>
          <p className="text-[11px] text-[var(--sc5-text-muted)]">
            Derivados dos registros salvos — sem notificações externas ou campos
            extras.
          </p>
        </div>

        {reminders.length === 0 ? (
          <p
            data-sc5-reminders-empty
            className="mt-3 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-3.5 text-xs text-[var(--sc5-text-secondary)]"
          >
            Nenhuma avaliação agendada entre {formatLocalDatePtBR(today)} e os 7
            dias seguintes.
          </p>
        ) : (
          <ul className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {reminders.map((reminder) => {
              const subject = subjectById.get(reminder.assessment.subjectId);
              const isSelected =
                activeDetailAssessment?.id === reminder.assessment.id;
              return (
                <li
                  key={reminder.assessment.id}
                  data-sc5-reminder-id={reminder.assessment.id}
                  className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3.5 transition-colors ${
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
                        <span>
                          {subject
                            ? formatSubjectOptionLabel(subject)
                            : reminder.subjectName}
                        </span>
                      </span>
                      <span className="rounded-full border border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--sc5-accent-soft-ink)]">
                        {formatReminderTimingPtBR(reminder.daysUntil)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[var(--sc5-text)]">
                      {reminder.assessment.title}
                    </p>
                    <p className="mt-0.5 text-xs tabular-nums text-[var(--sc5-text-muted)]">
                      {formatLocalDatePtBR(reminder.assessment.date)} · Peso{" "}
                      {formatWeightPtBR(reminder.assessment.weight)} ·{" "}
                      {reminder.assessment.grade === null
                        ? "Sem nota"
                        : `Nota ${formatGradePtBR(reminder.assessment.grade)}`}
                    </p>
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
                        onJumpToScheduleDate(reminder.assessment.date)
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

      {/* Main split: assessment list + detail & weighted subject averages */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.25fr)_360px]">
        <section
          aria-label="Lista de avaliações"
          className="sc5-panel rounded-2xl p-4 sm:p-5"
        >
          {filteredAssessments.length === 0 ? (
            <div
              data-sc5-assessments-empty
              className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-6 text-center"
            >
              <p className="text-sm font-semibold text-[var(--sc5-text)]">
                {assessments.length === 0
                  ? activeSubjects.length === 0
                    ? "Cadastre ou reative uma disciplina para criar avaliações"
                    : "Nenhuma avaliação cadastrada"
                  : "Nenhuma avaliação corresponde aos filtros atuais"}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
                {assessments.length === 0
                  ? activeSubjects.length === 0
                    ? "Avaliações precisam estar vinculadas a uma disciplina ativa. Disciplinas arquivadas preservam apenas registros históricos."
                    : "Cadastre provas, trabalhos ou seminários com peso positivo e nota opcional (0,00 a 10,00) no IndexedDB isolado."
                  : "Ajuste o filtro de disciplina ou situação da nota para visualizar os demais registros."}
              </p>
              {assessments.length > 0 ? (
                <button
                  ref={clearFiltersButtonRef}
                  type="button"
                  data-sc5-clear-assessment-filters
                  onClick={() => {
                    setSubjectFilter("all");
                    setGradeFilter("all");
                  }}
                  className="sc5-focus-ring sc5-press mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-4 py-2 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-hover)]"
                >
                  <RotateCcw
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Limpar filtros</span>
                </button>
              ) : null}
            </div>
          ) : (
            <ul className="divide-y divide-[var(--sc5-grid-line)]">
              {filteredAssessments.map((item) => {
                const subject = subjectById.get(item.subjectId);
                const isSelected = activeDetailAssessment?.id === item.id;
                const hasGrade = item.grade !== null;

                return (
                  <li
                    key={item.id}
                    data-sc5-assessment-id={item.id}
                    data-sc5-assessment-graded={hasGrade ? "true" : "false"}
                    className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedAssessmentId(item.id)}
                      className={`sc5-focus-ring sc5-press flex min-h-11 min-w-0 flex-1 flex-col items-start rounded-xl px-2.5 py-2 text-left transition-colors ${
                        isSelected
                          ? "bg-[var(--sc5-day-active-bg)] ring-1 ring-[var(--sc5-accent-soft-border)]"
                          : "hover:bg-[var(--sc5-surface-subtle)]"
                      }`}
                    >
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="break-words text-sm font-semibold text-[var(--sc5-text)]">
                          {item.title}
                        </span>
                        {hasGrade ? (
                          <span
                            data-sc5-assessment-grade-badge={item.id}
                            className="inline-flex items-center gap-1 rounded-full border border-[var(--sc5-resolved-border)] bg-[var(--sc5-resolved-surface)] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--sc5-resolved-heading)]"
                          >
                            <CheckCircle2
                              className="h-3 w-3 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Nota {formatGradePtBR(item.grade)}</span>
                          </span>
                        ) : (
                          <span
                            data-sc5-assessment-grade-badge={item.id}
                            className="inline-flex items-center rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--sc5-text-secondary)]"
                          >
                            Sem nota (—)
                          </span>
                        )}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--sc5-text-muted)]">
                        <span className="inline-flex items-center gap-1.5 font-medium text-[var(--sc5-text-secondary)]">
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
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          Data: {formatLocalDatePtBR(item.date)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          Peso {formatWeightPtBR(item.weight)}
                        </span>
                      </span>
                    </button>

                    <div className="flex flex-wrap items-center gap-1.5 pl-2 sm:shrink-0 sm:pl-0">
                      <button
                        type="button"
                        data-sc5-assessment-schedule-link={item.id}
                        onClick={() => onJumpToScheduleDate(item.date)}
                        className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)] hover:text-[var(--sc5-text)] xl:min-h-9"
                      >
                        <CalendarDays
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Ver na agenda</span>
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        data-sc5-edit-assessment={item.id}
                        onClick={(event) =>
                          openEditModal(item, event.currentTarget)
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
                        data-sc5-delete-assessment={item.id}
                        onClick={(event) =>
                          requestDeleteAssessment(item, event.currentTarget)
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

        {/* Detail & weighted averages by subject */}
        <aside
          aria-label="Detalhes da avaliação e médias por disciplina"
          data-sc5-assessment-detail
          className="sc5-panel flex flex-col gap-5 rounded-2xl p-5"
        >
          {activeDetailAssessment ? (
            <div className="space-y-3">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
                  DETALHES DA AVALIAÇÃO
                </p>
                <h3 className="mt-1 break-words text-lg font-semibold tracking-tight text-[var(--sc5-text)]">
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
                  <span>
                    {activeDetailSubject
                      ? formatSubjectOptionLabel(activeDetailSubject)
                      : "Disciplina"}
                  </span>
                </p>
              </div>

              <dl className="space-y-2 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--sc5-text-muted)]">Data</dt>
                  <dd className="font-semibold tabular-nums text-[var(--sc5-text)]">
                    {formatLocalDatePtBR(activeDetailAssessment.date)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--sc5-text-muted)]">Peso</dt>
                  <dd className="font-semibold tabular-nums text-[var(--sc5-text)]">
                    {formatWeightPtBR(activeDetailAssessment.weight)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--sc5-text-muted)]">Nota</dt>
                  <dd
                    data-sc5-assessment-detail-grade
                    className="font-semibold tabular-nums text-[var(--sc5-text)]"
                  >
                    {activeDetailAssessment.grade === null
                      ? "Sem nota registrada (—)"
                      : formatGradePtBR(activeDetailAssessment.grade)}
                  </dd>
                </div>
              </dl>
            </div>
          ) : (
            <p className="text-xs text-[var(--sc5-text-secondary)]">
              Selecione uma avaliação para visualizar os detalhes do registro.
            </p>
          )}

          {/* Weighted averages by subject (distinguishing 0,00 from —) */}
          <div className="border-t border-[var(--sc5-border)] pt-4">
            <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
              MÉDIAS PONDERADAS POR DISCIPLINA
            </p>
            {subjectSummaries.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--sc5-text-secondary)]">
                Cadastre disciplinas e avaliações com nota para visualizar
                médias ponderadas.
              </p>
            ) : (
              <ul
                data-sc5-subject-averages-list
                className="mt-2.5 divide-y divide-[var(--sc5-grid-line)]"
              >
                {subjectSummaries.map((row) => (
                  <li
                    key={row.subject.id}
                    data-sc5-subject-average-row={row.subject.id}
                    className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 font-semibold text-[var(--sc5-text)]">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: row.subject.color }}
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          {formatSubjectOptionLabel(row.subject)}
                        </span>
                      </p>
                      <p className="mt-0.5 text-[11px] tabular-nums text-[var(--sc5-text-muted)]">
                        {row.gradedCount} com nota · {row.ungradedCount} sem
                        nota
                      </p>
                    </div>
                    <span
                      data-sc5-subject-average-value={row.subject.id}
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                        row.hasAverage
                          ? "border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)]"
                          : "border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-muted)]"
                      }`}
                    >
                      {row.formattedAverage}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>

      {/* Create / Edit Assessment Dialog */}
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
                    {editingItem ? "Editar avaliação" : "Nova avaliação"}
                  </Dialog.Title>
                  <Dialog.Description className="mt-1 text-xs text-[var(--sc5-text-secondary)]">
                    Informe disciplina, data, peso positivo e nota opcional (0 a
                    10). Deixe a nota vazia quando ainda não houver correção.
                  </Dialog.Description>
                </div>
                <Dialog.Close asChild>
                  <button
                    ref={modalCloseButtonRef}
                    type="button"
                    disabled={busy}
                    aria-label="Fechar formulário de avaliação"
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
                    htmlFor="sc5-idb-asmt-subject"
                    className="block text-xs font-semibold text-[var(--sc5-text)]"
                  >
                    Disciplina *
                  </label>
                  <select
                    id="sc5-idb-asmt-subject"
                    value={subjectId}
                    onChange={(event) => setSubjectId(event.target.value)}
                    aria-invalid={Boolean(errors.subjectId)}
                    aria-describedby={
                      errors.subjectId
                        ? "sc5-idb-asmt-subject-error"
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
                      id="sc5-idb-asmt-subject-error"
                      role="alert"
                      className="mt-1 text-xs font-medium text-[var(--sc5-conflict-heading)]"
                    >
                      {errors.subjectId}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="sc5-idb-asmt-title"
                    className="block text-xs font-semibold text-[var(--sc5-text)]"
                  >
                    Título *
                  </label>
                  <input
                    id="sc5-idb-asmt-title"
                    type="text"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Ex.: Prova 2 — Integrais"
                    aria-invalid={Boolean(errors.title)}
                    aria-describedby={
                      errors.title ? "sc5-idb-asmt-title-error" : undefined
                    }
                    className="sc5-focus-ring mt-1 min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm text-[var(--sc5-text)]"
                  />
                  {errors.title ? (
                    <p
                      id="sc5-idb-asmt-title-error"
                      role="alert"
                      className="mt-1 text-xs font-medium text-[var(--sc5-conflict-heading)]"
                    >
                      {errors.title}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="sc5-idb-asmt-date"
                    className="block text-xs font-semibold text-[var(--sc5-text)]"
                  >
                    Data (AAAA-MM-DD) *
                  </label>
                  <input
                    id="sc5-idb-asmt-date"
                    type="date"
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                    aria-invalid={Boolean(errors.date)}
                    aria-describedby={
                      errors.date ? "sc5-idb-asmt-date-error" : undefined
                    }
                    className="sc5-focus-ring mt-1 min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm tabular-nums text-[var(--sc5-text)]"
                  />
                  {errors.date ? (
                    <p
                      id="sc5-idb-asmt-date-error"
                      role="alert"
                      className="mt-1 text-xs font-medium text-[var(--sc5-conflict-heading)]"
                    >
                      {errors.date}
                    </p>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="sc5-idb-asmt-grade"
                      className="block text-xs font-semibold text-[var(--sc5-text)]"
                    >
                      Nota (0 a 10, opcional)
                    </label>
                    <input
                      id="sc5-idb-asmt-grade"
                      type="text"
                      inputMode="decimal"
                      value={gradeText}
                      onChange={(event) => setGradeText(event.target.value)}
                      placeholder="Ex.: 8,5 ou 0 (vazio = sem nota)"
                      aria-invalid={Boolean(errors.grade)}
                      aria-describedby={
                        errors.grade ? "sc5-idb-asmt-grade-error" : undefined
                      }
                      className="sc5-focus-ring mt-1 min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm tabular-nums text-[var(--sc5-text)]"
                    />
                    {errors.grade ? (
                      <p
                        id="sc5-idb-asmt-grade-error"
                        role="alert"
                        className="mt-1 text-xs font-medium text-[var(--sc5-conflict-heading)]"
                      >
                        {errors.grade}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="sc5-idb-asmt-weight"
                      className="block text-xs font-semibold text-[var(--sc5-text)]"
                    >
                      Peso (&gt; 0) *
                    </label>
                    <input
                      id="sc5-idb-asmt-weight"
                      type="text"
                      inputMode="decimal"
                      value={weightText}
                      onChange={(event) => setWeightText(event.target.value)}
                      placeholder="Ex.: 2 ou 1,5"
                      aria-invalid={Boolean(errors.weight)}
                      aria-describedby={
                        errors.weight ? "sc5-idb-asmt-weight-error" : undefined
                      }
                      className="sc5-focus-ring mt-1 min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm tabular-nums text-[var(--sc5-text)]"
                    />
                    {errors.weight ? (
                      <p
                        id="sc5-idb-asmt-weight-error"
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
            ? `A avaliação "${deleteTarget.assessment.title}" (${formatLocalDatePtBR(deleteTarget.assessment.date)}) será removida permanentemente do IndexedDB isolado.${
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
          if (deleteTarget) {
            const targetId = deleteTarget.assessment.id;
            const anchoredRevision = deleteTarget.expectedRevision;
            setDeleteTarget(null);
            setPendingDeleteFocusSeq((seq) => seq + 1);
            void onDeleteAssessment(targetId, anchoredRevision);
          }
        }}
      />
    </div>
  );
}
