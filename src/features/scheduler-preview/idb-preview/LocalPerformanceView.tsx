"use client";

import {
  Archive,
  Award,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Database,
  FileCheck2,
  GraduationCap,
  Sparkles,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  calculateDailyStudyBreakdown,
  calculateOverallAverage,
  calculatePerformanceGradeData,
  calculateStudyDistributionBySubject,
  calculateWeeklyStudyMinutes,
  formatGradePtBR,
  formatLocalDatePtBR,
  formatStudyDurationPtBR,
  formatSubjectOptionLabel,
  getWeekBounds,
} from "@/lib/domain";
import type { LocalDateString } from "@/types";
import type { SchedulerCopy } from "../i18n/pt-BR";
import type { CivilDate } from "../types";
import { createEmptyAcademicEnvelope } from "./controller";
import type { IdbWorkspaceSnapshotRecord } from "./types";

export interface LocalPerformanceViewProps {
  readonly copy: SchedulerCopy;
  readonly busy: boolean;
  readonly record: IdbWorkspaceSnapshotRecord | null;
  readonly selectedDate: CivilDate;
  readonly today: LocalDateString;
  readonly isFictionalClock: boolean;
  readonly onLoadFixture: () => void;
  readonly onNavigateWeek: (deltaWeeks: -1 | 1) => void;
  readonly onJumpToToday: () => void;
  readonly onOpenAssessments: () => void;
  readonly onOpenStudy: () => void;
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

/**
 * Strictly read-only local-preview Desempenho view computed exclusively from
 * committed IndexedDB records (subjects, assessments, studySessions).
 * Never injects implicit fictional samples, never invents grading methods,
 * distinguishes 0,00 from absent grade (—), preserves archived history outside
 * the active overall average, and updates automatically on same-tab and
 * cross-tab commits.
 */
export function LocalPerformanceView({
  copy,
  busy,
  record,
  selectedDate,
  today,
  isFictionalClock,
  onLoadFixture,
  onNavigateWeek,
  onJumpToToday,
  onOpenAssessments,
  onOpenStudy,
}: LocalPerformanceViewProps) {
  const currentRevision = record?.revision ?? 0;
  const academic = useMemo(
    () => record?.academic ?? createEmptyAcademicEnvelope(),
    [record],
  );
  const subjects = academic.subjects;
  const assessments = academic.assessments;
  const studySessions = academic.studySessions;

  const [studySubjectFilter, setStudySubjectFilter] = useState<string>("all");

  const filterSubjects = useMemo(() => {
    const referencedSessionIds = new Set(
      studySessions.map((session) => session.subjectId),
    );
    return subjects.filter(
      (subject) =>
        subject.status === "active" || referencedSessionIds.has(subject.id),
    );
  }, [studySessions, subjects]);

  const effectiveStudySubjectFilter = useMemo(() => {
    if (studySubjectFilter === "all") {
      return "all";
    }
    return filterSubjects.some((s) => s.id === studySubjectFilter)
      ? studySubjectFilter
      : "all";
  }, [filterSubjects, studySubjectFilter]);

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
      effectiveStudySubjectFilter === "all"
        ? null
        : (subjects.find((s) => s.id === effectiveStudySubjectFilter) ?? null),
    [subjects, effectiveStudySubjectFilter],
  );

  const filteredSessionsForStudy = useMemo(
    () =>
      effectiveStudySubjectFilter === "all"
        ? studySessions
        : studySessions.filter(
            (s) => s.subjectId === effectiveStudySubjectFilter,
          ),
    [studySessions, effectiveStudySubjectFilter],
  );

