"use client";

import {
  AlertTriangle,
  Archive,
  BarChart3,
  BookOpen,
  Calendar,
  CalendarDays,
  CheckSquare,
  Clock,
  Database,
  FileCheck2,
  GraduationCap,
} from "lucide-react";
import { useMemo } from "react";
import {
  formatGradePtBR,
  formatLocalDatePtBR,
  formatStudyDurationPtBR,
} from "@/lib/domain";
import type { LocalDateString } from "@/types";
import type { SchedulerCopy } from "../i18n/pt-BR";
import type { CivilDate } from "../types";
import { selectLocalDashboardModel } from "./local-overview-selectors";
import type { LocalPreviewSection } from "./LocalPreviewSidebar";
import type { IdbWorkspaceSnapshotRecord } from "./types";

export interface LocalDashboardViewProps {
  readonly copy: SchedulerCopy;
  readonly busy: boolean;
  readonly loadingDb: boolean;
  readonly record: IdbWorkspaceSnapshotRecord | null;
  readonly today: LocalDateString;
  readonly isFictionalClock: boolean;
  readonly onLoadFixture: () => void;
  readonly onOpenSection: (section: LocalPreviewSection) => void;
  readonly onJumpToScheduleDate: (date: CivilDate) => void;
}

/**
 * Strictly read-only R01 Dashboard view fed exclusively by the committed
 * IndexedDB snapshot in /scheduler-preview/local.
 * Waits for hydration/IndexedDB load before rendering counts so false zeros
 * are never flashed, distinguishes 0,00 from absent grade (—), counts only
 * actual logged study sessions (Seg–Dom), and routes all shortcuts inside 5.0.
 */
