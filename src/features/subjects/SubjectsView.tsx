"use client";

import { useWorkspaceParams, navigateWorkspace } from "../workspaces/navigation";
import { SubjectWorkspace } from "./SubjectWorkspace";
import { Archive, ArchiveRestore, BookOpen, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  FormField,
  Input,
  LoadingSkeleton,
  ModalDialog,
  PageHeader,
  SegmentedControl,
} from "@/components/ui";
import {
  calculateSubjectAcademicSummaries,
  canDeleteSubject,
  DEFAULT_SUBJECT_COLOR,
  formatStudyDurationPtBR,
  getTodayLocalDate,
  SUBJECT_COLOR_PALETTE,
} from "@/lib/domain";
import { cn } from "@/lib/utils";
import { createSubjectInputSchema } from "@/lib/validation";
import { useStudyCore } from "@/state";
import type { DeleteSubjectCheck, Subject } from "@/types";

type SubjectFilter = "active" | "archived" | "all";

interface SubjectFormErrors {
  name?: string;
  teacher?: string;
  term?: string;
}

export function SubjectsView() {
  const params = useWorkspaceParams();
  const { state, dispatch } = useStudyCore();
  const filterParam = params.get("filtro");
  const filter: SubjectFilter = filterParam === "all" || filterParam === "archived" ? filterParam : "active";
  const setFilter = (value: SubjectFilter) => navigateWorkspace({ filtro: value, disciplina: null, aba: null, registro: null });
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);

  const [name, setName] = useState("");
  const [color, setColor] = useState<string>(DEFAULT_SUBJECT_COLOR);
  const [teacher, setTeacher] = useState("");
  const [term, setTerm] = useState("");
  const [errors, setErrors] = useState<SubjectFormErrors>({});

  const [deleteTarget, setDeleteTarget] = useState<{
    subject: Subject;
    check: DeleteSubjectCheck;
  } | null>(null);

  if (state.status === "loading") {
    return <LoadingSkeleton label="Carregando disciplinas..." />;
  }

  const today = getTodayLocalDate();
  const allSummaries = calculateSubjectAcademicSummaries(state.envelope, today);
  const selected = allSummaries.find(s => s.subject.id === params.get("disciplina"));
  const activeCount = allSummaries.filter((s) => s.subject.status === "active").length;
  const archivedCount = allSummaries.length - activeCount;

  const filteredSummaries = allSummaries.filter((item) => {
    if (filter === "active") {
      return item.subject.status === "active";
    }
    if (filter === "archived") {
      return item.subject.status === "archived";
    }
    return true;
  });

  const openCreateModal = () => {
    setEditingSubject(null);
    setName("");
    setColor(DEFAULT_SUBJECT_COLOR);
    setTeacher("");
    setTerm("");
    setErrors({});
    setModalOpen(true);
  };

  const openEditModal = (subject: Subject) => {
    setEditingSubject(subject);
    setName(subject.name);
    setColor(subject.color);
    setTeacher(subject.teacher ?? "");
    setTerm(subject.term ?? "");
    setErrors({});
    setModalOpen(true);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = createSubjectInputSchema.safeParse({
      name,
      color,
      teacher: teacher.trim() || undefined,
      term: term.trim() || undefined,
    });

    if (!parsed.success) {
      const nextErrors: SubjectFormErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === "name" && !nextErrors.name) {
          nextErrors.name = issue.message;
        } else if (field === "teacher" && !nextErrors.teacher) {
          nextErrors.teacher = issue.message;
        } else if (field === "term" && !nextErrors.term) {
          nextErrors.term = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    if (editingSubject) {
      dispatch({
        type: "UPDATE_SUBJECT",
        id: editingSubject.id,
        input: parsed.data,
      });
    } else {
      dispatch({
        type: "ADD_SUBJECT",
        id: crypto.randomUUID(),
        input: parsed.data,
      });
    }
    setModalOpen(false);
  };

  const handleRequestDelete = (subject: Subject) => {
    const check = canDeleteSubject(subject.id, state.envelope);
    setDeleteTarget({ subject, check });
  };

  return (
    <div className="space-y-5">
      <div className={selected ? "hidden lg:block" : undefined}>
      <PageHeader
        eyebrow="Organização acadêmica"
        title="Suas disciplinas"
        description="Acompanhe suas matérias, médias e pendências em um só lugar."
        actions={
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nova disciplina
          </Button>
        }
      />

      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className={cn("min-w-0 space-y-3", selected && "hidden lg:block")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          ariaLabel="Filtro de disciplinas"
          value={filter}
          onChange={setFilter}
          size="md"
          className="[&_button]:min-h-9"
          options={[
            { value: "active", label: `Ativas (${activeCount})` },
            { value: "archived", label: `Arquivadas (${archivedCount})` },
            { value: "all", label: `Todas (${allSummaries.length})` },
          ]}
        />
      </div>

      {state.lastActionError ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-sm text-[var(--status-danger-text)]"
        >
          {state.lastActionError}
        </div>
      ) : null}

      {filteredSummaries.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" aria-hidden="true" />}
          title={
            filter === "archived"
              ? "Nenhuma disciplina arquivada"
              : "Nenhuma disciplina cadastrada"
          }
          description={
            filter === "archived"
              ? "Quando você arquivar uma disciplina com histórico, ela permanecerá preservada aqui."
              : "Cadastre sua primeira disciplina para organizar atividades, avaliações e sessões de estudo."
          }
          action={
            filter !== "archived" ? (
              <Button onClick={openCreateModal}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Cadastrar disciplina
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-2">
          {filteredSummaries.map((summary) => {
            const { subject } = summary;
            const archived = subject.status === "archived";
            return (
              <Card
                key={subject.id}
                className="min-w-0"
              >
                <CardHeader className="flex-row items-start gap-3 pb-2">
                  <BookOpen className="mt-0.5 h-5 w-5 shrink-0" style={{ color: subject.color }} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="min-w-0 break-words"><button className="text-left underline" id={"disciplina-"+subject.id} onClick={() => { navigateWorkspace({ disciplina: subject.id, aba: "atividades", registro: null }); requestAnimationFrame(() => document.getElementById("subject-heading")?.focus()); }}>{subject.name}</button></CardTitle>
                      {archived ? (
                        <Badge variant="archived">
                          <Archive className="h-3 w-3" aria-hidden="true" />
                          Arquivada
                        </Badge>
                      ) : (
                        <span className="text-xs font-medium text-[var(--status-success-text)]">Ativa</span>
                      )}
                    </div>
                    <CardDescription className="mt-1">
                      {[subject.teacher, subject.term].filter(Boolean).join(" · ") ||
                        "Sem professor ou período informado"}
                    </CardDescription>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <details><summary className="cursor-pointer text-sm">Resumo e gestão</summary>
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-4 rounded-md bg-[var(--bg-surface-subtle)] p-3 text-xs sm:grid-cols-4">
                    <div className="min-w-0">
                      <dt className="text-[var(--text-muted)]">Média</dt>
                      <dd className="mt-1 text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                        {summary.formattedAverage}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-[var(--text-muted)]">Pendentes</dt>
                      <dd className="mt-1 text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                        {summary.pendingAssignmentsCount}
                        {summary.overdueAssignmentsCount > 0 ? (
                          <span className="ml-1 text-xs font-medium text-[var(--status-danger-text)]">
                            ({summary.overdueAssignmentsCount} atras.)
                          </span>
                        ) : null}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-[var(--text-muted)]">Avaliações</dt>
                      <dd className="mt-1 text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                        {summary.gradedCount} /{" "}
                        {summary.gradedCount + summary.ungradedCount}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-[var(--text-muted)]">Estudo</dt>
                      <dd className="mt-1 text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                        {formatStudyDurationPtBR(summary.totalStudyMinutes)}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-3">
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={`Editar disciplina ${subject.name}`}
                      onClick={() => openEditModal(subject)}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Editar
                    </Button>
                    {archived ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        aria-label={`Restaurar disciplina ${subject.name}`}
                        onClick={() =>
                          dispatch({ type: "RESTORE_SUBJECT", id: subject.id })
                        }
                      >
                        <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                        Restaurar
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        aria-label={`Arquivar disciplina ${subject.name}`}
                        onClick={() =>
                          dispatch({ type: "ARCHIVE_SUBJECT", id: subject.id })
                        }
                      >
                        <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                        Arquivar
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Excluir disciplina ${subject.name}`}
                      className="text-[var(--status-danger-text)] hover:bg-[var(--status-danger-bg)]"
                      onClick={() => handleRequestDelete(subject)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Excluir
                    </Button>
                  </div></details>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      </div>
      {selected ? <SubjectWorkspace key={selected.subject.id} subject={selected.subject} params={params} average={selected.formattedAverage} /> : <p className="hidden p-4 lg:block">Selecione uma disciplina para abrir suas atividades, notas e sessões de estudo.</p>}
      </div>

      <ModalDialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editingSubject ? "Editar disciplina" : "Nova disciplina"}
        description="Preencha os dados da disciplina. O nome é obrigatório."
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <FormField id="subject-name" label="Nome da disciplina" required error={errors.name}>
            <Input
              id="subject-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex.: Cálculo Diferencial e Integral"
              hasError={Boolean(errors.name)}
              aria-describedby={errors.name ? "subject-name-error" : undefined}
              required
            />
          </FormField>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[var(--text-secondary)]">
              Cor de identificação
            </span>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Cor da disciplina">
              {SUBJECT_COLOR_PALETTE.map((option) => {
                const selected = color === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={option.label}
                    onClick={() => setColor(option.value)}
                    className={cn(
                      "flex h-9 items-center gap-2 rounded-md border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]",
                      selected
                        ? "border-[var(--accent-primary)] bg-[var(--accent-soft-bg)] text-[var(--accent-soft-text)]"
                        : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]",
                    )}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full"
                      style={{ backgroundColor: option.value }}
                      aria-hidden="true"
                    />
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="subject-teacher" label="Professor(a)" error={errors.teacher}>
              <Input
                id="subject-teacher"
                value={teacher}
                onChange={(event) => setTeacher(event.target.value)}
                placeholder="Opcional"
                hasError={Boolean(errors.teacher)}
                aria-describedby={errors.teacher ? "subject-teacher-error" : undefined}
              />
            </FormField>

            <FormField id="subject-term" label="Período / Semestre" error={errors.term}>
              <Input
                id="subject-term"
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                placeholder="Ex.: 2026.2"
                hasError={Boolean(errors.term)}
                aria-describedby={errors.term ? "subject-term-error" : undefined}
              />
            </FormField>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit">
              {editingSubject ? "Salvar alterações" : "Cadastrar disciplina"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
          }
        }}
        title={
          deleteTarget?.check.allowed
            ? "Confirmar exclusão da disciplina"
            : "Exclusão bloqueada por dependências"
        }
        description={
          deleteTarget?.check.allowed
            ? `Tem certeza que deseja excluir permanentemente a disciplina "${deleteTarget.subject.name}"?`
            : (deleteTarget?.check.message ?? "")
        }
        confirmLabel="Excluir disciplina"
        cancelLabel={deleteTarget?.check.allowed ? "Cancelar" : "Fechar"}
        confirmVariant="danger"
        hideConfirmButton={deleteTarget ? !deleteTarget.check.allowed : true}
        secondaryActionLabel={
          deleteTarget &&
          !deleteTarget.check.allowed &&
          deleteTarget.subject.status === "active"
            ? "Arquivar disciplina"
            : undefined
        }
        onSecondaryAction={
          deleteTarget
            ? () =>
                dispatch({
                  type: "ARCHIVE_SUBJECT",
                  id: deleteTarget.subject.id,
                })
            : undefined
        }
        onConfirm={() => {
          if (deleteTarget && deleteTarget.check.allowed) {
            dispatch({ type: "DELETE_SUBJECT", id: deleteTarget.subject.id });
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
