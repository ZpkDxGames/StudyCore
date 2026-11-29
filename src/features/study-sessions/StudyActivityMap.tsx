"use client";

import { Activity, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui";
import { addDaysToLocalDate, formatLocalDatePtBR, formatStudyDurationPtBR, getWeekBounds } from "@/lib/domain";
import type { LocalDateString, StudySession } from "@/types";

const WEEKS = 8;
const weekdayLabels = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"] as const;

function intensity(minutes: number) {
  return minutes === 0 ? 0 : minutes < 30 ? 1 : minutes < 60 ? 2 : minutes < 120 ? 3 : 4;
}

export function StudyActivityMap({ today, sessions }: { today: LocalDateString; sessions: readonly StudySession[] }) {
  const [offset, setOffset] = useState(0);
  const currentStart = getWeekBounds(today).start;
  const gridStart = addDaysToLocalDate(currentStart, -7 * (WEEKS - 1));
  const totals = new Map<LocalDateString, number>();
  for (const session of sessions) {
    if (session.date >= gridStart && session.date <= today) {
      totals.set(session.date, (totals.get(session.date) ?? 0) + session.durationMinutes);
    }
  }
  const weeks = Array.from({ length: WEEKS }, (_, i) => {
    const start = addDaysToLocalDate(gridStart, i * 7);
    return weekdayLabels.map((label, day) => {
      const date = addDaysToLocalDate(start, day);
      return { date, label, minutes: totals.get(date) ?? 0 };
    });
  });
  const selectedIndex = WEEKS - 1 - offset;
  const selected = weeks[selectedIndex]!;
  const weeklyTotal = selected.reduce((sum, day) => sum + day.minutes, 0);
  const windowTotal = Array.from(totals.values()).reduce((sum, minutes) => sum + minutes, 0);

  return (
    <section aria-labelledby="study-map-title" className="study-depth-panel overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-xs)]">
      <div className="study-ruling flex flex-wrap items-end justify-between gap-2 border-b border-[var(--border-subtle)] p-4 sm:p-5">
        <div>
          <p className="flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-widest text-[var(--accent-text)]"><Activity className="size-3.5" aria-hidden="true" /> Caderno de semestre</p>
          <h2 id="study-map-title" className="mt-0.5 text-xl font-semibold tracking-tight">Mapa de estudos</h2>
          <p className="text-sm text-[var(--text-secondary)]">Minutos reais registrados nas últimas oito semanas.</p>
        </div>
        <p className="font-mono text-sm font-semibold text-[var(--accent-text)]">{formatStudyDurationPtBR(windowTotal)} no período</p>
      </div>
      <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <div aria-hidden="true" className="grid grid-cols-[2rem_repeat(8,minmax(0,1fr))] gap-1">
            <div className="grid grid-rows-7 gap-1 text-[10px] font-medium text-[var(--text-muted)]">
              {weekdayLabels.map((label) => <span key={label} className="flex items-center">{label}</span>)}
            </div>
            {weeks.map((week, index) => (
              <div key={week[0]!.date} className={`grid grid-rows-7 gap-1 rounded ${index === selectedIndex ? "outline outline-offset-2 outline-[var(--focus-ring)]" : ""}`}>
                {week.map(({ date, minutes }) => (
                  <span key={date} data-level={intensity(minutes)} data-future={date > today} title={`${formatLocalDatePtBR(date)}: ${date > today ? "dia futuro" : formatStudyDurationPtBR(minutes)}`} className="study-heat-cell h-4 rounded-sm sm:h-5" />
                ))}
              </div>
            ))}
          </div>
          <p className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
            <span>Menos</span>
            {[0, 1, 2, 3, 4].map((level) => <span key={level} aria-hidden="true" data-level={level} className="study-heat-cell size-3 rounded-sm" />)}
            <span>Mais tempo</span>
          </p>
        </div>
        <div className="min-w-0 rounded-xl border border-[var(--border-subtle)] p-3">
          <div className="flex items-center justify-between gap-2">
            <Button variant="ghost" size="sm" className="min-h-10 min-w-10 px-0" aria-label="Semana anterior" aria-disabled={offset === WEEKS - 1}
              onClick={() => { if (offset < WEEKS - 1) setOffset(offset + 1); }}><ChevronLeft className="size-4" aria-hidden="true" /></Button>
            <p role="status" aria-atomic="true" className="text-center text-xs font-semibold">
              {formatLocalDatePtBR(selected[0]!.date)} a {formatLocalDatePtBR(selected[6]!.date)} · {formatStudyDurationPtBR(weeklyTotal)}
            </p>
            <Button variant="ghost" size="sm" className="min-h-10 min-w-10 px-0" aria-label="Próxima semana" aria-disabled={offset === 0}
              onClick={() => { if (offset > 0) setOffset(offset - 1); }}><ChevronRight className="size-4" aria-hidden="true" /></Button>
          </div>
          <dl key={selectedIndex} className="study-enter mt-1 grid grid-cols-4 gap-2 border-t border-[var(--border-subtle)] pt-2 min-[390px]:grid-cols-7">
            {selected.map(({ label, date, minutes }) => (
              <div key={date} className="min-w-0 text-center">
                <dt className="text-[11px] text-[var(--text-muted)]">{label}</dt>
                <dd className="text-xs font-semibold tabular-nums">{date > today ? <><span aria-hidden="true">–</span><span className="sr-only">Dia futuro</span></> : formatStudyDurationPtBR(minutes)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
