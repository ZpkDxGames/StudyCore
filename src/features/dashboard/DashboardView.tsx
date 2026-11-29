"use client";

import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  GraduationCap,
  ListTodo,
  Plus,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  Badge,
  BrandMark,
  Button,
  ChartSurface,
  ConfirmDialog,
  LoadingSkeleton,
  MetricStrip,
  PageHeader,
  SectionHeader,
  StatusIndicator,
  type MetricStripItem,
} from "@/components/ui";
import {
  calculateDailyStudyBreakdown,
  calculateDashboardMetrics,
  calculateSubjectAcademicSummaries,
  formatGradePtBR,
  formatLocalDatePtBR,
  formatStudyDurationPtBR,
  getTodayLocalDate,
  isAssignmentOverdue,
} from "@/lib/domain";
import { cn } from "@/lib/utils";
import { useStudyCore } from "@/state";

const ONBOARDING_STEPS = [
  {
    step: "01",
    title: "Cadastre suas disciplinas",
    description: "Defina nomes e cores para organizar o semestre atual e preservar o histórico.",
    href: "/disciplinas",
    cta: "Abrir disciplinas",
  },
  {
    step: "02",
    title: "Registre prazos e avaliações",
    description: "Acompanhe entregas ordenadas por data e médias ponderadas em escala 0–10.",
    href: "/atividades",
    cta: "Abrir atividades",
  },
  {
    step: "03",
    title: "Acompanhe seu ritmo de estudo",
    description: "Anote sessões de estudo para visualizar sua distribuição semanal e por matéria.",
    href: "/estudos",
    cta: "Abrir estudos",
  },
] as const;

