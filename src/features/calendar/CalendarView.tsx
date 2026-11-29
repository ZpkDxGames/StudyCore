"use client";

import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  LoadingSkeleton,
} from "@/components/ui";
import {
  buildCalendarMonthCells,
  CALENDAR_WEEKDAY_HEADERS_PT_BR,
  formatGradePtBR,
  formatLocalDatePtBR,
  formatMonthYearPtBR,
  getTodayLocalDate,
  parseLocalDateParts,
  shiftYearMonth,
} from "@/lib/domain";
import { cn } from "@/lib/utils";
import { useStudyCore } from "@/state";

export function CalendarView() {
  const { state } = useStudyCore();
  const today = getTodayLocalDate();
  const todayParts = parseLocalDateParts(today);

  const [cursor, setCursor] = useState<{ year: number; month: number }>({
    year: todayParts.year,
    month: todayParts.month,
  });
  const [selectedDate, setSelectedDate] = useState(today);

  if (state.status === "loading") {
    return <LoadingSkeleton label="Carregando calendário..." />;
  }

  const cells = buildCalendarMonthCells(
    cursor.year,
    cursor.month,
    state.envelope,
    today,
  );
  const selectedCell =
    cells.find((cell) => cell.date === selectedDate) ??
    cells.find((cell) => cell.isCurrentMonth) ??
    cells[0];

  const handleGoToToday = () => {
    setCursor({ year: todayParts.year, month: todayParts.month });
    setSelectedDate(today);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)] sm:text-xl">
            {formatMonthYearPtBR(cursor.year, cursor.month)}
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full bg-[var(--accent-primary)]"
                aria-hidden="true"
              />
              Hoje / Avaliação
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full bg-[var(--status-danger-solid)]"
                aria-hidden="true"
              />
              Entrega atrasada
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              setCursor((prev) => shiftYearMonth(prev.year, prev.month, -1))
            }
            aria-label="Mês anterior"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Anterior
          </Button>
          <Button size="sm" variant="outline" onClick={handleGoToToday}>
            Hoje
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              setCursor((prev) => shiftYearMonth(prev.year, prev.month, 1))
            }
            aria-label="Próximo mês"
          >
            Próximo
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardContent className="p-3 sm:p-4">
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              {CALENDAR_WEEKDAY_HEADERS_PT_BR.map((label) => (
                <div key={label} className="py-1.5">
                  {label}
                </div>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1">
              {cells.map((cell) => {
                const totalEvents =
                  cell.assignments.length + cell.assessments.length;
                const isSelected = selectedCell?.date === cell.date;
                const hasOverdue = cell.assignments.some((item) => item.isOverdue);

                return (
                  <button
                    key={cell.date}
                    type="button"
                    onClick={() => setSelectedDate(cell.date)}
                    aria-pressed={isSelected}
                    aria-label={`${formatLocalDatePtBR(cell.date)}, ${totalEvents} compromisso(s)`}
                    className={cn(
                      "flex min-h-14 flex-col items-start justify-between rounded-md border p-1.5 text-left transition-colors sm:min-h-24 sm:p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]",
                      cell.isCurrentMonth
                        ? "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] opacity-70",
                      isSelected &&
                        "border-[var(--accent-primary)] bg-[var(--accent-soft-bg)] ring-1 ring-[var(--accent-primary)] opacity-100",
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span
                        className={cn(
                          "inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium tabular-nums",
                          cell.isToday &&
                            "bg-[var(--accent-primary)] font-semibold text-white",
                        )}
                      >
                        {cell.dayOfMonth}
                      </span>
                      {hasOverdue ? (
                        <span
                          className="h-2 w-2 rounded-full bg-[var(--status-danger-solid)]"
                          title="Possui entrega atrasada"
                          aria-hidden="true"
                        />
                      ) : null}
                    </div>

                    {totalEvents > 0 ? (
                      <>
                        <div className="mt-1 flex flex-wrap gap-1 sm:hidden">
                          {cell.assignments.slice(0, 3).map((item) => (
                            <span
                              key={item.id}
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: item.subjectColor }}
                              aria-hidden="true"
                            />
                          ))}
                          {cell.assessments.slice(0, 3).map((item) => (
                            <span
                              key={item.id}
                              className="h-1.5 w-1.5 rounded-xs"
                              style={{ backgroundColor: item.subjectColor }}
                              aria-hidden="true"
                            />
                          ))}
                        </div>
                        <div className="mt-1 hidden w-full space-y-1 sm:block">
                          {cell.assignments.slice(0, 2).map((item) => (
                            <div
                              key={item.id}
                              className="truncate rounded border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-primary)]"
                            >
                              <span
                                className="mr-1 inline-block h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: item.subjectColor }}
                                aria-hidden="true"
                              />
                              {item.title}
                            </div>
                          ))}
                          {cell.assessments.slice(0, 1).map((item) => (
                            <div
                              key={item.id}
                              className="truncate rounded border border-[var(--accent-soft-border)] bg-[var(--accent-soft-bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--accent-soft-text)]"
                            >
                              {item.title}
                            </div>
                          ))}
                          {totalEvents > 3 ? (
                            <span className="block px-1 text-[10px] text-[var(--text-muted)]">
                              +{totalEvents - 3} mais
                            </span>
                          ) : null}
                        </div>
                      </>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-[var(--border-subtle)] pb-3">
            <CardTitle className="flex items-center gap-2">
              <CalendarDays
                className="h-4 w-4 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span className="tabular-nums">
                {selectedCell
                  ? formatLocalDatePtBR(selectedCell.date)
                  : "Dia selecionado"}
              </span>
            </CardTitle>
            <CardDescription>
              Entregas e avaliações registradas para esta data
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            {!selectedCell ||
            (selectedCell.assignments.length === 0 &&
              selectedCell.assessments.length === 0) ? (
              <p className="rounded-md border border-dashed border-[var(--border-strong)] p-4 text-xs text-[var(--text-muted)]">
                Nenhum compromisso registrado nesta data.
              </p>
            ) : (
              <>
                {selectedCell.assignments.length > 0 ? (
                  <div className="space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Atividades ({selectedCell.assignments.length})
                    </h3>
                    <ul className="space-y-2">
                      {selectedCell.assignments.map((item) => (
                        <li
                          key={item.id}
                          className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3 text-sm"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="inline-block h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: item.subjectColor }}
                              aria-hidden="true"
                            />
                            <span className="font-medium text-[var(--text-primary)]">
                              {item.title}
                            </span>
                            {item.isOverdue ? (
                              <Badge variant="danger">Atrasada</Badge>
                            ) : item.status === "completed" ? (
                              <Badge variant="success">Concluída</Badge>
                            ) : (
                              <Badge variant="indigo">Pendente</Badge>
                            )}
                            {item.isSubjectArchived ? (
                              <Badge variant="archived">Arquivada</Badge>
                            ) : null}
                          </div>
                          <p className="mt-1 text-xs text-[var(--text-muted)]">
                            {item.subjectName}
                          </p>
                          {item.description ? (
                            <p className="mt-1 text-xs text-[var(--text-secondary)]">
                              {item.description}
                            </p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {selectedCell.assessments.length > 0 ? (
                  <div className="space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Avaliações ({selectedCell.assessments.length})
                    </h3>
                    <ul className="space-y-2">
                      {selectedCell.assessments.map((item) => (
                        <li
                          key={item.id}
                          className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3 text-sm"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="inline-block h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: item.subjectColor }}
                              aria-hidden="true"
                            />
                            <span className="font-medium text-[var(--text-primary)]">
                              {item.title}
                            </span>
                            <Badge variant="indigo" className="tabular-nums">
                              Nota: {formatGradePtBR(item.grade)}
                            </Badge>
                            {item.isSubjectArchived ? (
                              <Badge variant="archived">Arquivada</Badge>
                            ) : null}
                          </div>
                          <p className="mt-1 text-xs text-[var(--text-muted)]">
                            {item.subjectName} · Peso:{" "}
                            <span className="tabular-nums">
                              {String(item.weight).replace(".", ",")}
                            </span>
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
