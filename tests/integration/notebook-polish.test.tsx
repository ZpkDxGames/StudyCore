// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { DashboardView } from "@/features/dashboard/DashboardView";
import { StudyActivityMap } from "@/features/study-sessions/StudyActivityMap";
import { createDemoEnvelope, getTodayLocalDate } from "@/lib/domain";
import { loadEnvelopeFromStorage, saveEnvelopeToStorage } from "@/lib/storage";
import { StudyCoreProvider } from "@/state";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  push.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  localStorage.clear();
});

it("opens with Ctrl+K, filters in pt-BR, selects with the keyboard, and navigates", async () => {
  const previous = document.createElement("button");
  host.before(previous);
  previous.focus();
  try {
    await act(async () => root.render(<CommandPalette disabled={false} />));
    await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true })));
    const input = document.querySelector<HTMLInputElement>('[role="combobox"]')!;
    expect(document.activeElement).toBe(input);
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "configuracoes");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(document.querySelectorAll('[role="option"]')).toHaveLength(1);
    expect(document.querySelector('[role="option"]')?.textContent).toContain("Configurações");
    await act(async () => input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
    expect(push).toHaveBeenCalledWith("/configuracoes");
  } finally {
    previous.remove();
  }
});

it("announces completion, persists it, and restores the same pending item on undo", async () => {
  const today = getTodayLocalDate();
  const envelope = createDemoEnvelope(today);
  const item = envelope.assignments.find((entry) => entry.status === "pending" && entry.dueDate < today)!;
  saveEnvelopeToStorage(envelope);
  await act(async () => root.render(<StudyCoreProvider><DashboardView /></StudyCoreProvider>));
  const complete = [...host.querySelectorAll("button")].find((button) => button.getAttribute("aria-label") === `Concluir atividade ${item.title}`)!;
  complete.focus();
  await act(async () => complete.click());
  expect(host.querySelector('#semester-agenda-title')?.closest("section")?.querySelector('[role="status"]')?.textContent).toContain("Atividade concluída:");
  const readStatus = () => {
    const stored = loadEnvelopeFromStorage();
    return stored.ok && stored.envelope.assignments.find((assignment) => assignment.id === item.id)?.status;
  };
  expect(readStatus()).toBe("completed");
  const undo = [...host.querySelectorAll("button")].find((button) => button.textContent?.includes("Desfazer"))!;
  await act(async () => undo.click());
  expect(readStatus()).toBe("pending");
  expect(document.activeElement?.getAttribute("role")).toBe("tab");
  expect(host.textContent).toContain("Atividade reaberta:");
});

it("adds only logged minutes in the heatmap date range, keeping future days distinct", async () => {
  const today = "2026-11-30";
  const fixture = createDemoEnvelope(today).studySessions[0]!;
  await act(async () => root.render(<StudyActivityMap today={today} sessions={[
    { ...fixture, durationMinutes: 15, date: today },
    { ...fixture, durationMinutes: 40, date: today },
    { ...fixture, durationMinutes: 99, date: "2026-12-01" },
    { ...fixture, durationMinutes: 30, date: "2026-11-29" },
    { ...fixture, durationMinutes: 80, date: "2026-01-01" },
  ]} />));
  expect(host.querySelector('[role="status"]')?.textContent).toContain("55 min");
  expect(host.textContent).toContain("1h 25min no período");
  expect(host.querySelectorAll('[data-future="true"]')).toHaveLength(6);
  const previous = host.querySelector<HTMLButtonElement>('[aria-label="Semana anterior"]')!;
  await act(async () => previous.click());
  expect(host.querySelector('[role="status"]')?.textContent).toContain("30 min");
});

it("does not claim a local save when storage rejects completion", async () => {
  const today = getTodayLocalDate();
  const envelope = createDemoEnvelope(today);
  saveEnvelopeToStorage(envelope);
  await act(async () => root.render(<StudyCoreProvider><DashboardView /></StudyCoreProvider>));
  const failSave = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Quota exceeded", "QuotaExceededError");
  });
  try {
    const complete = host.querySelector<HTMLButtonElement>('button[aria-label^="Concluir atividade "]')!;
    await act(async () => complete.click());
    expect(host.textContent).toContain("Alteração na sessão, sem confirmação de gravação local.");
    const stored = loadEnvelopeFromStorage();
    expect(stored.ok && stored.envelope.assignments).toEqual(envelope.assignments);
  } finally {
    failSave.mockRestore();
  }
});
