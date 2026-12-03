"use client";

import type { ContextFormProps } from "@/features/workspaces/navigation";

import { announce } from "@/components/layout/action-events";

import { BookOpen, CalendarDays, Check, Clock, History, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { StudyActivityMap } from "./StudyActivityMap";
import { useState, type FormEvent } from "react";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  ChartSurface,
  ConfirmDialog,
  EmptyState,
  FormField,
  Input,
  LoadingSkeleton,
  MetricStrip,
  ModalDialog,
  PageHeader,
  SectionHeader,
  Select,
  SelectOption,
  DatePicker,
  Textarea,
  type MetricStripItem,
} from "@/components/ui";
import {
  calculateDailyStudyBreakdown,
  calculateStudyDistributionBySubject,
  calculateWeeklyStudyMinutes,
  formatLocalDatePtBR,
  formatStudyDurationPtBR,
  formatSubjectOptionLabel,
  getActiveSubjects,
  getTodayLocalDate,
  getWeekBounds,
  isDateWithinRange,
} from "@/lib/domain";
import { cn } from "@/lib/utils";
import { createStudySessionInputSchema } from "@/lib/validation";
import { useStudyCore } from "@/state";
import type { StudySession } from "@/types";

interface StudySessionFormErrors {
  subjectId?: string;
  date?: string;
  durationMinutes?: string;
  notes?: string;
}