  const dailyStudy = useMemo(
    () => calculateDailyStudyBreakdown(filteredSessionsForStudy, selectedDate),
    [filteredSessionsForStudy, selectedDate],
  );
  const weeklyMinutes = useMemo(
    () => calculateWeeklyStudyMinutes(filteredSessionsForStudy, selectedDate),
    [filteredSessionsForStudy, selectedDate],
  );
  const weeklyDistribution = useMemo(
    () =>
      calculateStudyDistributionBySubject(subjects, filteredSessionsForStudy, {
        start: weekBounds.start,
        end: weekBounds.end,
      }),
    [subjects, filteredSessionsForStudy, weekBounds],
  );
  const maxDailyMinutes = useMemo(
    () => Math.max(...dailyStudy.map((day) => day.totalMinutes), 0),
    [dailyStudy],
  );
  const peakStudyDay = useMemo(() => {
    if (maxDailyMinutes <= 0) {
      return null;
    }
    return (
      dailyStudy.find((day) => day.totalMinutes === maxDailyMinutes) ?? null
    );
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

  const totalActiveSubjects =
    gradeData.gradedActiveSubjects.length +
    gradeData.ungradedActiveSubjects.length;

  const hasAnyAcademicRecords =
    subjects.length > 0 || assessments.length > 0 || studySessions.length > 0;

  return (
    <div
      data-sc5-idb-section="performance"
      data-sc5-local-performance={hasAnyAcademicRecords ? "loaded" : "empty"}
      className="flex min-w-0 flex-1 flex-col gap-4"
    >
      {/* Read-only KPI summary derived directly from committed IndexedDB records */}
      <section
        aria-label="Indicadores de desempenho"
        className="sc5-panel flex flex-col gap-3.5 rounded-2xl p-4 sm:p-5"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight text-[var(--sc5-text)]">
              Médias ponderadas e ritmo de estudo (somente leitura)
            </h2>
            <p className="mt-0.5 text-xs font-medium text-[var(--sc5-text-muted)]">
              Calculado exclusivamente dos registros salvos no IndexedDB isolado
              (revisão #{currentRevision} ·{" "}
              {isFictionalClock
                ? `referência fictícia ${formatLocalDatePtBR(today)}`
                : `hoje ${formatLocalDatePtBR(today)}`}
              ). Sem modelos fictícios implícitos e sem assumir equivalência ao
              método oficial da universidade.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-sc5-perf-open-assessments
              onClick={onOpenAssessments}
              className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] xl:min-h-9"
            >
              <FileCheck2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Abrir Avaliações</span>
            </button>
            <button
              type="button"
              data-sc5-perf-open-study
              onClick={onOpenStudy}
              className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] xl:min-h-9"
            >
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Abrir Estudos</span>
            </button>
            {subjects.length === 0 ? (
              <button
                type="button"
                disabled={busy}
                onClick={onLoadFixture}
                className="sc5-focus-ring sc5-press sc5-btn-primary inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--sc5-accent)] px-4 py-1.5 text-xs font-semibold text-[var(--sc5-accent-ink)] hover:bg-[var(--sc5-accent-hover)] disabled:opacity-50 xl:min-h-9"
              >
                <Database className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{copy.controls.loadFixture}</span>
              </button>
            ) : null}
          </div>
        </div>

        <dl className="grid grid-cols-1 gap-2.5 border-t border-[var(--sc5-border)] pt-3 sm:grid-cols-2 xl:grid-cols-4">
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
              <p
                data-sc5-perf-weekly-minutes-raw
                className="mt-0.5 text-[11px] tabular-nums text-[var(--sc5-text-muted)]"
              >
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
              <span
                data-sc5-perf-active-days
                className="block text-2xl font-bold tabular-nums text-[var(--sc5-text)]"
              >
                {activeStudyDaysCount}/7
              </span>
              <p className="mt-0.5 text-[11px] text-[var(--sc5-text-muted)]">
                Sessões realizadas (Seg–Dom)
              </p>
            </dd>
          </div>
        </dl>
      </section>

      {/* Desktop 2-column split (Weighted Grades | Weekly Study Minutes & Distribution) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* 1. Weighted grades per active subject + 0–10 scale + zero origin marker + accessible table */}
        <section
          aria-label="Médias ponderadas por disciplina"
          data-sc5-perf-grades-section
          className="sc5-panel flex flex-col gap-4 rounded-2xl p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold tracking-tight text-[var(--sc5-text)]">
                Médias ponderadas por disciplina ativa
              </h3>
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
                Registre notas na seção Avaliações para calcular médias
                ponderadas aqui sem inventar valores.
              </p>
            </div>
          ) : (
            <div
              aria-hidden="true"
              data-sc5-perf-grade-chart
              className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-3.5 sm:p-4"
            >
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

                      <div className="relative h-4 overflow-visible rounded-full bg-[var(--sc5-chart-track)]">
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

          {/* Ungraded active subjects shown explicitly outside 0–10 scale */}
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

          {/* Accessible table equivalent */}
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
                {gradeData.gradedActiveSubjects.length === 0 &&
                gradeData.ungradedActiveSubjects.length === 0 &&
                gradeData.archivedSubjectsWithGrades.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="py-3 text-[var(--sc5-text-muted)]"
                    >
                      Nenhuma disciplina registrada no IndexedDB isolado.
                    </td>
                  </tr>
                ) : null}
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

