"use client";

import * as Dialog from "@radix-ui/react-dialog";
import {
  Archive,
  ArchiveRestore,
  BookOpen,
  CheckCircle2,
  Database,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useRef, useState, type FormEvent } from "react";
import {
  DEFAULT_SUBJECT_COLOR,
  formatStudyDurationPtBR,
  SUBJECT_COLOR_PALETTE,
} from "@/lib/domain";
import type {
  Assessment,
  Assignment,
  CreateSubjectInput,
  StudySession,
  Subject,
  UpdateSubjectInput,
} from "@/types";
import {
  calculatePreviewSubjectSummaries,
  filterPreviewSubjects,
  validatePreviewSubjectInput,
  type PreviewDeleteSubjectCheck,
  type PreviewSubjectFormErrors,
  type SubjectFilterMode,
} from "../engine/academic-tools";
import { FIXTURE_TODAY } from "../engine/fixture";
import type { SchedulerCopy } from "../i18n/pt-BR";
import type { SchedulerTheme, TimedScheduleItem } from "../types";
import {
  DailyWorkConfirmDialog,
  isVisibleFocusableElement,
  resolveFirstVisibleFocusable,
} from "./DailyWorkConfirmDialog";

export interface SubjectsAcademicViewProps {
  readonly copy: SchedulerCopy;
  readonly theme: SchedulerTheme;
  readonly fixtureLoaded: boolean;
  readonly subjects: readonly Subject[];
  readonly baseScheduleItems: readonly TimedScheduleItem[];
  readonly assignments: readonly Assignment[];
  readonly assessments: readonly Assessment[];
  readonly studySessions: readonly StudySession[];
  readonly onLoadFixture: () => void;
  readonly onAddSubject: (id: string, input: CreateSubjectInput) => void;
  readonly onUpdateSubject: (id: string, input: UpdateSubjectInput) => void;
  readonly onToggleArchiveSubject: (id: string) => void;
  readonly onDeleteSubject: (id: string) => void;
}

