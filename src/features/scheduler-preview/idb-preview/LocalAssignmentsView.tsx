"use client";

import * as Dialog from "@radix-ui/react-dialog";
import {
  AlertTriangle,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Circle,
  Database,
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
  canLinkNewRecordToSubject,
  formatLocalDatePtBR,
  formatSubjectOptionLabel,
  getActiveSubjects,
  isAssignmentOverdue,
} from "@/lib/domain";
import type {
  Assignment,
  AssignmentPriority,
  AssignmentStatus,
  CreateAssignmentInput,
  LocalDateString,
  Subject,
  UpdateAssignmentInput,
} from "@/types";
import {
  DailyWorkConfirmDialog,
  isVisibleFocusableElement,
  resolveFirstVisibleFocusable,
} from "../components/DailyWorkConfirmDialog";
import {
  filterAndSortAssignments,
  validateDailyAssignmentInput,
  type AssignmentStatusFilter,
  type DailyAssignmentFormErrors,
} from "../engine/daily-work";
import type { SchedulerCopy } from "../i18n/pt-BR";
import type { CivilDate, SchedulerTheme } from "../types";
import { createEmptyAcademicEnvelope } from "./controller";
import type { IdbCommitResult, IdbWorkspaceSnapshotRecord } from "./types";

const PRIORITY_LABELS: Record<AssignmentPriority, string> = {
  high: "Alta",
  medium: "Média",
  low: "Baixa",
};

export interface LocalAssignmentsViewProps {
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
  readonly onCreateAssignment: (
    input: CreateAssignmentInput,
    expectedRevision: number,
  ) => Promise<IdbCommitResult>;
  readonly onUpdateAssignment: (
    assignmentId: string,
    input: UpdateAssignmentInput,
    expectedRevision: number,
  ) => Promise<IdbCommitResult>;
  readonly onToggleAssignmentStatus: (
    assignmentId: string,
    expectedRevision: number,
  ) => Promise<IdbCommitResult>;
  readonly onDeleteAssignment: (
    assignmentId: string,
    expectedRevision: number,
  ) => Promise<IdbCommitResult>;
  readonly onRejectStaleDraft: (message: string) => Promise<void>;
}

/**
 * Persistent local-preview Atividades view backed by the single IndexedDB
 * snapshot and revision-checked atomic commits (zero optimistic success).
 */
