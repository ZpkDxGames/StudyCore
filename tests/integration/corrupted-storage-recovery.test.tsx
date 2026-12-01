// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/layout";
import { ModalDialog } from "@/components/ui";
import { DashboardView } from "@/features/dashboard/DashboardView";
import { SettingsView } from "@/features/settings/SettingsView";
import { SubjectsView } from "@/features/subjects/SubjectsView";
import { createDemoEnvelope } from "@/lib/domain";
import {
  exportEnvelopeToJson,
  loadEnvelopeFromStorage,
  parseAndValidateBackupJson,
  saveEnvelopeToStorage,
} from "@/lib/storage";
import { createInitialStudyCoreState, StudyCoreProvider, studyCoreReducer } from "@/state";
import { STUDYCORE_STORAGE_KEY } from "@/types";
import { useState } from "react";

let currentPathname = "/";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => currentPathname,
}));

function setupMatchMedia(prefersDark: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: query.includes("dark") ? prefersDark : false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

describe("corrupted storage protection, multi-tab sync, theme guard, and dialog focus restore", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    window.localStorage.clear();
    document.documentElement.className = "";
    delete document.documentElement.dataset.theme;
    currentPathname = "/";
    setupMatchMedia(false);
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

  it("never overwrites corrupted localStorage silently on mount, theme toggle, blocked CRUD, or unconfirmed demo action", async () => {
    const corruptedPayload = '{"schemaVersion": 999, "preferences": {"theme": "dark"}, "subjects": "corrupted"}';
    window.localStorage.setItem(STUDYCORE_STORAGE_KEY, corruptedPayload);

    await act(async () => {
      root.render(
        <StudyCoreProvider>
          <AppShell>
            <DashboardView />
          </AppShell>
        </StudyCoreProvider>,
      );
    });

    // 1. Storage must remain untouched and banner must be visible
    expect(window.localStorage.getItem(STUDYCORE_STORAGE_KEY)).toBe(corruptedPayload);
    expect(container.textContent).toContain(`Dados inválidos detectados em ${STUDYCORE_STORAGE_KEY}`);
    expect(container.textContent).toContain("Baixar conteúdo bruto");

    // 2. Preserved theme preference from raw payload must stay dark without flashing light
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    // 3. Clicking demo button on empty dashboard while corrupted MUST open ConfirmDialog instead of overwriting
    const demoButton = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Carregar dados demonstrativos"),
    );
    expect(demoButton).toBeTruthy();

    await act(async () => {
      demoButton?.click();
    });

    expect(window.localStorage.getItem(STUDYCORE_STORAGE_KEY)).toBe(corruptedPayload);
    const alertDialog = document.body.querySelector('[role="alertdialog"]');
    expect(alertDialog).not.toBeNull();
    expect(alertDialog?.textContent).toContain("Sobrescrever armazenamento corrompido");

    // 4. Canceling leaves corrupted storage untouched
    const cancelBtn = Array.from(alertDialog?.querySelectorAll("button") ?? []).find((btn) =>
      btn.textContent?.includes("Cancelar"),
    );
    await act(async () => {
      cancelBtn?.click();
    });
    expect(window.localStorage.getItem(STUDYCORE_STORAGE_KEY)).toBe(corruptedPayload);

    // 5. Navigating to Settings shows diagnostics recovery alert & download button
    currentPathname = "/configuracoes";
    await act(async () => {
      root.render(
        <StudyCoreProvider>
          <AppShell>
            <SettingsView />
          </AppShell>
        </StudyCoreProvider>,
      );
    });
    expect(container.textContent).toContain("Conteúdo corrompido preservado sem sobrescrita automática.");
    expect(window.localStorage.getItem(STUDYCORE_STORAGE_KEY)).toBe(corruptedPayload);

    // 6. Explicit recovery confirmation overwrites corrupted storage cleanly
    const resetTrigger = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Apagar todos os dados"),
    );
    await act(async () => {
      resetTrigger?.click();
    });
    const resetDialog = document.body.querySelector('[role="alertdialog"]');
    const confirmReset = Array.from(resetDialog?.querySelectorAll("button") ?? []).find((btn) =>
      btn.textContent?.includes("Apagar tudo"),
    );
    await act(async () => {
      confirmReset?.click();
    });

    const reloaded = loadEnvelopeFromStorage();
    expect(reloaded.ok).toBe(true);
    if (reloaded.ok) {
      expect(reloaded.envelope.subjects).toEqual([]);
      expect(reloaded.envelope.assignments).toEqual([]);
      expect(reloaded.envelope.assessments).toEqual([]);
      expect(reloaded.envelope.studySessions).toEqual([]);
    }
  });

  it("blocks CRUD reducer mutations while state is corrupted until explicit recovery occurs", () => {
    const corruptedState = studyCoreReducer(createInitialStudyCoreState(), {
      type: "HYDRATE_CORRUPTED",
      rawPayload: "{bad}",
      errors: ["JSON inválido"],
    });
    expect(corruptedState.status).toBe("corrupted");

    const blockedAdd = studyCoreReducer(corruptedState, {
      type: "ADD_SUBJECT",
      id: "s1",
      input: { name: "Cálculo", color: "#4F46E5" },
    });
    expect(blockedAdd.status).toBe("corrupted");
    expect(blockedAdd.envelope.subjects).toHaveLength(0);
    expect(blockedAdd.lastActionError).toContain("dados corrompidos");

    const demo = createDemoEnvelope("2026-11-29");
    const recovered = studyCoreReducer(blockedAdd, {
      type: "IMPORT_ENVELOPE",
      payload: demo,
    });
    expect(recovered.status).toBe("ready");
    expect(recovered.corruptedRawPayload).toBeNull();
    expect(recovered.lastActionError).toBeNull();
    expect(recovered.envelope).toEqual(demo);
  });

  it("synchronizes external StorageEvent updates across tabs without overwriting newer records", async () => {
    const initialDemo = createDemoEnvelope("2026-11-29");
    saveEnvelopeToStorage(initialDemo);

    await act(async () => {
      root.render(
        <StudyCoreProvider>
          <AppShell>
            <SubjectsView />
          </AppShell>
        </StudyCoreProvider>,
      );
    });

    expect(container.textContent).toContain("Cálculo II (Demonstração)");

    // Simulate Tab B adding a new subject directly to localStorage and firing StorageEvent
    const updatedFromOtherTab = {
      ...initialDemo,
      subjects: [
        ...initialDemo.subjects,
        {
          id: "sub-other-tab",
          name: "Física Experimental (Outra Aba)",
          color: "#0D9488",
          status: "active" as const,
        },
      ],
    };
    const serialized = JSON.stringify(updatedFromOtherTab);
    window.localStorage.setItem(STUDYCORE_STORAGE_KEY, serialized);

    await act(async () => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: STUDYCORE_STORAGE_KEY,
          newValue: serialized,
          storageArea: window.localStorage,
        }),
      );
    });

    expect(container.textContent).toContain("Física Experimental (Outra Aba)");
    const reloaded = loadEnvelopeFromStorage();
    expect(reloaded.ok).toBe(true);
    if (reloaded.ok) {
      expect(reloaded.envelope.subjects.some((s) => s.id === "sub-other-tab")).toBe(true);
    }
  });

  it("preserves dark class applied pre-hydration during loading and ready transitions", async () => {
    const darkEnvelope = {
      ...createDemoEnvelope("2026-11-29"),
      preferences: { theme: "dark" as const },
    };
    saveEnvelopeToStorage(darkEnvelope);
    document.documentElement.classList.add("dark");
    document.documentElement.dataset.theme = "dark";

    await act(async () => {
      root.render(
        <StudyCoreProvider>
          <AppShell>
            <DashboardView />
          </AppShell>
        </StudyCoreProvider>,
      );
    });

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("restores focus to trigger button after ModalDialog closes even when opened via pointer click", async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <main id="main-content" tabIndex={-1}>
          <button type="button" id="trigger-btn" onClick={() => setOpen(true)}>
            Abrir modal
          </button>
          <ModalDialog open={open} onOpenChange={setOpen} title="Teste de foco">
            <button type="button" onClick={() => setOpen(false)}>
              Fechar interno
            </button>
          </ModalDialog>
        </main>
      );
    }

    await act(async () => {
      root.render(<Harness />);
    });

    const trigger = container.querySelector("#trigger-btn") as HTMLButtonElement;
    // Simulate mouse interaction without prior focus()
    expect(document.activeElement).not.toBe(trigger);

    await act(async () => {
      trigger.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      trigger.click();
    });

    const closeBtn = Array.from(document.body.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Fechar interno"),
    );
    expect(closeBtn).toBeTruthy();

    await act(async () => {
      closeBtn?.click();
    });
    // Radix schedules focus restoration after React commits the closed dialog.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 25));
    });

    expect(document.activeElement).toBe(trigger);
  });

  it("performs semantic export-reset-import round-trip cleanly", () => {
    const original = createDemoEnvelope("2026-11-29");
    const exportedJson = exportEnvelopeToJson(original);
    const parsed = parseAndValidateBackupJson(exportedJson);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) {
      throw new Error("Expected valid backup");
    }
    expect(parsed.envelope).toEqual(original);
  });
});
