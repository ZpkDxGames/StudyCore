"use client";

import * as Dialog from "@radix-ui/react-dialog";
import {
  AlertTriangle,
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
import { useMemo, useRef, useState, type FormEvent } from "react";
import {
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
  Subject,
  UpdateAssignmentInput,
} from "@/types";
import {
  filterAndSortAssignments,
  validateDailyAssignmentInput,
  type AssignmentStatusFilter,
  type DailyAssignmentFormErrors,
} from "../engine/daily-work";
import { FIXTURE_TODAY } from "../engine/fixture";
import type { SchedulerCopy } from "../i18n/pt-BR";
import type { CivilDate, SchedulerTheme } from "../types";
import {
  DailyWorkConfirmDialog,
  isVisibleFocusableElement,
  resolveFirstVisibleFocusable,
} from "./DailyWorkConfirmDialog";

export interface AssignmentsDailyViewProps {
  readonly copy: SchedulerCopy;
  readonly theme: SchedulerTheme;
  readonly fixtureLoaded: boolean;
  readonly subjects: readonly Subject[];
  readonly assignments: readonly Assignment[];
  readonly selectedDate: CivilDate;
  readonly onLoadFixture: () => void;
  readonly onAddAssignment: (id: string, input: CreateAssignmentInput) => void;
  readonly onUpdateAssignment: (
    id: string,
    input: UpdateAssignmentInput,
  ) => void;
  readonly onToggleAssignmentStatus: (id: string) => void;
  readonly onDeleteAssignment: (id: string) => void;
  readonly onJumpToScheduleDate: (date: CivilDate) => void;
}

const PRIORITY_LABELS: Record<AssignmentPriority, string> = {
  high: "Alta",
  medium: "Média",
  low: "Baixa",
};

function generateClientId(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function AssignmentsDailyView({
  copy,
  theme,
  fixtureLoaded,
  subjects,
  assignments,
  selectedDate,
  onLoadFixture,
  onAddAssignment,
  onUpdateAssignment,
  onToggleAssignmentStatus,
  onDeleteAssignment,
  onJumpToScheduleDate,
}: AssignmentsDailyViewProps) {
  const today = FIXTURE_TODAY;
  const activeSubjects = useMemo(() => getActiveSubjects([...subjects]), [subjects]);
  const subjectById = useMemo(
    () => new Map(subjects.map((subject) => [subject.id, subject])),
    [subjects],
  );

  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<AssignmentStatusFilter>("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Assignment | null>(null);
  const [subjectId, setSubjectId] = useState("");
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState<CivilDate>(selectedDate);
  const [priority, setPriority] = useState<AssignmentPriority>("medium");
  const [status, setStatus] = useState<AssignmentStatus>("pending");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<DailyAssignmentFormErrors>({});

  const [deleteTarget, setDeleteTarget] = useState<Assignment | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const addButtonRef = useRef<HTMLButtonElement | null>(null);
  const clearFiltersButtonRef = useRef<HTMLButtonElement | null>(null);
  const deleteTriggerRef = useRef<HTMLButtonElement | null>(null);
  const deleteNeighborIdsRef = useRef<{
    nextId: string | null;
    prevId: string | null;
  }>({ nextId: null, prevId: null });
  const modalTriggerRef = useRef<HTMLButtonElement | null>(null);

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

  const filteredAssignments = useMemo(
    () =>
      filterAndSortAssignments(
        assignments,
        { subjectId: subjectFilter, status: statusFilter },
        today,
      ),
    [assignments, subjectFilter, statusFilter, today],
  );

  const openCreateModal = (triggerEl: HTMLButtonElement | null) => {
    modalTriggerRef.current = triggerEl;
    setEditingItem(null);
    setSubjectId(
      subjectFilter !== "all" ? subjectFilter : (activeSubjects[0]?.id ?? ""),
    );
    setTitle("");
    setDueDate(selectedDate);
    setPriority("medium");
    setStatus("pending");
    setDescription("");
    setErrors({});
    setModalOpen(true);
  };

  const openEditModal = (
    assignment: Assignment,
    triggerEl: HTMLButtonElement | null,
  ) => {
    modalTriggerRef.current = triggerEl;
    setEditingItem(assignment);
    setSubjectId(assignment.subjectId);
    setTitle(assignment.title);
    setDueDate(assignment.dueDate);
    setPriority(assignment.priority);
    setStatus(assignment.status);
    setDescription(assignment.description ?? "");
    setErrors({});
    setModalOpen(true);
  };

  const requestDeleteAssignment = (
    assignment: Assignment,
    triggerEl: HTMLButtonElement | null,
  ) => {
    const index = filteredAssignments.findIndex((row) => row.id === assignment.id);
    deleteTriggerRef.current = triggerEl;
    deleteNeighborIdsRef.current = {
      nextId: index >= 0 ? (filteredAssignments[index + 1]?.id ?? null) : null,
      prevId: index > 0 ? (filteredAssignments[index - 1]?.id ?? null) : null,
    };
    setDeleteTarget(assignment);
  };

  const findAssignmentRowFocusTarget = (
    id: string | null,
  ): HTMLElement | null => {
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
  };

  const getDeleteReturnFocusTarget = (): HTMLElement | null => {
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
  };

  const getModalReturnFocusTarget = (): HTMLElement | null =>
    resolveFirstVisibleFocusable([
      modalTriggerRef.current,
      clearFiltersButtonRef.current,
      addButtonRef.current,
    ]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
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

    if (editingItem) {
      onUpdateAssignment(editingItem.id, validation.data);
    } else {
      onAddAssignment(generateClientId("asgn"), validation.data);
    }
    setModalOpen(false);
  };

  if (!fixtureLoaded) {
    return (
      <section
        aria-label="Atividades da prévia"
        data-sc5-daily-assignments="unloaded"
        className="sc5-panel flex flex-1 flex-col items-start gap-4 rounded-2xl p-5 sm:p-6"
      >
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
            {copy.brand.previewBadge}
          </p>
          <h2 className="text-xl font-semibold tracking-tight text-[var(--sc5-text)]">
            Atividades isoladas em memória
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--sc5-text-secondary)]">
            Carregue o cenário fictício (7–13 de dezembro) para testar criação,
            edição, conclusão, reabertura, filtros, atrasos e sincronização
            imediata com os dias da agenda — sem ler ou alterar dados reais do
            StudyCore. Recarregar a página reinicia esta prévia.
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
      data-sc5-daily-assignments="loaded"
      className="flex min-w-0 flex-1 flex-col gap-4"
    >
      {/* Top toolbar: summary, filters, and primary create CTA */}
      <section
        aria-label="Filtros e ações de atividades"
        className="sc5-panel flex flex-col gap-3 rounded-2xl p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight text-[var(--sc5-text)]">
              Fila de atividades
            </h2>
            <p className="mt-0.5 text-xs font-medium text-[var(--sc5-text-muted)]">
              Relógio fictício: {formatLocalDatePtBR(today)} · Entregas pendentes
              aparecem automaticamente na faixa Dia Todo do respectivo dia em
              Planejar.
            </p>
          </div>

          <button
            ref={addButtonRef}
            type="button"
            data-sc5-add-assignment
            onClick={(event) => openCreateModal(event.currentTarget)}
            className="sc5-focus-ring sc5-press sc5-btn-primary inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-xs font-semibold text-[var(--sc5-accent-ink)] hover:bg-[var(--sc5-accent-hover)] sm:text-sm"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Nova atividade</span>
          </button>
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
              htmlFor="sc5-assignment-subject-filter"
              className="shrink-0 text-xs font-semibold text-[var(--sc5-text-muted)]"
            >
              Disciplina
            </label>
            <select
              id="sc5-assignment-subject-filter"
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
                ? "Nenhuma atividade cadastrada"
                : "Nenhuma atividade corresponde aos filtros atuais"}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
              {assignments.length === 0
                ? "Crie uma atividade fictícia para vê-la sincronizada no dia correspondente da agenda."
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
                      data-sc5-toggle-assignment={item.id}
                      aria-pressed={isCompleted}
                      onClick={() => onToggleAssignmentStatus(item.id)}
                      className="sc5-focus-ring sc5-press mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)]"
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
                          <span>{subject?.name ?? "Disciplina"}</span>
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
                      <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Ver na agenda</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleAssignmentStatus(item.id)}
                      className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] xl:min-h-9"
                    >
                      <span>{isCompleted ? "Reabrir" : "Concluir"}</span>
                    </button>

                    <button
                      type="button"
                      data-sc5-edit-assignment={item.id}
                      onClick={(event) => openEditModal(item, event.currentTarget)}
                      className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)] xl:min-h-9"
                    >
                      <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Editar</span>
                    </button>

                    <button
                      type="button"
                      data-sc5-delete-assignment={item.id}
                      onClick={(event) =>
                        requestDeleteAssignment(item, event.currentTarget)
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

      {/* Create / Edit Assignment Dialog (validates via existing createAssignmentInputSchema) */}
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
                    {editingItem ? "Editar atividade" : "Nova atividade"}
                  </Dialog.Title>
                  <Dialog.Description className="mt-1 text-xs text-[var(--sc5-text-secondary)]">
                    Defina disciplina, prazo e prioridade. Alterações em
                    atividades pendentes atualizam o dia correspondente na
                    agenda.
                  </Dialog.Description>
                </div>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label="Fechar formulário de atividade"
                    className="sc5-focus-ring sc5-press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </Dialog.Close>
              </div>

              <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="sc5-asgn-subject"
                    className="block text-xs font-semibold text-[var(--sc5-text)]"
                  >
                    Disciplina *
                  </label>
                  <select
                    id="sc5-asgn-subject"
                    value={subjectId}
                    onChange={(event) => setSubjectId(event.target.value)}
                    aria-invalid={Boolean(errors.subjectId)}
                    aria-describedby={
                      errors.subjectId ? "sc5-asgn-subject-error" : undefined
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
                      id="sc5-asgn-subject-error"
                      role="alert"
                      className="mt-1 text-xs font-medium text-[var(--sc5-conflict-heading)]"
                    >
                      {errors.subjectId}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="sc5-asgn-title"
                    className="block text-xs font-semibold text-[var(--sc5-text)]"
                  >
                    Título *
                  </label>
                  <input
                    id="sc5-asgn-title"
                    type="text"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Ex.: Entrega do relatório técnico"
                    aria-invalid={Boolean(errors.title)}
                    aria-describedby={
                      errors.title ? "sc5-asgn-title-error" : undefined
                    }
                    className="sc5-focus-ring mt-1 min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm text-[var(--sc5-text)]"
                  />
                  {errors.title ? (
                    <p
                      id="sc5-asgn-title-error"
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
                      htmlFor="sc5-asgn-dueDate"
                      className="block text-xs font-semibold text-[var(--sc5-text)]"
                    >
                      Prazo (AAAA-MM-DD) *
                    </label>
                    <input
                      id="sc5-asgn-dueDate"
                      type="date"
                      value={dueDate}
                      onChange={(event) => setDueDate(event.target.value)}
                      aria-invalid={Boolean(errors.dueDate)}
                      aria-describedby={
                        errors.dueDate ? "sc5-asgn-dueDate-error" : undefined
                      }
                      className="sc5-focus-ring mt-1 min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm tabular-nums text-[var(--sc5-text)]"
                    />
                    {errors.dueDate ? (
                      <p
                        id="sc5-asgn-dueDate-error"
                        role="alert"
                        className="mt-1 text-xs font-medium text-[var(--sc5-conflict-heading)]"
                      >
                        {errors.dueDate}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="sc5-asgn-priority"
                      className="block text-xs font-semibold text-[var(--sc5-text)]"
                    >
                      Prioridade *
                    </label>
                    <select
                      id="sc5-asgn-priority"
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
                      htmlFor="sc5-asgn-status"
                      className="block text-xs font-semibold text-[var(--sc5-text)]"
                    >
                      Status
                    </label>
                    <select
                      id="sc5-asgn-status"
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
                    htmlFor="sc5-asgn-description"
                    className="block text-xs font-semibold text-[var(--sc5-text)]"
                  >
                    Descrição (opcional)
                  </label>
                  <textarea
                    id="sc5-asgn-description"
                    rows={3}
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="Detalhes ou critérios da entrega"
                    aria-invalid={Boolean(errors.description)}
                    aria-describedby={
                      errors.description ? "sc5-asgn-description-error" : undefined
                    }
                    className="sc5-focus-ring mt-1 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm text-[var(--sc5-text)]"
                  />
                  {errors.description ? (
                    <p
                      id="sc5-asgn-description-error"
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
                      className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-subtle)] px-4 py-2 text-sm font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-hover)]"
                    >
                      Cancelar
                    </button>
                  </Dialog.Close>
                  <button
                    type="submit"
                    className="sc5-focus-ring sc5-press sc5-btn-primary inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--sc5-accent)] px-5 py-2 text-sm font-semibold text-[var(--sc5-accent-ink)] hover:bg-[var(--sc5-accent-hover)]"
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
            ? `A atividade "${deleteTarget.title}" será removida desta sessão em memória e do dia ${formatLocalDatePtBR(deleteTarget.dueDate)} na agenda.`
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
            onDeleteAssignment(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