export function LocalAssignmentsView({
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
  onCreateAssignment,
  onUpdateAssignment,
  onToggleAssignmentStatus,
  onDeleteAssignment,
  onRejectStaleDraft,
}: LocalAssignmentsViewProps) {
  const currentRevision = record?.revision ?? 0;
  const academic = useMemo(
    () => record?.academic ?? createEmptyAcademicEnvelope(),
    [record],
  );
  const subjects = academic.subjects;
  const assignments = academic.assignments;

  const activeSubjects = useMemo(
    () => getActiveSubjects([...subjects]),
    [subjects],
  );
  const subjectById = useMemo(
    () => new Map(subjects.map((subject) => [subject.id, subject])),
    [subjects],
  );

  // Filter dropdown includes active subjects plus archived subjects that hold historical assignments
  const filterSubjects = useMemo(() => {
    const referencedIds = new Set(assignments.map((item) => item.subjectId));
    return subjects.filter(
      (subject) =>
        subject.status === "active" || referencedIds.has(subject.id),
    );
  }, [assignments, subjects]);

  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] =
    useState<AssignmentStatusFilter>("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Assignment | null>(null);
  const [formAnchorRevision, setFormAnchorRevision] = useState<number | null>(
    null,
  );
  const [staleSubmitRejected, setStaleSubmitRejected] = useState(false);
  const [subjectId, setSubjectId] = useState("");
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState<CivilDate>(selectedDate);
  const [priority, setPriority] = useState<AssignmentPriority>("medium");
  const [status, setStatus] = useState<AssignmentStatus>("pending");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<DailyAssignmentFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pendingModalFocusSeq, setPendingModalFocusSeq] = useState(0);

  const [deleteTarget, setDeleteTarget] = useState<{
    readonly assignment: Assignment;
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
    !assignments.some((item) => item.id === editingItem.id);

  const staleDraftMessage = isDraftStale
    ? editedItemRemoved
      ? `Este formulário foi aberto na revisão #${formAnchorRevision}, mas os dados avançaram para a revisão #${currentRevision} e esta atividade não existe mais. Feche para revisar a lista atualizada.`
      : `Este formulário foi aberto na revisão #${formAnchorRevision}, mas os dados avançaram para a revisão #${currentRevision}. Feche e reabra os dados atuais antes de salvar para evitar sobrescrever alterações recentes.`
    : null;

  const activeModalAlert = staleDraftMessage ?? submitError;
  const isDeleteDialogStale =
    deleteTarget !== null && deleteTarget.expectedRevision !== currentRevision;

  const counts = useMemo(() => {
    let pending = 0;
    let overdue = 0;
    let completed = 0;
    for (const item of assignments) {
      if (item.status === "completed") {
        completed += 1;
      } else {
        pending += 1;
        if (isAssignmentOverdue(item, today)) {
          overdue += 1;
        }
      }
    }
    return { total: assignments.length, pending, overdue, completed };
  }, [assignments, today]);

  const effectiveSubjectFilter = useMemo(() => {
    if (subjectFilter === "all") {
      return "all";
    }
    return filterSubjects.some((subject) => subject.id === subjectFilter)
      ? subjectFilter
      : "all";
  }, [filterSubjects, subjectFilter]);

  const filteredAssignments = useMemo(
    () =>
      filterAndSortAssignments(
        assignments,
        { subjectId: effectiveSubjectFilter, status: statusFilter },
        today,
      ),
    [assignments, effectiveSubjectFilter, statusFilter, today],
  );

  // Modal selectable subjects: active subjects only on create;
  // on edit, also allow keeping the current archived subject while preventing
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

  const findAssignmentRowFocusTarget = useCallback(
    (id: string | null): HTMLElement | null => {
      if (!id || !containerRef.current) {
        return null;
      }
      const row = containerRef.current.querySelector<HTMLElement>(
        `[data-sc5-assignment-id="${id}"]`,
      );
      if (!row) {
        return null;
      }
      return resolveFirstVisibleFocusable([
        row.querySelector<HTMLElement>(`[data-sc5-delete-assignment="${id}"]`),
        row.querySelector<HTMLElement>(`[data-sc5-toggle-assignment="${id}"]`),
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
      findAssignmentRowFocusTarget(nextId),
      findAssignmentRowFocusTarget(prevId),
      clearFiltersButtonRef.current,
      addButtonRef.current,
      containerRef.current?.querySelector<HTMLElement>(
        "[data-sc5-assignment-filter]",
      ),
    ]);
  }, [findAssignmentRowFocusTarget]);

  const getModalReturnFocusTarget = useCallback(
    (): HTMLElement | null =>
      resolveFirstVisibleFocusable([
        modalTriggerRef.current,
        clearFiltersButtonRef.current,
        addButtonRef.current,
        containerRef.current?.querySelector<HTMLElement>(
          "[data-sc5-assignment-filter]",
        ),
      ]),
    [],
  );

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
    setDueDate(selectedDate);
    setPriority("medium");
    setStatus("pending");
    setDescription("");
    setErrors({});
    setSubmitError(null);
    setModalOpen(true);
  };

  const openEditModal = (
    assignment: Assignment,
    triggerEl: HTMLButtonElement | null,
  ) => {
    const anchorRevision = record?.revision ?? 0;
    modalTriggerRef.current = triggerEl;
    formAnchorRevisionRef.current = anchorRevision;
    setFormAnchorRevision(anchorRevision);
    setStaleSubmitRejected(false);
    setEditingItem(assignment);
    setSubjectId(assignment.subjectId);
    setTitle(assignment.title);
    setDueDate(assignment.dueDate);
    setPriority(assignment.priority);
    setStatus(assignment.status);
    setDescription(assignment.description ?? "");
    setErrors({});
    setSubmitError(null);
    setModalOpen(true);
  };

  const requestDeleteAssignment = (
    assignment: Assignment,
    triggerEl: HTMLButtonElement | null,
  ) => {
    const index = filteredAssignments.findIndex(
      (row) => row.id === assignment.id,
    );
    deleteTriggerRef.current = triggerEl;
    deleteNeighborIdsRef.current = {
      nextId: index >= 0 ? (filteredAssignments[index + 1]?.id ?? null) : null,
      prevId: index > 0 ? (filteredAssignments[index - 1]?.id ?? null) : null,
    };
    setDeleteTarget({
      assignment,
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

    const validation = validateDailyAssignmentInput({
      subjectId,
      title,
      dueDate,
      priority,
      status,
      description,
    });
    if (!validation.ok) {
      setErrors(validation.errors);
      return;
    }

    const chosenSubject = subjectById.get(validation.data.subjectId);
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
          "Disciplinas arquivadas não aceitam novos vínculos de atividades.",
      });
      return;
    }

    setErrors({});

    if (editingItem) {
      const res = await onUpdateAssignment(
        editingItem.id,
        {
          subjectId: validation.data.subjectId,
          title: validation.data.title,
          dueDate: validation.data.dueDate,
          priority: validation.data.priority,
          status: validation.data.status ?? editingItem.status,
          description: validation.data.description,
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
            res.errors[0] ?? "Não foi possível salvar a atividade no IndexedDB.",
          );
        }
        setPendingModalFocusSeq((seq) => seq + 1);
        return;
      }
      closeModal();
      return;
    }

    const res = await onCreateAssignment(validation.data, anchoredRevision);
    if (!res.ok) {
      if (res.reason === "stale-revision") {
        setStaleSubmitRejected(true);
        const actual = res.actualRevision ?? currentRevision;
        setSubmitError(
          `Este formulário foi aberto na revisão #${anchoredRevision}, mas os dados avançaram para a revisão #${actual}. Feche e reabra os dados atuais antes de salvar para evitar sobrescrever alterações recentes.`,
        );
      } else {
        setSubmitError(
          res.errors[0] ?? "Não foi possível criar a atividade no IndexedDB.",
        );
      }
      setPendingModalFocusSeq((seq) => seq + 1);
      return;
    }
    closeModal();
  };

  const statusTabs: readonly {
    readonly value: AssignmentStatusFilter;
    readonly label: string;
    readonly count: number;
  }[] = [
    { value: "all", label: "Todas", count: counts.total },
    { value: "pending", label: "Pendentes", count: counts.pending },
    { value: "overdue", label: "Atrasadas", count: counts.overdue },
    { value: "completed", label: "Concluídas", count: counts.completed },
  ];

  return (
    <div
      ref={containerRef}
      data-sc5-idb-section="assignments"
      data-sc5-daily-assignments={assignments.length > 0 ? "loaded" : "empty"}
      className="flex min-w-0 flex-1 flex-col gap-4"
    >
      {/* Top toolbar */}
      <section
        aria-label="Filtros e ações de atividades"
        className="sc5-panel flex flex-col gap-3 rounded-2xl p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight text-[var(--sc5-text)]">
              Fila persistente de atividades
            </h2>
            <p className="mt-0.5 text-xs font-medium text-[var(--sc5-text-muted)]">
              {isFictionalClock
                ? `Data de referência (cenário fictício): ${formatLocalDatePtBR(today)}`
                : `Data local de referência: ${formatLocalDatePtBR(today)}`}{" "}
              · Entregas pendentes refletem no respectivo dia em Planejar e são
              gravadas no IndexedDB isolado.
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
                data-sc5-add-assignment
                onClick={(event) => openCreateModal(event.currentTarget)}
                className="sc5-focus-ring sc5-press sc5-btn-primary inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-xs font-semibold text-[var(--sc5-accent-ink)] hover:bg-[var(--sc5-accent-hover)] disabled:opacity-50 sm:text-sm"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Nova atividade</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2.5 border-t border-[var(--sc5-border)] pt-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Status filter chips */}
          <div
            role="group"
            aria-label="Filtrar atividades por status"
            className="flex flex-wrap items-center gap-1.5"
          >
            {statusTabs.map((tab) => {
              const active = statusFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  data-sc5-assignment-filter={tab.value}
                  aria-pressed={active}
                  onClick={() => setStatusFilter(tab.value)}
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

          {/* Subject filter */}
          <div className="flex items-center gap-2">
            <label
              htmlFor="sc5-idb-assignment-subject-filter"
              className="shrink-0 text-xs font-semibold text-[var(--sc5-text-muted)]"
            >
              Disciplina
            </label>
            <select
              id="sc5-idb-assignment-subject-filter"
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

      {/* Assignment list or honest empty state */}
      <section
        aria-label="Lista de atividades"
        className="sc5-panel rounded-2xl p-4 sm:p-5"
      >
        {filteredAssignments.length === 0 ? (
          <div
            data-sc5-assignments-empty
            className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-6 text-center"
          >
            <p className="text-sm font-semibold text-[var(--sc5-text)]">
              {assignments.length === 0
                ? activeSubjects.length === 0
                  ? "Cadastre ou reative uma disciplina para criar atividades"
                  : "Nenhuma atividade cadastrada"
                : "Nenhuma atividade corresponde aos filtros atuais"}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
              {assignments.length === 0
                ? activeSubjects.length === 0
                  ? "Atividades precisam estar vinculadas a uma disciplina ativa. Disciplinas arquivadas preservam apenas registros históricos."
                  : "Crie uma atividade no IndexedDB isolado para acompanhar prazos, atrasos e entregas no Planejar."
                : "Ajuste o filtro de disciplina ou status para visualizar os demais registros."}
            </p>
            {assignments.length > 0 ? (
              <button
                ref={clearFiltersButtonRef}
                type="button"
                data-sc5-clear-assignment-filters
                onClick={() => {
                  setSubjectFilter("all");
                  setStatusFilter("all");
                }}
                className="sc5-focus-ring sc5-press mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-4 py-2 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-hover)]"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Limpar filtros</span>
              </button>
            ) : null}
          </div>
        ) : (
          <ul className="divide-y divide-[var(--sc5-grid-line)]">
            {filteredAssignments.map((item) => {
              const subject = subjectById.get(item.subjectId);
              const overdue = isAssignmentOverdue(item, today);
              const isCompleted = item.status === "completed";

              return (
                <li
                  key={item.id}
                  data-sc5-assignment-id={item.id}
                  data-sc5-assignment-status={item.status}
                  data-sc5-assignment-overdue={overdue ? "true" : "false"}
                  className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 md:flex-row md:items-start md:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <button
                      type="button"
                      disabled={busy}
                      data-sc5-toggle-assignment={item.id}
                      aria-pressed={isCompleted}
                      onClick={() => {
                        void onToggleAssignmentStatus(item.id, currentRevision);
                      }}
                      className="sc5-focus-ring sc5-press mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)] disabled:opacity-50"
                    >
                      {isCompleted ? (
                        <CheckCircle2
                          className="h-5 w-5 text-[var(--sc5-resolved-heading)]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle className="h-5 w-5" aria-hidden="true" />
                      )}
                      <span className="sr-only">
                        {isCompleted
                          ? `Reabrir atividade ${item.title}`
                          : `Concluir atividade ${item.title}`}
                      </span>
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p
                          className={`text-sm font-semibold ${
                            isCompleted
                              ? "text-[var(--sc5-text-muted)] line-through"
                              : "text-[var(--sc5-text)]"
                          }`}
                        >
                          {item.title}
                        </p>

                        {overdue ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--sc5-conflict-heading)]">
                            <AlertTriangle
                              className="h-3 w-3 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Atrasada</span>
                          </span>
                        ) : isCompleted ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sc5-resolved-border)] bg-[var(--sc5-resolved-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--sc5-resolved-heading)]">
                            <CheckCircle2
                              className="h-3 w-3 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Concluída</span>
                          </span>
                        ) : null}

                        <span className="inline-flex items-center rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--sc5-text-secondary)]">
                          Prioridade {PRIORITY_LABELS[item.priority]}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--sc5-text-muted)]">
                        <span className="inline-flex items-center gap-1.5 font-medium text-[var(--sc5-text-secondary)]">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor: subject?.color ?? "#64748B",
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
                          Prazo: {formatLocalDatePtBR(item.dueDate)}
                        </span>
                      </div>

                      {item.description ? (
                        <p className="mt-1.5 text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
                          {item.description}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {/* Row actions */}
                  <div className="flex flex-wrap items-center gap-1.5 pl-14 md:shrink-0 md:pl-0">
                    <button
                      type="button"
                      data-sc5-assignment-schedule-link={item.id}
                      onClick={() => onJumpToScheduleDate(item.dueDate)}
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
                      onClick={() => {
                        void onToggleAssignmentStatus(item.id, currentRevision);
                      }}
                      className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] disabled:opacity-50 xl:min-h-9"
                    >
                      <span>{isCompleted ? "Reabrir" : "Concluir"}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      data-sc5-edit-assignment={item.id}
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
                      data-sc5-delete-assignment={item.id}
                      onClick={(event) =>
                        requestDeleteAssignment(item, event.currentTarget)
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

      {/* Create / Edit Assignment Dialog */}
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
                    {editingItem ? "Editar atividade" : "Nova atividade"}
                  </Dialog.Title>
                  <Dialog.Description className="mt-1 text-xs text-[var(--sc5-text-secondary)]">
                    Defina disciplina ativa, prazo e prioridade. A alteração é
                    salva no IndexedDB isolado e refletida em Planejar.
                  </Dialog.Description>
                </div>
                <Dialog.Close asChild>
                  <button
                    ref={modalCloseButtonRef}
                    type="button"
                    disabled={busy}
                    aria-label="Fechar formulário de atividade"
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
                    htmlFor="sc5-idb-asgn-subject"
                    className="block text-xs font-semibold text-[var(--sc5-text)]"
                  >
                    Disciplina *
                  </label>
                  <select
                    id="sc5-idb-asgn-subject"
                    value={subjectId}
                    onChange={(event) => setSubjectId(event.target.value)}
                    aria-invalid={Boolean(errors.subjectId)}
                    aria-describedby={
                      errors.subjectId ? "sc5-idb-asgn-subject-error" : undefined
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
                      id="sc5-idb-asgn-subject-error"
                      role="alert"
                      className="mt-1 text-xs font-medium text-[var(--sc5-conflict-heading)]"
                    >
                      {errors.subjectId}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="sc5-idb-asgn-title"
                    className="block text-xs font-semibold text-[var(--sc5-text)]"
                  >
                    Título *
                  </label>
                  <input
                    id="sc5-idb-asgn-title"
                    type="text"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Ex.: Entrega do relatório técnico"
                    aria-invalid={Boolean(errors.title)}
                    aria-describedby={
                      errors.title ? "sc5-idb-asgn-title-error" : undefined
                    }
                    className="sc5-focus-ring mt-1 min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm text-[var(--sc5-text)]"
                  />
                  {errors.title ? (
                    <p
                      id="sc5-idb-asgn-title-error"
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
                      htmlFor="sc5-idb-asgn-dueDate"
                      className="block text-xs font-semibold text-[var(--sc5-text)]"
                    >
                      Prazo (AAAA-MM-DD) *
                    </label>
                    <input
                      id="sc5-idb-asgn-dueDate"
                      type="date"
                      value={dueDate}
                      onChange={(event) => setDueDate(event.target.value)}
                      aria-invalid={Boolean(errors.dueDate)}
                      aria-describedby={
                        errors.dueDate ? "sc5-idb-asgn-dueDate-error" : undefined
                      }
                      className="sc5-focus-ring mt-1 min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm tabular-nums text-[var(--sc5-text)]"
                    />
                    {errors.dueDate ? (
                      <p
                        id="sc5-idb-asgn-dueDate-error"
                        role="alert"
                        className="mt-1 text-xs font-medium text-[var(--sc5-conflict-heading)]"
                      >
                        {errors.dueDate}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="sc5-idb-asgn-priority"
                      className="block text-xs font-semibold text-[var(--sc5-text)]"
                    >
                      Prioridade *
                    </label>
                    <select
                      id="sc5-idb-asgn-priority"
                      value={priority}
                      onChange={(event) =>
                        setPriority(event.target.value as AssignmentPriority)
                      }
                      className="sc5-focus-ring mt-1 min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm text-[var(--sc5-text)]"
                    >
                      <option value="high">Alta</option>
                      <option value="medium">Média</option>
                      <option value="low">Baixa</option>
                    </select>
                  </div>
                </div>

                {editingItem ? (
                  <div>
                    <label
                      htmlFor="sc5-idb-asgn-status"
                      className="block text-xs font-semibold text-[var(--sc5-text)]"
                    >
                      Status
                    </label>
                    <select
                      id="sc5-idb-asgn-status"
                      value={status}
                      onChange={(event) =>
                        setStatus(event.target.value as AssignmentStatus)
                      }
                      className="sc5-focus-ring mt-1 min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm text-[var(--sc5-text)]"
                    >
                      <option value="pending">Pendente</option>
                      <option value="completed">Concluída</option>
                    </select>
                  </div>
                ) : null}

                <div>
                  <label
                    htmlFor="sc5-idb-asgn-description"
                    className="block text-xs font-semibold text-[var(--sc5-text)]"
                  >
                    Descrição (opcional)
                  </label>
                  <textarea
                    id="sc5-idb-asgn-description"
                    rows={3}
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="Detalhes ou critérios da entrega"
                    aria-invalid={Boolean(errors.description)}
                    aria-describedby={
                      errors.description
                        ? "sc5-idb-asgn-description-error"
                        : undefined
                    }
                    className="sc5-focus-ring mt-1 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm text-[var(--sc5-text)]"
                  />
                  {errors.description ? (
                    <p
                      id="sc5-idb-asgn-description-error"
                      role="alert"
                      className="mt-1 text-xs font-medium text-[var(--sc5-conflict-heading)]"
                    >
                      {errors.description}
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
                    {editingItem ? "Salvar alterações" : "Criar atividade"}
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
        title="Excluir atividade?"
        description={
          deleteTarget
            ? `A atividade "${deleteTarget.assignment.title}" será removida permanentemente do IndexedDB isolado e do dia ${formatLocalDatePtBR(deleteTarget.assignment.dueDate)} na agenda.${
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
            const targetId = deleteTarget.assignment.id;
            const anchoredRevision = deleteTarget.expectedRevision;
            setDeleteTarget(null);
            setPendingDeleteFocusSeq((seq) => seq + 1);
            void onDeleteAssignment(targetId, anchoredRevision);
          }
        }}
      />
    </div>
  );
}
