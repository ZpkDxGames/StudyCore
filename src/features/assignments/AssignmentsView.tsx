"use client";

import { announce } from "@/components/layout/action-events";

import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  EmptyState,
  FormField,
  Input,
  LoadingSkeleton,
  ModalDialog,
  PageHeader,
  SectionHeader,
  Select,
  SelectOption,
  DatePicker,
  Textarea,
} from "@/components/ui";
import {
  formatLocalDatePtBR,
  formatSubjectOptionLabel,
  getActiveSubjects,
  getTodayLocalDate,
  isAssignmentOverdue,
} from "@/lib/domain";
import { cn } from "@/lib/utils";
import { createAssignmentInputSchema } from "@/lib/validation";
import { useStudyCore } from "@/state";
import type { Assignment, AssignmentPriority, AssignmentStatus } from "@/types";

type StatusFilter = "all" | "pending" | "overdue" | "completed";

interface AssignmentFormErrors {
  subjectId?: string;
  title?: string;
  dueDate?: string;
  description?: string;
}

const FORM_SELECT_CLASS = "study-control min-h-11 w-full min-w-0 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]";

const PRIORITY_LABELS: Record<AssignmentPriority, string> = {
  low: "Prioridade baixa",
  medium: "Prioridade média",
  high: "Prioridade alta",
};

const PRIORITY_VARIANTS: Record<AssignmentPriority, "default" | "warning" | "danger"> = {
  low: "default",
  medium: "warning",
  high: "danger",
};