export function StudySessionsView({ onQuickClose, quickOrigin, initialSubjectId }: ContextFormProps = {}) {
  const { state, dispatch } = useStudyCore();
  const [saved, setSaved] = useState<{ id: string; minutes: number; editing: boolean } | null>(null);
  const [subjectFilter, setSubjectFilter] = useState<string>("all");

  const [modalOpen, setOpen] = useState(Boolean(onQuickClose));
  function setModalOpen(open: boolean) {
    setOpen(open);
    if (!open) onQuickClose?.();
  }
  const [editingItem, setEditingItem] = useState<StudySession | null>(null);

  const [subjectId, setSubjectId] = useState(() => onQuickClose ? initialSubjectId ?? getActiveSubjects(state.envelope.subjects)[0]?.id ?? "" : "");
  const [date, setDate] = useState(() => onQuickClose ? getTodayLocalDate() : "");
  const [durationText, setDurationText] = useState("60");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<StudySessionFormErrors>({});

  const [deleteTarget, setDeleteTarget] = useState<StudySession | null>(null);

  if (state.status === "loading") {
    return <LoadingSkeleton label="Carregando sessões de estudo..." />;
  }

  const today = getTodayLocalDate();
  const weekBounds = getWeekBounds(today);
  const activeSubjects = getActiveSubjects(state.envelope.subjects);
  const subjectById = new Map(
    state.envelope.subjects.map((subject) => [subject.id, subject]),
  );

  const weeklyMinutes = calculateWeeklyStudyMinutes(
    state.envelope.studySessions,
    today,
  );
  const totalAllTimeMinutes = state.envelope.studySessions.reduce(
    (sum, session) => sum + session.durationMinutes,
    0,
  );
  const weeklySessionsCount = state.envelope.studySessions.filter((session) =>
    isDateWithinRange(session.date, weekBounds.start, weekBounds.end),
  ).length;
  const distribution = calculateStudyDistributionBySubject(
    state.envelope.subjects,
    state.envelope.studySessions,
  );
  const weeklyDays = calculateDailyStudyBreakdown(
    state.envelope.studySessions,
    today,
  );
  const maxDailyMinutes = Math.max(...weeklyDays.map((day) => day.totalMinutes), 0);

  const filteredSessions = [...state.envelope.studySessions]
    .filter((item) =>
      subjectFilter === "all" ? true : item.subjectId === subjectFilter,
    )
    .sort((a, b) => b.date.localeCompare(a.date));

  const selectableSubjectsForForm =
    editingItem &&
    subjectById.get(editingItem.subjectId)?.status === "archived"
      ? [subjectById.get(editingItem.subjectId)!, ...activeSubjects]
      : activeSubjects;

  const openCreateModal = () => {
    setEditingItem(null);
    setSubjectId(activeSubjects[0]?.id ?? "");
    setDate(today);
    setDurationText("60");
    setNotes("");
    setErrors({});
    setModalOpen(true);
  };

  const openEditModal = (session: StudySession) => {
    setEditingItem(session);
    setSubjectId(session.subjectId);
    setDate(session.date);
    setDurationText(String(session.durationMinutes));
    setNotes(session.notes ?? "");
    setErrors({});
    setModalOpen(true);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedDuration = durationText.trim();
    const durationNumber =
      /^\d+$/.test(trimmedDuration) ? Number(trimmedDuration) : Number.NaN;

    const parsed = createStudySessionInputSchema.safeParse({
      subjectId,
      date,
      durationMinutes: durationNumber,
      notes: notes.trim() || undefined,
    });

    if (!parsed.success) {
      const nextErrors: StudySessionFormErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === "subjectId" && !nextErrors.subjectId) {
          nextErrors.subjectId = "Selecione uma disciplina.";
        } else if (field === "date" && !nextErrors.date) {
          nextErrors.date = issue.message;
        } else if (field === "durationMinutes" && !nextErrors.durationMinutes) {
          nextErrors.durationMinutes = issue.message;
        } else if (field === "notes" && !nextErrors.notes) {
          nextErrors.notes = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    const id = editingItem?.id ?? crypto.randomUUID();
    setSaved({ id, minutes: parsed.data.durationMinutes, editing: Boolean(editingItem) });
    if (editingItem) {
      dispatch({
        type: "UPDATE_STUDY_SESSION",
        id: editingItem.id,
        input: parsed.data,
      });
    } else {
      dispatch({
        type: "ADD_STUDY_SESSION",
        id,
        input: parsed.data,
      });
    }
    announce(editingItem ? "Sessão de estudo atualizada." : "Sessão de estudo cadastrada.");
    setModalOpen(false);
  };

  const metricItems: readonly MetricStripItem[] = [
    {
      id: "weekly-minutes",
      label: "Total na semana",
      value: formatStudyDurationPtBR(weeklyMinutes),
      icon: <Clock className="h-3.5 w-3.5" />,
      tone: weeklyMinutes > 0 ? "accent" : "default",
      meta: (
        <span className="font-mono tabular-nums">
          {weeklyMinutes} min · {formatLocalDatePtBR(weekBounds.start)}–
          {formatLocalDatePtBR(weekBounds.end)}
        </span>
      ),
    },
    {
      id: "weekly-sessions",
      label: "Sessões na semana",
      value: weeklySessionsCount,
      icon: <CalendarDays className="h-3.5 w-3.5" />,
      meta: "Segunda a domingo (local)",
    },
    {
      id: "accumulated-total",
      label: "Total acumulado",
      value: formatStudyDurationPtBR(totalAllTimeMinutes),
      icon: <History className="h-3.5 w-3.5" />,
      meta: (
        <span className="font-mono tabular-nums">
          {totalAllTimeMinutes} min · {state.envelope.studySessions.length} sessão(ões)
        </span>
      ),
    },
    {
      id: "studied-subjects",
      label: "Disciplinas estudadas",
      value: distribution.length,
      icon: <BookOpen className="h-3.5 w-3.5" />,
      meta: `${activeSubjects.length} ativa(s) no semestre`,
    },
  ];

  const confirmed = saved && !state.lastActionError && state.envelope.studySessions.some(
    (session) => session.id === saved.id && session.durationMinutes === saved.minutes,
  );

  const form = (
      <ModalDialog
        restoreFocusTo={quickOrigin}
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editingItem ? "Editar sessão de estudo" : "Nova sessão de estudo"}
        description="Informe a disciplina, data e duração inteira positiva em minutos."
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <FormField
            id="study-subject"
            label="Disciplina"
            required
            error={errors.subjectId}
          >
            <Select
              id="study-subject"
              value={subjectId}
              onValueChange={(value) => setSubjectId(value)}
              hasError={Boolean(errors.subjectId)}
              aria-describedby={errors.subjectId ? "study-subject-error" : undefined}
            >
              {selectableSubjectsForForm.map((subject) => (
                <SelectOption key={subject.id} value={subject.id}>
                  {formatSubjectOptionLabel(subject)}
                </SelectOption>
              ))}
            </Select>
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="study-date" label="Data" required error={errors.date}>
              <DatePicker
                id="study-date"
                value={date}
                onValueChange={setDate}
                hasError={Boolean(errors.date)}
                aria-describedby={errors.date ? "study-date-error" : undefined}
                required
              />
            </FormField>

            <FormField
              id="study-duration"
              label="Duração (minutos)"
              required
              hint="Inteiro entre 1 e 1440"
              error={errors.durationMinutes}
            >
              <Input
                id="study-duration"
                type="number"
                min={1}
                max={1440}
                step={1}
                value={durationText}
                onChange={(event) => setDurationText(event.target.value)}
                hasError={Boolean(errors.durationMinutes)}
                aria-describedby={
                  errors.durationMinutes ? "study-duration-error" : "study-duration-hint"
                }
                required
              />
            </FormField>
          </div>

          <FormField id="study-notes" label="Anotações" error={errors.notes}>
            <Textarea
              id="study-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Conteúdo revisado ou exercícios resolvidos (opcional)"
              hasError={Boolean(errors.notes)}
              aria-describedby={errors.notes ? "study-notes-error" : undefined}
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit">
              {editingItem ? "Salvar alterações" : "Registrar sessão"}
            </Button>
          </div>
        </form>
      </ModalDialog>
  );
  if (onQuickClose) return form;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Rotina de estudos"
        title="Sessões de estudo"
        description="Registre sessões manuais por disciplina e acompanhe a carga horária semanal."
        actions={
          <Button onClick={openCreateModal} disabled={activeSubjects.length === 0}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Registrar sessão
          </Button>
        }
      />

      {state.lastActionError ? (
        <AlertBanner
          variant="danger"
          role="alert"
          title="Não foi possível concluir a alteração"
          description={state.lastActionError}
        />
      ) : null}

      <div>
        <div role="status" aria-atomic="true">
          {confirmed && (
            <p key={saved.id} className="study-enter mb-4 flex items-start gap-2 rounded-xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-3 text-sm text-[var(--status-success-text)]">
              <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{saved.editing ? "Sessão atualizada" : "Sessão registrada"}: {saved.minutes} min.{state.status !== "ready" && " Alteração na sessão, sem confirmação de gravação local."}</span>
            </p>
          )}
        </div>
        <MetricStrip items={metricItems} ariaLabel="Indicadores de estudo" />
      </div>
      {state.envelope.studySessions.length > 0 && <StudyActivityMap today={today} sessions={state.envelope.studySessions} />}

      {state.envelope.studySessions.length > 0 ? (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <ChartSurface
              title="Ritmo na semana (Seg–Dom)"
              description="Minutos reais registrados no intervalo semanal atual"
              meta={<span className="font-mono">{formatStudyDurationPtBR(weeklyMinutes)}</span>}
              footer={
                weeklyMinutes > 0
                  ? "Somatório diário a partir das sessões gravadas."
                  : "Nenhuma sessão registrada dentro desta semana."
              }
            >
              <div
                role="list"
                aria-label="Minutos estudados por dia nesta semana"
                className="grid grid-cols-7 gap-1.5 sm:gap-2.5"
              >
                {weeklyDays.map((day) => {
                  const isToday = day.date === today;
                  const heightPercent =
                    maxDailyMinutes > 0 && day.totalMinutes > 0
                      ? Math.max(12, Math.round((day.totalMinutes / maxDailyMinutes) * 100))
                      : 0;

                  return (
                    <div
                      key={day.date}
                      role="listitem"
                      aria-label={`${day.weekdayShortLabel} (${formatLocalDatePtBR(day.date)}): ${day.totalMinutes} minutos`}
                      className="flex min-w-0 flex-col items-center gap-2"
                    >
                      <span className="font-mono text-[10px] tabular-nums text-[var(--text-muted)] sm:text-[11px]">
                        {day.totalMinutes > 0 ? `${day.totalMinutes}m` : "—"}
                      </span>
                      <div className="flex h-24 w-full items-end justify-center border-b border-[var(--border-subtle)] pb-1">
                        <div className="flex h-full w-full max-w-[24px] items-end justify-center rounded-t-[4px] bg-[var(--bg-surface-subtle)]/70">
                          <div
                            className={cn(
                              "w-full rounded-t-[4px] transition-all duration-150",
                              heightPercent > 0
                                ? isToday
                                  ? "bg-[var(--chart-bar)]"
                                  : "bg-[var(--chart-bar)]/75"
                                : "h-[3px] rounded-full bg-[var(--border-strong)]/60",
                            )}
                            style={
                              heightPercent > 0 ? { height: `${heightPercent}%` } : undefined
                            }
                          />
                        </div>
                      </div>
                      <span
                        className={cn(
                          "text-[11px] font-medium",
                          isToday
                            ? "text-[var(--accent-text)]"
                            : "text-[var(--text-muted)]",
                        )}
                      >
                        {day.weekdayShortLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </ChartSurface>
          </div>

          <Card className="overflow-hidden lg:col-span-7">
            <SectionHeader
              title="Distribuição por disciplina"
              meta={`${distribution.length} disciplina(s)`}
              description="Proporção acumulada do tempo dedicado por matéria"
              headingLevel="h3"
            />
            <CardContent className="space-y-3.5 pt-4">
              {distribution.map((item) => (
                <div key={item.subjectId} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium text-[var(--text-primary)]">
                        {item.subjectName}
                      </span>
                      {item.isArchived ? (
                        <Badge variant="archived">Arquivada</Badge>
                      ) : null}
                    </div>
                    <span className="font-mono text-xs font-medium tabular-nums text-[var(--text-secondary)]">
                      {formatStudyDurationPtBR(item.totalMinutes)} ({item.totalMinutes} min ·{" "}
                      {item.percentage.toFixed(1).replace(".", ",")}%)
                    </span>
                  </div>
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-hover)]"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full rounded-full transition-all duration-150"
                      style={{
                        width: `${Math.max(item.percentage, 2)}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}

      <section aria-label="Histórico de sessões de estudo" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full sm:max-w-xs">
            <FormField id="filter-study-subject" label="Filtrar histórico por disciplina">
              <Select
                id="filter-study-subject"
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
          </div>

          <p
            role="status"
            aria-live="polite"
            className="font-mono text-xs tabular-nums text-[var(--text-muted)]"
          >
            Exibindo {filteredSessions.length} de {state.envelope.studySessions.length}{" "}
            sessão(ões)
          </p>
        </div>

        {activeSubjects.length === 0 ? (
          <EmptyState
            icon={<Clock className="h-5 w-5" aria-hidden="true" />}
            title="Cadastre uma disciplina ativa primeiro"
            description="Para registrar sessões de estudo, é necessário ter pelo menos uma disciplina ativa."
            action={
              <Link
                href="/disciplinas"
                className="inline-flex min-h-9 items-center justify-center rounded-md bg-[var(--accent-primary)] px-3.5 text-sm font-medium text-white shadow-[var(--shadow-xs)] hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)]"
              >
                Ir para Disciplinas
              </Link>
            }
          />
        ) : filteredSessions.length === 0 ? (
          <EmptyState
            icon={<Clock className="h-5 w-5" aria-hidden="true" />}
            title="Nenhuma sessão de estudo registrada"
            description={
              subjectFilter === "all"
                ? "Registre suas sessões manuais informando disciplina, data e duração positiva em minutos."
                : "Nenhuma sessão corresponde à disciplina selecionada no filtro."
            }
            action={
              subjectFilter === "all" ? (
                <Button onClick={openCreateModal}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Registrar primeira sessão
                </Button>
              ) : (
                <Button variant="outline" onClick={() => setSubjectFilter("all")}>
                  Limpar filtro
                </Button>
              )
            }
          />
        ) : (
          <Card className="overflow-hidden">
            <SectionHeader
              title="Histórico de sessões"
              meta={`${filteredSessions.length} registro(s)`}
              headingLevel="h3"
            />
            <ul className="divide-y divide-[var(--border-hairline)]">
              {filteredSessions.map((session) => {
                const subject = subjectById.get(session.subjectId);
                return (
                  <li
                    key={session.id}
                    className="flex flex-col gap-3 px-4 py-3.5 transition-colors duration-150 hover:bg-[var(--bg-surface-subtle)]/55 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      <span
                        className="mt-1.5 inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: subject?.color ?? "#64748B" }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="break-words text-sm font-semibold leading-snug text-[var(--text-primary)]">
                            {subject?.name ?? "Disciplina"}
                          </span>
                          {subject?.status === "archived" ? (
                            <Badge variant="archived">Arquivada</Badge>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-xs tabular-nums text-[var(--text-muted)]">
                          <span className="font-medium text-[var(--accent-text)]">
                            {formatStudyDurationPtBR(session.durationMinutes)} (
                            {session.durationMinutes} min)
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>Data: {formatLocalDatePtBR(session.date)}</span>
                        </div>

                        {session.notes ? (
                          <p className="break-words text-xs leading-relaxed text-[var(--text-secondary)]">
                            {session.notes}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="min-h-9"
                        aria-label={`Editar sessão de ${subject?.name ?? "estudo"} em ${formatLocalDatePtBR(session.date)}`}
                        onClick={() => openEditModal(session)}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Editar
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="min-h-9 text-[var(--status-danger-text)] hover:bg-[var(--status-danger-bg)]"
                        aria-label={`Excluir sessão de ${subject?.name ?? "estudo"} em ${formatLocalDatePtBR(session.date)}`}
                        onClick={() => setDeleteTarget(session)}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Excluir
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </section>

      {form}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
          }
        }}
        title="Excluir sessão de estudo"
        description="Tem certeza que deseja excluir este registro de sessão de estudo?"
        confirmLabel="Excluir sessão"
        confirmVariant="danger"
        onConfirm={() => {
          if (deleteTarget) {
            dispatch({ type: "DELETE_STUDY_SESSION", id: deleteTarget.id });
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
