"use client";

import {
  Archive,
  ArrowUpRight,
  Award,
  BarChart3,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Database,
  GraduationCap,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  calculateDailyStudyBreakdown,
  calculateOverallAverage,
  calculatePerformanceGradeData,
  calculateWeeklyStudyMinutes,
  formatGradePtBR,
  formatLocalDatePtBR,
  formatStudyDurationPtBR,
  formatSubjectOptionLabel,
  getWeekBounds,
} from "@/lib/domain";
import type { Assessment, StudySession, Subject } from "@/types";
import type { SchedulerCopy } from "../i18n/pt-BR";
import type { CivilDate, SchedulerTheme } from "../types";

export interface PerformanceAcademicViewProps {
  readonly copy: SchedulerCopy;
  readonly theme: SchedulerTheme;
  readonly fixtureLoaded: boolean;
  readonly gradedPerformanceSampleLoaded: boolean;
  readonly subjects: readonly Subject[];
  readonly assessments: readonly Assessment[];
  readonly studySessions: readonly StudySession[];
  readonly selectedDate: CivilDate;
  readonly onLoadFixture: () => void;
  readonly onLoadGradedSample: () => void;
  readonly onNavigateWeek: (deltaWeeks: -1 | 1) => void;
  readonly onJumpToToday: () => void;
  readonly onOpenStudyLog: () => void;
}

const GRADE_SCALE_TICKS = [
  { value: 0, label: "0", pct: 0 },
  { value: 2.5, label: "2,5", pct: 25 },
  { value: 5, label: "5", pct: 50 },
  { value: 7.5, label: "7,5", pct: 75 },
  { value: 10, label: "10", pct: 100 },
] as const;

const STUDY_PLOT_HEIGHT_PX = 128;

function computeStudyScaleMax(maxMinutes: number): number {
  if (maxMinutes <= 60) {
    return 60;
  }
  if (maxMinutes <= 90) {
    return 90;
  }
  if (maxMinutes <= 120) {
    return 120;
  }
  if (maxMinutes <= 240) {
    return Math.ceil(maxMinutes / 30) * 30;
  }
  return Math.ceil(maxMinutes / 60) * 60;
}

function formatDayOfMonth(date: CivilDate): string {
  const parts = date.split("-");
  return parts[2] ?? "";
}