export function AssignmentsView({ onQuickClose, quickOrigin }: { onQuickClose?: () => void; quickOrigin?: HTMLElement | null } = {}) {
  const { state, dispatch } = useStudyCore();
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const [modalOpen, setOpen] = useState(Boolean(onQuickClose));
  function setModalOpen(open: boolean) {
    setOpen(open);
    if (!open) onQuickClose?.();
  }
  const [editingItem, setEditingItem] = useState<Assignment | null>(null);

  const [subjectId, setSubjectId] = useState(() => onQuickClose ? getActiveSubjects(state.envelope.subjects)[0]?.id ?? "" : "");
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState(() => onQuickClose ? getTodayLocalDate() : "");
  const [priority, setPriority] = useState<AssignmentPriority>("medium");
  const [status, setStatus] = useState<AssignmentStatus>("pending");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<AssignmentFormErrors>({});

  const [deleteTarget, setDeleteTarget] = useState<Assignment | null>(null);

  const [lastToggle, setLastToggle] = useState<{ id: string; status: AssignmentStatus } | null>(null);
  const focusResult = useRef(false);
  const changedItem = lastToggle && state.envelope.assignments.find(item =>
    item.id === lastToggle.id && item.status === lastToggle.status);
  useEffect(() => {
    if (focusResult.current && changedItem) {
      document.getElementById("assignment-undo")?.focus();
      focusResult.current = false;
    }
  }, [changedItem]);

  function changeStatus(item: Assignment) {
    const next = item.status === "pending" ? "completed" : "pending";
    focusResult.current = true;
    setLastToggle({ id: item.id, status: next });
    dispatch({ type: "SET_ASSIGNMENT_STATUS", id: item.id, status: next });
  }

  if (state.status === "loading") {
    return <LoadingSkeleton label="Carregando atividades..." />;
  }

  const today = getTodayLocalDate();
  const activeSubjects = getActiveSubjects(state.envelope.subjects);
  const subjectById = new Map(
    state.envelope.subjects.map((subject) => [subject.id, subject]),
  );

  const filteredAssignments = [...state.envelope.assignments]
    .filter((item) => {
      if (subjectFilter !== "all" && item.subjectId !== subjectFilter) {
        return false;
      }
      const overdue = isAssignmentOverdue(item, today);
      if (statusFilter === "pending") {
        return item.status === "pending";
      }
      if (statusFilter === "overdue") {
        return overdue;
      }
      if (statusFilter === "completed") {
        return item.status === "completed";
      }
      return true;
    })
    .sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === "pending" ? -1 : 1;
      }
      return a.dueDate.localeCompare(b.dueDate);
    });

  const selectableSubjectsForForm =
    editingItem &&
    subjectById.get(editingItem.subjectId)?.status === "archived"
      ? [subjectById.get(editingItem.subjectId)!, ...activeSubjects]
      : activeSubjects;

  const openCreateModal = () => {
    setEditingItem(null);
    setSubjectId(activeSubjects[0]?.id ?? "");
    setTitle("");
    setDueDate(today);
    setPriority("medium");
    setStatus("pending");
    setDescription("");
    setErrors({});
    setModalOpen(true);
  };

  const openEditModal = (assignment: Assignment) => {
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

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = createAssignmentInputSchema.safeParse({
      subjectId,
      title,
      dueDate,
      priority,
      status,
      description: description.trim() || undefined,
    });

    if (!parsed.success) {
      const nextErrors: AssignmentFormErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === "subjectId" && !nextErrors.subjectId) {
          nextErrors.subjectId = "Selecione uma disciplina.";
        } else if (field === "title" && !nextErrors.title) {
          nextErrors.title = issue.message;
        } else if (field === "dueDate" && !nextErrors.dueDate) {
          nextErrors.dueDate = issue.message;
        } else if (field === "description" && !nextErrors.description) {
          nextErrors.description = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    if (editingItem) {
      dispatch({
        type: "UPDATE_ASSIGNMENT",
        id: editingItem.id,
        input: parsed.data,
      });
    } else {
      dispatch({
        type: "ADD_ASSIGNMENT",
        id: crypto.randomUUID(),
        input: parsed.data,
      });
    }
    announce(editingItem ? "Atividade atualizada." : "Atividade cadastrada.");
    setModalOpen(false);
  };

  const form = (
      <ModalDialog
        restoreFocusTo={quickOrigin}
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editingItem ? "Editar atividade" : "Nova atividade"}
        description="Defina a disciplina, prazo e prioridade da atividade."
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <FormField
            id="assignment-subject"
            label="Disciplina"
            required
            error={errors.subjectId}
          >
            <select
              className={FORM_SELECT_CLASS}
              required
              id="assignment-subject"
              value={subjectId}
              onChange={event => setSubjectId(event.target.value)}
              aria-invalid={Boolean(errors.subjectId)}
              aria-describedby={errors.subjectId ? "assignment-subject-error" : undefined}
            >
              {selectableSubjectsForForm.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {formatSubjectOptionLabel(subject)}
                </option>
              ))}
            </select>
          </FormField>

          <FormField id="assignment-title" label="Título" required error={errors.title}>
            <Input
              id="assignment-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Ex.: Entrega do relatório técnico"
              hasError={Boolean(errors.title)}
              aria-describedby={errors.title ? "assignment-title-error" : undefined}
              required
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="assignment-dueDate" label="Prazo" required error={errors.dueDate}>
              <DatePicker
                id="assignment-dueDate"
                value={dueDate}
                onValueChange={setDueDate}
                hasError={Boolean(errors.dueDate)}
                aria-describedby={errors.dueDate ? "assignment-dueDate-error" : undefined}
                required
              />
            </FormField>

            <FormField id="assignment-priority" label="Prioridade" required>
              <select
                required
                className={FORM_SELECT_CLASS}
                id="assignment-priority"
                value={priority}
                onChange={(event) =>
                  setPriority(event.target.value as AssignmentPriority)
                }
              >
                <option value="low">Baixa</option>
                <option value="medium">Média</option>
                <option value="high">Alta</option>
              </select>
            </FormField>

            <FormField id="assignment-status" label="Status" required>
              <select
                required
                className={FORM_SELECT_CLASS}
                id="assignment-status"
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as AssignmentStatus)
                }
              >
                <option value="pending">Pendente</option>
                <option value="completed">Concluída</option>
              </select>
            </FormField>
          </div>

          <FormField
            id="assignment-description"
            label="Descrição"
            error={errors.description}
          >
            <Textarea
              id="assignment-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Observações ou critérios da entrega (opcional)"
              hasError={Boolean(errors.description)}
              aria-describedby={
                errors.description ? "assignment-description-error" : undefined
              }
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit">
              {editingItem ? "Salvar alterações" : "Cadastrar atividade"}
            </Button>
          </div>
        </form>
      </ModalDialog>
  );
  if (onQuickClose) return form;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Mesa do dia"
        title="Atividades"
        description="Pendentes por prazo, seguidas das concluídas."
        actions={
          <Button onClick={openCreateModal} disabled={activeSubjects.length === 0}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nova atividade
          </Button>
        }
      />

      <div className="flex flex-col gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:p-4 md:flex-row md:items-end md:justify-between">
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField id="filter-assignment-subject" label="Filtrar por disciplina">
            <Select
              id="filter-assignment-subject"
              value={subjectFilter}
              onValueChange={(value) => setSubjectFilter(value)}
            >
              <SelectOption value="all">Todas as disciplinas</SelectOption>
              {state.envelope.subjects.map((subject) => (
                <SelectOption key={subject.id} value={subject.id}>
                  {formatSubjectOptionLabel(subject)}
                </SelectOption>
              ))}
            </Select>
          </FormField>

          <FormField id="filter-assignment-status" label="Filtrar por status">
            <Select
              id="filter-assignment-status"
              value={statusFilter}
              onValueChange={(value) => setStatusFilter(value as StatusFilter)}
            >
              <SelectOption value="all">Todos os status</SelectOption>
              <SelectOption value="pending">Pendentes</SelectOption>
              <SelectOption value="overdue">Atrasadas</SelectOption>
              <SelectOption value="completed">Concluídas</SelectOption>
            </Select>
          </FormField>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 md:justify-end">
          {(subjectFilter !== "all" || statusFilter !== "all") && <Button variant="ghost" onClick={() => { setSubjectFilter("all"); setStatusFilter("all"); document.getElementById("filter-assignment-subject")?.focus(); }}>Limpar filtros</Button>}
          <span role="status" className="text-xs tabular-nums text-[var(--text-muted)]">
            Exibindo {filteredAssignments.length} de {state.envelope.assignments.length}
          </span>
        </div>
      </div>

      <div role="status" aria-atomic="true" className="break-words text-sm text-[var(--text-secondary)] empty:hidden">
        {changedItem && `${changedItem.status === "completed" ? "Atividade concluída" : "Atividade reaberta"}: ${changedItem.title}. ${filteredAssignments.some(item => item.id === changedItem.id) ? (changedItem.status === "completed" ? "Na fila de concluídas." : "Na fila de pendentes, por prazo.") : "Fora dos filtros atuais."}`}
      </div>
      {changedItem && <Button id="assignment-undo" variant="outline" onClick={() => changeStatus(changedItem)}>Desfazer alteração</Button>}

      {state.lastActionError ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-sm text-[var(--status-danger-text)]"
        >
          {state.lastActionError}
        </div>
      ) : null}

      {activeSubjects.length === 0 && state.envelope.assignments.length === 0 ? (
        <EmptyState
          title="Cadastre uma disciplina ativa primeiro"
          description="Para criar novas atividades, é necessário ter pelo menos uma disciplina ativa."
          action={
            <Link
              href="/disciplinas"
              className="inline-flex h-9 items-center justify-center rounded-md bg-[var(--accent-primary)] px-3.5 text-sm font-medium text-white hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)]"
            >
              Ir para Disciplinas
            </Link>
          }
        />
      ) : filteredAssignments.length === 0 ? (
        <EmptyState
          title="Nenhuma atividade encontrada"
          description="Não há atividades para os filtros selecionados. Cadastre uma nova entrega ou ajuste os filtros."
          action={
            <Button onClick={openCreateModal} disabled={!activeSubjects.length}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Cadastrar atividade
            </Button>
          }
        />
      ) : (
        <Card>
          <SectionHeader title="Lista de entregas" />
          <CardContent className="p-0">
            <ul className="divide-y divide-[var(--border-subtle)]">
              {filteredAssignments.map((assignment) => {
                const subject = subjectById.get(assignment.subjectId);
                const overdue = isAssignmentOverdue(assignment, today);
                const completed = assignment.status === "completed";
                return (
                  <li
                    key={assignment.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <button
                        type="button"
                        onClick={() => changeStatus(assignment)}
                        aria-label={
                          completed
                            ? `Marcar "${assignment.title}" como pendente`
                            : `Marcar "${assignment.title}" como concluída`
                        }
                        className="mt-0.5 inline-flex h-11 w-11 shrink-0  items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface-hover)] hover:text-[var(--accent-soft-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                      >
                        {completed ? (
                          <CheckCircle2
                            className="h-5 w-5 text-[var(--status-success-text)]"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle className="h-5 w-5" aria-hidden="true" />
                        )}
                      </button>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              "min-w-0 break-words text-sm font-semibold",
                              completed
                                ? "line-through text-[var(--text-muted)]"
                                : "text-[var(--text-primary)]",
                            )}
                          >
                            {assignment.title}
                          </span>
                          {overdue ? (
                            <Badge variant="danger">
                              <AlertCircle className="h-3 w-3" aria-hidden="true" />
                              Atrasada
                            </Badge>
                          ) : completed ? (
                            <Badge variant="success">Concluída</Badge>
                          ) : (
                            <span className="sr-only">Pendente</span>
                          )}
                          {assignment.priority !== "low" && !completed ? (
                            <Badge variant={PRIORITY_VARIANTS[assignment.priority]}>
                              {PRIORITY_LABELS[assignment.priority]}
                            </Badge>
                          ) : null}
                          {subject?.status === "archived" ? (
                            <Badge variant="archived">Arquivada</Badge>
                          ) : null}
                        </div>

                        <p className="break-words text-xs text-[var(--text-muted)]">
                          <span
                            className="mr-1.5 inline-block h-2 w-2 rounded-full"
                            style={{ backgroundColor: subject?.color ?? "#64748B" }}
                            aria-hidden="true"
                          />
                          {subject?.name ?? "Disciplina"} ·{" "}
                          {assignment.priority === "low" || completed
                            ? `${PRIORITY_LABELS[assignment.priority]} · `
                            : ""}
                          Prazo:{" "}
                          <span className="font-medium tabular-nums text-[var(--text-secondary)]">
                            {formatLocalDatePtBR(assignment.dueDate)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <details className="min-w-0 pl-14 sm:max-w-64 sm:pl-0">
                      <summary aria-label={`Opções da atividade ${assignment.title}`} className="w-fit cursor-pointer rounded px-2 py-3 text-sm text-[var(--accent-text)] focus-visible:outline-2">Opções</summary>
                      {assignment.description ? (
                          <p className="break-words text-xs text-[var(--text-secondary)]">
                            {assignment.description}
                          </p>
                        ) : null}
                      <div className="flex flex-wrap gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label={`Editar atividade ${assignment.title}`}
                          onClick={() => openEditModal(assignment)}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Editar
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Excluir atividade ${assignment.title}`}
                          className="text-[var(--status-danger-text)] hover:bg-[var(--status-danger-bg)]"
                          onClick={() => setDeleteTarget(assignment)}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Excluir
                        </Button>
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}

      {form}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
          }
        }}
        title="Excluir atividade"
        description={`Tem certeza que deseja excluir a atividade "${deleteTarget?.title ?? ""}"?`}
        confirmLabel="Excluir atividade"
        confirmVariant="danger"
        onConfirm={() => {
          if (deleteTarget) {
            dispatch({ type: "DELETE_ASSIGNMENT", id: deleteTarget.id });
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
