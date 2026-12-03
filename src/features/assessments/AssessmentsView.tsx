"use client";

import type { ContextFormProps } from "@/features/workspaces/navigation";

import { announce } from "@/components/layout/action-events";
import { Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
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
} from "@/components/ui";
import {
  calculateSubjectAcademicSummaries,
  formatGradePtBR,
  formatLocalDatePtBR,
  formatSubjectOptionLabel,
  getActiveSubjects,
  getTodayLocalDate,
  parseOptionalGradeInput,
  parsePositiveWeightInput,
} from "@/lib/domain";
import { createAssessmentInputSchema } from "@/lib/validation";
import { useStudyCore } from "@/state";
import type { Assessment } from "@/types";

type GradeFilter = "all" | "graded" | "ungraded";

interface AssessmentFormErrors {
  subjectId?: string;
  title?: string;
  date?: string;
  grade?: string;
  weight?: string;
}

export function AssessmentsView({ onQuickClose, quickOrigin, initialSubjectId, initialDate, onSaved, initialRecord }: ContextFormProps & { initialRecord?: Assessment } = {}) {
  const { state, dispatch } = useStudyCore();
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>("all");

  const [modalOpen, setOpen] = useState(Boolean(onQuickClose));
  function setModalOpen(open: boolean) {
    setOpen(open);
    if (!open) onQuickClose?.();
  }
  const [editingItem, setEditingItem] = useState<Assessment | null>(initialRecord ?? null);

  const [subjectId, setSubjectId] = useState(() => onQuickClose ? initialRecord?.subjectId ?? initialSubjectId ?? getActiveSubjects(state.envelope.subjects)[0]?.id ?? "" : "");
  const [title, setTitle] = useState(initialRecord?.title ?? "");
  const [date, setDate] = useState(() => onQuickClose ? initialRecord?.date ?? initialDate ?? getTodayLocalDate() : "");
  const [gradeText, setGradeText] = useState(initialRecord?.grade == null ? "" : formatGradePtBR(initialRecord.grade));
  const [weightText, setWeightText] = useState(String(initialRecord?.weight ?? 1).replace(".", ","));
  const [errors, setErrors] = useState<AssessmentFormErrors>({});

  const [deleteTarget, setDeleteTarget] = useState<Assessment | null>(null);

  if (state.status === "loading") {
    return <LoadingSkeleton label="Carregando avaliações..." />;
  }

  const today = getTodayLocalDate();
  const activeSubjects = getActiveSubjects(state.envelope.subjects);
  const subjectById = new Map(
    state.envelope.subjects.map((subject) => [subject.id, subject]),
  );
  const summaries = calculateSubjectAcademicSummaries(state.envelope, today);

  const filteredAssessments = [...state.envelope.assessments]
    .filter((item) => {
      if (subjectFilter !== "all" && item.subjectId !== subjectFilter) {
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
    .sort((a, b) => b.date.localeCompare(a.date));

  const selectableSubjectsForForm =
    editingItem &&
    subjectById.get(editingItem.subjectId)?.status === "archived"
      ? [subjectById.get(editingItem.subjectId)!, ...activeSubjects]
      : activeSubjects;

  const openCreateModal = () => {
    setEditingItem(null);
    setSubjectId(activeSubjects[0]?.id ?? "");
    setTitle("");
    setDate(today);
    setGradeText("");
    setWeightText("1");
    setErrors({});
    setModalOpen(true);
  };

  const openEditModal = (assessment: Assessment) => {
    setEditingItem(assessment);
    setSubjectId(assessment.subjectId);
    setTitle(assessment.title);
    setDate(assessment.date);
    setGradeText(assessment.grade === null ? "" : formatGradePtBR(assessment.grade));
    setWeightText(String(assessment.weight).replace(".", ","));
    setErrors({});
    setModalOpen(true);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: AssessmentFormErrors = {};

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

    const id = editingItem?.id ?? crypto.randomUUID();
    if (editingItem) {
      dispatch({
        type: "UPDATE_ASSESSMENT",
        id: editingItem.id,
        input: parsed.data,
      });
    } else {
      dispatch({
        type: "ADD_ASSESSMENT",
        id,
        input: parsed.data,
      });
    }
    announce(editingItem ? "Avaliação atualizada." : "Avaliação cadastrada.");
    if (onSaved) onSaved(id, parsed.data.date, parsed.data.subjectId);
    else setModalOpen(false);
  };

  const form = (
      <ModalDialog
        restoreFocusTo={quickOrigin}
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editingItem ? "Editar avaliação" : "Nova avaliação"}
        description="Deixe a nota vazia caso a avaliação ainda não tenha sido corrigida."
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <FormField
            id="assessment-subject"
            label="Disciplina"
            required
            error={errors.subjectId}
          >
            <Select
              id="assessment-subject"
              value={subjectId}
              onValueChange={(value) => setSubjectId(value)}
              hasError={Boolean(errors.subjectId)}
              aria-describedby={errors.subjectId ? "assessment-subject-error" : undefined}
            >
              {selectableSubjectsForForm.map((subject) => (
                <SelectOption key={subject.id} value={subject.id}>
                  {formatSubjectOptionLabel(subject)}
                </SelectOption>
              ))}
            </Select>
          </FormField>

          <FormField id="assessment-title" label="Título" required error={errors.title}>
            <Input
              id="assessment-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Ex.: Prova 1"
              hasError={Boolean(errors.title)}
              aria-describedby={errors.title ? "assessment-title-error" : undefined}
              required
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField id="assessment-date" label="Data" required error={errors.date}>
              <DatePicker
                id="assessment-date"
                value={date}
                onValueChange={setDate}
                hasError={Boolean(errors.date)}
                aria-describedby={errors.date ? "assessment-date-error" : undefined}
                required
              />
            </FormField>

            <FormField
              id="assessment-grade"
              label="Nota (0 a 10)"
              hint="Vazio = sem nota"
              error={errors.grade}
            >
              <Input
                id="assessment-grade"
                type="text"
                inputMode="decimal"
                value={gradeText}
                onChange={(event) => setGradeText(event.target.value)}
                placeholder="Ex.: 8,50"
                hasError={Boolean(errors.grade)}
                aria-describedby={
                  errors.grade ? "assessment-grade-error" : "assessment-grade-hint"
                }
              />
            </FormField>

            <FormField id="assessment-weight" label="Peso" required error={errors.weight}>
              <Input
                id="assessment-weight"
                type="text"
                inputMode="decimal"
                value={weightText}
                onChange={(event) => setWeightText(event.target.value)}
                placeholder="Ex.: 1"
                hasError={Boolean(errors.weight)}
                aria-describedby={errors.weight ? "assessment-weight-error" : undefined}
                required
              />
            </FormField>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit">
              {editingItem ? "Salvar alterações" : "Cadastrar avaliação"}
            </Button>
          </div>
        </form>
      </ModalDialog>
  );
  if (onQuickClose) return form;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Organização acadêmica"
        title="Notas e avaliações"
        description="Registre notas e pesos e confira as médias de cada disciplina."
        actions={
          <Button onClick={openCreateModal} disabled={activeSubjects.length === 0}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nova avaliação
          </Button>
        }
      />

      {summaries.length > 0 ? (
        <Card>
          <SectionHeader
            title="Médias ponderadas por disciplina"
            description="Notas zero entram na média. Avaliações sem nota não entram no cálculo."
          />
          <CardContent className="grid grid-cols-1 gap-3 pt-4 sm:grid-cols-2 lg:grid-cols-3">
            {summaries.map((item) => (
              <div
                key={item.subject.id}
                className="flex items-center justify-between gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: item.subject.color }}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 break-words text-sm font-medium text-[var(--text-primary)]">
                      {item.subject.name}
                    </span>
                    {item.subject.status === "archived" ? (
                      <Badge variant="archived">Arquivada</Badge>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs tabular-nums text-[var(--text-muted)]">
                    {item.gradedCount} com nota · {item.ungradedCount} sem nota
                  </p>
                </div>
                <span className="shrink-0 text-base font-semibold tabular-nums text-[var(--text-primary)]">
                  {item.formattedAverage}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <div className="flex flex-col gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:p-4 md:flex-row md:items-end md:justify-between">
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField id="filter-assessment-subject" label="Filtrar por disciplina">
            <Select
              id="filter-assessment-subject"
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

          <FormField id="filter-assessment-grade" label="Situação da nota">
            <Select
              id="filter-assessment-grade"
              value={gradeFilter}
              onValueChange={(value) => setGradeFilter(value as GradeFilter)}
            >
              <SelectOption value="all">Todas</SelectOption>
              <SelectOption value="graded">Com nota lançada</SelectOption>
              <SelectOption value="ungraded">Sem nota (—)</SelectOption>
            </Select>
          </FormField>
        </div>

        <p role="status" className="text-xs tabular-nums text-[var(--text-muted)]">
          Exibindo {filteredAssessments.length} de {state.envelope.assessments.length}
        </p>
      </div>

      {state.lastActionError ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-sm text-[var(--status-danger-text)]"
        >
          {state.lastActionError}
        </div>
      ) : null}

      {activeSubjects.length === 0 ? (
        <EmptyState
          title="Cadastre uma disciplina ativa primeiro"
          description="Você precisa de ao menos uma disciplina ativa para lançar avaliações."
          action={
            <Link
              href="/disciplinas"
              className="inline-flex h-9 items-center justify-center rounded-md bg-[var(--accent-primary)] px-3.5 text-sm font-medium text-white hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)]"
            >
              Ir para Disciplinas
            </Link>
          }
        />
      ) : filteredAssessments.length === 0 ? (
        <EmptyState
          title="Nenhuma avaliação registrada"
          description="Adicione provas, trabalhos ou seminários com peso positivo e nota opcional (0 a 10)."
          action={
            <Button onClick={openCreateModal}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Cadastrar avaliação
            </Button>
          }
        />
      ) : (
        <Card>
          <SectionHeader title="Avaliações registradas" />
          <CardContent className="p-0">
            <ul className="divide-y divide-[var(--border-subtle)]">
              {filteredAssessments.map((assessment) => {
                const subject = subjectById.get(assessment.subjectId);
                return (
                  <li
                    key={assessment.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: subject?.color ?? "#64748B" }}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 break-words text-sm font-semibold text-[var(--text-primary)]">
                          {assessment.title}
                        </span>
                        {assessment.grade === null ? (
                          <Badge variant="default">Sem nota (—)</Badge>
                        ) : assessment.grade === 0 ? (
                          <Badge variant="danger" className="tabular-nums">
                            Nota: 0,00
                          </Badge>
                        ) : (
                          <Badge variant="indigo" className="tabular-nums">
                            Nota: {formatGradePtBR(assessment.grade)}
                          </Badge>
                        )}
                        {subject?.status === "archived" ? (
                          <Badge variant="archived">Arquivada</Badge>
                        ) : null}
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">
                        {subject?.name ?? "Disciplina"} · Data:{" "}
                        <span className="tabular-nums text-[var(--text-secondary)]">
                          {formatLocalDatePtBR(assessment.date)}
                        </span>{" "}
                        · Peso:{" "}
                        <span className="tabular-nums text-[var(--text-secondary)]">
                          {String(assessment.weight).replace(".", ",")}
                        </span>
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={`Editar avaliação ${assessment.title}`}
                        onClick={() => openEditModal(assessment)}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Editar
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Excluir avaliação ${assessment.title}`}
                        className="text-[var(--status-danger-text)] hover:bg-[var(--status-danger-bg)]"
                        onClick={() => setDeleteTarget(assessment)}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Excluir
                      </Button>
                    </div>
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
        title="Excluir avaliação"
        description={`Tem certeza que deseja excluir a avaliação "${deleteTarget?.title ?? ""}"?`}
        confirmLabel="Excluir avaliação"
        confirmVariant="danger"
        onConfirm={() => {
          if (deleteTarget) {
            dispatch({ type: "DELETE_ASSESSMENT", id: deleteTarget.id });
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
