"use client";

import { Award, BarChart3, CalendarDays, Clock, GraduationCap } from "lucide-react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import {
  Badge,
  ChartSurface,
  EmptyState,
  LoadingSkeleton,
  MetricStrip,
  PageHeader,
  StatusIndicator,
  type MetricStripItem,
} from "@/components/ui";
import {
  calculateDailyStudyBreakdown,
  calculateOverallAverage,
  calculatePerformanceGradeData,
  calculateWeeklyStudyMinutes,
  formatGradePtBR,
  formatLocalDatePtBR,
  formatStudyDurationPtBR,
  getTodayLocalDate,
} from "@/lib/domain";
import { useStudyCore } from "@/state";

function truncateAxisLabel(value: string): string {
  return value.length > 18 ? `${value.slice(0, 16)}…` : value;
}

function GradeTooltip({ active, payload, label }: TooltipContentProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const value = payload[0]?.value;
  const numericValue = typeof value === "number" ? value : null;
  return (
    <div className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs shadow-[var(--shadow-modal)]">
      <p className="font-semibold text-[var(--text-primary)]">{String(label ?? "")}</p>
      <p className="mt-1 font-mono tabular-nums text-[var(--accent-text)]">
        Média: {formatGradePtBR(numericValue)}
        {numericValue === 0 ? " (nota zero lançada)" : ""}
      </p>
    </div>
  );
}

function StudyTooltip({ active, payload, label }: TooltipContentProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const value = payload[0]?.value;
  const minutes = typeof value === "number" ? value : 0;
  return (
    <div className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs shadow-[var(--shadow-modal)]">
      <p className="font-semibold text-[var(--text-primary)]">{String(label ?? "")}</p>
      <p className="mt-1 font-mono tabular-nums text-[var(--accent-text)]">
        {minutes === 0
          ? "0 min (sem sessões registradas)"
          : `${minutes} min (${formatStudyDurationPtBR(minutes)})`}
      </p>
    </div>
  );
}

