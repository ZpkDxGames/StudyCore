// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PerformanceView } from "@/features/performance/PerformanceView";
import { SettingsView } from "@/features/settings/SettingsView";
import { StudySessionsView } from "@/features/study-sessions/StudySessionsView";
import { createDemoEnvelope, getTodayLocalDate } from "@/lib/domain";
import {
  createEmptyEnvelope,
  exportEnvelopeToJson,
  loadEnvelopeFromStorage,
  saveEnvelopeToStorage,
} from "@/lib/storage";
import { StudyCoreProvider } from "@/state";

function setupBrowserPolyfills() {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: () => ({
      matches: false,
      media: "(prefers-color-scheme: dark)",
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });

  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
}

describe("Milestone 4 secondary modules (/estudos, /desempenho, /configuracoes)", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    setupBrowserPolyfills();
    window.localStorage.clear();
    document.documentElement.className = "";
    delete document.documentElement.dataset.theme;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  const render = (node: ReactNode) =>
    act(async () => {
      root.render(<StudyCoreProvider>{node}</StudyCoreProvider>);
    });

  it("renders Registrar sessão in StudySessionsView header, supports creating/filtering/deleting sessions", async () => {
    const today = getTodayLocalDate();
    saveEnvelopeToStorage(createDemoEnvelope(today));
    await render(<StudySessionsView />);

    const headerRegisterBtn = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Registrar sessão"),
    );
    expect(headerRegisterBtn).toBeTruthy();
    expect(container.querySelector('[aria-label="Histórico de sessões de estudo"] [role="status"]')?.textContent).toContain("Exibindo 4 de 4");

    await act(async () => {
      headerRegisterBtn?.click();
    });

    const durationInput = document.body.querySelector<HTMLInputElement>("#study-duration");
    const submitBtn = Array.from(document.body.querySelectorAll("button")).find(
      (btn) => btn.getAttribute("type") === "submit",
    );
    expect(durationInput).not.toBeNull();

    await act(async () => {
      if (durationInput) {
        const setter = Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value",
        )?.set;
        setter?.call(durationInput, "45");
        durationInput.dispatchEvent(new Event("input", { bubbles: true }));
        durationInput.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });

    await act(async () => {
      submitBtn?.click();
    });

    expect(container.querySelector('[aria-label="Histórico de sessões de estudo"] [role="status"]')?.textContent).toContain("Exibindo 5 de 5");
    expect(container.textContent).toContain("45 min");

    const deleteButtons = Array.from(
      container.querySelectorAll<HTMLButtonElement>('button[aria-label^="Excluir sessão de "]'),
    );
    expect(deleteButtons.length).toBe(5);
    await act(async () => {
      deleteButtons[0]?.click();
    });

    const confirmDelete = Array.from(document.body.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Excluir sessão"),
    );
    await act(async () => {
      confirmDelete?.click();
    });

    expect(container.querySelector('[aria-label="Histórico de sessões de estudo"] [role="status"]')?.textContent).toContain("Exibindo 4 de 4");
  });

  it("distinguishes recorded zero (0,00) from ungraded subjects (—) and keeps semantic tables in PerformanceView", async () => {
    const today = getTodayLocalDate();
    const envelope = createEmptyEnvelope();
    envelope.subjects = [
      { id: "sub-zero", name: "Física I", color: "#4F46E5", status: "active" },
      { id: "sub-missing", name: "Química Geral", color: "#0D9488", status: "active" },
      { id: "sub-arch", name: "História Antiga", color: "#D97706", status: "archived" },
    ];
    envelope.assessments = [
      { id: "a-zero", subjectId: "sub-zero", title: "P1", date: today, grade: 0, weight: 1 },
      { id: "a-ungraded", subjectId: "sub-missing", title: "P1", date: today, grade: null, weight: 1 },
      { id: "a-arch", subjectId: "sub-arch", title: "Final", date: today, grade: 9, weight: 1 },
    ];
    envelope.studySessions = [
      { id: "st-1", subjectId: "sub-zero", date: today, durationMinutes: 75, notes: "Revisão" },
    ];

    saveEnvelopeToStorage(envelope);
    await render(<PerformanceView />);

    expect(container.textContent).toContain("0,00");
    expect(container.textContent).toContain("Nota zero");
    expect(container.textContent).toContain("Sem nota");
    expect(container.textContent).toContain("Histórico de disciplinas arquivadas");
    expect(container.textContent).toContain("9,00");

    const tables = container.querySelectorAll("table");
    expect(tables).toHaveLength(2);
    expect(container.textContent).toContain("0 min · Sem registro");
    expect(container.textContent).toContain("75 min (1h 15min)");
  });

  it("displays pt-BR status diagnostics, rejects invalid backups safely, and confirms valid imports & resets in SettingsView", async () => {
    const today = getTodayLocalDate();
    const initial = createDemoEnvelope(today);
    saveEnvelopeToStorage(initial);
    await render(<SettingsView />);

    expect(container.textContent).toContain("Armazenamento local ativo");
    expect(container.textContent).not.toContain("Estado: ready");

    // Theme switch to Escuro persists cleanly
    const darkBtn = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Escuro"),
    );
    await act(async () => {
      darkBtn?.click();
    });
    expect(darkBtn?.getAttribute("aria-pressed")).toBe("true");

    // Invalid JSON backup leaves stored data intact
    const fileInput = container.querySelector<HTMLInputElement>("#backup-import-input")!;
    const badFile = new File(["{not-valid-json"], "bad-backup.json", {
      type: "application/json",
    });
    Object.defineProperty(badFile, "text", { value: async () => "{not-valid-json" });

    await act(async () => {
      Object.defineProperty(fileInput, "files", { value: [badFile], configurable: true });
      fileInput.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(container.textContent).toContain("Importação rejeitada");
    expect(loadEnvelopeFromStorage()).toMatchObject({ ok: true });

    // Valid JSON backup opens confirmation dialog and replaces state on confirmation
    const replacement = createEmptyEnvelope();
    replacement.subjects = [
      { id: "sub-new", name: "Disciplina Restaurada", color: "#2563EB", status: "active" },
    ];
    const validJson = exportEnvelopeToJson(replacement);
    const goodFile = new File([validJson], "valid-backup.json", {
      type: "application/json",
    });
    Object.defineProperty(goodFile, "text", { value: async () => validJson });

    await act(async () => {
      Object.defineProperty(fileInput, "files", { value: [goodFile], configurable: true });
      fileInput.dispatchEvent(new Event("change", { bubbles: true }));
    });

    const confirmReplace = Array.from(document.body.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Substituir dados"),
    );
    expect(confirmReplace).toBeTruthy();

    await act(async () => {
      confirmReplace?.click();
    });

    expect(container.textContent).toContain("Backup importado e aplicado com sucesso.");
    const saved = loadEnvelopeFromStorage();
    expect(saved.ok).toBe(true);
    if (saved.ok) {
      expect(saved.envelope.subjects).toHaveLength(1);
      expect(saved.envelope.subjects[0]?.name).toBe("Disciplina Restaurada");
    }

    // Destructive reset requires confirmation
    const eraseTrigger = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Apagar todos os dados"),
    );
    await act(async () => {
      eraseTrigger?.click();
    });
    const confirmErase = Array.from(document.body.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Apagar tudo"),
    );
    expect(confirmErase).toBeTruthy();
    await act(async () => {
      confirmErase?.click();
    });
    expect(container.textContent).toContain("Todos os dados locais foram apagados.");
  });
});
