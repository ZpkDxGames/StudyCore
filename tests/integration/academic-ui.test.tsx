// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AssessmentsView } from "@/features/assessments/AssessmentsView";
import { AssignmentsView } from "@/features/assignments/AssignmentsView";
import { CalendarView } from "@/features/calendar/CalendarView";
import { SubjectsView } from "@/features/subjects/SubjectsView";
import { addDaysToLocalDate, createDemoEnvelope, getTodayLocalDate } from "@/lib/domain";
import { saveEnvelopeToStorage } from "@/lib/storage";
import { StudyCoreProvider } from "@/state";

describe("academic workspace UI", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.clear();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  const render = (view: ReactNode) =>
    act(async () => root.render(<StudyCoreProvider>{view}</StudyCoreProvider>));

  async function select(id: string, value: string) {
    if (!HTMLElement.prototype.scrollIntoView) HTMLElement.prototype.scrollIntoView = () => {};
    const field = container.querySelector<HTMLButtonElement>("#" + id)!;
    await act(async () => field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
    const option = document.querySelector<HTMLElement>('[role="option"][data-option-value="' + value + '"]')!;
    await act(async () => option.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
  }

  it("switches the subject overview between active and archived records", async () => {
    saveEnvelopeToStorage(createDemoEnvelope(getTodayLocalDate()));
    await render(<SubjectsView />);
    expect(container.textContent).toContain("Cálculo II (Demonstração)");
    expect(container.textContent).not.toContain("Algoritmos I (Arquivada)");
    const archivedTab = container.querySelector<HTMLButtonElement>(
      'button[aria-label^="Arquivadas"]',
    )!;
    await act(async () => archivedTab.click());
    expect(archivedTab.getAttribute("aria-pressed")).toBe("true");
    expect(container.textContent).toContain("Algoritmos I (Arquivada)");
    expect(container.textContent).not.toContain("Cálculo II (Demonstração)");
  });

  it("filters overdue assignments and refreshes the result count when one is completed", async () => {
    saveEnvelopeToStorage(createDemoEnvelope(getTodayLocalDate()));
    await render(<AssignmentsView />);
    await select("filter-assignment-status", "overdue");
    expect(container.querySelector('[role="status"]')?.textContent).toContain("Exibindo 1 de 5");
    const complete = container.querySelector<HTMLButtonElement>('button[aria-label*="como concluída"]')!;
    await act(async () => complete.click());
    expect(container.querySelector('[role="status"]')?.textContent).toContain("Exibindo 0 de 5");
    expect(container.textContent).toContain("Nenhuma atividade encontrada");
  });

  it("distinguishes a recorded zero from a missing grade when filtering", async () => {
    const today = getTodayLocalDate();
    const envelope = createDemoEnvelope(today);
    envelope.assessments = envelope.assessments.slice(0, 2).map((item, index) =>
      index === 0
        ? { ...item, title: "Avaliação com zero", grade: 0 }
        : { ...item, title: "Avaliação ainda sem nota", grade: null },
    );
    saveEnvelopeToStorage(envelope);
    await render(<AssessmentsView />);
    expect(container.textContent).toContain("Nota: 0,00");
    await select("filter-assessment-grade", "ungraded");
    expect(container.querySelector('[role="status"]')?.textContent).toContain("Exibindo 1 de 2");
    expect(container.textContent).toContain("Avaliação ainda sem nota");
    expect(container.textContent).not.toContain("Avaliação com zero");
  });

  it("announces the exact agenda count and overdue status, and returns to today", async () => {
    const today = getTodayLocalDate();
    const yesterday = addDaysToLocalDate(today, -1);
    const envelope = createDemoEnvelope(today);
    envelope.assignments = envelope.assignments.map((item, index) => ({
      ...item,
      dueDate: index === 0 ? yesterday : today,
    }));
    envelope.assessments = envelope.assessments.map((item) => ({ ...item, date: today }));
    saveEnvelopeToStorage(envelope);
    await render(<CalendarView />);
    const todayCell = container.querySelector<HTMLButtonElement>('button[aria-current="date"]')!;
    const overdueCell = container.querySelector<HTMLButtonElement>('button[aria-label*="com entrega atrasada"]')!;
    expect(todayCell.getAttribute("aria-label")).toContain("10 compromissos");
    expect(todayCell.textContent).toContain("+8 mais");
    await act(async () => overdueCell.click());
    expect(overdueCell.getAttribute("aria-pressed")).toBe("true");
    expect(container.textContent).toContain("Atrasada");
    const navigation = container.querySelector('[aria-label="Navegação do calendário"]')!;
    const goToday = Array.from(navigation.querySelectorAll("button")).find((button) => button.textContent === "Hoje")!;
    await act(async () => goToday.click());
    expect(todayCell.getAttribute("aria-pressed")).toBe("true");
  });
});
