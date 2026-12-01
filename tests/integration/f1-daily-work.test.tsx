// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { AssignmentsView } from "@/features/assignments/AssignmentsView";
import { createDemoEnvelope } from "@/lib/domain";
import { saveEnvelopeToStorage } from "@/lib/storage";
import { StudyCoreProvider } from "@/state";

it("keeps archived work reachable and focuses the undo action after reordering", async () => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  const fixture = createDemoEnvelope("2026-11-29");
  fixture.subjects.forEach(subject => { subject.status = "archived"; });
  saveEnvelopeToStorage(fixture);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(<StudyCoreProvider><AssignmentsView /></StudyCoreProvider>));
    expect(host.querySelectorAll("li")).toHaveLength(fixture.assignments.length);
    const complete = host.querySelector<HTMLButtonElement>('button[aria-label*="como concluída"]')!;
    complete.focus();
    await act(async () => complete.click());
    const undo = host.querySelector<HTMLButtonElement>("#assignment-undo")!;
    expect(document.activeElement).toBe(undo);
    expect(host.textContent).toContain("Na fila de concluídas.");
    await act(async () => undo.click());
    expect(host.textContent).toContain("Na fila de pendentes, por prazo.");
  } finally {
    await act(async () => root.unmount());
    host.remove();
    localStorage.clear();
  }
});
