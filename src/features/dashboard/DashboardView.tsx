"use client";

import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  GraduationCap,
  ListTodo,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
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
  LoadingSkeleton,
} from "@/components/ui";
import {
  calculateDashboardMetrics,
  calculateSubjectAcademicSummaries,
  formatGradePtBR,
  formatLocalDatePtBR,
  formatStudyDurationPtBR,
  getTodayLocalDate,
  isAssignmentOverdue,
} from "@/lib/domain";
import { useStudyCore } from "@/state";

export function DashboardView() {
  const { state, dispatch } = useStudyCore();
  const [corruptedDemoConfirmOpen, setCorruptedDemoConfirmOpen] = useState(false);

  if (state.status === "loading") {
    return <LoadingSkeleton label="Carregando indicadores acadêmicos..." />;
  }

  const today = getTodayLocalDate();
  const metrics = calculateDashboardMetrics(state.envelope, today, 5);
  const summaries = calculateSubjectAcademicSummaries(state.envelope, today).filter(
    (item) => item.subject.status === "active",
  );
  const subjectById = new Map(
    state.envelope.subjects.map((subject) => [subject.id, subject]),
  );

  const ungradedCount = state.envelope.assessments.filter(
    (item) =>
      item.grade === null &&
      subjectById.get(item.subjectId)?.status === "active",
  ).length;

  const handleLoadDemoClick = () => {
    if (state.status === "corrupted") {
      setCorruptedDemoConfirmOpen(true);
      return;
    }
    dispatch({ type: "LOAD_DEMO_DATA", referenceDate: today });
  };

  if (state.envelope.subjects.length === 0) {
    return (
      <div className="space-y-6">
        <EmptyState
          icon={<BookOpen className="h-5 w-5" aria-hidden="true" />}
          title="Nenhuma disciplina cadastrada ainda"
          description="Comece cadastrando suas disciplinas ou carregue dados demonstrativos fictícios para explorar todos os recursos do StudyCore."
          action={
            <>
              <Link
                href="/disciplinas"
                className="inline-flex h-9 items-center justify-center rounded-md bg-[var(--accent-primary)] px-3.5 text-sm font-medium text-white shadow-[var(--shadow-xs)] hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)]"
              >
                Cadastrar primeira disciplina
              </Link>
              <Button variant="outline" onClick={handleLoadDemoClick}>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Carregar dados demonstrativos (fictícios)
              </Button>
            </>
          }
        />

        <ConfirmDialog
          open={corruptedDemoConfirmOpen}
          onOpenChange={setCorruptedDemoConfirmOpen}
          title="Sobrescrever armazenamento corrompido"
          description="Existem dados corrompidos preservados em studycore:v1. Carregar dados demonstrativos substituirá permanentemente o conteúdo bruto atual. Recomendamos baixar o conteúdo bruto antes de continuar."
          confirmLabel="Substituir pelos dados fictícios"
          confirmVariant="danger"
          onConfirm={() => {
            dispatch({ type: "LOAD_DEMO_DATA", referenceDate: today });
            setCorruptedDemoConfirmOpen(false);
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section aria-label="Indicadores principais">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2 pb-1.5">
              <CardDescription className="font-medium text-[var(--text-secondary)]">
                Disciplinas ativas
              </CardDescription>
              <BookOpen className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            </CardHeader>
            <CardContent className="space-y-1.5">
              <p className="text-2xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)] sm:text-[28px]">
                {metrics.activeSubjectsCount}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                {metrics.archivedSubjectsCount > 0
                  ? `${metrics.archivedSubjectsCount} arquivada(s) no histórico`
                  : "Nenhuma arquivada"}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2 pb-1.5">
              <CardDescription className="font-medium text-[var(--text-secondary)]">
                Atividades pendentes
              </CardDescription>
              <ListTodo className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            </CardHeader>
            <CardContent className="space-y-1.5">
              <p className="text-2xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)] sm:text-[28px]">
                {metrics.pendingAssignmentsCount}
              </p>
              <div className="text-xs">
                {metrics.overdueAssignmentsCount > 0 ? (
                  <Badge variant="danger">
                    <AlertCircle className="h-3 w-3" aria-hidden="true" />
                    {metrics.overdueAssignmentsCount} atrasada(s)
                  </Badge>
                ) : (
                  <span className="text-[var(--status-success-text)]">
                    Sem entregas em atraso
                  </span>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2 pb-1.5">
              <CardDescription className="font-medium text-[var(--text-secondary)]">
                Média das ativas
              </CardDescription>
              <GraduationCap className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            </CardHeader>
            <CardContent className="space-y-1.5">
              <p className="text-2xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)] sm:text-[28px]">
                {formatGradePtBR(metrics.overallAverage)}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Média simples ({ungradedCount} sem nota)
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2 pb-1.5">
              <CardDescription className="font-medium text-[var(--text-secondary)]">
                Estudo na semana
              </CardDescription>
              <Clock className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            </CardHeader>
            <CardContent className="space-y-1.5">
              <p className="text-2xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)] sm:text-[28px]">
                {formatStudyDurationPtBR(metrics.weeklyStudyMinutes)}
              </p>
              <p className="text-xs tabular-nums text-[var(--text-muted)]">
                {metrics.weeklyStudyMinutes} min (Seg–Dom)
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
            <div className="min-w-0">
              <CardTitle>Próximas entregas</CardTitle>
              <CardDescription>
                Atividades pendentes de disciplinas ativas ordenadas por prazo
              </CardDescription>
            </div>
            <Link
              href="/atividades"
              className="shrink-0 whitespace-nowrap text-xs font-medium text-[var(--accent-soft-text)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded"
            >
              Ver todas
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {metrics.upcomingAssignments.length === 0 ? (
              <p className="p-5 text-sm text-[var(--text-muted)]">
                Nenhuma atividade pendente nas disciplinas ativas.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)]">
                {metrics.upcomingAssignments.map((assignment) => {
                  const subject = subjectById.get(assignment.subjectId);
                  const overdue = isAssignmentOverdue(assignment, today);
                  return (
                    <li
                      key={assignment.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: subject?.color ?? "#64748B" }}
                            aria-hidden="true"
                          />
                          <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                            {assignment.title}
                          </span>
                          {overdue ? (
                            <Badge variant="danger">
                              <AlertCircle className="h-3 w-3" aria-hidden="true" />
                              Atrasada
                            </Badge>
                          ) : null}
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                          {subject?.name ?? "Disciplina"} · Prazo:{" "}
                          <span className="tabular-nums">
                            {formatLocalDatePtBR(assignment.dueDate)}
                          </span>
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={`Concluir atividade ${assignment.title}`}
                        onClick={() =>
                          dispatch({
                            type: "TOGGLE_ASSIGNMENT_STATUS",
                            id: assignment.id,
                          })
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Concluir
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
            <div className="min-w-0">
              <CardTitle>Resumo por disciplina ativa</CardTitle>
              <CardDescription>
                Médias ponderadas atuais, pendências e tempo de estudo
              </CardDescription>
            </div>
            <Link
              href="/disciplinas"
              className="shrink-0 whitespace-nowrap text-xs font-medium text-[var(--accent-soft-text)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded"
            >
              Gerenciar
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {summaries.length === 0 ? (
              <p className="p-5 text-sm text-[var(--text-muted)]">
                Todas as disciplinas cadastradas estão arquivadas no momento.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)]">
                {summaries.map((item) => (
                  <li
                    key={item.subject.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.subject.color }}
                          aria-hidden="true"
                        />
                        <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                          {item.subject.name}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {item.pendingAssignmentsCount} pendente(s) ·{" "}
                        {formatStudyDurationPtBR(item.totalStudyMinutes)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="block text-[11px] uppercase tracking-wide text-[var(--text-muted)]">
                        Média
                      </span>
                      <span className="text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                        {item.formattedAverage}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
