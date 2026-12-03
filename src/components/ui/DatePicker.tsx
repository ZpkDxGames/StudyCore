"use client";

import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { addDaysToLocalDate, formatLocalDateParts, formatLocalDatePtBR, getDaysInMonth, getTodayLocalDate, getWeekdayMondayIndex, isValidLocalDate, MONTH_NAMES_PT_BR, parseLocalDateParts } from "@/lib/domain";
import { Button, IconButton } from "./Button";
import { Input } from "./FormControls";
import { ModalDialog } from "./ModalDialog";

interface DatePickerProps {
  id: string;
  value: string;
  onValueChange: (value: string) => void;
  hasError?: boolean;
  required?: boolean;
  "aria-describedby"?: string;
}

function normalizeDate(value: string) {
  const parts = /^(\d{2})\/?(\d{2})\/?(\d{4})$/.exec(value);
  if (!parts) return value;
  const iso = [parts[3], parts[2], parts[1]].join("-");
  return isValidLocalDate(iso) ? iso : value;
}

function shiftMonth(date: string, delta: number) {
  const parts = parseLocalDateParts(date);
  const offset = parts.year * 12 + parts.month - 1 + delta;
  const year = Math.floor(offset / 12);
  const month = offset % 12 + 1;
  if (year < 1900 || year > 2100) return date;
  return formatLocalDateParts({ year, month, day: Math.min(parts.day, getDaysInMonth(year, month)) });
}

export function DatePicker({ id, value, onValueChange, required, hasError, "aria-describedby": describedBy }: DatePickerProps) {
  const today = getTodayLocalDate();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(today);
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const { year, month } = parseLocalDateParts(active);
  const start = getWeekdayMondayIndex(formatLocalDateParts({ year, month, day: 1 }));
  const monthLabel = (MONTH_NAMES_PT_BR[month - 1] ?? "") + " de " + year;
  const displayValue = isValidLocalDate(value) ? formatLocalDatePtBR(value) : value;

  function select(date: string) {
    onValueChange(date);
    setOpen(false);
  }

  function moveByKey(event: KeyboardEvent, date: string) {
    const offset: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    const increment = offset[event.key];
    if (increment === undefined && event.key !== "PageUp" && event.key !== "PageDown") return;
    event.preventDefault();
    let next = date;
    try {
      next = increment === undefined ? shiftMonth(date, event.key === "PageUp" ? -1 : 1) : addDaysToLocalDate(date, increment);
    } catch { return; }
    setActive(next);
    requestAnimationFrame(() => grid.current?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus());
  }

  return (
    <div className="flex min-w-0 items-center gap-2">
      <Input id={id} value={displayValue} onChange={(event) => onValueChange(normalizeDate(event.target.value))}
        placeholder="DD/MM/AAAA" inputMode="numeric" aria-describedby={describedBy} required={required} hasError={hasError} className="min-w-0" />
      <IconButton type="button" aria-label="Abrir calendário para escolher a data" aria-haspopup="dialog" aria-expanded={open}
        className="study-control size-11" icon={<CalendarDays className="size-4" aria-hidden="true" />}
        onClick={event => { setTrigger(event.currentTarget); setActive(isValidLocalDate(value) ? value : today); setOpen(true); }} />
      <ModalDialog restoreFocusTo={trigger} open={open} onOpenChange={setOpen} title="Escolher data" description="Use as setas para navegar pelos dias e Enter para selecionar."
        onOpenAutoFocus={(event) => { const day = grid.current?.querySelector<HTMLButtonElement>('[tabindex="0"]'); if (day) { event.preventDefault(); day.focus(); } }}>
        <div className="flex items-center justify-between gap-2">
          <IconButton aria-label="Mês anterior" icon={<ChevronLeft className="size-4" aria-hidden="true" />}
            disabled={year === 1900 && month === 1} onClick={() => setActive(shiftMonth(active, -1))} />
          <p role="status" className="text-center text-sm font-semibold">{monthLabel}</p>
          <IconButton aria-label="Próximo mês" icon={<ChevronRight className="size-4" aria-hidden="true" />}
            disabled={year === 2100 && month === 12} onClick={() => setActive(shiftMonth(active, 1))} />
        </div>
        <div className="mt-3 grid grid-cols-7 gap-1 text-center text-xs font-medium text-[var(--text-secondary)]" aria-hidden="true">
          {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((name) => <span key={name}>{name}</span>)}
        </div>
        <div key={monthLabel} ref={grid} role="group" aria-label={monthLabel} className="study-enter mt-1 grid grid-cols-7 gap-1">
          {Array.from({ length: start }, (_, i) => <span key={"empty-" + i} aria-hidden="true" />)}
          {Array.from({ length: getDaysInMonth(year, month) }, (_, i) => {
            const date = formatLocalDateParts({ year, month, day: i + 1 });
            return <button type="button" key={date} tabIndex={date === active ? 0 : -1} aria-label={String(i + 1) + ", " + formatLocalDatePtBR(date)}
              aria-pressed={date === value} aria-current={date === today ? "date" : undefined} onKeyDown={(event) => moveByKey(event, date)}
              onClick={() => select(date)} className="study-date-day min-h-9 rounded-lg px-0.5 text-sm">{i + 1}</button>;
          })}
        </div>
        <div className="mt-4 flex justify-end"><Button variant="outline" onClick={() => select(today)}>Usar hoje</Button></div>
      </ModalDialog>
    </div>
  );
}
