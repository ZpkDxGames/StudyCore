// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { WeekAgenda } from "@/features/dashboard/WeekAgenda";
import { CalendarView } from "@/features/calendar/CalendarView";
import { addDaysToLocalDate, createDemoEnvelope, formatLocalDatePtBR } from "@/lib/domain";
import { saveEnvelopeToStorage } from "@/lib/storage";
import { StudyCoreProvider } from "@/state";

function setup() {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  const node = document.createElement("div");
  document.body.append(node);
  const root = createRoot(node);
  return { node, root, async clean() { await act(async () => root.unmount()); node.remove(); } };
}

it("pins overdue work and lets keyboard users select an upcoming day across the month boundary", async () => {
  const today = "2026-11-30";
  const tomorrow = addDaysToLocalDate(today, 1);
  const envelope = createDemoEnvelope(today);
  envelope.assessments = envelope.assessments.slice(0, 1).map((item) => ({
    ...item, title: "Prova na terça", date: tomorrow,
  }));
  const missed = envelope.assignments.find((item) => item.dueDate < today && item.status === "pending")!;
  const { node, root, clean } = setup();
  try {
    await act(async () => root.render(
      <WeekAgenda today={today} envelope={envelope} pending={[missed]} storageStatus="ready" onComplete={() => {}} onUndo={() => {}} />,
    ));
    const first = node.querySelector<HTMLButtonElement>('[role="tab"][aria-selected="true"]')!;
    expect(node.querySelector('[aria-labelledby="semester-overdue-title"]')?.textContent).toContain(missed.title);
    expect(node.querySelectorAll('[role="tab"][tabindex="0"]')).toHaveLength(1);
    first.focus();
    await act(async () => first.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })));
    const next = node.querySelector<HTMLButtonElement>('[role="tab"][aria-selected="true"]')!;
    expect(document.activeElement).toBe(next);
    expect(next.getAttribute("aria-label")).toContain("Terça-feira, 01/12/2026");
    expect(node.querySelector('[role="tabpanel"]')?.textContent).toContain("Prova na terça");
    expect(node.querySelector('[role="tabpanel"] a')?.getAttribute("href")).toBe(`/calendario?dia=${tomorrow}`);
  } finally { await clean(); }
});

it("opens the correct calendar month and presents logged study for a directly linked day", async () => {
  const initialDate = "2027-01-02";
  localStorage.clear();
  const envelope = createDemoEnvelope(initialDate);
  envelope.studySessions = envelope.studySessions.slice(0, 1).map((session) => ({
    ...session, date: initialDate, durationMinutes: 90,
  }));
  saveEnvelopeToStorage(envelope);
  const { node, root, clean } = setup();
  try {
    await act(async () => root.render(
      <StudyCoreProvider><CalendarView initialDate={initialDate} /></StudyCoreProvider>,
    ));
    expect(node.textContent).toContain("Janeiro de 2027");
    expect(node.querySelector('button[aria-pressed="true"]')?.getAttribute("aria-label"))
      .toContain(formatLocalDatePtBR(initialDate));
    expect(node.textContent).toContain("1h 30min de estudo registrado");
  } finally { await clean(); localStorage.clear(); }
});

it("keeps the next future deadline actionable while all overdue assignments can be expanded", async () => {
  const today = "2026-11-29";
  const envelope = createDemoEnvelope(today);
  const missed = envelope.assignments.find(item => item.status === "pending" && item.dueDate < today)!;
  const future = envelope.assignments.find(item => item.title === "Implementar Árvore AVL")!;
  const overdue = Array.from({ length: 61 }, (_, index) => ({ ...missed, id: String(index) }));
  const { node, root, clean } = setup();
  try {
    await act(async () => root.render(
      <WeekAgenda today={today} envelope={envelope} pending={[...overdue, future]}
        storageStatus="ready" onComplete={() => {}} onUndo={() => {}} />,
    ));
    const group = node.querySelector('[aria-labelledby="semester-overdue-title"]')!;
    expect(group.querySelectorAll("li")).toHaveLength(1);
    const toggle = group.querySelector<HTMLButtonElement>("button[aria-expanded]")!;
    expect(toggle.textContent).toContain("61");
    expect(node.querySelector('[aria-label="Próximo prazo futuro"] button')?.getAttribute("aria-label"))
      .toBe("Concluir atividade Implementar Árvore AVL");
    await act(async () => toggle.click());
    expect(group.querySelectorAll("li")).toHaveLength(61);
    await act(async () => toggle.click());
    expect(group.querySelectorAll("li")).toHaveLength(1);
  } finally { await clean(); }
});
