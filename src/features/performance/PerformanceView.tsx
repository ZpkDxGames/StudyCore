"use client";

import { BarChart3 } from "lucide-react";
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
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  LoadingSkeleton,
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
  return value.length > 20 ? `${value.slice(0, 18)}…` : value;
}

function GradeTooltip({ active, payload, label }: TooltipContentProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const value = payload[0]?.value;
  const numericValue = typeof value === "number" ? value : null;
  return (
    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs shadow-[var(--shadow-modal)]">
      <p className="font-semibold text-[var(--text-primary)]">{String(label ?? "")}</p>
      <p className="mt-1 tabular-nums text-[var(--accent-soft-text)]">
        Média: {formatGradePtBR(numericValue)}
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
    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs shadow-[var(--shadow-modal)]">
      <p className="font-semibold text-[var(--text-primary)]">{String(label ?? "")}</p>
      <p className="mt-1 tabular-nums text-[var(--accent-soft-text)]">
        {minutes} min ({formatStudyDurationPtBR(minutes)})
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

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-1.5">
            <CardDescription className="font-medium text-[var(--text-secondary)]">
              Média geral (disciplinas ativas com nota)
            </CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {formatGradePtBR(overallAverage)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-[var(--text-muted)]">
            {gradeData.gradedActiveSubjects.length} disciplina(s) ativa(s) com nota ·{" "}
            {gradeData.ungradedActiveSubjects.length} sem avaliações lançadas
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1.5">
            <CardDescription className="font-medium text-[var(--text-secondary)]">
              Total estudado na semana (Seg–Dom)
            </CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {formatStudyDurationPtBR(weeklyMinutes)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs tabular-nums text-[var(--text-muted)]">
            {weeklyMinutes} minutos reais registrados sem valores estimados
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="border-b border-[var(--border-subtle)] pb-3">
          <CardTitle>Médias ponderadas por disciplina ativa</CardTitle>
          <CardDescription>
            Apenas disciplinas ativas com pelo menos uma nota lançada aparecem no gráfico.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 pt-4">
          {gradeData.gradedActiveSubjects.length === 0 ? (
            <EmptyState
              icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
              title="Nenhuma disciplina ativa possui notas lançadas"
              description="Cadastre avaliações com notas em Avaliações para visualizar o gráfico comparativo."
              action={
                <Link
                  href="/avaliacoes"
                  className="inline-flex h-9 items-center justify-center rounded-md bg-[var(--accent-primary)] px-3.5 text-sm font-medium text-white hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)]"
                >
                  Ir para Avaliações
                </Link>
              }
            />
          ) : (
            <div className="h-[270px] w-full min-w-0">
              <ResponsiveContainer width="100%" height={270}>
                <BarChart
                  data={gradeData.gradedActiveSubjects}
                  margin={{ top: 10, right: 16, left: 0, bottom: 10 }}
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
                    width={36}
                    tick={{ fill: "var(--chart-axis)", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={GradeTooltip} cursor={{ fill: "var(--bg-surface-hover)", opacity: 0.45 }} />
                  <Bar
                    dataKey="average"
                    name="Média"
                    fill="var(--chart-bar)"
                    maxBarSize={56}
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="mb-2 text-left text-xs font-medium text-[var(--text-muted)]">
                Tabela acessível — Médias por disciplina ativa
              </caption>
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[11px] uppercase tracking-wide text-[var(--text-muted)]">
                  <th scope="col" className="py-2 pr-4">
                    Disciplina
                  </th>
                  <th scope="col" className="py-2 pr-4">
                    Com nota
                  </th>
                  <th scope="col" className="py-2 pr-4">
                    Sem nota
                  </th>
                  <th scope="col" className="py-2 text-right">
                    Média
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {gradeData.gradedActiveSubjects.map((item) => (
                  <tr key={item.subjectId}>
                    <td className="py-2.5 pr-4 font-medium text-[var(--text-primary)]">
                      <span
                        className="mr-2 inline-block h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: item.fill }}
                        aria-hidden="true"
                      />
                      {item.subjectName}
                    </td>
                    <td className="py-2.5 pr-4 tabular-nums text-[var(--text-secondary)]">
                      {item.gradedCount}
                    </td>
                    <td className="py-2.5 pr-4 tabular-nums text-[var(--text-secondary)]">
                      {item.ungradedCount}
                    </td>
                    <td className="py-2.5 text-right font-semibold tabular-nums text-[var(--text-primary)]">
                      {item.formattedAverage}
                    </td>
                  </tr>
                ))}
                {gradeData.ungradedActiveSubjects.map((subject) => (
                  <tr key={subject.id} className="text-[var(--text-muted)]">
                    <td className="py-2.5 pr-4 font-medium">
                      <span
                        className="mr-2 inline-block h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: subject.color }}
                        aria-hidden="true"
                      />
                      {subject.name}
                    </td>
                    <td className="py-2.5 pr-4 tabular-nums">0</td>
                    <td className="py-2.5 pr-4">Aguardando notas</td>
                    <td className="py-2.5 text-right font-semibold tabular-nums">—</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {gradeData.archivedSubjectsWithGrades.length > 0 ? (
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3 text-xs text-[var(--text-secondary)]">
              <p className="font-semibold text-[var(--text-primary)]">
                Histórico de disciplinas arquivadas (excluído da média geral):
              </p>
              <ul className="mt-2 flex flex-wrap gap-3">
                {gradeData.archivedSubjectsWithGrades.map((item) => (
                  <li key={item.subjectId} className="flex items-center gap-1.5">
                    <Badge variant="archived">Arquivada</Badge>
                    <span>{item.subjectName}:</span>
                    <strong className="tabular-nums text-[var(--text-primary)]">
                      {item.formattedAverage}
                    </strong>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-[var(--border-subtle)] pb-3">
          <CardTitle>Minutos estudados por dia da semana (Seg–Dom)</CardTitle>
          <CardDescription>
            Distribuição diária real com base nas sessões registradas na semana atual
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 pt-4">
          {weeklyMinutes === 0 ? (
            <EmptyState
              title="Nenhuma sessão registrada nesta semana"
              description="Registre sessões de estudo na semana corrente para visualizar o gráfico diário."
              action={
                <Link
                  href="/estudos"
                  className="inline-flex h-9 items-center justify-center rounded-md bg-[var(--accent-primary)] px-3.5 text-sm font-medium text-white hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)]"
                >
                  Ir para Estudos
                </Link>
              }
            />
          ) : (
            <div className="h-[270px] w-full min-w-0">
              <ResponsiveContainer width="100%" height={270}>
                <BarChart
                  data={dailyStudy}
                  margin={{ top: 10, right: 16, left: 0, bottom: 10 }}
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
                    width={42}
                    tick={{ fill: "var(--chart-axis)", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={StudyTooltip} cursor={{ fill: "var(--bg-surface-hover)", opacity: 0.45 }} />
                  <Bar
                    dataKey="totalMinutes"
                    name="Minutos"
                    fill="var(--chart-bar)"
                    maxBarSize={48}
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="mb-2 text-left text-xs font-medium text-[var(--text-muted)]">
                Tabela acessível — Minutos estudados por dia na semana atual
              </caption>
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[11px] uppercase tracking-wide text-[var(--text-muted)]">
                  <th scope="col" className="py-2 pr-4">
                    Dia
                  </th>
                  <th scope="col" className="py-2 pr-4">
                    Data
                  </th>
                  <th scope="col" className="py-2 text-right">
                    Tempo registrado
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {dailyStudy.map((entry) => (
                  <tr key={entry.date}>
                    <td className="py-2 pr-4 font-medium text-[var(--text-primary)]">
                      {entry.weekdayShortLabel}
                    </td>
                    <td className="py-2 pr-4 tabular-nums text-[var(--text-muted)]">
                      {formatLocalDatePtBR(entry.date)}
                    </td>
                    <td className="py-2 text-right tabular-nums text-[var(--text-primary)]">
                      {entry.totalMinutes} min ({formatStudyDurationPtBR(entry.totalMinutes)})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