function generateClientId(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function SubjectsAcademicView({
  copy,
  theme,
  fixtureLoaded,
  subjects,
  baseScheduleItems,
  assignments,
  assessments,
  studySessions,
  onLoadFixture,
  onAddSubject,
  onUpdateSubject,
  onToggleArchiveSubject,
  onDeleteSubject,
}: SubjectsAcademicViewProps) {
  const [filterMode, setFilterMode] = useState<SubjectFilterMode>("active");
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(
    null,
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState<string>(DEFAULT_SUBJECT_COLOR);
  const [teacher, setTeacher] = useState("");
  const [term, setTerm] = useState("");
  const [errors, setErrors] = useState<PreviewSubjectFormErrors>({});

  const [deleteDialog, setDeleteDialog] = useState<{
    readonly subject: Subject;
    readonly check: PreviewDeleteSubjectCheck;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const addButtonRef = useRef<HTMLButtonElement | null>(null);
  const modalTriggerRef = useRef<HTMLButtonElement | null>(null);
  const deleteTriggerRef = useRef<HTMLButtonElement | null>(null);
  const deleteNeighborIdsRef = useRef<{
    nextId: string | null;
    prevId: string | null;
  }>({ nextId: null, prevId: null });

  const allSummaries = useMemo(
    () =>
      calculatePreviewSubjectSummaries(
        subjects,
        {
          baseScheduleItems,
          assignments,
          assessments,
          studySessions,
        },
        FIXTURE_TODAY,
      ),
    [subjects, baseScheduleItems, assignments, assessments, studySessions],
  );

  const activeCount = useMemo(
    () => allSummaries.filter((s) => s.subject.status === "active").length,
    [allSummaries],
  );
  const archivedCount = allSummaries.length - activeCount;

  const filteredSummaries = useMemo(
    () => filterPreviewSubjects(allSummaries, filterMode),
    [allSummaries, filterMode],
  );

  const selectedSummary = useMemo(() => {
    if (selectedSubjectId) {
      const match = allSummaries.find(
        (item) => item.subject.id === selectedSubjectId,
      );
      if (match) {
        return match;
      }
    }
    return filteredSummaries[0] ?? allSummaries[0] ?? null;
  }, [selectedSubjectId, allSummaries, filteredSummaries]);

  const openCreateModal = (triggerEl: HTMLButtonElement | null) => {
    modalTriggerRef.current = triggerEl;
    setEditingSubject(null);
    setName("");
    setColor(DEFAULT_SUBJECT_COLOR);
    setTeacher("");
    setTerm("2026.2");
    setErrors({});
    setModalOpen(true);
  };

  const openEditModal = (
    subject: Subject,
    triggerEl: HTMLButtonElement | null,
  ) => {
    modalTriggerRef.current = triggerEl;
    setEditingSubject(subject);
    setName(subject.name);
    setColor(subject.color);
    setTeacher(subject.teacher ?? "");
    setTerm(subject.term ?? "");
    setErrors({});
    setModalOpen(true);
  };

  const requestDeleteSubject = (
    subject: Subject,
    check: PreviewDeleteSubjectCheck,
    triggerEl: HTMLButtonElement | null,
  ) => {
    const index = filteredSummaries.findIndex(
      (item) => item.subject.id === subject.id,
    );
    deleteTriggerRef.current = triggerEl;
    deleteNeighborIdsRef.current = {
      nextId:
        index >= 0 ? (filteredSummaries[index + 1]?.subject.id ?? null) : null,
      prevId:
        index > 0 ? (filteredSummaries[index - 1]?.subject.id ?? null) : null,
    };
    setDeleteDialog({ subject, check });
  };

  const findSubjectRowFocusTarget = (id: string | null): HTMLElement | null => {
    if (!id || !containerRef.current) {
      return null;
    }
    const row = containerRef.current.querySelector<HTMLElement>(
      `[data-sc5-subject-id="${id}"]`,
    );
    if (!row) {
      return null;
    }
    return resolveFirstVisibleFocusable([
      row.querySelector<HTMLElement>(`[data-sc5-delete-subject="${id}"]`),
      row.querySelector<HTMLElement>("button"),
    ]);
  };

  const getDeleteReturnFocusTarget = (): HTMLElement | null => {
    if (isVisibleFocusableElement(deleteTriggerRef.current)) {
      return deleteTriggerRef.current;
    }
    const { nextId, prevId } = deleteNeighborIdsRef.current;
    return resolveFirstVisibleFocusable([
      findSubjectRowFocusTarget(nextId),
      findSubjectRowFocusTarget(prevId),
      addButtonRef.current,
      containerRef.current?.querySelector<HTMLElement>(
        "[data-sc5-subject-filter]",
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
    const validation = validatePreviewSubjectInput({
      name,
      color,
      teacher,
      term,
    });
    if (!validation.ok) {
      setErrors(validation.errors);
      return;
    }

    if (editingSubject) {
      onUpdateSubject(editingSubject.id, validation.data);
      setSelectedSubjectId(editingSubject.id);
    } else {
      const id = generateClientId("subj");
      onAddSubject(id, validation.data);
      setSelectedSubjectId(id);
      if (filterMode === "archived") {
        setFilterMode("active");
      }
    }
    setModalOpen(false);
  };

  if (!fixtureLoaded) {
    return (
      <section
        aria-label="Disciplinas da prévia"
        data-sc5-academic-subjects="unloaded"
        className="sc5-panel flex flex-1 flex-col items-start gap-4 rounded-2xl p-5 sm:p-6"
      >
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
            {copy.brand.previewBadge}
          </p>
          <h2 className="text-xl font-semibold tracking-tight text-[var(--sc5-text)]">
            Disciplinas compartilhadas em memória
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--sc5-text-secondary)]">
            Carregue o cenário fictício para criar, renomear, arquivar e testar
            a proteção de exclusão com dependências em Planejar, Atividades,
            Avaliações, Estudos e Desempenho — sem ler ou gravar dados reais.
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

  const filterTabs: readonly {
    readonly value: SubjectFilterMode;
    readonly label: string;
    readonly count: number;
  }[] = [
    { value: "active", label: "Ativas", count: activeCount },
    { value: "archived", label: "Arquivadas", count: archivedCount },
    { value: "all", label: "Todas", count: allSummaries.length },
  ];

  return (
    <div
      ref={containerRef}
      data-sc5-academic-subjects="loaded"
      className="flex min-w-0 flex-1 flex-col gap-4"
    >
      {/* Top toolbar: primary action immediately visible on phone & desktop + status filter */}
      <section
        aria-label="Filtros e ações de disciplinas"
        className="sc5-panel flex flex-col gap-3 rounded-2xl p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight text-[var(--sc5-text)]">
              Catálogo de disciplinas
            </h2>
            <p className="mt-0.5 text-xs font-medium text-[var(--sc5-text-muted)]">
              Renomear uma disciplina atualiza imediatamente referências em
              Planejar, Atividades, Avaliações, Estudos e Desempenho. Novas
              disciplinas não inventam horários automaticamente.
            </p>
          </div>

          <button
            ref={addButtonRef}
            type="button"
            data-sc5-add-subject
            onClick={(event) => openCreateModal(event.currentTarget)}
            className="sc5-focus-ring sc5-press sc5-btn-primary inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-xs font-semibold text-[var(--sc5-accent-ink)] hover:bg-[var(--sc5-accent-hover)] sm:text-sm"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Nova disciplina</span>
          </button>
        </div>

        <div
          role="group"
          aria-label="Filtrar disciplinas por status"
          className="flex flex-wrap items-center gap-1.5 border-t border-[var(--sc5-border)] pt-3"
        >
          {filterTabs.map((tab) => {
            const active = filterMode === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                data-sc5-subject-filter={tab.value}
                aria-pressed={active}
                onClick={() => setFilterMode(tab.value)}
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
      </section>

      {/* Meaningful desktop split layout (index + detail workspace); stacked on mobile */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.25fr)_360px]">
        <section
          aria-label="Lista de disciplinas"
          className="sc5-panel rounded-2xl p-4 sm:p-5"
        >
          {filteredSummaries.length === 0 ? (
            <div
              data-sc5-subjects-empty
              className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-6 text-center"
            >
              <p className="text-sm font-semibold text-[var(--sc5-text)]">
                {filterMode === "archived"
                  ? "Nenhuma disciplina arquivada"
                  : "Nenhuma disciplina neste filtro"}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
                {filterMode === "archived"
                  ? "Ao arquivar uma disciplina com histórico, ela fica preservada aqui sem aceitar novos registros."
                  : "Cadastre uma nova disciplina ou alterne para Todas para visualizar disciplinas arquivadas."}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--sc5-grid-line)]">
              {filteredSummaries.map((summary) => {
                const { subject, deleteCheck } = summary;
                const isArchived = subject.status === "archived";
                const isSelected = selectedSummary?.subject.id === subject.id;

                return (
                  <li
                    key={subject.id}
                    data-sc5-subject-id={subject.id}
                    data-sc5-subject-status={subject.status}
                    className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setSelectedSubjectId(subject.id)}
                        className={`sc5-focus-ring sc5-press flex min-h-11 min-w-0 flex-1 items-start gap-3 rounded-xl px-2.5 py-2 text-left transition-colors ${
                          isSelected
                            ? "bg-[var(--sc5-day-active-bg)] ring-1 ring-[var(--sc5-accent-soft-border)]"
                            : "hover:bg-[var(--sc5-surface-subtle)]"
                        }`}
                      >
                        <span
                          className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--sc5-border)] bg-[var(--sc5-surface)]"
                          aria-hidden="true"
                        >
                          <BookOpen
                            className="h-4 w-4"
                            style={{ color: subject.color }}
                          />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="min-w-0 break-words text-sm font-semibold text-[var(--sc5-text)]">
                              {subject.name}
                            </span>
                            {isArchived ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--sc5-text-secondary)]">
                                <Archive
                                  className="h-3 w-3 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>Arquivada</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sc5-resolved-border)] bg-[var(--sc5-resolved-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--sc5-resolved-heading)]">
                                <CheckCircle2
                                  className="h-3 w-3 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>Ativa</span>
                              </span>
                            )}
                          </span>
                          <span className="mt-1 block break-words text-xs text-[var(--sc5-text-muted)]">
                            {[subject.teacher, subject.term]
                              .filter(Boolean)
                              .join(" · ") ||
                              "Sem professor ou período informado"}
                          </span>
                          <span className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium tabular-nums text-[var(--sc5-text-secondary)]">
                            <span>Média: {summary.formattedAverage}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              Estudo:{" "}
                              {formatStudyDurationPtBR(summary.totalStudyMinutes)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              Vínculos: {deleteCheck.counts.total}
                            </span>
                          </span>
                        </span>
                      </button>

                      <div className="flex flex-wrap items-center gap-1.5 pl-2 sm:shrink-0 sm:pl-0">
                        <button
                          type="button"
                          data-sc5-edit-subject={subject.id}
                          onClick={(event) =>
                            openEditModal(subject, event.currentTarget)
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
                          data-sc5-archive-subject={subject.id}
                          onClick={() => onToggleArchiveSubject(subject.id)}
                          className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-hover)] xl:min-h-9"
                        >
                          {isArchived ? (
                            <ArchiveRestore
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <Archive
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <span>{isArchived ? "Reativar" : "Arquivar"}</span>
                        </button>

                        <button
                          type="button"
                          data-sc5-delete-subject={subject.id}
                          onClick={(event) =>
                            requestDeleteSubject(
                              subject,
                              deleteCheck,
                              event.currentTarget,
                            )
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
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Subject context detail panel */}
        <aside
          aria-label="Detalhes da disciplina selecionada"
          data-sc5-subject-detail
          className="sc5-panel flex flex-col justify-between gap-4 rounded-2xl p-5"
        >
          {selectedSummary ? (
            <div className="space-y-4">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
                  RESUMO DA DISCIPLINA
                </p>
                <div className="mt-1.5 flex items-start gap-2.5">
                  <span
                    className="mt-1 h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: selectedSummary.subject.color }}
                    aria-hidden="true"
                  />
                  <h3 className="min-w-0 break-words text-lg font-semibold tracking-tight text-[var(--sc5-text)]">
                    {selectedSummary.subject.name}
                  </h3>
                </div>
                <p className="mt-1 break-words text-xs text-[var(--sc5-text-secondary)]">
                  {[
                    selectedSummary.subject.teacher,
                    selectedSummary.subject.term,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Sem professor ou período informado"}
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-2.5 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-3.5 text-xs">
                <div>
                  <dt className="text-[var(--sc5-text-muted)]">Situação</dt>
                  <dd className="mt-0.5 font-semibold text-[var(--sc5-text)]">
                    {selectedSummary.subject.status === "archived"
                      ? "Arquivada (somente histórico)"
                      : "Ativa no semestre"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--sc5-text-muted)]">
                    Média ponderada
                  </dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-[var(--sc5-text)]">
                    {selectedSummary.formattedAverage}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--sc5-text-muted)]">
                    Blocos na agenda
                  </dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-[var(--sc5-text)]">
                    {selectedSummary.deleteCheck.counts.scheduleItems}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--sc5-text-muted)]">Atividades</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-[var(--sc5-text)]">
                    {selectedSummary.pendingAssignmentsCount} pendente(s) ·{" "}
                    {selectedSummary.completedAssignmentsCount} concluída(s)
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--sc5-text-muted)]">Avaliações</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-[var(--sc5-text)]">
                    {selectedSummary.gradedCount} com nota ·{" "}
                    {selectedSummary.ungradedCount} sem nota
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--sc5-text-muted)]">
                    Estudo registrado
                  </dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-[var(--sc5-text)]">
                    {formatStudyDurationPtBR(selectedSummary.totalStudyMinutes)}
                  </dd>
                </div>
              </dl>

              {/* Dependency & archive protection guidance */}
              <div
                data-sc5-subject-dependency-note
                className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-3 text-xs leading-relaxed text-[var(--sc5-text-secondary)]"
              >
                {selectedSummary.deleteCheck.allowed ? (
                  <p>
                    <strong className="text-[var(--sc5-text)]">
                      Sem registros vinculados:
                    </strong>{" "}
                    esta disciplina pode ser excluída com segurança mediante
                    confirmação.
                  </p>
                ) : (
                  <div className="flex items-start gap-2">
                    <ShieldAlert
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sc5-accent)]"
                      aria-hidden="true"
                    />
                    <p>{selectedSummary.deleteCheck.message}</p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <p className="text-xs text-[var(--sc5-text-secondary)]">
              Selecione uma disciplina para visualizar vínculos e resumo.
            </p>
          )}
        </aside>
      </div>

      {/* Create / Edit Subject Dialog */}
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
                    {editingSubject ? "Editar disciplina" : "Nova disciplina"}
                  </Dialog.Title>
                  <Dialog.Description className="mt-1 text-xs text-[var(--sc5-text-secondary)]">
                    {editingSubject
                      ? "Atualize nome, cor, professor ou período. O novo nome reflete em toda a prévia."
                      : "Crie uma disciplina em memória sem inventar horários automáticos na agenda."}
                  </Dialog.Description>
                </div>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label="Fechar formulário de disciplina"
                    className="sc5-focus-ring sc5-press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </Dialog.Close>
              </div>

              <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="sc5-subj-name"
                    className="block text-xs font-semibold text-[var(--sc5-text)]"
                  >
                    Nome da disciplina *
                  </label>
                  <input
                    id="sc5-subj-name"
                    type="text"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Ex.: Engenharia de Software II"
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={
                      errors.name ? "sc5-subj-name-error" : undefined
                    }
                    className="sc5-focus-ring mt-1 min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm text-[var(--sc5-text)]"
                  />
                  {errors.name ? (
                    <p
                      id="sc5-subj-name-error"
                      role="alert"
                      className="mt-1 text-xs font-medium text-[var(--sc5-conflict-heading)]"
                    >
                      {errors.name}
                    </p>
                  ) : null}
                </div>

                <div>
                  <p className="block text-xs font-semibold text-[var(--sc5-text)]">
                    Cor de identificação
                  </p>
                  <div
                    role="group"
                    aria-label="Escolher cor da disciplina"
                    className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4"
                  >
                    {SUBJECT_COLOR_PALETTE.map((option) => {
                      const selected =
                        color.toLowerCase() === option.value.toLowerCase();
                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setColor(option.value)}
                          className={`sc5-focus-ring sc5-press flex min-h-11 items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
                            selected
                              ? "border-[var(--sc5-accent)] bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)]"
                              : "border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)]"
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 shrink-0 rounded-full"
                            style={{ backgroundColor: option.value }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{option.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="sc5-subj-teacher"
                      className="block text-xs font-semibold text-[var(--sc5-text)]"
                    >
                      Professor(a) (opcional)
                    </label>
                    <input
                      id="sc5-subj-teacher"
                      type="text"
                      value={teacher}
                      onChange={(event) => setTeacher(event.target.value)}
                      placeholder="Ex.: Profa. Ana Ribeiro"
                      aria-invalid={Boolean(errors.teacher)}
                      aria-describedby={
                        errors.teacher ? "sc5-subj-teacher-error" : undefined
                      }
                      className="sc5-focus-ring mt-1 min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm text-[var(--sc5-text)]"
                    />
                    {errors.teacher ? (
                      <p
                        id="sc5-subj-teacher-error"
                        role="alert"
                        className="mt-1 text-xs font-medium text-[var(--sc5-conflict-heading)]"
                      >
                        {errors.teacher}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="sc5-subj-term"
                      className="block text-xs font-semibold text-[var(--sc5-text)]"
                    >
                      Período (opcional)
                    </label>
                    <input
                      id="sc5-subj-term"
                      type="text"
                      value={term}
                      onChange={(event) => setTerm(event.target.value)}
                      placeholder="Ex.: 2026.2"
                      aria-invalid={Boolean(errors.term)}
                      aria-describedby={
                        errors.term ? "sc5-subj-term-error" : undefined
                      }
                      className="sc5-focus-ring mt-1 min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-2 text-sm text-[var(--sc5-text)]"
                    />
                    {errors.term ? (
                      <p
                        id="sc5-subj-term-error"
                        role="alert"
                        className="mt-1 text-xs font-medium text-[var(--sc5-conflict-heading)]"
                      >
                        {errors.term}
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
                    {editingSubject ? "Salvar alterações" : "Criar disciplina"}
                  </button>
                </div>
              </form>
            </Dialog.Content>
          </div>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Safe delete or blocked-dependency guidance dialog */}
      <DailyWorkConfirmDialog
        open={deleteDialog !== null}
        theme={theme}
        title={
          deleteDialog?.check.allowed
            ? "Excluir disciplina?"
            : "Exclusão bloqueada por registros vinculados"
        }
        description={
          deleteDialog
            ? deleteDialog.check.allowed
              ? `A disciplina "${deleteDialog.subject.name}" não possui registros vinculados e será removida desta sessão em memória.`
              : (deleteDialog.check.message ?? "")
            : ""
        }
        cancelLabel={deleteDialog?.check.allowed ? "Cancelar" : "Entendi"}
        confirmLabel="Confirmar exclusão"
        hideConfirmButton={!(deleteDialog?.check.allowed ?? false)}
        secondaryActionLabel={
          deleteDialog &&
          !deleteDialog.check.allowed &&
          deleteDialog.subject.status === "active"
            ? "Arquivar disciplina"
            : undefined
        }
        onSecondaryAction={
          deleteDialog &&
          !deleteDialog.check.allowed &&
          deleteDialog.subject.status === "active"
            ? () => onToggleArchiveSubject(deleteDialog.subject.id)
            : undefined
        }
        getReturnFocusTarget={getDeleteReturnFocusTarget}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteDialog(null);
          }
        }}
        onConfirm={
          deleteDialog?.check.allowed
            ? () => {
                onDeleteSubject(deleteDialog.subject.id);
                setDeleteDialog(null);
              }
            : undefined
        }
      />
    </div>
  );
}