export function DashboardView() {
  const { state, dispatch } = useStudyCore();
  const [corruptedDemoConfirmOpen, setCorruptedDemoConfirmOpen] = useState(false);

  if (state.status === "loading") {
    return <LoadingSkeleton label="Carregando indicadores acadêmicos..." />;
  }

  const today = getTodayLocalDate();
  const metrics = calculateDashboardMetrics(state.envelope, today, 6);
  const summaries = calculateSubjectAcademicSummaries(state.envelope, today).filter(
    (item) => item.subject.status === "active",
  );
  const weeklyDays = calculateDailyStudyBreakdown(state.envelope.studySessions, today);
  const maxDailyMinutes = Math.max(...weeklyDays.map((day) => day.totalMinutes), 0);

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
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section
            aria-label="Início rápido no StudyCore"
            className="flex flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)] sm:p-7 lg:col-span-7"
          >
            <div className="space-y-4">
              <BrandMark
                size="md"
                showWordmark
                subtitle="Workspace acadêmico local-first"
              />
              <div className="space-y-2 pt-1">
                <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
                  Nenhuma disciplina cadastrada ainda
                </h2>
                <p className="max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
                  Comece cadastrando suas disciplinas ou carregue dados demonstrativos fictícios
                  para explorar todos os recursos do StudyCore. Seus registros permanecem no
                  navegador sem necessidade de conta.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-[var(--border-hairline)] pt-5">
              <Link
                href="/disciplinas"
                className="inline-flex min-h-9 max-w-full items-center justify-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-center text-sm font-medium text-white shadow-[var(--shadow-xs)] transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)]"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                Cadastrar primeira disciplina
              </Link>
              <Button variant="outline" onClick={handleLoadDemoClick}>
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                Carregar dados demonstrativos (fictícios)
              </Button>
            </div>
          </section>

          <aside
            aria-label="Fluxo recomendado"
            className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-xs)] lg:col-span-5"
          >
            <SectionHeader
              title="Fluxo recomendado"
              description="Três passos para estruturar seu semestre"
              headingLevel="h3"
            />
            <ol className="divide-y divide-[var(--border-hairline)]">
              {ONBOARDING_STEPS.map((item) => (
                <li key={item.step} className="px-4 py-3.5 sm:px-5">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-6 w-7 shrink-0 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] font-mono text-[11px] font-medium text-[var(--text-secondary)]">
                      {item.step}
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-sm font-medium text-[var(--text-primary)]">{item.title}</p>
                      <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                        {item.description}
                      </p>
                      <Link
                        href={item.href}
                        className="inline-flex items-center gap-1 pt-0.5 text-xs font-medium text-[var(--accent-text)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded"
                      >
                        {item.cta}
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </aside>
        </div>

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

  const metricItems: readonly MetricStripItem[] = [
    {
      id: "active-subjects",
      label: "Disciplinas ativas",
      value: metrics.activeSubjectsCount,
      icon: <BookOpen className="h-3.5 w-3.5" />,
      meta:
        metrics.archivedSubjectsCount > 0
          ? `${metrics.archivedSubjectsCount} arquivada(s) no histórico`
          : "Sem disciplinas arquivadas",
    },
    {
      id: "overall-average",
      label: "Média das ativas",
      value: formatGradePtBR(metrics.overallAverage),
      icon: <GraduationCap className="h-3.5 w-3.5" />,
      tone: "accent",
      meta:
        ungradedCount > 0
          ? `Média simples · ${ungradedCount} sem nota`
          : "Todas as avaliações com nota",
    },
    {
      id: "pending-assignments",
      label: "Atividades pendentes",
      value: metrics.pendingAssignmentsCount,
      icon: <ListTodo className="h-3.5 w-3.5" />,
      tone: metrics.overdueAssignmentsCount > 0 ? "danger" : "default",
      meta:
        metrics.overdueAssignmentsCount > 0 ? (
          <StatusIndicator
            variant="danger"
            label={`${metrics.overdueAssignmentsCount} atrasada(s)`}
          />
        ) : (
          <StatusIndicator variant="success" label="Sem entregas em atraso" />
        ),
    },
    {
      id: "weekly-study",
      label: "Estudo na semana",
      value: formatStudyDurationPtBR(metrics.weeklyStudyMinutes),
      icon: <Clock className="h-3.5 w-3.5" />,
      meta: (
        <span className="font-mono tabular-nums">
          {metrics.weeklyStudyMinutes} min · Seg–Dom
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Resumo semanal · ${formatLocalDatePtBR(today)}`}
        description="Acompanhe prazos prioritários, médias ponderadas e o ritmo de estudo das disciplinas ativas."
        actions={
          <>
            <Link
              href="/atividades"
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--bg-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
            >
              Nova atividade
            </Link>
            <Link
              href="/estudos"
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-3 text-xs font-medium text-white shadow-[var(--shadow-xs)] transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
            >
              Registrar estudo
            </Link>
          </>
        }
      />

      <MetricStrip items={metricItems} ariaLabel="Indicadores principais" />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <section
            aria-label="Próximas entregas"
            className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-xs)]"
          >
            <SectionHeader
              title="Próximas entregas"
              meta={`${metrics.pendingAssignmentsCount} pendente(s)`}
              description="Atividades pendentes de disciplinas ativas ordenadas por prazo"
              action={
                <Link
                  href="/atividades"
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded text-xs font-medium text-[var(--accent-text)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                >
                  Ver todas
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              }
            />

            {metrics.upcomingAssignments.length === 0 ? (
              <div className="px-4 py-8 text-center sm:px-5">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Tudo em dia nas disciplinas ativas
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Nenhuma atividade pendente encontrada no momento.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border-hairline)]">
                {metrics.upcomingAssignments.map((assignment) => {
                  const subject = subjectById.get(assignment.subjectId);
                  const overdue = isAssignmentOverdue(assignment, today);

                  return (
                    <li
                      key={assignment.id}
                      className="flex flex-col gap-3 px-4 py-3.5 transition-colors duration-150 hover:bg-[var(--bg-surface-subtle)]/55 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-2.5">
                        <span
                          className="mt-1.5 inline-block h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: subject?.color ?? "#64748B" }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium leading-snug text-[var(--text-primary)]">
                              {assignment.title}
                            </span>
                            {overdue ? (
                              <Badge variant="danger">
                                <AlertCircle className="h-3 w-3" aria-hidden="true" />
                                Atrasada
                              </Badge>
                            ) : null}
                          </div>
                          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)]">
                            <span>{subject?.name ?? "Disciplina"}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              Prazo: {formatLocalDatePtBR(assignment.dueDate)}
                            </span>
                          </p>
                        </div>
                      </div>

                      <Button
                        size="sm"
                        variant="outline"
                        className="min-h-9 shrink-0 self-start sm:self-center"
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
          </section>

          <ChartSurface
            title="Ritmo de estudo na semana"
            description="Distribuição real de minutos registrados entre segunda e domingo"
            meta={formatStudyDurationPtBR(metrics.weeklyStudyMinutes)}
            action={
              <Link
                href="/estudos"
                className="inline-flex items-center gap-1 whitespace-nowrap rounded text-xs font-medium text-[var(--accent-text)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
              >
                Ver sessões
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            }
            footer={
              metrics.weeklyStudyMinutes > 0
                ? "Valores agregados a partir das sessões locais da semana atual."
                : "Registre uma sessão no módulo Estudos para acompanhar o ritmo semanal."
            }
          >
            <div
              role="list"
              aria-label="Minutos de estudo por dia na semana atual"
              className="grid grid-cols-7 gap-1.5 sm:gap-3"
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
                      <div className="flex h-full w-full max-w-[26px] items-end justify-center rounded-t-[4px] bg-[var(--bg-surface-subtle)]/70">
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

        <section
          aria-label="Panorama das disciplinas ativas"
          className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-xs)] lg:col-span-5"
        >
          <SectionHeader
            title="Panorama das disciplinas ativas"
            meta={`${summaries.length} ativa(s)`}
            description="Médias ponderadas atuais, pendências e tempo acumulado"
            action={
              <Link
                href="/disciplinas"
                className="inline-flex items-center gap-1 whitespace-nowrap rounded text-xs font-medium text-[var(--accent-text)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
              >
                Gerenciar
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            }
          />

          {summaries.length === 0 ? (
            <p className="p-5 text-sm text-[var(--text-muted)]">
              Todas as disciplinas cadastradas estão arquivadas no momento.
            </p>
          ) : (
            <>
              <ul className="divide-y divide-[var(--border-hairline)]">
                {summaries.map((item) => {
                  const gradeRatio =
                    item.average !== null
                      ? Math.min(Math.max(item.average, 0), 10) * 10
                      : 0;
                  const assessmentsCount = item.gradedCount + item.ungradedCount;

                  return (
                    <li
                      key={item.subject.id}
                      className="space-y-2.5 px-4 py-3.5 transition-colors duration-150 hover:bg-[var(--bg-surface-subtle)]/55 sm:px-5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <span
                            className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: item.subject.color }}
                            aria-hidden="true"
                          />
                          <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                            {item.subject.name}
                          </span>
                        </div>
                        <div className="shrink-0 text-right">
                          <span className="font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                            {item.formattedAverage}
                          </span>
                        </div>
                      </div>

                      <div
                        className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-hover)]"
                        aria-hidden="true"
                      >
                        <div
                          className="h-full rounded-full transition-all duration-150"
                          style={{
                            width: `${gradeRatio}%`,
                            backgroundColor:
                              item.average !== null ? item.subject.color : "transparent",
                          }}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                        <span>
                          {item.pendingAssignmentsCount} pendente(s) · {assessmentsCount}{" "}
                          avaliação(ões)
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatStudyDurationPtBR(item.totalStudyMinutes)}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)]/50 px-4 py-2.5 text-xs sm:px-5">
                <Link
                  href="/avaliacoes"
                  className="font-medium text-[var(--accent-text)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded"
                >
                  Notas e avaliações
                </Link>
                <Link
                  href="/desempenho"
                  className="font-medium text-[var(--accent-text)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded"
                >
                  Análise de desempenho
                </Link>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