export function LocalDashboardView({
  copy,
  busy,
  loadingDb,
  record,
  today,
  isFictionalClock,
  onLoadFixture,
  onOpenSection,
  onJumpToScheduleDate,
}: LocalDashboardViewProps) {
  const currentRevision = record?.revision ?? 0;

  const model = useMemo(
    () => selectLocalDashboardModel(record, today, 5),
    [record, today],
  );

  if (loadingDb) {
    return (
      <section
        aria-label="Carregando Dashboard"
        aria-busy="true"
        data-sc5-idb-section="dashboard"
        data-sc5-dashboard-loading="true"
        className="sc5-panel flex min-w-0 flex-1 flex-col gap-3 rounded-2xl p-5 sm:p-6"
      >
        <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
          CARREGANDO SNAPSHOT CONFIRMADO
        </p>
        <h2 className="text-lg font-semibold tracking-tight text-[var(--sc5-text)]">
          Carregando indicadores do IndexedDB isolado…
        </h2>
        <p className="text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
          Aguardando a leitura inicial confirmada antes de exibir totais de
          disciplinas, entregas, média geral e minutos estudados na semana.
        </p>
      </section>
    );
  }

  const { metrics } = model;

  return (
    <div
      data-sc5-idb-section="dashboard"
      data-sc5-local-dashboard={model.hasAnyRecords ? "loaded" : "empty"}
      className="flex min-w-0 flex-1 flex-col gap-4"
    >
      {/* Honest header + 5.0 navigation shortcuts */}
      <section
        aria-label="Resumo geral do semestre"
        className="sc5-panel flex flex-col gap-3.5 rounded-2xl p-4 sm:p-5"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight text-[var(--sc5-text)]">
              Visão geral do semestre (somente leitura)
            </h2>
            <p className="mt-0.5 text-xs font-medium text-[var(--sc5-text-muted)]">
              Calculado diretamente do snapshot salvo no IndexedDB (revisão #
              {currentRevision} ·{" "}
              {isFictionalClock
                ? `data fictícia ${formatLocalDatePtBR(today)}`
                : `hoje ${formatLocalDatePtBR(today)}`}
              ). Abrir ou consultar esta tela nunca altera a revisão do banco.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-sc5-dash-shortcut="calendar"
              onClick={() => onOpenSection("calendar")}
              className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] xl:min-h-9"
            >
              <CalendarDays
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>Calendário mensal</span>
            </button>
            <button
              type="button"
              data-sc5-dash-shortcut="plan"
              onClick={() => onOpenSection("plan")}
              className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] xl:min-h-9"
            >
              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Planejar semana</span>
            </button>
          </div>
        </div>

        {/* Empty workspace disclosure when no records exist */}
        {!model.hasAnyRecords ? (
          <div
            data-sc5-dashboard-empty
            className="rounded-xl border border-dashed border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-subtle)] p-5"
          >
            <p className="text-sm font-semibold text-[var(--sc5-text)]">
              Nenhum registro acadêmico salvo neste banco isolado
            </p>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
              Comece cadastrando suas disciplinas na prévia 5.0 ou carregue o
              cenário fictício opcional para inspecionar métricas, prazos e
              estudos realizados. Nenhum dado fictício é gravado
              automaticamente.
            </p>
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-sc5-dash-empty-subjects
                onClick={() => onOpenSection("subjects")}
                className="sc5-focus-ring sc5-press sc5-btn-primary inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-xs font-semibold text-[var(--sc5-accent-ink)] hover:bg-[var(--sc5-accent-hover)]"
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Cadastrar disciplinas</span>
              </button>
              <button
                type="button"
                disabled={busy}
                data-sc5-dash-empty-load-fixture
                onClick={onLoadFixture}
                className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-4 py-2 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-hover)] disabled:opacity-50"
              >
                <Database className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{copy.controls.loadFixture}</span>
              </button>
            </div>
          </div>
        ) : (
          /* 4 primary R01 KPI cards */
          <dl className="grid grid-cols-1 gap-2.5 border-t border-[var(--sc5-border)] pt-3 sm:grid-cols-2 xl:grid-cols-4">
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
                  <BookOpen className="h-3.5 w-3.5" />
                </span>
                <span>Disciplinas ativas</span>
              </dt>
              <dd className="mt-1.5">
                <span
                  data-sc5-dash-active-subjects
                  className="block text-2xl font-bold tabular-nums text-[var(--sc5-text)]"
                >
                  {metrics.activeSubjectsCount}
                </span>
                <p
                  data-sc5-dash-archived-subjects
                  className="mt-0.5 text-[11px] text-[var(--sc5-text-muted)]"
                >
                  {metrics.archivedSubjectsCount > 0
                    ? `${metrics.archivedSubjectsCount} arquivada(s) no histórico`
                    : "Nenhuma disciplina arquivada"}
                </p>
              </dd>
            </div>

            <div
              className="sc5-kpi-card rounded-xl border px-3.5 py-3"
              style={{
                backgroundColor: "var(--sc5-kpi-amber-bg)",
                borderColor: "var(--sc5-kpi-amber-border)",
              }}
            >
              <dt className="flex items-center gap-2 text-[11px] font-semibold text-[var(--sc5-text-secondary)]">
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--sc5-border)] bg-[var(--sc5-surface)]"
                  style={{ color: "var(--sc5-kpi-amber-accent)" }}
                  aria-hidden="true"
                >
                  <CheckSquare className="h-3.5 w-3.5" />
                </span>
                <span>Atividades pendentes</span>
              </dt>
              <dd className="mt-1.5">
                <span
                  data-sc5-dash-pending-assignments
                  className="block text-2xl font-bold tabular-nums text-[var(--sc5-text)]"
                >
                  {metrics.pendingAssignmentsCount}
                </span>
                <p
                  data-sc5-dash-overdue-summary
                  className="mt-0.5 text-[11px] text-[var(--sc5-text-muted)]"
                >
                  {metrics.overdueAssignmentsCount > 0
                    ? `${metrics.overdueAssignmentsCount} atrasada(s)`
                    : "Nenhuma atrasada"}
                  {metrics.archivedPendingAssignmentsCount > 0
                    ? ` · ${metrics.archivedPendingAssignmentsCount} em arquivada(s)`
                    : ""}
                </p>
              </dd>
            </div>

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
                <span>Média das disciplinas com nota</span>
              </dt>
              <dd className="mt-1.5">
                <span
                  data-sc5-dash-overall-average
                  data-sc5-dash-average-state={
                    metrics.overallAverage === null
                      ? "ungraded"
                      : model.hasZeroOverallAverage
                        ? "zero"
                        : "graded"
                  }
                  className="block text-2xl font-bold tabular-nums text-[var(--sc5-text)]"
                >
                  {formatGradePtBR(metrics.overallAverage)}
                </span>
                <p
                  data-sc5-dash-average-caption
                  className="mt-0.5 text-[11px] text-[var(--sc5-text-muted)]"
                >
                  {metrics.overallAverage === null
                    ? "Sem nota lançada em disciplinas ativas (—)"
                    : model.hasZeroOverallAverage
                      ? `Nota zero computada (${model.gradedActiveSubjectsCount} ativa(s) com nota)`
                      : `${model.gradedActiveSubjectsCount} ativa(s) com nota`}
                  {model.ungradedActiveSubjectsCount > 0
                    ? ` · ${model.ungradedActiveSubjectsCount} sem nota`
                    : ""}
                  {model.archivedGradedSubjectsCount > 0
                    ? ` · ${model.archivedGradedSubjectsCount} arquivada(s) fora da média`
                    : ""}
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
                  <Clock className="h-3.5 w-3.5" />
                </span>
                <span>Estudado na semana (Seg–Dom)</span>
              </dt>
              <dd className="mt-1.5">
                <span
                  data-sc5-dash-weekly-duration
                  className="block text-2xl font-bold tabular-nums text-[var(--sc5-text)]"
                >
                  {formatStudyDurationPtBR(metrics.weeklyStudyMinutes)}
                </span>
                <p
                  data-sc5-dash-weekly-minutes
                  className="mt-0.5 text-[11px] tabular-nums text-[var(--sc5-text-muted)]"
                >
                  {metrics.weeklyStudyMinutes} min · {model.weeklySessionsCount}{" "}
                  {model.weeklySessionsCount === 1 ? "sessão" : "sessões"} (
                  {formatLocalDatePtBR(model.weekStart)}–
                  {formatLocalDatePtBR(model.weekEnd)}) · sem blocos planejados
                </p>
              </dd>
            </div>
          </dl>
        )}
      </section>

      {/* Main split: Upcoming active deadlines + 5.0 quick links & methodological note */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.3fr)_340px]">
        <section
          aria-label="Próximas entregas"
          data-sc5-dash-upcoming-section
          className="sc5-panel rounded-2xl p-4 sm:p-5"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--sc5-border)] pb-2.5">
            <div>
              <h3 className="text-base font-semibold tracking-tight text-[var(--sc5-text)]">
                Próximas entregas (disciplinas ativas)
              </h3>
              <p className="mt-0.5 text-xs text-[var(--sc5-text-muted)]">
                Ordenadas por prazo, prioridade e título. Concluídas e
                arquivadas não entram nesta fila.
              </p>
            </div>
            <button
              type="button"
              data-sc5-dash-open-assignments
              onClick={() => onOpenSection("assignments")}
              className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] xl:min-h-9"
            >
              <CheckSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Abrir Atividades</span>
            </button>
          </div>

          {model.upcomingRows.length === 0 ? (
            <div
              data-sc5-dash-upcoming-empty
              className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-5 text-center"
            >
              <p className="text-sm font-semibold text-[var(--sc5-text)]">
                Nenhuma entrega pendente em disciplinas ativas
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
                {metrics.archivedPendingAssignmentsCount > 0
                  ? `Existem ${metrics.archivedPendingAssignmentsCount} atividade(s) pendente(s) vinculada(s) a disciplinas arquivadas no histórico.`
                  : "Todas as atividades ativas foram concluídas ou nenhuma entrega foi cadastrada ainda."}
              </p>
            </div>
          ) : (
            <ul
              data-sc5-dash-upcoming-list
              className="divide-y divide-[var(--sc5-grid-line)]"
            >
              {model.upcomingRows.map((row) => (
                <li
                  key={row.assignment.id}
                  data-sc5-dash-upcoming-id={row.assignment.id}
                  className="flex flex-col gap-2.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="break-words text-sm font-semibold text-[var(--sc5-text)]">
                        {row.assignment.title}
                      </span>
                      {row.isOverdue ? (
                        <span
                          data-sc5-dash-upcoming-overdue={row.assignment.id}
                          className="inline-flex items-center gap-1 rounded-full border border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--sc5-conflict-heading)]"
                        >
                          <AlertTriangle
                            className="h-3 w-3 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Atrasada</span>
                        </span>
                      ) : null}
                      <span className="inline-flex items-center rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--sc5-text-secondary)]">
                        Prioridade {row.priorityLabel}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--sc5-text-muted)]">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[var(--sc5-text-secondary)]">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: row.subjectColor }}
                          aria-hidden="true"
                        />
                        <span className="break-words">{row.subjectName}</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        Prazo: {formatLocalDatePtBR(row.assignment.dueDate)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-sc5-dash-upcoming-jump={row.assignment.id}
                    onClick={() => onJumpToScheduleDate(row.assignment.dueDate)}
                    className="sc5-focus-ring sc5-press inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)] hover:text-[var(--sc5-text)] xl:min-h-9"
                  >
                    <Calendar
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Ver no Planejar</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 5.0 section shortcuts + transparent methodology */}
        <aside
          aria-label="Atalhos das seções persistentes 5.0"
          className="sc5-panel flex flex-col gap-4 rounded-2xl p-4 sm:p-5"
        >
          <div>
            <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
              ATALHOS DA PRÉVIA 5.0
            </p>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
              <button
                type="button"
                data-sc5-dash-shortcut="subjects"
                onClick={() => onOpenSection("subjects")}
                className="sc5-focus-ring sc5-press flex min-h-11 items-center justify-between gap-2 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3 py-2 text-left text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-hover)]"
              >
                <span className="inline-flex items-center gap-2">
                  <BookOpen
                    className="h-4 w-4 shrink-0"
                    style={{ color: "var(--sc5-kpi-sky-accent)" }}
                    aria-hidden="true"
                  />
                  <span>Disciplinas</span>
                </span>
                <span className="tabular-nums text-[var(--sc5-text-muted)]">
                  {model.totalSubjectsCount}
                </span>
              </button>
              <button
                type="button"
                data-sc5-dash-shortcut="assessments"
                onClick={() => onOpenSection("assessments")}
                className="sc5-focus-ring sc5-press flex min-h-11 items-center justify-between gap-2 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3 py-2 text-left text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-hover)]"
              >
                <span className="inline-flex items-center gap-2">
                  <FileCheck2
                    className="h-4 w-4 shrink-0"
                    style={{ color: "var(--sc5-kpi-violet-accent)" }}
                    aria-hidden="true"
                  />
                  <span>Avaliações e notas</span>
                </span>
                <span className="tabular-nums text-[var(--sc5-text-muted)]">
                  {model.totalAssessmentsCount}
                </span>
              </button>
              <button
                type="button"
                data-sc5-dash-shortcut="study"
                onClick={() => onOpenSection("study")}
                className="sc5-focus-ring sc5-press flex min-h-11 items-center justify-between gap-2 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3 py-2 text-left text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-hover)]"
              >
                <span className="inline-flex items-center gap-2">
                  <Clock
                    className="h-4 w-4 shrink-0"
                    style={{ color: "var(--sc5-kpi-sage-accent)" }}
                    aria-hidden="true"
                  />
                  <span>Estudos realizados</span>
                </span>
                <span className="tabular-nums text-[var(--sc5-text-muted)]">
                  {model.totalStudySessionsCount}
                </span>
              </button>
              <button
                type="button"
                data-sc5-dash-shortcut="performance"
                onClick={() => onOpenSection("performance")}
                className="sc5-focus-ring sc5-press flex min-h-11 items-center justify-between gap-2 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3 py-2 text-left text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-hover)]"
              >
                <span className="inline-flex items-center gap-2">
                  <BarChart3
                    className="h-4 w-4 shrink-0"
                    style={{ color: "var(--sc5-kpi-indigo-accent)" }}
                    aria-hidden="true"
                  />
                  <span>Desempenho</span>
                </span>
                <span className="tabular-nums text-[var(--sc5-text-muted)]">
                  {formatGradePtBR(metrics.overallAverage)}
                </span>
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-3 text-[11px] leading-relaxed text-[var(--sc5-text-secondary)]">
            <p className="flex items-center gap-1.5 font-semibold text-[var(--sc5-text)]">
              <Archive className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Regras de cálculo transparentes</span>
            </p>
            <p className="mt-1">
              Média geral = média aritmética das disciplinas ativas com nota
              (nota <strong>0,00</strong> conta; sem nota <strong>—</strong> e
              disciplinas arquivadas ficam fora). Minutos da semana somam apenas
              sessões registradas em <em>Estudos</em> (Seg–Dom), nunca blocos
              planejados em <em>Planejar</em>.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
