"use client";

import {
  ArrowRight,
  BookOpen,
  Clock,
  GraduationCap,
  ListTodo,
  Plus,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  BrandMark,
  Button,
  ConfirmDialog,
  LoadingSkeleton,
  MetricStrip,
  SectionHeader,
  StatusIndicator,
  type MetricStripItem,
} from "@/components/ui";
import {
  calculateDashboardMetrics,
  calculateSubjectAcademicSummaries,
  formatGradePtBR,
  formatStudyDurationPtBR,
  getTodayLocalDate,
} from "@/lib/domain";
import { QuickCreate } from "@/components/layout/QuickCreate";
import { useStudyCore } from "@/state";
import { WeekAgenda } from "./WeekAgenda";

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
  const metrics = calculateDashboardMetrics(state.envelope, today, state.envelope.assignments.length);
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
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section
            aria-label="Início rápido no StudyCore"
            className="desk-intro flex flex-col justify-center p-5 sm:p-8 lg:col-span-8"
          >
            <div className="space-y-4">
              <BrandMark
                size="md"
                showWordmark
                subtitle="Workspace acadêmico local-first"
              />
              <div className="space-y-2 pt-1">
                <h2 className="desk-intro-title font-semibold tracking-tight text-[var(--text-primary)]">
                  Seu semestre começa aqui.
                </h2>
                <p className="text-sm font-semibold text-[var(--text-primary)]">Nenhuma disciplina cadastrada ainda</p>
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
            className="study-depth-panel overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:col-span-4"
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
      <header className="desk-mast">
        <div className="desk-dateline"><time dateTime={today}>{new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(new Date(today + "T12:00:00"))}</time>
          <h2>Mesa do dia</h2></div>
        <div className="flex flex-wrap gap-2"><QuickCreate kind="assignment" /><QuickCreate kind="study" /></div>
      </header>
      <div className="desk-columns">
        <div className="min-w-0">
          <WeekAgenda
            today={today}
            envelope={state.envelope}
            pending={metrics.upcomingAssignments}
            storageStatus={state.status}
            onComplete={(id) => dispatch({ type: "SET_ASSIGNMENT_STATUS", id, status: "completed" })}
            onUndo={(id) => dispatch({ type: "SET_ASSIGNMENT_STATUS", id, status: "pending" })}
          />
        </div>

        <aside className="desk-context"><h2>Semestre em números</h2>
          <MetricStrip items={metricItems} ariaLabel="Indicadores principais" />
        </aside>
        <section
          aria-label="Panorama das disciplinas ativas"
          className="study-depth-panel overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:col-span-12"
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
                          <span className="break-words text-sm font-medium text-[var(--text-primary)]">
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
