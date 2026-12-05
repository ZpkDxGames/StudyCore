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
  const activeStudyDaysCount = useMemo(
    () => dailyStudy.filter((day) => day.totalMinutes > 0).length,
    [dailyStudy],
  );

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
      {/* Honest KPI summary strip computed strictly from pure domain helpers */}
      <section
        aria-label="Indicadores de desempenho"
        className="sc5-panel flex flex-col gap-3 rounded-2xl p-4 sm:p-5"
      >
        <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3.5 py-3">
            <dt className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--sc5-text-muted)]">
              <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Média geral (ativas com nota)</span>
            </dt>
            <dd className="mt-1">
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

          <div className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3.5 py-3">
            <dt className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--sc5-text-muted)]">
              <Award className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Disciplinas avaliadas</span>
            </dt>
            <dd className="mt-1">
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

          <div className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3.5 py-3">
            <dt className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--sc5-text-muted)]">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Estudo na semana</span>
            </dt>
            <dd className="mt-1">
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

          <div className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3.5 py-3">
            <dt className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--sc5-text-muted)]">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dias com registro</span>
            </dt>
            <dd className="mt-1">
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
        <div className="flex flex-col gap-2.5 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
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
        {/* 1. Weighted grades per active subject + accessible table equivalent */}
        <section
          aria-label="Médias ponderadas por disciplina"
          data-sc5-perf-grades-section
          className="sc5-panel flex flex-col gap-4 rounded-2xl p-4 sm:p-5"
        >
          <div>
            <h2 className="text-base font-semibold tracking-tight text-[var(--sc5-text)]">
              Médias ponderadas por disciplina ativa
            </h2>
            <p className="mt-0.5 text-xs text-[var(--sc5-text-muted)]">
              Apenas avaliações com nota entram no peso. Nota{" "}
              <strong className="text-[var(--sc5-text-secondary)]">0,00</strong>{" "}
              é válida;{" "}
              <strong className="text-[var(--sc5-text-secondary)]">—</strong>{" "}
              indica ausência de nota (excluída da média geral).
            </p>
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
            <ul
              aria-label="Gráfico de barras de médias por disciplina ativa"
              className="space-y-3"
            >
              {gradeData.gradedActiveSubjects.map((point) => {
                const widthPct = Math.max(
                  point.average === 0 ? 2 : Math.round((point.average / 10) * 100),
                  2,
                );
                return (
                  <li
                    key={point.subjectId}
                    data-sc5-perf-grade-bar={point.subjectId}
                    className="space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate font-semibold text-[var(--sc5-text)]">
                        {point.subjectName}
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums text-[var(--sc5-text)]">
                        {point.formattedAverage}
                        {point.average === 0 ? " (nota zero)" : ""}
                      </span>
                    </div>
                    <div
                      className="h-3 overflow-hidden rounded-full bg-[var(--sc5-surface-subtle)]"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: point.fill,
                        }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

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
                      {point.subjectName}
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

        {/* 2. Weekly study minutes by weekday + subject filter + accessible table equivalent */}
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
              className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-5 text-center"
            >
              <p className="text-sm font-semibold text-[var(--sc5-text)]">
                Sem minutos estudados nesta semana
              </p>
              <p className="mt-1 text-xs text-[var(--sc5-text-secondary)]">
                Registre sessões manuais em Estudos ou navegue para outra
                semana. Blocos planejados em Planejar não são somados aqui.
              </p>
            </div>
          ) : (
            <div
              aria-label="Gráfico de minutos estudados por dia da semana"
              className="grid grid-cols-7 items-end gap-2 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3 pt-5 pb-3"
            >
              {dailyStudy.map((day) => {
                const heightPx =
                  maxDailyMinutes > 0 && day.totalMinutes > 0
                    ? Math.max(
                        10,
                        Math.round((day.totalMinutes / maxDailyMinutes) * 120),
                      )
                    : 4;
                return (
                  <div
                    key={day.date}
                    className="flex flex-col items-center gap-1.5"
                  >
                    <span className="text-[10px] font-semibold tabular-nums text-[var(--sc5-text-secondary)]">
                      {day.totalMinutes > 0 ? `${day.totalMinutes}m` : "0"}
                    </span>
                    <div
                      className="flex h-[124px] w-full max-w-[28px] items-end"
                      aria-hidden="true"
                    >
                      <div
                        className={`w-full rounded-t-md ${
                          day.totalMinutes > 0
                            ? "bg-[var(--sc5-accent)]"
                            : "bg-[var(--sc5-border)]"
                        }`}
                        style={{ height: `${heightPx}px` }}
                      />
                    </div>
                    <span className="text-[11px] font-semibold text-[var(--sc5-text-muted)]">
                      {day.weekdayShortLabel}
                    </span>
                  </div>
                );
              })}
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