        {/* 2. Weekly actual study minutes (Seg–Dom) + subject filter + subject distribution + accessible tables */}
        <section
          aria-label="Minutos estudados por dia da semana"
          data-sc5-perf-study-section
          className="sc5-panel flex flex-col gap-4 rounded-2xl p-4 sm:p-5"
        >
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h3 className="text-base font-semibold tracking-tight text-[var(--sc5-text)]">
                Minutos estudados por dia (Seg–Dom)
              </h3>
              <p className="mt-0.5 text-xs tabular-nums text-[var(--sc5-text-muted)]">
                Semana {formatLocalDatePtBR(weekBounds.start)}–
                {formatLocalDatePtBR(weekBounds.end)} · Apenas sessões
                confirmadas em Estudos.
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
                data-sc5-perf-prev-week
                onClick={() => onNavigateWeek(-1)}
                className="sc5-focus-ring sc5-press inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)] xl:h-9 xl:w-9"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-sc5-perf-jump-today
                onClick={onJumpToToday}
                className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center justify-center rounded-full px-3 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] xl:min-h-9"
              >
                {copy.controls.today}
              </button>
              <button
                type="button"
                aria-label={copy.controls.nextWeek}
                data-sc5-perf-next-week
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
                htmlFor="sc5-idb-perf-study-subject-filter"
                className="shrink-0 text-xs font-semibold text-[var(--sc5-text-muted)]"
              >
                Filtrar por disciplina
              </label>
              <select
                id="sc5-idb-perf-study-subject-filter"
                value={effectiveStudySubjectFilter}
                onChange={(event) => setStudySubjectFilter(event.target.value)}
                className="sc5-focus-ring min-h-11 w-full rounded-xl border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-raised)] px-3 py-1.5 text-xs font-medium text-[var(--sc5-text)] sm:w-56 xl:min-h-9"
              >
                <option value="all">Todas as disciplinas</option>
                {filterSubjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {formatSubjectOptionLabel(subject)}
                  </option>
                ))}
              </select>
            </div>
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
                Registre sessões concluídas em Estudos ou navegue para outra
                semana. Blocos planejados em Planejar nunca entram nesta conta.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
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

              <div
                aria-hidden="true"
                data-sc5-perf-study-chart
                className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3 pt-4 pb-3"
              >
                <div className="flex items-stretch gap-2">
                  <div
                    data-sc5-perf-study-scale
                    className="flex w-9 shrink-0 flex-col justify-between pb-8 pt-5 text-right text-[10px] font-semibold tabular-nums text-[var(--sc5-text-muted)]"
                  >
                    <span>{studyScaleMax}m</span>
                    <span>{studyScaleMid}m</span>
                    <span>0m</span>
                  </div>

                  <div className="relative min-w-0 flex-1">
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

          {/* Accessible daily breakdown table */}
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

          {/* Weekly distribution by subject (accessible table + visual bars) */}
          <div
            data-sc5-perf-study-distribution
            className="overflow-x-auto border-t border-[var(--sc5-border)] pt-3"
          >
            <table className="w-full border-collapse text-left text-xs">
              <caption className="pb-2 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--sc5-text-muted)]">
                Distribuição de estudo por disciplina na semana
              </caption>
              <thead>
                <tr className="border-b border-[var(--sc5-border)] text-[var(--sc5-text-muted)]">
                  <th scope="col" className="py-1.5 pr-3 font-semibold">
                    Disciplina
                  </th>
                  <th scope="col" className="py-1.5 pr-3 font-semibold">
                    Minutos
                  </th>
                  <th scope="col" className="py-1.5 font-semibold">
                    Participação
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--sc5-grid-line)]">
                {weeklyDistribution.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="py-2.5 text-[var(--sc5-text-muted)]"
                    >
                      Nenhuma sessão registrada para este recorte semanal.
                    </td>
                  </tr>
                ) : (
                  weeklyDistribution.map((entry) => (
                    <tr
                      key={entry.subjectId}
                      data-sc5-perf-distribution-row={entry.subjectId}
                    >
                      <th
                        scope="row"
                        className="py-1.5 pr-3 font-semibold text-[var(--sc5-text)]"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: entry.color }}
                            aria-hidden="true"
                          />
                          <span>
                            {entry.subjectName}
                            {entry.isArchived ? " (arquivada)" : ""}
                          </span>
                        </span>
                      </th>
                      <td className="py-1.5 pr-3 font-semibold tabular-nums text-[var(--sc5-text)]">
                        {entry.totalMinutes} min (
                        {formatStudyDurationPtBR(entry.totalMinutes)})
                      </td>
                      <td className="py-1.5 tabular-nums text-[var(--sc5-text-secondary)]">
                        {Math.round(entry.percentage)}%
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