export function PerformanceAcademicView({
  copy,
  fixtureLoaded,
  gradedPerformanceSampleLoaded,
  subjects,
  assessments,
  studySessions,
  selectedDate,
  onLoadFixture,
  onLoadGradedSample,
  onNavigateWeek,
  onJumpToToday,
  onOpenStudyLog,
}: PerformanceAcademicViewProps) {
  const [studySubjectFilter, setStudySubjectFilter] = useState<string>("all");

  const weekBounds = useMemo(() => getWeekBounds(selectedDate), [selectedDate]);

  const gradeData = useMemo(
    () => calculatePerformanceGradeData(subjects, assessments),
    [subjects, assessments],
  );
  const overallAverage = useMemo(
    () => calculateOverallAverage(subjects, assessments),
    [subjects, assessments],
  );

  const selectedStudySubject = useMemo(
    () =>
      studySubjectFilter === "all"
        ? null
        : (subjects.find((s) => s.id === studySubjectFilter) ?? null),
    [subjects, studySubjectFilter],
  );

  const filteredSessionsForStudy = useMemo(
    () =>
      studySubjectFilter === "all"
        ? studySessions
        : studySessions.filter((s) => s.subjectId === studySubjectFilter),
    [studySessions, studySubjectFilter],
  );

  const dailyStudy = useMemo(
    () => calculateDailyStudyBreakdown(filteredSessionsForStudy, selectedDate),
    [filteredSessionsForStudy, selectedDate],
  );
  const weeklyMinutes = useMemo(
    () => calculateWeeklyStudyMinutes(filteredSessionsForStudy, selectedDate),
    [filteredSessionsForStudy, selectedDate],
  );
  const maxDailyMinutes = useMemo(
    () => Math.max(...dailyStudy.map((day) => day.totalMinutes), 0),
    [dailyStudy],
  );
  const peakStudyDay = useMemo(() => {
    if (maxDailyMinutes <= 0) {
      return null;
    }
    return dailyStudy.find((day) => day.totalMinutes === maxDailyMinutes) ?? null;
  }, [dailyStudy, maxDailyMinutes]);

  const activeStudyDaysCount = useMemo(
    () => dailyStudy.filter((day) => day.totalMinutes > 0).length,
    [dailyStudy],
  );

  const studyScaleMax = useMemo(
    () => computeStudyScaleMax(maxDailyMinutes),
    [maxDailyMinutes],
  );
  const studyScaleMid = Math.round(studyScaleMax / 2);

  const studyChartState: "empty" | "single" | "heavy" | "normal" =
    weeklyMinutes === 0
      ? "empty"
      : activeStudyDaysCount === 1
        ? "single"
        : weeklyMinutes >= 300 || maxDailyMinutes >= 150
          ? "heavy"
          : "normal";

  if (!fixtureLoaded) {
    return (
      <section
        aria-label="Desempenho da prévia"
        data-sc5-academic-performance="unloaded"
        className="sc5-panel flex flex-1 flex-col items-start gap-4 rounded-2xl p-5 sm:p-6"
      >
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
            {copy.brand.previewBadge}
          </p>
          <h2 className="text-xl font-semibold tracking-tight text-[var(--sc5-text)]">
            Médias ponderadas e ritmo de estudo
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--sc5-text-secondary)]">
            Carregue o cenário fictício para inspecionar médias ponderadas reais
            (distinguindo nota 0,00 de sem nota —) e minutos estudados por dia
            da semana, com equivalentes em tabela acessíveis e sem valores
            inventados.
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

  const totalActiveSubjects =
    gradeData.gradedActiveSubjects.length +
    gradeData.ungradedActiveSubjects.length;

  return (
    <div
      data-sc5-academic-performance="loaded"
      className="flex min-w-0 flex-1 flex-col gap-4"
    >
      {/* Honest KPI summary strip with valid grouped <dl> > <div> > [<dt>, <dd>] semantics and purposeful color accents */}
      <section
        aria-label="Indicadores de desempenho"
        className="sc5-panel flex flex-col gap-3.5 rounded-2xl p-4 sm:p-5"
      >
        <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          <div
            className="sc5-kpi-card rounded-xl border px-3.5 py-3"
            style={{
              backgroundColor: "var(--sc5-kpi-indigo-bg)",
              borderColor: "var(--sc5-kpi-indigo-border)",
            }}
          >
            <dt className="flex items-center gap-2 text-[11px] font-semibold text-[var(--sc5-text-secondary)]">
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--sc5-border)] bg-[var(--sc5-surface)]"
                style={{ color: "var(--sc5-kpi-indigo-accent)" }}
                aria-hidden="true"
              >
                <GraduationCap className="h-3.5 w-3.5" />
              </span>
              <span>Média geral (ativas com nota)</span>
            </dt>
            <dd className="mt-1.5">
              <span
                data-sc5-perf-overall-average
                className="block text-2xl font-bold tabular-nums text-[var(--sc5-text)]"
              >
                {formatGradePtBR(overallAverage)}
              </span>
              <p className="mt-0.5 text-[11px] text-[var(--sc5-text-muted)]">
                {gradeData.gradedActiveSubjects.length > 0
                  ? `${gradeData.gradedActiveSubjects.length} disciplina(s) ativa(s) com nota`
                  : "Nenhuma disciplina avaliada"}
              </p>
            </dd>
          </div>

          <div
            className="sc5-kpi-card rounded-xl border px-3.5 py-3"
            style={{
              backgroundColor: "var(--sc5-kpi-violet-bg)",
              borderColor: "var(--sc5-kpi-violet-border)",
            }}
          >
            <dt className="flex items-center gap-2 text-[11px] font-semibold text-[var(--sc5-text-secondary)]">
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--sc5-border)] bg-[var(--sc5-surface)]"
                style={{ color: "var(--sc5-kpi-violet-accent)" }}
                aria-hidden="true"
              >
                <Award className="h-3.5 w-3.5" />
              </span>
              <span>Disciplinas avaliadas</span>
            </dt>
            <dd className="mt-1.5">
              <span
                data-sc5-perf-evaluated-count
                className="block text-2xl font-bold tabular-nums text-[var(--sc5-text)]"
              >
                {gradeData.gradedActiveSubjects.length}/{totalActiveSubjects}
              </span>
              <p className="mt-0.5 text-[11px] text-[var(--sc5-text-muted)]">
                {gradeData.ungradedActiveSubjects.length > 0
                  ? `${gradeData.ungradedActiveSubjects.length} sem nota lançada (—)`
                  : totalActiveSubjects === 0
                    ? "Nenhuma disciplina ativa"
                    : "Todas as ativas avaliadas"}
              </p>
            </dd>
          </div>

          <div
            className="sc5-kpi-card rounded-xl border px-3.5 py-3"
            style={{
              backgroundColor: "var(--sc5-kpi-sky-bg)",
              borderColor: "var(--sc5-kpi-sky-border)",
            }}
          >
            <dt className="flex items-center gap-2 text-[11px] font-semibold text-[var(--sc5-text-secondary)]">
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--sc5-border)] bg-[var(--sc5-surface)]"
                style={{ color: "var(--sc5-kpi-sky-accent)" }}
                aria-hidden="true"
              >
                <Clock className="h-3.5 w-3.5" />
              </span>
              <span>Estudo na semana</span>
            </dt>
            <dd className="mt-1.5">
              <span
                data-sc5-perf-weekly-minutes
                className="block text-2xl font-bold tabular-nums text-[var(--sc5-text)]"
              >
                {formatStudyDurationPtBR(weeklyMinutes)}
              </span>
              <p className="mt-0.5 text-[11px] tabular-nums text-[var(--sc5-text-muted)]">
                {weeklyMinutes} min · {formatLocalDatePtBR(weekBounds.start)}–
                {formatLocalDatePtBR(weekBounds.end)}
              </p>
            </dd>
          </div>

          <div
            className="sc5-kpi-card rounded-xl border px-3.5 py-3"
            style={{
              backgroundColor: "var(--sc5-kpi-sage-bg)",
              borderColor: "var(--sc5-kpi-sage-border)",
            }}
          >
            <dt className="flex items-center gap-2 text-[11px] font-semibold text-[var(--sc5-text-secondary)]">
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--sc5-border)] bg-[var(--sc5-surface)]"
                style={{ color: "var(--sc5-kpi-sage-accent)" }}
                aria-hidden="true"
              >
                <CalendarDays className="h-3.5 w-3.5" />
              </span>
              <span>Dias com registro</span>
            </dt>
            <dd className="mt-1.5">
              <span className="block text-2xl font-bold tabular-nums text-[var(--sc5-text)]">
                {activeStudyDaysCount}/7
              </span>
              <p className="mt-0.5 text-[11px] text-[var(--sc5-text-muted)]">
                Sessões concluídas (Seg–Dom)
              </p>
            </dd>
          </div>
        </dl>

        {/* Explicit opt-in graded mixed-weight + zero sample banner */}
        <div
          className="flex flex-col gap-2.5 rounded-xl border px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
          style={{
            backgroundColor: gradedPerformanceSampleLoaded
              ? "var(--sc5-kpi-amber-bg)"
              : "var(--sc5-surface-subtle)",
            borderColor: gradedPerformanceSampleLoaded
              ? "var(--sc5-kpi-amber-border)"
              : "var(--sc5-border)",
          }}
        >
          <p className="text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
            {gradedPerformanceSampleLoaded ? (
              <>
                <strong className="text-[var(--sc5-text)]">
                  Amostra fictícia de notas ativa:
                </strong>{" "}
                pesos mistos (Cálculo II = 8,00), nota zero real (Banco de Dados
                = 0,00) e disciplina sem nota (Matemática Discreta = —). O
                lançamento manual de notas permanece em{" "}
                <Link
                  href="/avaliacoes"
                  className="sc5-focus-ring font-semibold text-[var(--sc5-accent)] hover:underline"
                >
                  /avaliacoes
                </Link>
                .
              </>
            ) : (
              <>
                Lançamento e edição de notas permanecem em{" "}
                <Link
                  href="/avaliacoes"
                  className="sc5-focus-ring font-semibold text-[var(--sc5-accent)] hover:underline"
                >
                  /avaliacoes
                </Link>
                . Opcionalmente, carregue notas fictícias passadas (nov/2026)
                para testar pesos mistos e nota 0,00 sem alterar os lembretes.
              </>
            )}
          </p>
          {!gradedPerformanceSampleLoaded ? (
            <button
              type="button"
              data-sc5-load-graded-sample
              onClick={onLoadGradedSample}
              className="sc5-focus-ring sc5-press inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--sc5-accent-soft-ink)] hover:brightness-95 xl:min-h-9"
            >
              <BarChart3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Carregar exemplo com notas mistas e nota zero</span>
            </button>
          ) : null}
        </div>
      </section>

      {/* Desktop 2-column split (Grades | Weekly Study Minutes); stacked cleanly on phone */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* 1. Weighted grades per active subject + explicit 0–10 scale + zero origin marker + accessible table */}
        <section
          aria-label="Médias ponderadas por disciplina"
          data-sc5-perf-grades-section
          className="sc5-panel flex flex-col gap-4 rounded-2xl p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-[var(--sc5-text)]">
                Médias ponderadas por disciplina ativa
              </h2>
              <p className="mt-0.5 text-xs text-[var(--sc5-text-muted)]">
                Escala explícita de{" "}
                <strong className="text-[var(--sc5-text-secondary)]">
                  0 a 10
                </strong>
                . Nota{" "}
                <strong className="text-[var(--sc5-text-secondary)]">
                  0,00
                </strong>{" "}
                aparece marcada na origem;{" "}
                <strong className="text-[var(--sc5-text-secondary)]">—</strong>{" "}
                fica fora do gráfico e da média geral.
              </p>
            </div>
            {gradeData.gradedActiveSubjects.length > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-2.5 py-1 text-[11px] font-semibold tabular-nums text-[var(--sc5-text-secondary)]">
                <span>Escala 0–10</span>
              </span>
            ) : null}
          </div>

          {gradeData.gradedActiveSubjects.length === 0 ? (
            <div
              data-sc5-perf-grades-empty
              className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-5 text-center"
            >
              <p className="text-sm font-semibold text-[var(--sc5-text)]">
                Nenhuma disciplina ativa possui notas lançadas
              </p>
              <p className="mt-1 text-xs text-[var(--sc5-text-secondary)]">
                Carregue o exemplo de notas acima ou registre notas na rota
                legada /avaliacoes.
              </p>
            </div>
          ) : (
            <div
              aria-hidden="true"
              data-sc5-perf-grade-chart
              className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-3.5 sm:p-4"
            >
              {/* Explicit 0–10 scale header */}
              <div
                data-sc5-perf-grade-scale
                className="mb-3 flex items-center justify-between border-b border-[var(--sc5-chart-grid)] pb-1.5 text-[10px] font-semibold tabular-nums text-[var(--sc5-text-muted)]"
              >
                {GRADE_SCALE_TICKS.map((tick) => (
                  <span key={tick.value}>{tick.label}</span>
                ))}
              </div>

              <div className="space-y-3.5">
                {gradeData.gradedActiveSubjects.map((point) => {
                  const isZero = point.average === 0;
                  const widthPct = isZero
                    ? 0
                    : Math.min(100, Math.max(0, (point.average / 10) * 100));

                  return (
                    <div
                      key={point.subjectId}
                      data-sc5-perf-grade-bar={point.subjectId}
                      className="space-y-1.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: point.fill }}
                          />
                          <span className="truncate font-semibold text-[var(--sc5-text)]">
                            {point.subjectName}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5 tabular-nums">
                          <span className="font-bold text-[var(--sc5-text)]">
                            {point.formattedAverage}
                          </span>
                          <span className="text-[10px] font-medium text-[var(--sc5-text-muted)]">
                            / 10
                          </span>
                          {isZero ? (
                            <span
                              data-sc5-perf-zero-badge={point.subjectId}
                              className="rounded-full border border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--sc5-conflict-heading)]"
                            >
                              nota zero
                            </span>
                          ) : null}
                        </span>
                      </div>

                      {/* 0–10 plot track with vertical gridlines and crisp origin axis */}
                      <div className="relative h-4 overflow-visible rounded-full bg-[var(--sc5-chart-track)]">
                        {/* Gridlines at 0, 2.5, 5, 7.5, 10 */}
                        {GRADE_SCALE_TICKS.map((tick) => (
                          <span
                            key={tick.value}
                            className="pointer-events-none absolute top-0 bottom-0"
                            style={{
                              left: `${tick.pct}%`,
                              borderLeft:
                                tick.value === 0
                                  ? "2px solid var(--sc5-chart-axis)"
                                  : "1px dashed var(--sc5-chart-grid)",
                            }}
                          />
                        ))}

                        {isZero ? (
                          /* True zero marked cleanly at origin WITHOUT a nonzero-length bar */
                          <div
                            data-sc5-perf-zero-origin={point.subjectId}
                            className="absolute inset-y-0 left-0 flex items-center gap-1.5"
                          >
                            <span
                              data-sc5-perf-origin-marker={point.subjectId}
                              className="h-3.5 w-3.5 -translate-x-1 rounded-full border-2 bg-[var(--sc5-surface)] shadow-xs"
                              style={{
                                borderColor: "var(--sc5-chart-zero-ring)",
                              }}
                            />
                            <span className="rounded-full bg-[var(--sc5-surface)] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[var(--sc5-conflict-heading)]">
                              0,00 na origem
                            </span>
                          </div>
                        ) : (
                          <div
                            data-sc5-perf-grade-fill={point.subjectId}
                            className="sc5-bar-fill relative h-full rounded-full"
                            style={{
                              width: `${widthPct}%`,
                              backgroundColor: point.fill,
                              boxShadow:
                                "inset 0 1px 0 rgb(255 255 255 / 0.28)",
                            }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Ungraded active subjects shown explicitly outside the 0–10 scale (never plotted as zero) */}
          {gradeData.ungradedActiveSubjects.length > 0 ? (
            <div
              data-sc5-perf-ungraded-strip
              className="rounded-xl border border-dashed border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-subtle)] px-3.5 py-2.5 text-xs"
            >
              <p className="text-[11px] font-semibold text-[var(--sc5-text-secondary)]">
                Sem nota lançada — fora da escala 0–10 e da média geral:
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {gradeData.ungradedActiveSubjects.map((subject) => (
                  <span
                    key={subject.id}
                    data-sc5-perf-ungraded-pill={subject.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--sc5-text-secondary)]"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: subject.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{subject.name}</span>
                    <span className="font-bold text-[var(--sc5-text-muted)]">
                      —
                    </span>
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {/* Accessible table equivalent (always legible, including under reduced motion) */}
          <div className="overflow-x-auto border-t border-[var(--sc5-border)] pt-3">
            <table className="w-full border-collapse text-left text-xs">
              <caption className="pb-2 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--sc5-text-muted)]">
                Tabela de médias por disciplina
              </caption>
              <thead>
                <tr className="border-b border-[var(--sc5-border)] text-[var(--sc5-text-muted)]">
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    Disciplina
                  </th>
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    Média
                  </th>
                  <th scope="col" className="py-2 font-semibold">
                    Situação
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--sc5-grid-line)]">
                {gradeData.gradedActiveSubjects.map((point) => (
                  <tr
                    key={point.subjectId}
                    data-sc5-perf-grade-row={point.subjectId}
                  >
                    <th
                      scope="row"
                      className="py-2 pr-3 font-semibold text-[var(--sc5-text)]"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: point.fill }}
                          aria-hidden="true"
                        />
                        <span>{point.subjectName}</span>
                      </span>
                    </th>
                    <td className="py-2 pr-3 font-semibold tabular-nums text-[var(--sc5-text)]">
                      {point.formattedAverage}
                    </td>
                    <td className="py-2 text-[var(--sc5-text-secondary)]">
                      {point.average === 0
                        ? `Nota zero lançada (${point.gradedCount} aval.)`
                        : `${point.gradedCount} avaliação(ões) com nota`}
                      {point.ungradedCount > 0
                        ? ` · ${point.ungradedCount} pendente(s)`
                        : ""}
                    </td>
                  </tr>
                ))}
                {gradeData.ungradedActiveSubjects.map((subject) => (
                  <tr
                    key={subject.id}
                    data-sc5-perf-ungraded-row={subject.id}
                  >
                    <th
                      scope="row"
                      className="py-2 pr-3 font-medium text-[var(--sc5-text-secondary)]"
                    >
                      {subject.name}
                    </th>
                    <td className="py-2 pr-3 font-semibold tabular-nums text-[var(--sc5-text-muted)]">
                      —
                    </td>
                    <td className="py-2 text-[var(--sc5-text-muted)]">
                      Sem nota lançada (fora da média geral)
                    </td>
                  </tr>
                ))}
                {gradeData.archivedSubjectsWithGrades.map((point) => (
                  <tr
                    key={point.subjectId}
                    data-sc5-perf-archived-row={point.subjectId}
                  >
                    <th
                      scope="row"
                      className="py-2 pr-3 font-medium text-[var(--sc5-text-secondary)]"
                    >
                      <span className="inline-flex items-center gap-1">
                        <Archive
                          className="h-3 w-3 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{point.subjectName}</span>
                      </span>
                    </th>
                    <td className="py-2 pr-3 font-semibold tabular-nums text-[var(--sc5-text-secondary)]">
                      {point.formattedAverage}
                    </td>
                    <td className="py-2 text-[var(--sc5-text-muted)]">
                      Arquivada (histórico fora da média geral)
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 2. Weekly actual study minutes by weekday + baseline/gridlines/ticks + subject filter + accessible table */}
        <section
          aria-label="Minutos estudados por dia da semana"
          data-sc5-perf-study-section
          className="sc5-panel flex flex-col gap-4 rounded-2xl p-4 sm:p-5"
        >
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-[var(--sc5-text)]">
                Minutos estudados por dia (Seg–Dom)
              </h2>
              <p className="mt-0.5 text-xs tabular-nums text-[var(--sc5-text-muted)]">
                Semana {formatLocalDatePtBR(weekBounds.start)}–
                {formatLocalDatePtBR(weekBounds.end)} · Apenas sessões
                registradas em Estudos.
              </p>
            </div>

            <div
              role="group"
              aria-label="Navegar semanas no gráfico de estudo"
              className="sc5-control-group inline-flex self-start items-center rounded-full p-1"
            >
              <button
                type="button"
                aria-label={copy.controls.prevWeek}
                onClick={() => onNavigateWeek(-1)}
                className="sc5-focus-ring sc5-press inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)] xl:h-9 xl:w-9"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onJumpToToday}
                className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center justify-center rounded-full px-3 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] xl:min-h-9"
              >
                {copy.controls.today}
              </button>
              <button
                type="button"
                aria-label={copy.controls.nextWeek}
                onClick={() => onNavigateWeek(1)}
                className="sc5-focus-ring sc5-press inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)] xl:h-9 xl:w-9"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <label
                htmlFor="sc5-perf-study-subject-filter"
                className="shrink-0 text-xs font-semibold text-[var(--sc5-text-muted)]"
              >
                Filtrar por disciplina
              </label>
              <select
                id="sc5-perf-study-subject-filter"
                value={studySubjectFilter}
                onChange={(event) => setStudySubjectFilter(event.target.value)}
                className="sc5-focus-ring min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-1.5 text-xs font-medium text-[var(--sc5-text)] sm:w-52 xl:min-h-9"
              >
                <option value="all">Todas as disciplinas</option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {formatSubjectOptionLabel(subject)}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={onOpenStudyLog}
              className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-subtle)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-hover)] xl:min-h-9"
            >
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Abrir Estudos</span>
            </button>
          </div>

          {weeklyMinutes === 0 ? (
            <div
              data-sc5-perf-study-empty
              data-sc5-perf-study-state="empty"
              className="rounded-xl border border-dashed border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-subtle)] p-5 text-center"
            >
              <p className="text-sm font-semibold text-[var(--sc5-text)]">
                Sem minutos estudados nesta semana
                {selectedStudySubject
                  ? ` em ${selectedStudySubject.name}`
                  : ""}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
                Registre sessões manuais em Estudos ou navegue para outra
                semana. Blocos planejados em Planejar nunca entram nesta conta.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {/* Contextual rhythm summary pill for single-record, heavy, and balanced weeks */}
              <div
                data-sc5-perf-study-state={studyChartState}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3 py-2 text-[11px] text-[var(--sc5-text-secondary)]"
              >
                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--sc5-text)]">
                  <Sparkles
                    className="h-3.5 w-3.5 shrink-0"
                    style={{
                      color:
                        selectedStudySubject?.color ??
                        "var(--sc5-kpi-sky-accent)",
                    }}
                    aria-hidden="true"
                  />
                  <span>
                    {studyChartState === "single"
                      ? `Registro único na semana${peakStudyDay ? ` (${peakStudyDay.weekdayShortLabel})` : ""}`
                      : studyChartState === "heavy"
                        ? `Semana intensa · ${formatStudyDurationPtBR(weeklyMinutes)} acumulados`
                        : `${activeStudyDaysCount} dias ativos na semana`}
                  </span>
                </span>
                {peakStudyDay ? (
                  <span className="font-medium tabular-nums text-[var(--sc5-text-muted)]">
                    Pico: {peakStudyDay.totalMinutes} min (
                    {peakStudyDay.weekdayShortLabel}) · Topo {studyScaleMax}m
                  </span>
                ) : null}
              </div>

              {/* Decorative visual weekly column chart with readable baseline, y-axis ticks, and gridlines (semantic data in table below) */}
              <div
                aria-hidden="true"
                data-sc5-perf-study-chart
                className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3 pt-4 pb-3"
              >
                <div className="flex items-stretch gap-2">
                  {/* Y-axis ticks rail */}
                  <div
                    data-sc5-perf-study-scale
                    className="flex w-9 shrink-0 flex-col justify-between pb-8 pt-5 text-right text-[10px] font-semibold tabular-nums text-[var(--sc5-text-muted)]"
                  >
                    <span>{studyScaleMax}m</span>
                    <span>{studyScaleMid}m</span>
                    <span>0m</span>
                  </div>

                  {/* Plot region with horizontal gridlines, crisp baseline, and 7 weekday columns */}
                  <div className="relative min-w-0 flex-1">
                    {/* Horizontal gridlines aligned with plot height */}
                    <div
                      className="pointer-events-none absolute inset-x-0 top-5"
                      style={{ height: `${STUDY_PLOT_HEIGHT_PX}px` }}
                    >
                      <div className="absolute inset-x-0 top-0 border-t border-dashed border-[var(--sc5-chart-grid)]" />
                      <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-[var(--sc5-chart-grid)]" />
                      <div className="absolute inset-x-0 bottom-0 border-b-2 border-[var(--sc5-chart-axis)]" />
                    </div>

                    <div className="relative grid grid-cols-7 gap-1 sm:gap-2">
                      {dailyStudy.map((day) => {
                        const hasMinutes = day.totalMinutes > 0;
                        const heightPx = hasMinutes
                          ? Math.max(
                              6,
                              Math.round(
                                (day.totalMinutes / studyScaleMax) *
                                  STUDY_PLOT_HEIGHT_PX,
                              ),
                            )
                          : 0;
                        const isPeak =
                          hasMinutes && day.totalMinutes === maxDailyMinutes;

                        return (
                          <div
                            key={day.date}
                            className="flex min-w-0 flex-col items-center"
                          >
                            {/* Exact minute label visible without hover */}
                            <span
                              className={`h-5 text-[10px] tabular-nums leading-5 ${
                                isPeak
                                  ? "font-bold text-[var(--sc5-text)]"
                                  : hasMinutes
                                    ? "font-semibold text-[var(--sc5-text-secondary)]"
                                    : "font-medium text-[var(--sc5-text-muted)]"
                              }`}
                            >
                              {hasMinutes ? `${day.totalMinutes}m` : "0"}
                            </span>

                            {/* Bar column resting cleanly on baseline */}
                            <div
                              className="flex w-full max-w-[30px] items-end justify-center"
                              style={{ height: `${STUDY_PLOT_HEIGHT_PX}px` }}
                            >
                              {hasMinutes ? (
                                <div
                                  data-sc5-perf-study-bar={day.date}
                                  className="sc5-bar-fill w-full rounded-t-md"
                                  style={{
                                    height: `${heightPx}px`,
                                    background: selectedStudySubject
                                      ? selectedStudySubject.color
                                      : "linear-gradient(180deg, var(--sc5-chart-bar-end) 0%, var(--sc5-chart-bar-start) 100%)",
                                    boxShadow:
                                      "inset 0 1px 0 rgb(255 255 255 / 0.28)",
                                  }}
                                />
                              ) : (
                                <span
                                  data-sc5-perf-study-zero-day={day.date}
                                  className="mb-0.5 h-1.5 w-1.5 rounded-full bg-[var(--sc5-chart-axis)] opacity-70"
                                />
                              )}
                            </div>

                            {/* Weekday + civil day number */}
                            <div className="mt-1.5 flex flex-col items-center leading-tight">
                              <span
                                className={`text-[11px] ${
                                  hasMinutes
                                    ? "font-semibold text-[var(--sc5-text)]"
                                    : "font-medium text-[var(--sc5-text-muted)]"
                                }`}
                              >
                                {day.weekdayShortLabel}
                              </span>
                              <span className="text-[10px] tabular-nums text-[var(--sc5-text-muted)]">
                                {formatDayOfMonth(day.date)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Accessible table equivalent */}
          <div className="overflow-x-auto border-t border-[var(--sc5-border)] pt-3">
            <table className="w-full border-collapse text-left text-xs">
              <caption className="pb-2 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--sc5-text-muted)]">
                Tabela de estudo na semana selecionada
              </caption>
              <thead>
                <tr className="border-b border-[var(--sc5-border)] text-[var(--sc5-text-muted)]">
                  <th scope="col" className="py-1.5 pr-3 font-semibold">
                    Dia
                  </th>
                  <th scope="col" className="py-1.5 pr-3 font-semibold">
                    Data
                  </th>
                  <th scope="col" className="py-1.5 font-semibold">
                    Tempo registrado
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--sc5-grid-line)]">
                {dailyStudy.map((day) => (
                  <tr key={day.date} data-sc5-perf-study-row={day.date}>
                    <th
                      scope="row"
                      className="py-1.5 pr-3 font-semibold text-[var(--sc5-text)]"
                    >
                      {day.weekdayShortLabel}
                    </th>
                    <td className="py-1.5 pr-3 tabular-nums text-[var(--sc5-text-secondary)]">
                      {formatLocalDatePtBR(day.date)}
                    </td>
                    <td className="py-1.5 font-semibold tabular-nums text-[var(--sc5-text)]">
                      {day.totalMinutes === 0
                        ? "0 min"
                        : `${day.totalMinutes} min (${formatStudyDurationPtBR(day.totalMinutes)})`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-3 text-[11px] leading-relaxed text-[var(--sc5-text-secondary)]">
            <span className="font-semibold text-[var(--sc5-text)]">
              Paridade transparente:
            </span>{" "}
            esta prévia usa cálculos reais de domínio em memória e não substitui
            os dados locais. Lançamento de notas e exportação/backup seguem
            intactos no StudyCore atual.{" "}
            <Link
              href="/desempenho"
              className="sc5-focus-ring inline-flex items-center gap-0.5 font-semibold text-[var(--sc5-accent)] hover:underline"
            >
              <span>Abrir /desempenho atual</span>
              <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