export function PerformanceView() {
  const { state } = useStudyCore();

  if (state.status === "loading") {
    return <LoadingSkeleton label="Carregando gráficos e indicadores..." />;
  }

  const today = getTodayLocalDate();
  const gradeData = calculatePerformanceGradeData(
    state.envelope.subjects,
    state.envelope.assessments,
  );
  const overallAverage = calculateOverallAverage(
    state.envelope.subjects,
    state.envelope.assessments,
  );
  const dailyStudy = calculateDailyStudyBreakdown(
    state.envelope.studySessions,
    today,
  );
  const weeklyMinutes = calculateWeeklyStudyMinutes(
    state.envelope.studySessions,
    today,
  );

  const totalActiveSubjects =
    gradeData.gradedActiveSubjects.length + gradeData.ungradedActiveSubjects.length;
  const activeStudyDaysCount = dailyStudy.filter((day) => day.totalMinutes > 0).length;

  const metricItems: readonly MetricStripItem[] = [
    {
      id: "overall-average",
      label: "Média geral",
      value: formatGradePtBR(overallAverage),
      icon: <GraduationCap className="h-3.5 w-3.5" />,
      tone: "accent",
      meta:
        gradeData.gradedActiveSubjects.length > 0
          ? `${gradeData.gradedActiveSubjects.length} disciplina(s) com nota`
          : "Nenhuma disciplina avaliada",
    },
    {
      id: "evaluated-subjects",
      label: "Disciplinas avaliadas",
      value: `${gradeData.gradedActiveSubjects.length}/${totalActiveSubjects}`,
      icon: <Award className="h-3.5 w-3.5" />,
      meta:
        totalActiveSubjects === 0
          ? "Nenhuma disciplina ativa"
          : gradeData.ungradedActiveSubjects.length > 0
            ? `${gradeData.ungradedActiveSubjects.length} aguardando notas`
            : "Todas as ativas avaliadas",
    },
    {
      id: "weekly-study",
      label: "Estudo na semana",
      value: formatStudyDurationPtBR(weeklyMinutes),
      icon: <Clock className="h-3.5 w-3.5" />,
      meta: (
        <span className="font-mono tabular-nums">{weeklyMinutes} min · Seg–Dom</span>
      ),
    },
    {
      id: "active-study-days",
      label: "Dias com registro",
      value: `${activeStudyDaysCount}/7`,
      icon: <CalendarDays className="h-3.5 w-3.5" />,
      meta: "Frequência na semana atual",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Análise acadêmica"
        title="Desempenho e consistência"
        description="Gráficos e detalhamentos baseados exclusivamente nos seus registros locais, sem médias estimadas."
        actions={
          <>
            <Link
              href="/avaliacoes"
              className="inline-flex min-h-8 items-center justify-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--bg-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
            >
              Ver avaliações
            </Link>
            <Link
              href="/estudos"
              className="inline-flex min-h-8 items-center justify-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-3 text-xs font-medium text-white shadow-[var(--shadow-xs)] transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
            >
              Registrar estudo
            </Link>
          </>
        }
      />

      <MetricStrip items={metricItems} ariaLabel="Resumo de desempenho" />

      <ChartSurface
        title="Médias ponderadas por disciplina ativa"
        description="Notas registradas (incluindo 0,00) compõem a série; disciplinas sem avaliações lançadas permanecem fora do gráfico."
        meta={`${gradeData.gradedActiveSubjects.length} no gráfico`}
        footer={
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <StatusIndicator
              variant="accent"
              label="0,00 = nota zero registrada (entra no cálculo)"
            />
            <StatusIndicator
              variant="neutral"
              label="— = sem nota lançada (excluída do cálculo)"
            />
          </div>
        }
      >
        <div className="space-y-5">
          {gradeData.gradedActiveSubjects.length === 0 ? (
            <EmptyState
              icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
              title="Nenhuma disciplina ativa possui notas lançadas"
              description="Cadastre avaliações com notas em Avaliações para visualizar o gráfico comparativo."
              action={
                <Link
                  href="/avaliacoes"
                  className="inline-flex min-h-9 items-center justify-center rounded-md bg-[var(--accent-primary)] px-3.5 text-sm font-medium text-white hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)]"
                >
                  Ir para Avaliações
                </Link>
              }
            />
          ) : (
            <div className="h-[250px] w-full min-w-0">
              <ResponsiveContainer width="100%" height={250}>
                <BarChart
                  data={gradeData.gradedActiveSubjects}
                  margin={{ top: 10, right: 12, left: 0, bottom: 8 }}
                >
                  <CartesianGrid
                    stroke="var(--chart-grid)"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="subjectName"
                    tickFormatter={truncateAxisLabel}
                    tick={{ fill: "var(--chart-axis)", fontSize: 12 }}
                    axisLine={{ stroke: "var(--chart-grid)" }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 10]}
                    ticks={[0, 2, 4, 6, 8, 10]}
                    width={32}
                    tick={{ fill: "var(--chart-axis)", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={GradeTooltip}
                    cursor={{ fill: "var(--bg-surface-hover)", opacity: 0.45 }}
                  />
                  <Bar
                    dataKey="average"
                    name="Média"
                    fill="var(--chart-bar)"
                    minPointSize={5}
                    maxBarSize={44}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="space-y-2 border-t border-[var(--border-hairline)] pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Leitura detalhada por disciplina ativa
            </h3>
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">
                Médias ponderadas por disciplina ativa, diferenciando nota zero lançada de ausência de nota
              </caption>
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  <th scope="col" className="py-2 pr-3 font-medium">
                    Disciplina
                  </th>
                  <th scope="col" className="hidden py-2 pr-3 font-medium sm:table-cell">
                    Com nota
                  </th>
                  <th scope="col" className="hidden py-2 pr-3 font-medium sm:table-cell">
                    Sem nota
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    Média
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {gradeData.gradedActiveSubjects.map((item) => (
                  <tr key={item.subjectId}>
                    <td className="py-2.5 pr-3 font-medium text-[var(--text-primary)]">
                      <div className="flex items-start gap-2">
                        <span
                          className="mt-1.5 inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.fill }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <span className="break-words">{item.subjectName}</span>
                          <span className="mt-0.5 block font-mono text-[11px] text-[var(--text-muted)] sm:hidden">
                            {item.gradedCount} com nota · {item.ungradedCount} sem nota
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="hidden py-2.5 pr-3 font-mono tabular-nums text-[var(--text-secondary)] sm:table-cell">
                      {item.gradedCount}
                    </td>
                    <td className="hidden py-2.5 pr-3 font-mono tabular-nums text-[var(--text-secondary)] sm:table-cell">
                      {item.ungradedCount}
                    </td>
                    <td className="py-2.5 text-right align-top sm:align-middle">
                      <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                        {item.formattedAverage}
                      </span>
                      {item.average === 0 ? (
                        <span className="mt-0.5 block text-[11px] font-medium text-[var(--status-warning-text)]">
                          Nota zero
                        </span>
                      ) : null}
                    </td>
                  </tr>
                ))}

                {gradeData.ungradedActiveSubjects.map((subject) => (
                  <tr key={subject.id} className="text-[var(--text-muted)]">
                    <td className="py-2.5 pr-3 font-medium">
                      <div className="flex items-start gap-2">
                        <span
                          className="mt-1.5 inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: subject.color }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <span className="break-words">{subject.name}</span>
                          <span className="mt-0.5 block text-[11px] text-[var(--text-muted)] sm:hidden">
                            Sem avaliações com nota
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="hidden py-2.5 pr-3 font-mono tabular-nums sm:table-cell">0</td>
                    <td className="hidden py-2.5 pr-3 text-xs sm:table-cell">Aguardando notas</td>
                    <td className="py-2.5 text-right align-top sm:align-middle">
                      <span className="font-mono font-semibold tabular-nums text-[var(--text-muted)]">
                        —
                      </span>
                      <span className="mt-0.5 block text-[11px]">Sem nota</span>
                    </td>
                  </tr>
                ))}

                {gradeData.gradedActiveSubjects.length === 0 &&
                gradeData.ungradedActiveSubjects.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-4 text-center text-xs text-[var(--text-muted)]">
                      Nenhuma disciplina ativa cadastrada no momento.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>

          {gradeData.archivedSubjectsWithGrades.length > 0 ? (
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3.5 text-xs text-[var(--text-secondary)]">
              <p className="font-semibold text-[var(--text-primary)]">
                Histórico de disciplinas arquivadas (excluído da média geral):
              </p>
              <ul className="mt-2 flex flex-wrap gap-3">
                {gradeData.archivedSubjectsWithGrades.map((item) => (
                  <li key={item.subjectId} className="flex items-center gap-1.5">
                    <Badge variant="archived">Arquivada</Badge>
                    <span>{item.subjectName}:</span>
                    <strong className="font-mono tabular-nums text-[var(--text-primary)]">
                      {item.formattedAverage}
                    </strong>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </ChartSurface>

      <ChartSurface
        title="Minutos estudados por dia da semana (Seg–Dom)"
        description="Distribuição diária real com base nas sessões registradas na semana atual"
        meta={<span className="font-mono">{formatStudyDurationPtBR(weeklyMinutes)}</span>}
        footer="Dias com 0 min indicam ausência de sessões registradas nessa data."
      >
        <div className="space-y-5">
          {weeklyMinutes === 0 ? (
            <EmptyState
              title="Nenhuma sessão registrada nesta semana"
              description="Registre sessões de estudo na semana corrente para visualizar o gráfico diário."
              action={
                <Link
                  href="/estudos"
                  className="inline-flex min-h-9 items-center justify-center rounded-md bg-[var(--accent-primary)] px-3.5 text-sm font-medium text-white hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)]"
                >
                  Ir para Estudos
                </Link>
              }
            />
          ) : (
            <div className="h-[250px] w-full min-w-0">
              <ResponsiveContainer width="100%" height={250}>
                <BarChart
                  data={dailyStudy}
                  margin={{ top: 10, right: 12, left: 0, bottom: 8 }}
                >
                  <CartesianGrid
                    stroke="var(--chart-grid)"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="weekdayShortLabel"
                    tick={{ fill: "var(--chart-axis)", fontSize: 12 }}
                    axisLine={{ stroke: "var(--chart-grid)" }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    width={38}
                    tick={{ fill: "var(--chart-axis)", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={StudyTooltip}
                    cursor={{ fill: "var(--bg-surface-hover)", opacity: 0.45 }}
                  />
                  <Bar
                    dataKey="totalMinutes"
                    name="Minutos"
                    fill="var(--chart-bar)"
                    maxBarSize={40}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="space-y-2 border-t border-[var(--border-hairline)] pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Detalhamento diário da semana atual
            </h3>
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">
                Minutos estudados por dia na semana atual (segunda a domingo)
              </caption>
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  <th scope="col" className="py-2 pr-3 font-medium">
                    Dia
                  </th>
                  <th scope="col" className="py-2 pr-3 font-medium">
                    Data
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    Tempo registrado
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {dailyStudy.map((entry) => (
                  <tr key={entry.date}>
                    <td className="py-2 pr-3 font-medium text-[var(--text-primary)]">
                      {entry.weekdayShortLabel}
                    </td>
                    <td className="py-2 pr-3 font-mono text-xs tabular-nums text-[var(--text-muted)] sm:text-sm">
                      {formatLocalDatePtBR(entry.date)}
                    </td>
                    <td className="py-2 text-right font-mono text-xs tabular-nums sm:text-sm">
                      {entry.totalMinutes > 0 ? (
                        <span className="font-medium text-[var(--text-primary)]">
                          {entry.totalMinutes} min ({formatStudyDurationPtBR(entry.totalMinutes)})
                        </span>
                      ) : (
                        <span className="text-[var(--text-muted)]">0 min · Sem registro</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </ChartSurface>
    </div>
  );
}
