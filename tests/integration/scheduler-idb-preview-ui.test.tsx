// @vitest-environment jsdom
import { act } from "react";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildSyntheticFullV5FixtureJson,
  buildSyntheticLegacyV1FixtureJson,
  createEmptyAcademicEnvelope,
  createInMemoryReadOnlyLegacySourceReader,
  evaluateReleaseCandidateConfig,
  IDB_PREVIEW_HINT_CHANNEL,
  IdbPreviewController,
  InMemoryTransactionalIdbDriver,
  type IdbCommitResult,
} from "@/features/scheduler-preview/idb-preview";
import { IdbSchedulerPreviewApp } from "@/features/scheduler-preview/idb-preview/IdbSchedulerPreviewApp";
import { ReleaseCandidateConfigErrorView } from "@/features/scheduler-preview/idb-preview/ReleaseCandidateConfigErrorView";
import { createFictionalLegacyEnvelope } from "@/features/scheduler-preview/persistence";
import { DEFAULT_LEGACY_ENVELOPE_VALIDATOR } from "@/features/scheduler-preview/persistence/legacy-validator-bridge";
import { STUDYCORE_STORAGE_KEY } from "@/types";

function mockMatchMedia(desktop: boolean, reducedMotion = false) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: query.includes("1024px")
        ? desktop
        : query.includes("prefers-reduced-motion: reduce")
          ? reducedMotion
          : false,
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

function findButtonByText(
  root: ParentNode,
  text: string,
): HTMLButtonElement | null {
  return (
    Array.from(root.querySelectorAll<HTMLButtonElement>("button")).find((btn) =>
      btn.textContent?.includes(text),
    ) ?? null
  );
}

async function dispatchJsonFileUpload(
  input: HTMLInputElement,
  filename: string,
  content: string,
): Promise<void> {
  const file = new File([content], filename, { type: "application/json" });
  Object.defineProperty(file, "text", { value: async () => content });
  await act(async () => {
    Object.defineProperty(input, "files", {
      value: [file],
      configurable: true,
    });
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

async function readBlobText(blob: Blob): Promise<string> {
  if (typeof blob.text === "function") {
    return blob.text();
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () =>
      reject(reader.error ?? new Error("Failed to read exported Blob text"));
    reader.readAsText(blob);
  });
}

async function setControlValue(
  element: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
  value: string,
): Promise<void> {
  const proto =
    element instanceof HTMLSelectElement
      ? HTMLSelectElement.prototype
      : element instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  await act(async () => {
    setter?.call(element, value);
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

describe("IdbSchedulerPreviewApp isolated UI & zero-localStorage integration", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    mockMatchMedia(true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("fails closed when build flag or loopback origin guard rejects, exposing zero preview controls and zero localStorage access", async () => {
    const getSpy = vi.spyOn(Storage.prototype, "getItem");
    const setSpy = vi.spyOn(Storage.prototype, "setItem");

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={{
            allowed: false,
            reason: "build-flag-disabled",
            title: "Prévia persistente desativada nesta build",
            message: "Bloqueada na build padrão.",
          }}
        />,
      );
    });

    expect(container.textContent).toContain(
      "Prévia persistente desativada nesta build",
    );
    expect(findButtonByText(container, "Carregar semana fictícia")).toBeNull();
    expect(findButtonByText(container, "Exportar backup completo 5.0")).toBeNull();
    expect(
      container.querySelector('[data-sc5-idb-nav-section="dashboard"]'),
    ).toBeNull();
    expect(
      container.querySelector('[data-sc5-idb-nav-section="calendar"]'),
    ).toBeNull();
    expect(
      container.querySelector('[data-sc5-idb-nav-section="subjects"]'),
    ).toBeNull();
    expect(
      container.querySelector('[data-sc5-idb-nav-section="assignments"]'),
    ).toBeNull();
    expect(
      container.querySelector('[data-sc5-idb-nav-section="assessments"]'),
    ).toBeNull();
    expect(
      container.querySelector('[data-sc5-idb-nav-section="study"]'),
    ).toBeNull();
    expect(
      container.querySelector('[data-sc5-idb-nav-section="performance"]'),
    ).toBeNull();
    expect(
      container.querySelector('[data-sc5-idb-nav-section="settings"]'),
    ).toBeNull();
    expect(
      container.querySelector('[data-sc5-idb-compact-nav="dashboard"]'),
    ).toBeNull();
    expect(
      container.querySelector('[data-sc5-idb-compact-nav="calendar"]'),
    ).toBeNull();
    expect(
      container.querySelector('[data-sc5-idb-compact-nav="subjects"]'),
    ).toBeNull();
    expect(
      container.querySelector('[data-sc5-idb-compact-nav="assignments"]'),
    ).toBeNull();
    expect(
      container.querySelector('[data-sc5-idb-compact-nav="assessments"]'),
    ).toBeNull();
    expect(
      container.querySelector('[data-sc5-idb-compact-nav="study"]'),
    ).toBeNull();
    expect(
      container.querySelector('[data-sc5-idb-compact-nav="performance"]'),
    ).toBeNull();
    expect(
      container.querySelector('[data-sc5-idb-compact-nav="settings"]'),
    ).toBeNull();
    expect(
      container.querySelector("[data-sc5-idb-export-trigger]"),
    ).toBeNull();
    expect(getSpy).not.toHaveBeenCalled();
    expect(setSpy).not.toHaveBeenCalled();
  });

  it("persists opt-in load -> move -> reload -> undo in isolated IndexedDB with zero localStorage reads/writes", async () => {
    const getSpy = vi.spyOn(Storage.prototype, "getItem");
    const setSpy = vi.spyOn(Storage.prototype, "setItem");
    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );

    const allowedGuard = {
      allowed: true as const,
      originLabel: "http://127.0.0.1:3050",
    };

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={allowedGuard}
          controllerOverride={controller}
        />,
      );
      await new Promise((r) => setTimeout(r, 15));
    });

    // Starts unseeded (opt-in)
    expect(container.textContent).toContain("Carregar semana fictícia");
    expect(driver.getStats().commits).toBe(0);

    // 1. Opt-in load fictional week
    const loadBtn = findButtonByText(container, "Carregar semana fictícia");
    await act(async () => {
      loadBtn?.click();
      await new Promise((r) => setTimeout(r, 15));
    });
    expect(container.textContent).toContain("14:00–15:00");
    expect(container.textContent).toContain("16:00–17:30");

    // 2. Confirm move
    const moveBtn = findButtonByText(container, "Mover bloco de estudo");
    await act(async () => {
      moveBtn?.click();
      await new Promise((r) => setTimeout(r, 15));
    });
    expect(container.textContent).toContain("Conflito resolvido");

    // 3. Simulate full page reload by unmounting and remounting with fresh controller over same driver
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    const reloadedController = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={allowedGuard}
          controllerOverride={reloadedController}
        />,
      );
      await new Promise((r) => setTimeout(r, 20));
    });

    // Reloaded view still shows persisted move and Undo button
    expect(container.textContent).toContain("Desfazer movimentação");
    expect(container.textContent).toContain("revisão #2");

    // 4. Undo after reload restores 14:00–15:00 overlap
    const undoBtn = findButtonByText(container, "Desfazer movimentação");
    await act(async () => {
      undoBtn?.click();
      await new Promise((r) => setTimeout(r, 15));
    });
    expect(container.textContent).toContain("14:00–15:00");
    expect(container.textContent).toContain("revisão #3");

    // Zero legacy localStorage reads or writes across entire lifecycle
    expect(getSpy).not.toHaveBeenCalled();
    expect(setSpy).not.toHaveBeenCalled();
  });

  it.each([
    { undo: false, closeBy: "button" as const, reducedMotion: false },
    { undo: false, closeBy: "escape" as const, reducedMotion: false },
    { undo: true, closeBy: "button" as const, reducedMotion: false },
    { undo: true, closeBy: "escape" as const, reducedMotion: false },
    { undo: false, closeBy: "escape" as const, reducedMotion: true },
    { undo: true, closeBy: "button" as const, reducedMotion: true },
  ])(
    "restores mobile sheet focus to live control without stale elements (undo=$undo, closeBy=$closeBy, reducedMotion=$reducedMotion)",
    async ({ undo, closeBy, reducedMotion }) => {
      mockMatchMedia(false, reducedMotion);

      const driver = new InMemoryTransactionalIdbDriver();
      const controller = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );
      const seeded = await controller.loadFictionalFixture(0);
      expect(seeded.ok).toBe(true);

      await act(async () => {
        root.render(
          <IdbSchedulerPreviewApp
            guardOverride={{
              allowed: true,
              originLabel: "http://127.0.0.1:3050",
            }}
            controllerOverride={controller}
          />,
        );
      });

      const initialConflictTrigger = await vi.waitFor(() => {
        const el = container.querySelector<HTMLButtonElement>(
          "[data-sc5-conflict-trigger]",
        );
        expect(el).not.toBeNull();
        return el!;
      });

      await act(async () => {
        initialConflictTrigger.click();
      });

      const dialog = await vi.waitFor(() => {
        const el = document.body.querySelector<HTMLElement>('[role="dialog"]');
        expect(el).not.toBeNull();
        return el!;
      });

      const moveBtn = findButtonByText(dialog, "Mover bloco de estudo");
      expect(moveBtn).not.toBeNull();
      await act(async () => {
        moveBtn!.click();
      });

      await vi.waitFor(() => {
        expect(dialog.textContent).toContain("Conflito resolvido");
        expect(initialConflictTrigger.isConnected).toBe(false);
      });

      if (undo) {
        const undoBtn = findButtonByText(dialog, "Desfazer movimentação");
        expect(undoBtn).not.toBeNull();
        await act(async () => {
          undoBtn!.click();
        });
        await vi.waitFor(() => {
          expect(dialog.textContent).toContain("14:00–15:00");
          expect(
            container.querySelector("[data-sc5-conflict-trigger]"),
          ).not.toBeNull();
        });
      }

      const expectedTarget = undo
        ? container.querySelector<HTMLButtonElement>(
            "[data-sc5-conflict-trigger]",
          )
        : container.querySelector<HTMLButtonElement>(
            '[data-sc5-agenda-event="class-lab-dados"][aria-pressed="true"]',
          );
      expect(expectedTarget).not.toBeNull();
      if (undo) {
        // Must resolve the newly mounted connected conflict trigger, not the detached original
        expect(expectedTarget).not.toBe(initialConflictTrigger);
      }

      if (closeBy === "button") {
        const closeBtn = dialog.querySelector<HTMLButtonElement>(
          '[aria-label="Fechar detalhes"]',
        );
        expect(closeBtn).not.toBeNull();
        await act(async () => {
          closeBtn!.click();
        });
      } else {
        await act(async () => {
          dialog.dispatchEvent(
            new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
          );
        });
      }

      await vi.waitFor(() => {
        expect(document.body.querySelector('[role="dialog"]')).toBeNull();
        expect(document.activeElement).toBe(expectedTarget);
      });

      // Selected Wednesday remains active across move/undo and sheet close
      const wednesdayTab = container.querySelector<HTMLButtonElement>(
        '[data-sc5-strip-day="2026-12-09"]',
      );
      expect(wednesdayTab?.getAttribute("aria-selected")).toBe("true");
    },
  );

  it("hydrates SSR checking markup cleanly without React #418 on enabled loopback, then loads seeded IndexedDB state", async () => {
    vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW", "1");
    vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT", window.location.port);

    const getSpy = vi.spyOn(Storage.prototype, "getItem");
    const setSpy = vi.spyOn(Storage.prototype, "setItem");
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const recoverableErrors: unknown[] = [];

    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const seeded = await controller.loadFictionalFixture(0);
    expect(seeded.ok).toBe(true);
    const readSpy = vi.spyOn(driver, "readWorkspaceWithReceipt");

    // 1. SSR markup renders neutral checking state (no false "Bloqueada" banner, no preview controls, zero IDB reads)
    const ssrHtml = renderToString(
      <IdbSchedulerPreviewApp controllerOverride={controller} />,
    );
    expect(ssrHtml).toContain('data-sc5-idb-guard="checking"');
    expect(ssrHtml).toContain("Verificando origem local...");
    expect(ssrHtml).not.toContain("Prévia Isolada Bloqueada");
    expect(ssrHtml).not.toContain("Carregar semana fictícia");
    expect(readSpy).not.toHaveBeenCalled();

    // 2. Hydrate SSR HTML in browser DOM without any recoverable hydration error (#418)
    const ssrContainer = document.createElement("div");
    ssrContainer.innerHTML = ssrHtml;
    document.body.appendChild(ssrContainer);

    const hydratedRootRef: { current: Root | null } = { current: null };
    try {
      await act(async () => {
        hydratedRootRef.current = hydrateRoot(
          ssrContainer,
          <IdbSchedulerPreviewApp controllerOverride={controller} />,
          {
            onRecoverableError: (error) => {
              recoverableErrors.push(error);
            },
          },
        );
      });

      await vi.waitFor(() => {
        expect(
          ssrContainer.querySelector('[data-sc5-idb-guard="allowed"]'),
        ).not.toBeNull();
        expect(ssrContainer.textContent).toContain("revisão #1");
      });

      expect(recoverableErrors).toHaveLength(0);
      expect(consoleErrorSpy).not.toHaveBeenCalled();
      expect(readSpy).toHaveBeenCalledTimes(1);
      expect(getSpy).not.toHaveBeenCalled();
      expect(setSpy).not.toHaveBeenCalled();
    } finally {
      if (hydratedRootRef.current) {
        const rootToUnmount = hydratedRootRef.current;
        await act(async () => {
          rootToUnmount.unmount();
        });
      }
      ssrContainer.remove();
    }
  });

  it("stays fail-closed across SSR + hydration when build flag is disabled or port mismatches, with zero IndexedDB or localStorage access", async () => {
    const getSpy = vi.spyOn(Storage.prototype, "getItem");
    const setSpy = vi.spyOn(Storage.prototype, "setItem");
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    for (const scenario of ["disabled", "wrong-port"] as const) {
      const recoverableErrors: unknown[] = [];
      if (scenario === "disabled") {
        vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW", "");
        vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT", "");
      } else {
        vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW", "1");
        vi.stubEnv(
          "NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT",
          window.location.port === "3050" ? "3051" : "3050",
        );
      }

      const driver = new InMemoryTransactionalIdbDriver();
      const readSpy = vi.spyOn(driver, "readSnapshot");
      const writeSpy = vi.spyOn(driver, "runReadWriteTransaction");
      const controller = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );

      const ssrHtml = renderToString(
        <IdbSchedulerPreviewApp controllerOverride={controller} />,
      );
      if (scenario === "disabled") {
        expect(ssrHtml).toContain('data-sc5-idb-guard="blocked"');
        expect(ssrHtml).toContain("Prévia persistente desativada nesta build");
      } else {
        expect(ssrHtml).toContain('data-sc5-idb-guard="checking"');
        expect(ssrHtml).not.toContain("Prévia Isolada Bloqueada");
      }

      const ssrContainer = document.createElement("div");
      ssrContainer.innerHTML = ssrHtml;
      document.body.appendChild(ssrContainer);

      const hydratedRootRef: { current: Root | null } = { current: null };
      try {
        await act(async () => {
          hydratedRootRef.current = hydrateRoot(
            ssrContainer,
            <IdbSchedulerPreviewApp controllerOverride={controller} />,
            {
              onRecoverableError: (error) => {
                recoverableErrors.push(error);
              },
            },
          );
        });

        await vi.waitFor(() => {
          expect(
            ssrContainer.querySelector('[data-sc5-idb-guard="blocked"]'),
          ).not.toBeNull();
        });

        if (scenario === "wrong-port") {
          expect(ssrContainer.textContent).toContain(
            "Porta de isolamento diferente da configurada",
          );
        }
        expect(recoverableErrors).toHaveLength(0);
        expect(findButtonByText(ssrContainer, "Carregar semana fictícia")).toBeNull();
        expect(
          ssrContainer.querySelector('[data-sc5-idb-nav-section="dashboard"]'),
        ).toBeNull();
        expect(
          ssrContainer.querySelector('[data-sc5-idb-nav-section="calendar"]'),
        ).toBeNull();
        expect(
          ssrContainer.querySelector('[data-sc5-idb-nav-section="subjects"]'),
        ).toBeNull();
        expect(
          ssrContainer.querySelector('[data-sc5-idb-nav-section="assignments"]'),
        ).toBeNull();
        expect(
          ssrContainer.querySelector('[data-sc5-idb-nav-section="assessments"]'),
        ).toBeNull();
        expect(
          ssrContainer.querySelector('[data-sc5-idb-nav-section="study"]'),
        ).toBeNull();
        expect(
          ssrContainer.querySelector('[data-sc5-idb-nav-section="performance"]'),
        ).toBeNull();
        expect(
          ssrContainer.querySelector('[data-sc5-idb-nav-section="settings"]'),
        ).toBeNull();
        expect(
          ssrContainer.querySelector('[data-sc5-idb-compact-nav="dashboard"]'),
        ).toBeNull();
        expect(
          ssrContainer.querySelector('[data-sc5-idb-compact-nav="calendar"]'),
        ).toBeNull();
        expect(
          ssrContainer.querySelector('[data-sc5-idb-compact-nav="subjects"]'),
        ).toBeNull();
        expect(
          ssrContainer.querySelector('[data-sc5-idb-compact-nav="assignments"]'),
        ).toBeNull();
        expect(
          ssrContainer.querySelector('[data-sc5-idb-compact-nav="assessments"]'),
        ).toBeNull();
        expect(
          ssrContainer.querySelector('[data-sc5-idb-compact-nav="study"]'),
        ).toBeNull();
        expect(
          ssrContainer.querySelector('[data-sc5-idb-compact-nav="performance"]'),
        ).toBeNull();
        expect(
          ssrContainer.querySelector('[data-sc5-idb-compact-nav="settings"]'),
        ).toBeNull();
        expect(
          ssrContainer.querySelector("[data-sc5-idb-export-trigger]"),
        ).toBeNull();
        expect(readSpy).not.toHaveBeenCalled();
        expect(writeSpy).not.toHaveBeenCalled();
      } finally {
        if (hydratedRootRef.current) {
          const rootToUnmount = hydratedRootRef.current;
          await act(async () => {
            rootToUnmount.unmount();
          });
        }
        ssrContainer.remove();
      }
    }

    expect(consoleErrorSpy).not.toHaveBeenCalled();
    expect(getSpy).not.toHaveBeenCalled();
    expect(setSpy).not.toHaveBeenCalled();
  });

  it("requires shared accessible confirmation before sidebar or backup-panel clear, never mutates on open/Cancel/Escape, calls clearWorkspace once, restores usable focus, and protects imported overwrite prompt", async () => {
    const getSpy = vi.spyOn(Storage.prototype, "getItem");
    const setSpy = vi.spyOn(Storage.prototype, "setItem");
    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );

    // Seed imported full 5.0 records (academic + schedule)
    const fullV5 = buildSyntheticFullV5FixtureJson(
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      "2026-12-09",
      "2026-12-09T12:00:00.000Z",
    );
    expect(fullV5.ok).toBe(true);
    if (!fullV5.ok) return;
    const planRes = await controller.planBackupImport(fullV5.json);
    expect(planRes.ok).toBe(true);
    if (!planRes.ok) return;
    const commitRes = await controller.confirmBackupImport(planRes.plan);
    expect(commitRes.ok).toBe(true);
    const commitsBeforeClearFlow = driver.getStats().commits;
    const clearSpy = vi.spyOn(controller, "clearWorkspace");

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={{
            allowed: true,
            originLabel: "http://127.0.0.1:3050",
          }}
          controllerOverride={controller}
        />,
      );
    });

    await vi.waitFor(() => {
      expect(container.textContent).toContain("Revisão #1");
      expect(findButtonByText(container, "Limpar prévia")).not.toBeNull();
    });

    // 1. Clicking sidebar "Limpar prévia" opens accessible confirmation WITHOUT mutating
    const sidebarClearBtn = findButtonByText(container, "Limpar prévia");
    expect(sidebarClearBtn).not.toBeNull();
    sidebarClearBtn!.focus();
    await act(async () => {
      sidebarClearBtn!.click();
    });

    const alertDialog = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLElement>('[role="alertdialog"]');
      expect(el).not.toBeNull();
      return el!;
    });

    // Names both academic data and schedule, isolated preview only
    expect(alertDialog.textContent).toContain("dados acadêmicos");
    expect(alertDialog.textContent).toContain("grade de horários");
    expect(alertDialog.textContent).toContain("prévia local");
    expect(alertDialog.textContent).toContain("StudyCore atual");
    expect(clearSpy).not.toHaveBeenCalled();
    expect(driver.getStats().commits).toBe(commitsBeforeClearFlow);

    // Safe default focus lands on Cancel (never destructive confirm)
    const cancelBtn = findButtonByText(alertDialog, "Cancelar");
    expect(cancelBtn).not.toBeNull();
    expect(document.activeElement).toBe(cancelBtn);

    // Cancel closes dialog without mutating and restores focus to sidebar button
    await act(async () => {
      cancelBtn!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
      expect(sidebarClearBtn!.isConnected).toBe(true);
      expect(sidebarClearBtn!.disabled).toBe(false);
      expect(document.activeElement).toBe(sidebarClearBtn);
    });
    expect(clearSpy).not.toHaveBeenCalled();
    expect(driver.getStats().commits).toBe(commitsBeforeClearFlow);

    // 2. Open Configurações and test backup-panel clear -> opens the same shared confirmation; Escape cancels with 0 writes and restores focus
    const settingsNavBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-idb-nav-section="settings"]',
    );
    expect(settingsNavBtn).not.toBeNull();
    await act(async () => {
      settingsNavBtn!.click();
    });
    const backupClearBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-clear-trigger="backup-panel"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    backupClearBtn.focus();
    await act(async () => {
      backupClearBtn.click();
    });

    const escapeDialog = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLElement>('[role="alertdialog"]');
      expect(el).not.toBeNull();
      return el!;
    });
    await act(async () => {
      escapeDialog.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
      expect(document.activeElement).toBe(backupClearBtn);
    });
    expect(clearSpy).not.toHaveBeenCalled();
    expect(driver.getStats().commits).toBe(commitsBeforeClearFlow);

    // 3. Re-open from sidebar and confirm -> calls clearWorkspace ONCE, erases both collections, shows visible feedback, restores exact sidebarLoadBtn focus (not body)
    sidebarClearBtn!.focus();
    await act(async () => {
      sidebarClearBtn!.click();
    });
    const confirmDialog = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLElement>('[role="alertdialog"]');
      expect(el).not.toBeNull();
      return el!;
    });
    const confirmBtn = findButtonByText(confirmDialog, "Confirmar limpeza");
    expect(confirmBtn).not.toBeNull();
    await act(async () => {
      confirmBtn!.click();
      confirmBtn!.click();
    });

    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-idb-clear-feedback="success"]'),
      ).not.toBeNull();
      expect(container.textContent).toContain("revisão #2");
    });

    expect(clearSpy).toHaveBeenCalledTimes(1);
    expect(clearSpy).toHaveBeenCalledWith(1);
    const afterClear = await controller.readCommittedSnapshot();
    expect(afterClear.ok).toBe(true);
    if (afterClear.ok && afterClear.record) {
      expect(afterClear.record.academic.subjects).toHaveLength(0);
      expect(afterClear.record.schedule.items).toHaveLength(0);
      expect(afterClear.record.revision).toBe(2);
    }

    await vi.waitFor(() => {
      const sidebar = container.querySelector<HTMLElement>(
        'aside[aria-label="Navegação e controles da prévia"]',
      );
      const sidebarLoadBtn = sidebar
        ? findButtonByText(sidebar, "Carregar semana fictícia")
        : null;
      expect(sidebarClearBtn!.isConnected).toBe(false);
      expect(sidebarLoadBtn).not.toBeNull();
      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement?.isConnected).toBe(true);
      expect(document.activeElement).toBe(sidebarLoadBtn);
    });

    // Zero legacy localStorage reads/writes
    expect(getSpy).not.toHaveBeenCalled();
    expect(setSpy).not.toHaveBeenCalled();
  });

  it("blocks stale clear confirmation when another tab commits a newer revision (both anchored submit and refresh invalidation)", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const tabA = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const tabB = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const seeded = await tabA.loadFictionalFixture(0);
    expect(seeded.ok).toBe(true);

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={{
            allowed: true,
            originLabel: "http://127.0.0.1:3050",
          }}
          controllerOverride={tabA}
        />,
      );
    });

    await vi.waitFor(() => {
      expect(findButtonByText(container, "Limpar prévia")).not.toBeNull();
    });

    // Case 1: Tab A opens clear confirmation at rev #1; Tab B advances rev -> #2 without notifying Tab A;
    // confirming in Tab A passes anchored rev #1 and MUST reject with stale-revision, preserving Tab B's rev #2.
    const sidebarClearBtn = findButtonByText(container, "Limpar prévia");
    await act(async () => {
      sidebarClearBtn!.click();
    });
    const dialog1 = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLElement>('[role="alertdialog"]');
      expect(el).not.toBeNull();
      return el!;
    });

    const tabBMove = await tabB.commitStudyBlockMove(
      1,
      "study-revisao-calculo-wed",
      16 * 60,
      17 * 60 + 30,
    );
    expect(tabBMove.ok).toBe(true);

    const confirmBtn1 = findButtonByText(dialog1, "Confirmar limpeza");
    await act(async () => {
      confirmBtn1!.click();
    });

    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-idb-clear-feedback="warning"]'),
      ).not.toBeNull();
      expect(container.textContent).toContain("Revisão #2");
    });

    const snapAfterStaleConfirm = await tabB.readCommittedSnapshot();
    expect(snapAfterStaleConfirm.ok).toBe(true);
    if (snapAfterStaleConfirm.ok && snapAfterStaleConfirm.record) {
      expect(snapAfterStaleConfirm.record.revision).toBe(2);
      expect(snapAfterStaleConfirm.record.schedule.items.length).toBeGreaterThan(0);
    }

    // Case 2: Tab A opens clear confirmation at rev #2; Tab B advances rev -> #3 and focus refresh fires;
    // Tab A MUST invalidate/close the pending clear dialog with visible notice and 0 clearWorkspace calls.
    const clearSpy = vi.spyOn(tabA, "clearWorkspace");
    const clearBtn2 = findButtonByText(container, "Limpar prévia");
    await act(async () => {
      clearBtn2!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="alertdialog"]')).not.toBeNull();
    });

    const tabBUndo = await tabB.commitUndoLastMove(2);
    expect(tabBUndo.ok).toBe(true);

    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });

    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
      expect(
        container.querySelector('[data-sc5-idb-clear-feedback="warning"]'),
      ).not.toBeNull();
      expect(container.textContent).toContain("Revisão #3");
    });
    expect(clearSpy).not.toHaveBeenCalled();
  });

  it("preserves explicit overwrite confirmation before loading fictional fixture over imported data", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const fullV5 = buildSyntheticFullV5FixtureJson(
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      "2026-12-09",
      "2026-12-09T12:00:00.000Z",
    );
    expect(fullV5.ok).toBe(true);
    if (!fullV5.ok) return;
    const plan = await controller.planBackupImport(fullV5.json);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    const imported = await controller.confirmBackupImport(plan.plan);
    expect(imported.ok).toBe(true);

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={{
            allowed: true,
            originLabel: "http://127.0.0.1:3050",
          }}
          controllerOverride={controller}
        />,
      );
    });

    // Navigate to Configurações where explicit "Carregar semana fictícia" triggers overwrite confirmation over imported data
    const settingsNavBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-nav-section="settings"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      settingsNavBtn.click();
    });

    const loadDemoBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        "[data-sc5-idb-settings-load-fixture]",
      );
      expect(btn).not.toBeNull();
      return btn!;
    });

    const commitsBeforeOverwritePrompt = driver.getStats().commits;
    const loadSpy = vi.spyOn(controller, "loadFictionalFixture");
    await act(async () => {
      loadDemoBtn.click();
    });

    const overwriteDialog = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLElement>('[role="dialog"]');
      expect(el).not.toBeNull();
      return el!;
    });
    expect(overwriteDialog.textContent).toContain(
      "Substituir dados importados pela semana fictícia?",
    );
    expect(loadSpy).not.toHaveBeenCalled();
    expect(driver.getStats().commits).toBe(commitsBeforeOverwritePrompt);

    const cancelBtn = findButtonByText(overwriteDialog, "Cancelar");
    expect(cancelBtn).not.toBeNull();
    await act(async () => {
      cancelBtn!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    });
    expect(loadSpy).not.toHaveBeenCalled();
    expect(driver.getStats().commits).toBe(commitsBeforeOverwritePrompt);
  });

  it("uses the shared clear confirmation on compact/mobile viewports and restores focus to the backup clear button", async () => {
    mockMatchMedia(false);

    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const seeded = await controller.loadFictionalFixture(0);
    expect(seeded.ok).toBe(true);
    const commitsBeforeClear = driver.getStats().commits;
    const clearSpy = vi.spyOn(controller, "clearWorkspace");

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={{
            allowed: true,
            originLabel: "http://127.0.0.1:3050",
          }}
          controllerOverride={controller}
        />,
      );
    });

    const compactSettingsBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-compact-nav="settings"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      compactSettingsBtn.click();
    });

    const backupClearBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-clear-trigger="backup-panel"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });

    // Model real 390x844 visible layout geometry for jsdom focus-return verification only
    const visibleButtonRect: DOMRect = {
      x: 16,
      y: 620,
      width: 184,
      height: 44,
      top: 620,
      left: 16,
      right: 200,
      bottom: 664,
      toJSON: () => ({
        x: 16,
        y: 620,
        width: 184,
        height: 44,
        top: 620,
        left: 16,
        right: 200,
        bottom: 664,
      }),
    };
    const visibleRectList: DOMRectList = {
      length: 1,
      0: visibleButtonRect,
      item: (index: number) => (index === 0 ? visibleButtonRect : null),
      [Symbol.iterator]: () => [visibleButtonRect][Symbol.iterator](),
    };
    const getBoundingClientRectSpy = vi
      .spyOn(backupClearBtn, "getBoundingClientRect")
      .mockReturnValue(visibleButtonRect);
    const getClientRectsSpy = vi
      .spyOn(backupClearBtn, "getClientRects")
      .mockReturnValue(visibleRectList);
    const ownOffsetWidthDesc = Object.getOwnPropertyDescriptor(
      backupClearBtn,
      "offsetWidth",
    );
    const ownOffsetHeightDesc = Object.getOwnPropertyDescriptor(
      backupClearBtn,
      "offsetHeight",
    );
    Object.defineProperty(backupClearBtn, "offsetWidth", {
      configurable: true,
      get: () => 184,
    });
    Object.defineProperty(backupClearBtn, "offsetHeight", {
      configurable: true,
      get: () => 44,
    });

    try {
      backupClearBtn.focus();
      await act(async () => {
        backupClearBtn.click();
      });

      const dialog = await vi.waitFor(() => {
        const el = document.body.querySelector<HTMLElement>(
          '[role="alertdialog"]',
        );
        expect(el).not.toBeNull();
        return el!;
      });
      expect(dialog.textContent).toContain("dados acadêmicos");
      expect(dialog.textContent).toContain("grade de horários");
      expect(clearSpy).not.toHaveBeenCalled();
      expect(driver.getStats().commits).toBe(commitsBeforeClear);

      const confirmBtn = findButtonByText(dialog, "Confirmar limpeza");
      expect(confirmBtn).not.toBeNull();
      await act(async () => {
        confirmBtn!.click();
      });

      await vi.waitFor(() => {
        expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
        expect(
          container.querySelector('[data-sc5-idb-clear-feedback="success"]'),
        ).not.toBeNull();
        expect(backupClearBtn.disabled).toBe(false);
        expect(document.activeElement).toBe(backupClearBtn);
      });

      expect(clearSpy).toHaveBeenCalledTimes(1);
      expect(clearSpy).toHaveBeenCalledWith(1);
      expect(driver.getStats().commits).toBe(commitsBeforeClear + 1);
      expect(container.textContent).toContain("revisão #2");

      const afterClear = await controller.readCommittedSnapshot();
      expect(afterClear.ok).toBe(true);
      if (!afterClear.ok || !afterClear.record) {
        throw new Error("Expected committed empty snapshot after mobile clear");
      }
      expect(afterClear.record.revision).toBe(2);
      expect(afterClear.record.dataOrigin).toBe("empty");
      expect(afterClear.record.academic.subjects).toHaveLength(0);
      expect(afterClear.record.schedule.items).toHaveLength(0);
    } finally {
      getBoundingClientRectSpy.mockRestore();
      getClientRectsSpy.mockRestore();
      if (ownOffsetWidthDesc) {
        Object.defineProperty(backupClearBtn, "offsetWidth", ownOffsetWidthDesc);
      } else {
        Reflect.deleteProperty(backupClearBtn, "offsetWidth");
      }
      if (ownOffsetHeightDesc) {
        Object.defineProperty(
          backupClearBtn,
          "offsetHeight",
          ownOffsetHeightDesc,
        );
      } else {
        Reflect.deleteProperty(backupClearBtn, "offsetHeight");
      }
    }
  });

  it("navigates between Planejar and Configurações on desktop and compact viewports and returns without data loss or focus drop", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const seeded = await controller.loadFictionalFixture(0);
    expect(seeded.ok).toBe(true);
    const moved = await controller.commitStudyBlockMove(
      1,
      "study-revisao-calculo-wed",
      16 * 60,
      17 * 60 + 30,
    );
    expect(moved.ok).toBe(true);
    const commitsAfterSetup = driver.getStats().commits;

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={{
            allowed: true,
            originLabel: "http://127.0.0.1:3050",
          }}
          controllerOverride={controller}
        />,
      );
    });

    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-idb-active-section="plan"]'),
      ).not.toBeNull();
      expect(container.textContent).toContain("Desfazer movimentação");
      expect(container.textContent).toContain("16:00–17:30");
    });

    // Desktop sidebar navigation -> Configurações
    const desktopSettingsBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-idb-nav-section="settings"]',
    );
    const desktopPlanBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-idb-nav-section="plan"]',
    );
    expect(desktopSettingsBtn).not.toBeNull();
    expect(desktopPlanBtn?.getAttribute("aria-current")).toBe("page");

    await act(async () => {
      desktopSettingsBtn!.click();
    });

    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-idb-active-section="settings"]'),
      ).not.toBeNull();
      expect(
        container.querySelector('[data-sc5-idb-section="settings"]'),
      ).not.toBeNull();
      expect(desktopSettingsBtn!.getAttribute("aria-current")).toBe("page");
      expect(container.textContent).toContain("Configurações e backups");
      expect(container.textContent).toContain("#2");
      expect(container.textContent).toContain("O que persiste hoje:");
      expect(container.textContent).toContain(
        "cópia guiada única somente leitura de studycore:v1",
      );
      expect(container.textContent).toContain(
        "Preferência de tema persistida permanece pendente para fatias futuras",
      );
    });

    // Return to Planejar via header back button preserves persisted state and focuses #sc5-idb-main
    const backBtn = container.querySelector<HTMLButtonElement>(
      "[data-sc5-idb-back-to-plan]",
    );
    expect(backBtn).not.toBeNull();
    await act(async () => {
      backBtn!.click();
    });

    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-idb-active-section="plan"]'),
      ).not.toBeNull();
      expect(desktopPlanBtn?.getAttribute("aria-current")).toBe("page");
      expect(container.textContent).toContain("Desfazer movimentação");
      expect(container.textContent).toContain("16:00–17:30");
      expect(document.activeElement).toBe(
        container.querySelector("#sc5-idb-main"),
      );
    });
    expect(driver.getStats().commits).toBe(commitsAfterSetup);

    // Compact/mobile navigation -> Configurações -> Planejar without data loss
    await act(async () => {
      root.unmount();
    });
    mockMatchMedia(false);
    root = createRoot(container);
    const compactController = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={{
            allowed: true,
            originLabel: "http://127.0.0.1:3050",
          }}
          controllerOverride={compactController}
        />,
      );
    });

    const compactSettingsBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-compact-nav="settings"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    const compactPlanBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-idb-compact-nav="plan"]',
    );
    expect(compactPlanBtn?.getAttribute("aria-current")).toBe("page");

    await act(async () => {
      compactSettingsBtn.click();
    });

    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-idb-section="settings"]'),
      ).not.toBeNull();
      expect(compactSettingsBtn.getAttribute("aria-current")).toBe("page");
      expect(container.textContent).toContain("#2");
    });

    await act(async () => {
      compactPlanBtn!.click();
    });

    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-idb-active-section="plan"]'),
      ).not.toBeNull();
      expect(compactPlanBtn!.getAttribute("aria-current")).toBe("page");
      expect(container.textContent).toContain("Desfazer movimentação");
      expect(container.textContent).toContain("16:00–17:30");
    });
    expect(driver.getStats().commits).toBe(commitsAfterSetup);
  });

  it("exports a real schedule edit in full 5.0 backup from Configurações, restores it after confirmed clear, and survives reload with zero localStorage access", async () => {
    const getSpy = vi.spyOn(Storage.prototype, "getItem");
    const setSpy = vi.spyOn(Storage.prototype, "setItem");
    const origCreateObjectURL = Object.getOwnPropertyDescriptor(
      URL,
      "createObjectURL",
    );
    const origRevokeObjectURL = Object.getOwnPropertyDescriptor(
      URL,
      "revokeObjectURL",
    );
    let capturedBlob: Blob | null = null;
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn((blob: Blob) => {
        capturedBlob = blob;
        return "blob:studycore-slice-10b-export";
      }),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    try {
      const driver = new InMemoryTransactionalIdbDriver();
      const controller = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );
      const allowedGuard = {
        allowed: true as const,
        originLabel: "http://127.0.0.1:3050",
      };

      await act(async () => {
        root.render(
          <IdbSchedulerPreviewApp
            guardOverride={allowedGuard}
            controllerOverride={controller}
          />,
        );
      });

      // 1. Seed fixture (rev #1) and apply real schedule edit (move Revisão de cálculo to 16:00–17:30, rev #2)
      const loadBtn = await vi.waitFor(() => {
        const btn = findButtonByText(container, "Carregar semana fictícia");
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        loadBtn.click();
      });

      const moveBtn = await vi.waitFor(() => {
        const btn = findButtonByText(container, "Mover bloco de estudo");
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        moveBtn.click();
      });

      await vi.waitFor(() => {
        expect(container.textContent).toContain("revisão #2");
        expect(container.textContent).toContain("16:00–17:30");
      });

      // 2. Open Configurações and export full 5.0 JSON backup
      const settingsNavBtn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-nav-section="settings"]',
      );
      expect(settingsNavBtn).not.toBeNull();
      await act(async () => {
        settingsNavBtn!.click();
      });

      const exportBtn = await vi.waitFor(() => {
        const btn = container.querySelector<HTMLButtonElement>(
          "[data-sc5-idb-export-trigger]",
        );
        expect(btn).not.toBeNull();
        expect(btn!.disabled).toBe(false);
        return btn!;
      });
      await act(async () => {
        exportBtn.click();
      });

      await vi.waitFor(() => {
        expect(container.textContent).toContain(
          "Backup completo 5.0 exportado da revisão #2",
        );
      });
      expect(capturedBlob).not.toBeNull();
      if (!capturedBlob) {
        throw new Error("Expected exported Blob from Configurações export");
      }
      const exportedJson = await readBlobText(capturedBlob);
      const parsedUnknown: unknown = JSON.parse(exportedJson);
      if (typeof parsedUnknown !== "object" || parsedUnknown === null) {
        throw new Error("Expected exported JSON to be an object");
      }
      const parsed = parsedUnknown as {
        readonly backupFormat?: unknown;
        readonly backupFormatVersion?: unknown;
        readonly legacy?: { readonly subjects?: readonly unknown[] };
        readonly schedule?: {
          readonly items?: ReadonlyArray<{
            readonly id?: string;
            readonly startMinutes?: number;
            readonly endMinutes?: number;
          }>;
        };
      };
      expect(parsed.backupFormat).toBe("studycore-full-backup");
      expect(parsed.backupFormatVersion).toBe(5);
      expect(parsed.legacy?.subjects).toHaveLength(5);
      const exportedStudyBlock = parsed.schedule?.items?.find(
        (item) => item.id === "study-revisao-calculo-wed",
      );
      expect(exportedStudyBlock?.startMinutes).toBe(16 * 60);
      expect(exportedStudyBlock?.endMinutes).toBe(17 * 60 + 30);

      // 3. Confirmed clear erases stored records (rev #3)
      const clearBtn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-clear-trigger="backup-panel"]',
      );
      expect(clearBtn).not.toBeNull();
      await act(async () => {
        clearBtn!.click();
      });
      const clearDialog = await vi.waitFor(() => {
        const el = document.body.querySelector<HTMLElement>(
          '[role="alertdialog"]',
        );
        expect(el).not.toBeNull();
        return el!;
      });
      const confirmClearBtn = findButtonByText(
        clearDialog,
        "Confirmar limpeza",
      );
      expect(confirmClearBtn).not.toBeNull();
      await act(async () => {
        confirmClearBtn!.click();
      });

      await vi.waitFor(() => {
        expect(container.textContent).toContain("revisão #3");
        expect(container.textContent).toContain("0 disciplinas");
        expect(container.textContent).toContain("0 compromissos");
      });

      // 4. Upload exported 5.0 JSON -> non-mutating preview first (0 commits before confirm)
      const commitsBeforePreview = driver.getStats().commits;
      const fileInput = container.querySelector<HTMLInputElement>(
        "[data-sc5-idb-import-input]",
      );
      expect(fileInput).not.toBeNull();
      await dispatchJsonFileUpload(
        fileInput!,
        "studycore-backup-completo-5.0.json",
        exportedJson,
      );

      await vi.waitFor(() => {
        expect(container.textContent).toContain(
          "Prévia: Backup completo 5.0 — substitui acadêmico e grade",
        );
        expect(container.textContent).toContain("5 disciplinas");
        expect(container.textContent).toContain("11 compromissos");
      });
      expect(driver.getStats().commits).toBe(commitsBeforePreview);

      // 5. Confirm import -> commits rev #4 and restores focus to import trigger
      const confirmImportBtn = findButtonByText(
        container,
        "Confirmar importação no IndexedDB",
      );
      expect(confirmImportBtn).not.toBeNull();
      await act(async () => {
        confirmImportBtn!.click();
      });

      await vi.waitFor(() => {
        expect(container.textContent).toContain(
          "Backup completo 5.0 restaurado no IndexedDB (revisão #4)",
        );
        const importTrigger = container.querySelector<HTMLButtonElement>(
          "[data-sc5-idb-import-trigger]",
        );
        expect(importTrigger).not.toBeNull();
        expect(importTrigger!.disabled).toBe(false);
        expect(document.activeElement).toBe(importTrigger);
      });
      expect(driver.getStats().commits).toBe(commitsBeforePreview + 1);

      // 6. Simulate full page reload -> edited 16:00–17:30 schedule survives reload
      await act(async () => {
        root.unmount();
      });
      root = createRoot(container);
      const reloadedController = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );
      await act(async () => {
        root.render(
          <IdbSchedulerPreviewApp
            guardOverride={allowedGuard}
            controllerOverride={reloadedController}
          />,
        );
      });

      await vi.waitFor(() => {
        expect(container.textContent).toContain("revisão #4");
        expect(container.textContent).toContain("16:00–17:30");
      });
      expect(container.textContent).not.toContain("14:00–15:00");

      const reloadedSnap = await reloadedController.readCommittedSnapshot();
      expect(reloadedSnap.ok).toBe(true);
      if (!reloadedSnap.ok || !reloadedSnap.record) {
        throw new Error("Expected reloaded snapshot after full 5.0 restore");
      }
      expect(reloadedSnap.record.revision).toBe(4);
      expect(reloadedSnap.record.academic.subjects).toHaveLength(5);
      const restoredBlock = reloadedSnap.record.schedule.items.find(
        (item) => !item.allDay && item.id === "study-revisao-calculo-wed",
      );
      expect(restoredBlock && !restoredBlock.allDay ? restoredBlock.startMinutes : null).toBe(
        16 * 60,
      );
      expect(restoredBlock && !restoredBlock.allDay ? restoredBlock.endMinutes : null).toBe(
        17 * 60 + 30,
      );

      expect(getSpy).not.toHaveBeenCalled();
      expect(setSpy).not.toHaveBeenCalled();
    } finally {
      anchorClickSpy.mockRestore();
      if (origCreateObjectURL) {
        Object.defineProperty(URL, "createObjectURL", origCreateObjectURL);
      } else {
        Reflect.deleteProperty(URL, "createObjectURL");
      }
      if (origRevokeObjectURL) {
        Object.defineProperty(URL, "revokeObjectURL", origRevokeObjectURL);
      } else {
        Reflect.deleteProperty(URL, "revokeObjectURL");
      }
    }
  });

  it("accepts legacy v1 backup in Configurações without erasing the edited schedule and rejects dangling subject references with zero writes", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const seeded = await controller.loadFictionalFixture(0);
    expect(seeded.ok).toBe(true);
    const moved = await controller.commitStudyBlockMove(
      1,
      "study-revisao-calculo-wed",
      16 * 60,
      17 * 60 + 30,
    );
    expect(moved.ok).toBe(true);

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={{
            allowed: true,
            originLabel: "http://127.0.0.1:3050",
          }}
          controllerOverride={controller}
        />,
      );
    });

    const settingsNavBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-nav-section="settings"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      settingsNavBtn.click();
    });

    const fileInput = await vi.waitFor(() => {
      const el = container.querySelector<HTMLInputElement>(
        "[data-sc5-idb-import-input]",
      );
      expect(el).not.toBeNull();
      return el!;
    });

    // 1. Valid legacy v1 backup updates academic records (6 subjects) while preserving the edited 11-item schedule
    const legacyV1 = buildSyntheticLegacyV1FixtureJson();
    const commitsBeforeLegacy = driver.getStats().commits;
    await dispatchJsonFileUpload(fileInput, legacyV1.filename, legacyV1.json);

    await vi.waitFor(() => {
      expect(container.textContent).toContain(
        "Prévia: Backup legado (v1) — preserva a grade atual",
      );
      expect(container.textContent).toContain("6 disciplinas");
      expect(container.textContent).toContain("Grade existente mantida intacta");
    });
    expect(driver.getStats().commits).toBe(commitsBeforeLegacy);

    const confirmBtn = findButtonByText(
      container,
      "Confirmar importação no IndexedDB",
    );
    expect(confirmBtn).not.toBeNull();
    await act(async () => {
      confirmBtn!.click();
    });

    await vi.waitFor(() => {
      expect(container.textContent).toContain(
        "Backup legado v1 importado no IndexedDB (revisão #3); a grade atual foi preservada.",
      );
      expect(container.textContent).toContain("6 disciplinas");
      expect(container.textContent).toContain("11 compromissos");
      const importTrigger = container.querySelector<HTMLButtonElement>(
        "[data-sc5-idb-import-trigger]",
      );
      expect(importTrigger).not.toBeNull();
      expect(importTrigger!.disabled).toBe(false);
      expect(document.activeElement).toBe(importTrigger);
    });

    const afterLegacy = await controller.readCommittedSnapshot();
    expect(afterLegacy.ok).toBe(true);
    if (!afterLegacy.ok || !afterLegacy.record) {
      throw new Error("Expected committed snapshot after legacy v1 import");
    }
    expect(afterLegacy.record.academic.subjects).toHaveLength(6);
    expect(afterLegacy.record.schedule.items).toHaveLength(11);
    const preservedBlock = afterLegacy.record.schedule.items.find(
      (item) => !item.allDay && item.id === "study-revisao-calculo-wed",
    );
    expect(preservedBlock && !preservedBlock.allDay ? preservedBlock.startMinutes : null).toBe(
      16 * 60,
    );
    expect(preservedBlock && !preservedBlock.allDay ? preservedBlock.endMinutes : null).toBe(
      17 * 60 + 30,
    );

    // 2. Dangling legacy v1 payload (0 subjects while schedule references subjectIds) is rejected before commit
    const commitsBeforeDangling = driver.getStats().commits;
    await dispatchJsonFileUpload(
      fileInput,
      "dangling-legacy-v1.json",
      JSON.stringify(createEmptyAcademicEnvelope()),
    );

    await vi.waitFor(() => {
      expect(container.textContent).toContain("referencia a disciplina ausente");
      expect(findButtonByText(container, "Fechar aviso")).not.toBeNull();
    });
    expect(
      findButtonByText(container, "Confirmar importação no IndexedDB"),
    ).toBeNull();
    expect(driver.getStats().commits).toBe(commitsBeforeDangling);
  });

  it("rejects malformed JSON and cancels a valid pending import plan in Configurações with zero writes and focus restoration", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const seeded = await controller.loadFictionalFixture(0);
    expect(seeded.ok).toBe(true);
    const initialCommits = driver.getStats().commits;
    const confirmSpy = vi.spyOn(controller, "confirmBackupImport");

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={{
            allowed: true,
            originLabel: "http://127.0.0.1:3050",
          }}
          controllerOverride={controller}
        />,
      );
    });

    const settingsNavBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-nav-section="settings"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      settingsNavBtn.click();
    });

    const fileInput = await vi.waitFor(() => {
      const el = container.querySelector<HTMLInputElement>(
        "[data-sc5-idb-import-input]",
      );
      expect(el).not.toBeNull();
      return el!;
    });

    // 1. Malformed JSON shows visible role="alert" and writes nothing
    await dispatchJsonFileUpload(fileInput, "corrupt.json", "{malformed-json");
    await vi.waitFor(() => {
      const alertBox = container.querySelector('[role="alert"]');
      expect(alertBox).not.toBeNull();
      expect(alertBox?.textContent).toContain("Operação não aplicada");
    });
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(driver.getStats().commits).toBe(initialCommits);

    // 2. Valid 5.0 JSON shows preview; clicking Cancel dismisses without writing and restores focus to import trigger
    const fullV5 = buildSyntheticFullV5FixtureJson(
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      "2026-12-09",
      "2026-12-09T15:00:00.000Z",
    );
    expect(fullV5.ok).toBe(true);
    if (!fullV5.ok) {
      throw new Error("Expected valid synthetic full 5.0 fixture");
    }

    await dispatchJsonFileUpload(fileInput, fullV5.filename, fullV5.json);
    const cancelBtn = await vi.waitFor(() => {
      const region = container.querySelector<HTMLElement>(
        '[aria-label="Prévia de importação pendente de confirmação"]',
      );
      expect(region).not.toBeNull();
      const btn = findButtonByText(region!, "Cancelar");
      expect(btn).not.toBeNull();
      return btn!;
    });

    await act(async () => {
      cancelBtn.click();
    });

    await vi.waitFor(() => {
      expect(
        container.querySelector(
          '[aria-label="Prévia de importação pendente de confirmação"]',
        ),
      ).toBeNull();
      expect(document.activeElement).toBe(
        container.querySelector("[data-sc5-idb-import-trigger]"),
      );
    });
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(driver.getStats().commits).toBe(initialCommits);
  });

  it("blocks stale import confirmation in Configurações when another tab commits a newer revision (both anchored submit and focus-refresh invalidation)", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const tabA = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const tabB = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const seeded = await tabA.loadFictionalFixture(0);
    expect(seeded.ok).toBe(true);

    const fullV5 = buildSyntheticFullV5FixtureJson(
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      "2026-12-09",
      "2026-12-09T15:00:00.000Z",
    );
    expect(fullV5.ok).toBe(true);
    if (!fullV5.ok) {
      throw new Error("Expected valid synthetic full 5.0 fixture");
    }

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={{
            allowed: true,
            originLabel: "http://127.0.0.1:3050",
          }}
          controllerOverride={tabA}
        />,
      );
    });

    const settingsNavBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-nav-section="settings"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      settingsNavBtn.click();
    });

    const fileInput = await vi.waitFor(() => {
      const el = container.querySelector<HTMLInputElement>(
        "[data-sc5-idb-import-input]",
      );
      expect(el).not.toBeNull();
      return el!;
    });

    // Case 1: Tab A plans import at rev #1; Tab B advances rev -> #2 without notifying Tab A;
    // confirming in Tab A rejects with stale-revision and preserves Tab B's rev #2.
    await dispatchJsonFileUpload(fileInput, fullV5.filename, fullV5.json);
    const confirmBtn1 = await vi.waitFor(() => {
      const btn = findButtonByText(
        container,
        "Confirmar importação no IndexedDB",
      );
      expect(btn).not.toBeNull();
      return btn!;
    });

    const tabBMove = await tabB.commitStudyBlockMove(
      1,
      "study-revisao-calculo-wed",
      16 * 60,
      17 * 60 + 30,
    );
    expect(tabBMove.ok).toBe(true);

    await act(async () => {
      confirmBtn1.click();
    });

    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-idb-clear-feedback="warning"]'),
      ).not.toBeNull();
      expect(
        container.querySelector(
          '[aria-label="Prévia de importação pendente de confirmação"]',
        ),
      ).toBeNull();
      expect(container.textContent).toContain("Revisão #2");
      const importTrigger = container.querySelector<HTMLButtonElement>(
        "[data-sc5-idb-import-trigger]",
      );
      expect(importTrigger).not.toBeNull();
      expect(importTrigger!.disabled).toBe(false);
      expect(document.activeElement).toBe(importTrigger);
    });

    const afterStaleConfirm = await tabB.readCommittedSnapshot();
    expect(afterStaleConfirm.ok).toBe(true);
    if (!afterStaleConfirm.ok || !afterStaleConfirm.record) {
      throw new Error("Expected Tab B rev #2 record to remain intact");
    }
    expect(afterStaleConfirm.record.revision).toBe(2);
    expect(afterStaleConfirm.record.academic.subjects).toHaveLength(5);

    // Case 2: Tab A plans import at rev #2; Tab B advances rev -> #3 and focus refresh fires;
    // Tab A MUST invalidate the pending preview with visible warning and 0 confirmBackupImport calls.
    const confirmSpy = vi.spyOn(tabA, "confirmBackupImport");
    await dispatchJsonFileUpload(fileInput, fullV5.filename, fullV5.json);
    await vi.waitFor(() => {
      expect(
        container.querySelector(
          '[aria-label="Prévia de importação pendente de confirmação"]',
        ),
      ).not.toBeNull();
    });

    const tabBUndo = await tabB.commitUndoLastMove(2);
    expect(tabBUndo.ok).toBe(true);

    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });

    await vi.waitFor(() => {
      expect(
        container.querySelector(
          '[aria-label="Prévia de importação pendente de confirmação"]',
        ),
      ).toBeNull();
      expect(
        container.querySelector('[data-sc5-idb-clear-feedback="warning"]'),
      ).not.toBeNull();
      expect(container.textContent).toContain("Revisão #3");
    });
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it("restores exact trigger focus deterministically after async clear and 5.0 import commits outlast busy/disabled and dialog unmount (compact 390x844)", async () => {
    mockMatchMedia(false);

    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const seeded = await controller.loadFictionalFixture(0);
    expect(seeded.ok).toBe(true);

    const fullV5 = buildSyntheticFullV5FixtureJson(
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      "2026-12-09",
      "2026-12-09T15:00:00.000Z",
    );
    expect(fullV5.ok).toBe(true);
    if (!fullV5.ok) {
      throw new Error("Expected valid synthetic full 5.0 fixture");
    }

    // Wrap clearWorkspace and confirmBackupImport with deterministic deferred gates
    // so the busy/disabled state and AlertDialog unmount commit BEFORE IDB resolves.
    const realClear = controller.clearWorkspace.bind(controller);
    const clearGate: { release: (() => void) | null } = { release: null };
    const clearSpy = vi
      .spyOn(controller, "clearWorkspace")
      .mockImplementation((expectedRevision, options): Promise<IdbCommitResult> => {
        return new Promise<IdbCommitResult>((resolve) => {
          clearGate.release = () => {
            void realClear(expectedRevision, options).then(resolve);
          };
        });
      });

    const realConfirmImport = controller.confirmBackupImport.bind(controller);
    const importGate: { release: (() => void) | null } = { release: null };
    const importSpy = vi
      .spyOn(controller, "confirmBackupImport")
      .mockImplementation((plan, options): Promise<IdbCommitResult> => {
        return new Promise<IdbCommitResult>((resolve) => {
          importGate.release = () => {
            void realConfirmImport(plan, options).then(resolve);
          };
        });
      });

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={{
            allowed: true,
            originLabel: "http://127.0.0.1:3050",
          }}
          controllerOverride={controller}
        />,
      );
    });

    const compactSettingsBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-compact-nav="settings"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      compactSettingsBtn.click();
    });

    const backupClearBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-clear-trigger="backup-panel"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });

    // 1. Open clear dialog and confirm while clearWorkspace stays pending -> busy disables trigger
    const commitsBeforeClear = driver.getStats().commits;
    backupClearBtn.focus();
    await act(async () => {
      backupClearBtn.click();
    });
    const clearDialog = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLElement>(
        '[role="alertdialog"]',
      );
      expect(el).not.toBeNull();
      return el!;
    });
    const confirmClearBtn = findButtonByText(clearDialog, "Confirmar limpeza");
    expect(confirmClearBtn).not.toBeNull();
    await act(async () => {
      confirmClearBtn!.click();
    });

    // Dialog closed and trigger temporarily disabled while async clear is in flight
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
      expect(backupClearBtn.disabled).toBe(true);
      expect(clearSpy).toHaveBeenCalledTimes(1);
    });
    expect(driver.getStats().commits).toBe(commitsBeforeClear);

    // Release the real clear commit -> once busy=false commits, focus MUST land on exact backupClearBtn (never <main> or body)
    if (!clearGate.release) {
      throw new Error("Expected deferred clearWorkspace gate to be armed");
    }
    const triggerClearRelease = clearGate.release;
    await act(async () => {
      triggerClearRelease();
    });

    await vi.waitFor(() => {
      expect(container.textContent).toContain("revisão #2");
      expect(backupClearBtn.disabled).toBe(false);
      expect(document.activeElement).toBe(backupClearBtn);
    });
    expect(driver.getStats().commits).toBe(commitsBeforeClear + 1);

    // 2. Upload valid 5.0 JSON -> 0 writes before confirm -> defer confirmBackupImport
    const commitsBeforeImport = driver.getStats().commits;
    const fileInput = container.querySelector<HTMLInputElement>(
      "[data-sc5-idb-import-input]",
    );
    const importTrigger = container.querySelector<HTMLButtonElement>(
      "[data-sc5-idb-import-trigger]",
    );
    expect(fileInput).not.toBeNull();
    expect(importTrigger).not.toBeNull();

    await dispatchJsonFileUpload(fileInput!, fullV5.filename, fullV5.json);
    const confirmImportBtn = await vi.waitFor(() => {
      const btn = findButtonByText(
        container,
        "Confirmar importação no IndexedDB",
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    expect(driver.getStats().commits).toBe(commitsBeforeImport);

    await act(async () => {
      confirmImportBtn.click();
    });

    // Import trigger is disabled while confirmBackupImport is in flight
    await vi.waitFor(() => {
      expect(importTrigger!.disabled).toBe(true);
      expect(importSpy).toHaveBeenCalledTimes(1);
    });
    expect(driver.getStats().commits).toBe(commitsBeforeImport);

    // Release real import commit -> once busy=false commits, focus MUST land on exact [data-sc5-idb-import-trigger] (never <main> or body)
    if (!importGate.release) {
      throw new Error("Expected deferred confirmBackupImport gate to be armed");
    }
    const triggerImportRelease = importGate.release;
    await act(async () => {
      triggerImportRelease();
    });

    await vi.waitFor(() => {
      expect(container.textContent).toContain(
        "Backup completo 5.0 restaurado no IndexedDB (revisão #3)",
      );
      expect(importTrigger!.disabled).toBe(false);
      expect(document.activeElement).toBe(importTrigger);
    });
    expect(driver.getStats().commits).toBe(commitsBeforeImport + 1);
  });

  it("persists Disciplinas CRUD, invalid/cancel no-op, archive guard, dependency-safe delete after reassignment, rename visibility, and reload with zero localStorage access", async () => {
    const getSpy = vi.spyOn(Storage.prototype, "getItem");
    const setSpy = vi.spyOn(Storage.prototype, "setItem");
    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const allowedGuard = {
      allowed: true as const,
      originLabel: "http://127.0.0.1:3050",
    };

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={allowedGuard}
          controllerOverride={controller}
          todayOverride="2026-12-09"
        />,
      );
    });

    // Open Disciplinas on uninitialized workspace (rev #0)
    const subjectsNavBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-nav-section="subjects"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      subjectsNavBtn.click();
    });

    // 1. Invalid submit & Cancel leave revision at #0 and commits at 0
    const addSubjectBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        "[data-sc5-add-subject]",
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      addSubjectBtn.click();
    });

    const subjectDialog1 = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLElement>('[role="dialog"]');
      expect(el).not.toBeNull();
      return el!;
    });
    const submitSubjBtn1 = findButtonByText(subjectDialog1, "Criar disciplina");
    expect(submitSubjBtn1).not.toBeNull();
    await act(async () => {
      submitSubjBtn1!.click();
    });
    await vi.waitFor(() => {
      expect(
        document.body.querySelector("#sc5-idb-subj-name-error"),
      ).not.toBeNull();
    });
    expect(driver.getStats().commits).toBe(0);

    const cancelSubjBtn1 = findButtonByText(subjectDialog1, "Cancelar");
    await act(async () => {
      cancelSubjBtn1!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    });
    expect(driver.getStats().commits).toBe(0);

    // 2. Create Subject A ("Física Experimental", rev #1) and Subject B ("Lógica Aplicada", rev #2)
    await act(async () => {
      addSubjectBtn.click();
    });
    const nameInputA = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLInputElement>(
        "#sc5-idb-subj-name",
      );
      expect(el).not.toBeNull();
      return el!;
    });
    await setControlValue(nameInputA, "Física Experimental");
    const createBtnA = findButtonByText(document.body, "Criar disciplina");
    await act(async () => {
      createBtnA!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      expect(container.textContent).toContain("Física Experimental");
      expect(container.textContent).toContain("revisão #1");
    });

    await act(async () => {
      addSubjectBtn.click();
    });
    const nameInputB = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLInputElement>(
        "#sc5-idb-subj-name",
      );
      expect(el).not.toBeNull();
      return el!;
    });
    await setControlValue(nameInputB, "Lógica Aplicada");
    const createBtnB = findButtonByText(document.body, "Criar disciplina");
    await act(async () => {
      createBtnB!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      expect(container.textContent).toContain("Lógica Aplicada");
      expect(container.textContent).toContain("revisão #2");
    });

    const snapAfterSubjs = await controller.readCommittedSnapshot();
    expect(snapAfterSubjs.ok).toBe(true);
    if (!snapAfterSubjs.ok || !snapAfterSubjs.record) {
      throw new Error("Expected snapshot with 2 created subjects");
    }
    const subjectA = snapAfterSubjs.record.academic.subjects.find(
      (s) => s.name === "Física Experimental",
    );
    const subjectB = snapAfterSubjs.record.academic.subjects.find(
      (s) => s.name === "Lógica Aplicada",
    );
    if (!subjectA || !subjectB) {
      throw new Error("Expected both created subjects to exist");
    }

    // 3. Create an activity linked to Subject A (rev #3)
    const assignmentsNavBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-idb-nav-section="assignments"]',
    );
    await act(async () => {
      assignmentsNavBtn!.click();
    });

    const addAsgnBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        "[data-sc5-add-assignment]",
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      addAsgnBtn.click();
    });

    const asgnSubjectSelect = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLSelectElement>(
        "#sc5-idb-asgn-subject",
      );
      expect(el).not.toBeNull();
      return el!;
    });
    const asgnTitleInput = document.body.querySelector<HTMLInputElement>(
      "#sc5-idb-asgn-title",
    )!;
    const asgnDueInput = document.body.querySelector<HTMLInputElement>(
      "#sc5-idb-asgn-dueDate",
    )!;
    await setControlValue(asgnSubjectSelect, subjectA.id);
    await setControlValue(asgnTitleInput, "Relatório de Óptica");
    await setControlValue(asgnDueInput, "2026-12-01");
    const createAsgnBtn = findButtonByText(document.body, "Criar atividade");
    await act(async () => {
      createAsgnBtn!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      expect(container.textContent).toContain("Relatório de Óptica");
      expect(container.textContent).toContain("revisão #3");
    });

    // 4. Back in Disciplinas: deleting Subject A is blocked (1 atividade); archiving preserves it
    await act(async () => {
      subjectsNavBtn.click();
    });
    const deleteABtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        `[data-sc5-delete-subject="${subjectA.id}"]`,
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    const commitsBeforeBlocked = driver.getStats().commits;
    await act(async () => {
      deleteABtn.click();
    });
    const blockedDialog = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLElement>('[role="alertdialog"]');
      expect(el).not.toBeNull();
      return el!;
    });
    expect(blockedDialog.textContent).toContain("Exclusão bloqueada");
    expect(blockedDialog.textContent).toContain("1 atividade(s)");
    expect(findButtonByText(blockedDialog, "Confirmar exclusão")).toBeNull();

    // Archive via secondary action in blocked dialog (rev #4)
    const archiveFromDialog = findButtonByText(
      blockedDialog,
      "Arquivar disciplina",
    );
    expect(archiveFromDialog).not.toBeNull();
    await act(async () => {
      archiveFromDialog!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
      expect(container.textContent).toContain("revisão #4");
    });
    expect(driver.getStats().commits).toBe(commitsBeforeBlocked + 1);

    // 5. In Atividades: archived Subject A is excluded from NEW assignment select,
    // but editing historical "Relatório de Óptica" allows reassigning it to active Subject B (rev #5)
    await act(async () => {
      assignmentsNavBtn!.click();
    });
    const addAsgnBtn2 = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        "[data-sc5-add-assignment]",
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      addAsgnBtn2.click();
    });
    const newSelect = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLSelectElement>(
        "#sc5-idb-asgn-subject",
      );
      expect(el).not.toBeNull();
      return el!;
    });
    const newOptionValues = Array.from(newSelect.options).map((o) => o.value);
    expect(newOptionValues).not.toContain(subjectA.id);
    expect(newOptionValues).toContain(subjectB.id);
    await act(async () => {
      findButtonByText(document.body, "Cancelar")!.click();
    });

    const editAsgnBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        "[data-sc5-edit-assignment]",
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      editAsgnBtn.click();
    });
    const editSelect = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLSelectElement>(
        "#sc5-idb-asgn-subject",
      );
      expect(el).not.toBeNull();
      return el!;
    });
    expect(editSelect.value).toBe(subjectA.id);
    await setControlValue(editSelect, subjectB.id);
    await act(async () => {
      findButtonByText(document.body, "Salvar alterações")!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      expect(container.textContent).toContain("revisão #5");
    });

    // 6. Return to Disciplinas -> rename Subject B to "Lógica Formal" (rev #6) -> filter Arquivadas -> safely delete Subject A (Cancel=0, Confirm=rev #7)
    await act(async () => {
      subjectsNavBtn.click();
    });
    const editBBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        `[data-sc5-edit-subject="${subjectB.id}"]`,
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      editBBtn.click();
    });
    const editBInput = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLInputElement>(
        "#sc5-idb-subj-name",
      );
      expect(el).not.toBeNull();
      return el!;
    });
    await setControlValue(editBInput, "Lógica Formal");
    await act(async () => {
      findButtonByText(document.body, "Salvar alterações")!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      expect(container.textContent).toContain("Lógica Formal");
      expect(container.textContent).toContain("revisão #6");
    });

    const archivedFilterBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-subject-filter="archived"]',
    );
    await act(async () => {
      archivedFilterBtn!.click();
    });
    const safeDeleteABtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        `[data-sc5-delete-subject="${subjectA.id}"]`,
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    const commitsBeforeDelete = driver.getStats().commits;
    await act(async () => {
      safeDeleteABtn.click();
    });
    const safeDialog = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLElement>('[role="alertdialog"]');
      expect(el).not.toBeNull();
      return el!;
    });
    // Cancel leaves commits unchanged
    await act(async () => {
      findButtonByText(safeDialog, "Cancelar")!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
    });
    expect(driver.getStats().commits).toBe(commitsBeforeDelete);

    // Confirm safe delete (rev #7)
    await act(async () => {
      safeDeleteABtn.click();
    });
    const confirmDeleteDialog = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLElement>('[role="alertdialog"]');
      expect(el).not.toBeNull();
      return el!;
    });
    await act(async () => {
      findButtonByText(confirmDeleteDialog, "Confirmar exclusão")!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
      expect(container.textContent).toContain("revisão #7");
      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement?.isConnected).toBe(true);
    });

    // 7. Full reload -> renamed Subject B and reassigned activity survive cleanly with 0 localStorage access
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    const reloadedController = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={allowedGuard}
          controllerOverride={reloadedController}
          todayOverride="2026-12-09"
        />,
      );
    });
    const reloadedAsgnNav = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-nav-section="assignments"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      reloadedAsgnNav.click();
    });
    await vi.waitFor(() => {
      expect(container.textContent).toContain("Relatório de Óptica");
      expect(container.textContent).toContain("Lógica Formal");
      expect(container.textContent).toContain("revisão #7");
    });
    expect(getSpy).not.toHaveBeenCalled();
    expect(setSpy).not.toHaveBeenCalled();
  });

  it("supports persistent Atividades complete/reopen, overdue/status/subject filters, delete confirmation, and reload survival", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const seeded = await controller.loadFictionalFixture(0);
    expect(seeded.ok).toBe(true);
    const allowedGuard = {
      allowed: true as const,
      originLabel: "http://127.0.0.1:3050",
    };

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={allowedGuard}
          controllerOverride={controller}
          todayOverride="2026-12-09"
        />,
      );
    });

    const assignmentsNavBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-nav-section="assignments"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      assignmentsNavBtn.click();
    });

    // Overdue filter shows "Lista 3 — Integrais Múltiplas" (due 2026-12-07 < 2026-12-09)
    const overdueFilterBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-assignment-filter="overdue"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      overdueFilterBtn.click();
    });
    await vi.waitFor(() => {
      const overdueRow = container.querySelector(
        '[data-sc5-assignment-id="00000000-0000-4000-8000-000000000201"]',
      );
      expect(overdueRow).not.toBeNull();
      expect(overdueRow?.getAttribute("data-sc5-assignment-overdue")).toBe(
        "true",
      );
    });

    // Complete -> rev #2 (no longer overdue)
    const toggleBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-toggle-assignment="00000000-0000-4000-8000-000000000201"]',
    )!;
    await act(async () => {
      toggleBtn.click();
    });
    await vi.waitFor(() => {
      expect(container.textContent).toContain("revisão #2");
      expect(
        container.querySelector(
          '[data-sc5-assignment-id="00000000-0000-4000-8000-000000000201"]',
        ),
      ).toBeNull();
    });

    // Switch to Concluídas -> Reopen -> rev #3 (restores overdue state)
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          '[data-sc5-assignment-filter="completed"]',
        )!
        .click();
    });
    const reopenBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-toggle-assignment="00000000-0000-4000-8000-000000000201"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      reopenBtn.click();
    });
    await vi.waitFor(() => {
      expect(container.textContent).toContain("revisão #3");
    });

    // Switch to All -> Delete with Cancel (0 commits) then Confirm (rev #4)
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>('[data-sc5-assignment-filter="all"]')!
        .click();
    });
    const deleteAsgnBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-delete-assignment="00000000-0000-4000-8000-000000000201"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    const commitsBeforeDelete = driver.getStats().commits;
    deleteAsgnBtn.focus();
    await act(async () => {
      deleteAsgnBtn.click();
    });
    const deleteDialog1 = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLElement>('[role="alertdialog"]');
      expect(el).not.toBeNull();
      return el!;
    });
    await act(async () => {
      findButtonByText(deleteDialog1, "Cancelar")!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
      expect(document.activeElement).toBe(deleteAsgnBtn);
    });
    expect(driver.getStats().commits).toBe(commitsBeforeDelete);

    await act(async () => {
      deleteAsgnBtn.click();
    });
    const deleteDialog2 = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLElement>('[role="alertdialog"]');
      expect(el).not.toBeNull();
      return el!;
    });
    await act(async () => {
      findButtonByText(deleteDialog2, "Confirmar exclusão")!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
      expect(container.textContent).toContain("revisão #4");
      expect(
        container.querySelector(
          '[data-sc5-assignment-id="00000000-0000-4000-8000-000000000201"]',
        ),
      ).toBeNull();
      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement?.isConnected).toBe(true);
    });
    expect(driver.getStats().commits).toBe(commitsBeforeDelete + 1);
  });

  it("rejects stale two-tab Disciplinas edits without optimistic success and preserves compact keyboard navigation and polite announcements", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const tabA = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const tabB = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const seeded = await tabA.loadFictionalFixture(0);
    expect(seeded.ok).toBe(true);

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={{
            allowed: true,
            originLabel: "http://127.0.0.1:3050",
          }}
          controllerOverride={tabA}
          todayOverride="2026-12-09"
        />,
      );
    });

    // Tab A opens Disciplinas and starts editing Cálculo II at rev #1
    const subjectsNavBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-nav-section="subjects"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      subjectsNavBtn.click();
    });

    const editCalcBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-edit-subject="00000000-0000-4000-8000-000000000101"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      editCalcBtn.click();
    });
    const nameInput = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLInputElement>(
        "#sc5-idb-subj-name",
      );
      expect(el).not.toBeNull();
      return el!;
    });
    await setControlValue(nameInput, "Cálculo II — Aba A");

    // Tab B commits rev #2 before Tab A submits
    const tabBRes = await tabB.commitUpdateSubject(
      1,
      "00000000-0000-4000-8000-000000000101",
      { name: "Cálculo II — Aba B" },
    );
    expect(tabBRes.ok).toBe(true);

    // Tab A submits -> rejected with stale-revision, NO optimistic success, refreshes to Tab B's rev #2
    await act(async () => {
      findButtonByText(document.body, "Salvar alterações")!.click();
    });
    await vi.waitFor(() => {
      const dialog = document.body.querySelector('[role="dialog"]');
      expect(dialog).not.toBeNull();
      expect(dialog?.querySelector('[role="alert"]')?.textContent).toContain(
        "revisão #2",
      );
      expect(container.textContent).toContain("Cálculo II — Aba B");
    });

    const snap = await tabB.readCommittedSnapshot();
    expect(snap.ok).toBe(true);
    if (!snap.ok || !snap.record) {
      throw new Error("Expected Tab B rev #2 to remain intact");
    }
    expect(snap.record.revision).toBe(2);
    expect(
      snap.record.academic.subjects.find(
        (s) => s.id === "00000000-0000-4000-8000-000000000101",
      )?.name,
    ).toBe("Cálculo II — Aba B");

    // Compact viewport keyboard navigation & polite announcements across all 4 sections
    await act(async () => {
      root.unmount();
    });
    mockMatchMedia(false);
    root = createRoot(container);
    const compactController = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={{
            allowed: true,
            originLabel: "http://127.0.0.1:3050",
          }}
          controllerOverride={compactController}
          todayOverride="2026-12-09"
        />,
      );
    });

    const compactSubjectsBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-compact-nav="subjects"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      compactSubjectsBtn.click();
    });
    await vi.waitFor(() => {
      expect(compactSubjectsBtn.getAttribute("aria-current")).toBe("page");
      expect(
        container.querySelector('[data-sc5-idb-section="subjects"]'),
      ).not.toBeNull();
      expect(container.querySelector('[role="status"]')?.textContent).toContain(
        "Disciplinas",
      );
    });

    const compactAssignmentsBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-idb-compact-nav="assignments"]',
    )!;
    await act(async () => {
      compactAssignmentsBtn.click();
    });
    await vi.waitFor(() => {
      expect(compactAssignmentsBtn.getAttribute("aria-current")).toBe("page");
      expect(
        container.querySelector('[data-sc5-idb-section="assignments"]'),
      ).not.toBeNull();
      expect(container.querySelector('[role="status"]')?.textContent).toContain(
        "Atividades",
      );
    });

    // Return to Planejar restores focus to #sc5-idb-main
    const backBtn = container.querySelector<HTMLButtonElement>(
      "[data-sc5-idb-back-to-plan]",
    )!;
    await act(async () => {
      backBtn.click();
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-idb-active-section="plan"]'),
      ).not.toBeNull();
      expect(document.activeElement).toBe(
        container.querySelector("#sc5-idb-main"),
      );
    });
  });

  it("exports edited Disciplinas, Atividades, and Planejar in full 5.0 backup, restores after clear + reload, and preserves schedule on legacy v1 import", async () => {
    const origCreateObjectURL = Object.getOwnPropertyDescriptor(
      URL,
      "createObjectURL",
    );
    const origRevokeObjectURL = Object.getOwnPropertyDescriptor(
      URL,
      "revokeObjectURL",
    );
    let capturedBlob: Blob | null = null;
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn((blob: Blob) => {
        capturedBlob = blob;
        return "blob:studycore-slice-11a-export";
      }),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    try {
      const driver = new InMemoryTransactionalIdbDriver();
      const controller = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );
      await controller.loadFictionalFixture(0);
      await controller.commitStudyBlockMove(
        1,
        "study-revisao-calculo-wed",
        16 * 60,
        17 * 60 + 30,
      );
      await controller.commitCreateSubject(
        2,
        { name: "Compiladores", color: "#8B5CF6", term: "2026.2" },
        { id: "subj-compiladores" },
      );
      await controller.commitCreateAssignment(
        3,
        {
          subjectId: "subj-compiladores",
          title: "Parser LL(1)",
          dueDate: "2026-12-16",
          priority: "high",
        },
        { id: "asgn-parser" },
      );

      const allowedGuard = {
        allowed: true as const,
        originLabel: "http://127.0.0.1:3050",
      };

      await act(async () => {
        root.render(
          <IdbSchedulerPreviewApp
            guardOverride={allowedGuard}
            controllerOverride={controller}
            todayOverride="2026-12-09"
          />,
        );
      });

      // Export full 5.0 backup from Configurações
      const settingsBtn = await vi.waitFor(() => {
        const btn = container.querySelector<HTMLButtonElement>(
          '[data-sc5-idb-nav-section="settings"]',
        );
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        settingsBtn.click();
      });

      const exportBtn = await vi.waitFor(() => {
        const btn = container.querySelector<HTMLButtonElement>(
          "[data-sc5-idb-export-trigger]",
        );
        expect(btn).not.toBeNull();
        expect(btn!.disabled).toBe(false);
        return btn!;
      });
      await act(async () => {
        exportBtn.click();
      });
      await vi.waitFor(() => {
        expect(container.textContent).toContain(
          "Backup completo 5.0 exportado da revisão #4",
        );
      });
      if (!capturedBlob) {
        throw new Error("Expected exported Blob for Slice 11A round trip");
      }
      const exportedJson = await readBlobText(capturedBlob);
      expect(exportedJson).toContain("Compiladores");
      expect(exportedJson).toContain("Parser LL(1)");

      // Clear with confirmation (rev #5)
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            '[data-sc5-idb-clear-trigger="backup-panel"]',
          )!
          .click();
      });
      const clearDialog = await vi.waitFor(() => {
        const el = document.body.querySelector<HTMLElement>(
          '[role="alertdialog"]',
        );
        expect(el).not.toBeNull();
        return el!;
      });
      await act(async () => {
        findButtonByText(clearDialog, "Confirmar limpeza")!.click();
      });
      await vi.waitFor(() => {
        expect(container.textContent).toContain("revisão #5");
      });

      // Import exported full 5.0 JSON -> confirm (rev #6)
      const fileInput = container.querySelector<HTMLInputElement>(
        "[data-sc5-idb-import-input]",
      )!;
      await dispatchJsonFileUpload(
        fileInput,
        "studycore-slice-11a-full.json",
        exportedJson,
      );
      const confirmImportBtn = await vi.waitFor(() => {
        const btn = findButtonByText(
          container,
          "Confirmar importação no IndexedDB",
        );
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        confirmImportBtn.click();
      });
      await vi.waitFor(() => {
        expect(container.textContent).toContain(
          "Backup completo 5.0 restaurado no IndexedDB (revisão #6)",
        );
      });

      // Reload -> verify Compiladores in Disciplinas, Parser LL(1) in Atividades, and 16:00–17:30 in Planejar
      await act(async () => {
        root.unmount();
      });
      root = createRoot(container);
      const reloadedCtrl = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );
      await act(async () => {
        root.render(
          <IdbSchedulerPreviewApp
            guardOverride={allowedGuard}
            controllerOverride={reloadedCtrl}
            todayOverride="2026-12-09"
          />,
        );
      });
      await vi.waitFor(() => {
        expect(container.textContent).toContain("16:00–17:30");
      });
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            '[data-sc5-idb-nav-section="subjects"]',
          )!
          .click();
      });
      await vi.waitFor(() => {
        expect(container.textContent).toContain("Compiladores");
      });
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            '[data-sc5-idb-nav-section="assignments"]',
          )!
          .click();
      });
      await vi.waitFor(() => {
        expect(container.textContent).toContain("Parser LL(1)");
      });

      // Legacy v1 import in Configurações preserves edited 16:00–17:30 schedule
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            '[data-sc5-idb-nav-section="settings"]',
          )!
          .click();
      });
      const reloadedFileInput = await vi.waitFor(() => {
        const el = container.querySelector<HTMLInputElement>(
          "[data-sc5-idb-import-input]",
        );
        expect(el).not.toBeNull();
        return el!;
      });
      const legacyV1 = buildSyntheticLegacyV1FixtureJson();
      await dispatchJsonFileUpload(
        reloadedFileInput,
        legacyV1.filename,
        legacyV1.json,
      );
      const confirmV1Btn = await vi.waitFor(() => {
        const btn = findButtonByText(
          container,
          "Confirmar importação no IndexedDB",
        );
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        confirmV1Btn.click();
      });
      await vi.waitFor(() => {
        expect(container.textContent).toContain(
          "Backup legado v1 importado no IndexedDB (revisão #7); a grade atual foi preservada.",
        );
      });
      const afterV1 = await reloadedCtrl.readCommittedSnapshot();
      expect(afterV1.ok).toBe(true);
      if (!afterV1.ok || !afterV1.record) {
        throw new Error("Expected snapshot after legacy v1 import");
      }
      const movedAfterV1 = afterV1.record.schedule.items.find(
        (item) => !item.allDay && item.id === "study-revisao-calculo-wed",
      );
      expect(
        movedAfterV1 && !movedAfterV1.allDay ? movedAfterV1.startMinutes : null,
      ).toBe(16 * 60);
    } finally {
      anchorClickSpy.mockRestore();
      if (origCreateObjectURL) {
        Object.defineProperty(URL, "createObjectURL", origCreateObjectURL);
      } else {
        Reflect.deleteProperty(URL, "createObjectURL");
      }
      if (origRevokeObjectURL) {
        Object.defineProperty(URL, "revokeObjectURL", origRevokeObjectURL);
      } else {
        Reflect.deleteProperty(URL, "revokeObjectURL");
      }
    }
  });

  it("blocks repeat retry and pre-submit focus refresh on stale Disciplinas drafts and saves only after explicit reopen", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const tabA = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const tabB = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const seeded = await tabA.loadFictionalFixture(0);
    expect(seeded.ok).toBe(true);

    const subjectId = "00000000-0000-4000-8000-000000000101";

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={{
            allowed: true,
            originLabel: "http://127.0.0.1:3050",
          }}
          controllerOverride={tabA}
          todayOverride="2026-12-09"
        />,
      );
    });

    const subjectsNavBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-nav-section="subjects"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      subjectsNavBtn.click();
    });

    // Open Subject edit at rev #1 and type draft
    const editBtn1 = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        `[data-sc5-edit-subject="${subjectId}"]`,
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      editBtn1.click();
    });
    const nameInput1 = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLInputElement>(
        "#sc5-idb-subj-name",
      );
      expect(el).not.toBeNull();
      return el!;
    });
    await setControlValue(nameInput1, "Cálculo II — Rascunho Obsoleto A");

    // Tab B commits rev #2 before Tab A clicks Save
    const tabBRev2 = await tabB.commitUpdateSubject(1, subjectId, {
      name: "Cálculo II — Revisão B2",
    });
    expect(tabBRev2.ok).toBe(true);
    const commitsAtRev2 = driver.getStats().commits;

    // 1. First Save on stale draft -> rejected, refreshes UI to rev #2, keeps modal open, focuses recovery button
    await act(async () => {
      findButtonByText(document.body, "Salvar alterações")!.click();
    });
    const recoverBtn1 = await vi.waitFor(() => {
      const alert = document.body.querySelector<HTMLElement>(
        '[data-sc5-stale-draft-alert="true"]',
      );
      const recover = document.body.querySelector<HTMLButtonElement>(
        "[data-sc5-stale-draft-recover]",
      );
      expect(alert).not.toBeNull();
      expect(alert?.textContent).toContain("revisão #1");
      expect(alert?.textContent).toContain("revisão #2");
      expect(recover).not.toBeNull();
      expect(container.textContent).toContain("Cálculo II — Revisão B2");
      expect(document.activeElement).toBe(recover);
      return recover!;
    });

    const snapAfterFirstReject = await tabB.readCommittedSnapshot();
    expect(snapAfterFirstReject.ok).toBe(true);
    if (!snapAfterFirstReject.ok || !snapAfterFirstReject.record) {
      throw new Error("Expected snapshot at rev #2 after first stale reject");
    }
    expect(snapAfterFirstReject.record.revision).toBe(2);
    expect(
      snapAfterFirstReject.record.academic.subjects.find(
        (s) => s.id === subjectId,
      )?.name,
    ).toBe("Cálculo II — Revisão B2");
    expect(driver.getStats().commits).toBe(commitsAtRev2);

    // 2. Repeat Save on the SAME stale draft after Tab A picked up rev #2 -> MUST NOT commit rev #3
    await act(async () => {
      findButtonByText(document.body, "Salvar alterações")!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).not.toBeNull();
      expect(document.activeElement).toBe(recoverBtn1);
    });

    const snapAfterRepeatRetry = await tabB.readCommittedSnapshot();
    expect(snapAfterRepeatRetry.ok).toBe(true);
    if (!snapAfterRepeatRetry.ok || !snapAfterRepeatRetry.record) {
      throw new Error("Expected snapshot at rev #2 after repeat retry");
    }
    expect(snapAfterRepeatRetry.record.revision).toBe(2);
    expect(
      snapAfterRepeatRetry.record.academic.subjects.find(
        (s) => s.id === subjectId,
      )?.name,
    ).toBe("Cálculo II — Revisão B2");
    expect(driver.getStats().commits).toBe(commitsAtRev2);

    // 3. Explicit recovery: close via "Fechar e revisar", focus returns, reopen at rev #2, save rev #3
    await act(async () => {
      recoverBtn1.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      expect(document.activeElement).toBe(editBtn1);
    });

    await act(async () => {
      editBtn1.click();
    });
    const nameInput2 = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLInputElement>(
        "#sc5-idb-subj-name",
      );
      expect(el).not.toBeNull();
      return el!;
    });
    expect(nameInput2.value).toBe("Cálculo II — Revisão B2");
    expect(
      document.body.querySelector('[data-sc5-stale-draft-alert="true"]'),
    ).toBeNull();
    await setControlValue(nameInput2, "Cálculo II — Revisado A+B3");
    await act(async () => {
      findButtonByText(document.body, "Salvar alterações")!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      expect(container.textContent).toContain("Cálculo II — Revisado A+B3");
      expect(container.textContent).toContain("revisão #3");
    });

    // 4. External focus refresh arriving BEFORE first Save: open edit at rev #3, Tab B commits rev #4, focus refreshes Tab A
    const editBtn3 = container.querySelector<HTMLButtonElement>(
      `[data-sc5-edit-subject="${subjectId}"]`,
    )!;
    await act(async () => {
      editBtn3.click();
    });
    const nameInput3 = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLInputElement>(
        "#sc5-idb-subj-name",
      );
      expect(el).not.toBeNull();
      return el!;
    });
    await setControlValue(nameInput3, "Cálculo II — Rascunho Pré-Focus");

    const tabBRev4 = await tabB.commitUpdateSubject(3, subjectId, {
      name: "Cálculo II — Revisão B4",
    });
    expect(tabBRev4.ok).toBe(true);
    const commitsAtRev4 = driver.getStats().commits;

    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });
    await vi.waitFor(() => {
      const alert = document.body.querySelector<HTMLElement>(
        '[data-sc5-stale-draft-alert="true"]',
      );
      expect(alert).not.toBeNull();
      expect(alert?.textContent).toContain("revisão #3");
      expect(alert?.textContent).toContain("revisão #4");
      expect(nameInput3.value).toBe("Cálculo II — Rascunho Pré-Focus");
    });

    // Clicking Save on the pre-refresh draft MUST NOT use rev #4 and MUST NOT write
    await act(async () => {
      findButtonByText(document.body, "Salvar alterações")!.click();
    });
    const recoverBtn4 = await vi.waitFor(() => {
      const btn = document.body.querySelector<HTMLButtonElement>(
        "[data-sc5-stale-draft-recover]",
      );
      expect(btn).not.toBeNull();
      expect(document.activeElement).toBe(btn);
      return btn!;
    });

    const snapAfterFocusBlock = await tabB.readCommittedSnapshot();
    expect(snapAfterFocusBlock.ok).toBe(true);
    if (!snapAfterFocusBlock.ok || !snapAfterFocusBlock.record) {
      throw new Error("Expected snapshot at rev #4 after focus-refresh reject");
    }
    expect(snapAfterFocusBlock.record.revision).toBe(4);
    expect(
      snapAfterFocusBlock.record.academic.subjects.find(
        (s) => s.id === subjectId,
      )?.name,
    ).toBe("Cálculo II — Revisão B4");
    expect(driver.getStats().commits).toBe(commitsAtRev4);

    // Close and reopen at rev #4 -> valid edit commits rev #5
    await act(async () => {
      recoverBtn4.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    });
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          `[data-sc5-edit-subject="${subjectId}"]`,
        )!
        .click();
    });
    const nameInput4 = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLInputElement>(
        "#sc5-idb-subj-name",
      );
      expect(el).not.toBeNull();
      return el!;
    });
    expect(nameInput4.value).toBe("Cálculo II — Revisão B4");
    await setControlValue(nameInput4, "Cálculo II — Final Rev 5");
    await act(async () => {
      findButtonByText(document.body, "Salvar alterações")!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      expect(container.textContent).toContain("revisão #5");
    });

    const finalSnap = await tabB.readCommittedSnapshot();
    expect(finalSnap.ok).toBe(true);
    if (!finalSnap.ok || !finalSnap.record) {
      throw new Error("Expected final rev #5 snapshot");
    }
    expect(finalSnap.record.revision).toBe(5);
    expect(
      finalSnap.record.academic.subjects.find((s) => s.id === subjectId)?.name,
    ).toBe("Cálculo II — Final Rev 5");
  });

  it("blocks repeat retry and pre-submit BroadcastChannel refresh on stale Atividades drafts and saves only after explicit reopen", async () => {
    const originalBroadcastChannel = Object.getOwnPropertyDescriptor(
      globalThis,
      "BroadcastChannel",
    );
    interface MockBroadcastPeer {
      readonly name: string;
      onmessage: ((event: MessageEvent<unknown>) => void) | null;
    }
    const activeChannels = new Set<MockBroadcastPeer>();

    class MockChannel implements MockBroadcastPeer {
      readonly name: string;
      onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
      constructor(name: string) {
        this.name = name;
        activeChannels.add(this);
      }
      postMessage(data: unknown): void {
        for (const peer of activeChannels) {
          if (peer !== this && peer.name === this.name && peer.onmessage) {
            peer.onmessage(new MessageEvent("message", { data }));
          }
        }
      }
      close(): void {
        activeChannels.delete(this);
      }
    }

    Object.defineProperty(globalThis, "BroadcastChannel", {
      configurable: true,
      writable: true,
      value: MockChannel,
    });

    try {
      const driver = new InMemoryTransactionalIdbDriver();
      const tabA = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );
      const tabB = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );
      const seeded = await tabA.loadFictionalFixture(0);
      expect(seeded.ok).toBe(true);

      const assignmentId = "00000000-0000-4000-8000-000000000201";

      await act(async () => {
        root.render(
          <IdbSchedulerPreviewApp
            guardOverride={{
              allowed: true,
              originLabel: "http://127.0.0.1:3050",
            }}
            controllerOverride={tabA}
            todayOverride="2026-12-09"
          />,
        );
      });

      const assignmentsNavBtn = await vi.waitFor(() => {
        const btn = container.querySelector<HTMLButtonElement>(
          '[data-sc5-idb-nav-section="assignments"]',
        );
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        assignmentsNavBtn.click();
      });

      // Open Assignment edit at rev #1 and edit draft title
      const editBtn1 = await vi.waitFor(() => {
        const btn = container.querySelector<HTMLButtonElement>(
          `[data-sc5-edit-assignment="${assignmentId}"]`,
        );
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        editBtn1.click();
      });
      const titleInput1 = await vi.waitFor(() => {
        const el = document.body.querySelector<HTMLInputElement>(
          "#sc5-idb-asgn-title",
        );
        expect(el).not.toBeNull();
        return el!;
      });
      await setControlValue(titleInput1, "Lista 3 — Rascunho Obsoleto A");

      // Tab B commits rev #2 before Tab A clicks Save
      const tabBRev2 = await tabB.commitUpdateAssignment(1, assignmentId, {
        title: "Lista 3 — Revisão B2",
      });
      expect(tabBRev2.ok).toBe(true);
      const commitsAtRev2 = driver.getStats().commits;

      // 1. First Save rejected, refreshes to rev #2, keeps modal open, focuses recovery button
      await act(async () => {
        findButtonByText(document.body, "Salvar alterações")!.click();
      });
      const recoverBtn1 = await vi.waitFor(() => {
        const alert = document.body.querySelector<HTMLElement>(
          '[data-sc5-stale-draft-alert="true"]',
        );
        const recover = document.body.querySelector<HTMLButtonElement>(
          "[data-sc5-stale-draft-recover]",
        );
        expect(alert).not.toBeNull();
        expect(alert?.textContent).toContain("revisão #1");
        expect(alert?.textContent).toContain("revisão #2");
        expect(recover).not.toBeNull();
        expect(container.textContent).toContain("Lista 3 — Revisão B2");
        expect(document.activeElement).toBe(recover);
        return recover!;
      });

      const snapAfterFirstReject = await tabB.readCommittedSnapshot();
      expect(snapAfterFirstReject.ok).toBe(true);
      if (!snapAfterFirstReject.ok || !snapAfterFirstReject.record) {
        throw new Error("Expected assignment rev #2 after first reject");
      }
      expect(snapAfterFirstReject.record.revision).toBe(2);
      expect(
        snapAfterFirstReject.record.academic.assignments.find(
          (a) => a.id === assignmentId,
        )?.title,
      ).toBe("Lista 3 — Revisão B2");
      expect(driver.getStats().commits).toBe(commitsAtRev2);

      // 2. Repeat Save on same stale draft -> MUST NOT commit rev #3
      await act(async () => {
        findButtonByText(document.body, "Salvar alterações")!.click();
      });
      await vi.waitFor(() => {
        expect(document.body.querySelector('[role="dialog"]')).not.toBeNull();
        expect(document.activeElement).toBe(recoverBtn1);
      });

      const snapAfterRepeat = await tabB.readCommittedSnapshot();
      expect(snapAfterRepeat.ok).toBe(true);
      if (!snapAfterRepeat.ok || !snapAfterRepeat.record) {
        throw new Error("Expected assignment rev #2 after repeat retry");
      }
      expect(snapAfterRepeat.record.revision).toBe(2);
      expect(
        snapAfterRepeat.record.academic.assignments.find(
          (a) => a.id === assignmentId,
        )?.title,
      ).toBe("Lista 3 — Revisão B2");
      expect(driver.getStats().commits).toBe(commitsAtRev2);

      // 3. Explicit close & reopen at rev #2 -> commits rev #3
      await act(async () => {
        recoverBtn1.click();
      });
      await vi.waitFor(() => {
        expect(document.body.querySelector('[role="dialog"]')).toBeNull();
        expect(document.activeElement).toBe(editBtn1);
      });
      await act(async () => {
        editBtn1.click();
      });
      const titleInput2 = await vi.waitFor(() => {
        const el = document.body.querySelector<HTMLInputElement>(
          "#sc5-idb-asgn-title",
        );
        expect(el).not.toBeNull();
        return el!;
      });
      expect(titleInput2.value).toBe("Lista 3 — Revisão B2");
      await setControlValue(titleInput2, "Lista 3 — Revisado A+B3");
      await act(async () => {
        findButtonByText(document.body, "Salvar alterações")!.click();
      });
      await vi.waitFor(() => {
        expect(document.body.querySelector('[role="dialog"]')).toBeNull();
        expect(container.textContent).toContain("Lista 3 — Revisado A+B3");
        expect(container.textContent).toContain("revisão #3");
      });

      // 4. BroadcastChannel refresh arriving BEFORE first Save: open edit at rev #3, Tab B commits rev #4 + broadcasts
      const editBtn3 = container.querySelector<HTMLButtonElement>(
        `[data-sc5-edit-assignment="${assignmentId}"]`,
      )!;
      await act(async () => {
        editBtn3.click();
      });
      const titleInput3 = await vi.waitFor(() => {
        const el = document.body.querySelector<HTMLInputElement>(
          "#sc5-idb-asgn-title",
        );
        expect(el).not.toBeNull();
        return el!;
      });
      await setControlValue(titleInput3, "Lista 3 — Rascunho Pré-Broadcast");

      const tabBRev4 = await tabB.commitUpdateAssignment(3, assignmentId, {
        title: "Lista 3 — Revisão B4",
      });
      expect(tabBRev4.ok).toBe(true);
      const commitsAtRev4 = driver.getStats().commits;

      const peerChannel = new MockChannel(IDB_PREVIEW_HINT_CHANNEL);
      await act(async () => {
        peerChannel.postMessage({
          type: "revision-committed",
          revision: 4,
          senderId: "tab-b-external",
        });
      });
      peerChannel.close();

      await vi.waitFor(() => {
        const alert = document.body.querySelector<HTMLElement>(
          '[data-sc5-stale-draft-alert="true"]',
        );
        expect(alert).not.toBeNull();
        expect(alert?.textContent).toContain("revisão #3");
        expect(alert?.textContent).toContain("revisão #4");
        expect(titleInput3.value).toBe("Lista 3 — Rascunho Pré-Broadcast");
      });

      // First Save after BroadcastChannel refresh -> MUST NOT write
      await act(async () => {
        findButtonByText(document.body, "Salvar alterações")!.click();
      });
      const recoverBtn4 = await vi.waitFor(() => {
        const btn = document.body.querySelector<HTMLButtonElement>(
          "[data-sc5-stale-draft-recover]",
        );
        expect(btn).not.toBeNull();
        expect(document.activeElement).toBe(btn);
        return btn!;
      });

      const snapAfterBroadcastBlock = await tabB.readCommittedSnapshot();
      expect(snapAfterBroadcastBlock.ok).toBe(true);
      if (!snapAfterBroadcastBlock.ok || !snapAfterBroadcastBlock.record) {
        throw new Error("Expected assignment rev #4 after broadcast block");
      }
      expect(snapAfterBroadcastBlock.record.revision).toBe(4);
      expect(
        snapAfterBroadcastBlock.record.academic.assignments.find(
          (a) => a.id === assignmentId,
        )?.title,
      ).toBe("Lista 3 — Revisão B4");
      expect(driver.getStats().commits).toBe(commitsAtRev4);

      // Reopen against rev #4 -> valid edit commits rev #5
      await act(async () => {
        recoverBtn4.click();
      });
      await vi.waitFor(() => {
        expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      });
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            `[data-sc5-edit-assignment="${assignmentId}"]`,
          )!
          .click();
      });
      const titleInput4 = await vi.waitFor(() => {
        const el = document.body.querySelector<HTMLInputElement>(
          "#sc5-idb-asgn-title",
        );
        expect(el).not.toBeNull();
        return el!;
      });
      expect(titleInput4.value).toBe("Lista 3 — Revisão B4");
      await setControlValue(titleInput4, "Lista 3 — Final Rev 5");
      await act(async () => {
        findButtonByText(document.body, "Salvar alterações")!.click();
      });
      await vi.waitFor(() => {
        expect(document.body.querySelector('[role="dialog"]')).toBeNull();
        expect(container.textContent).toContain("revisão #5");
      });

      const finalSnap = await tabB.readCommittedSnapshot();
      expect(finalSnap.ok).toBe(true);
      if (!finalSnap.ok || !finalSnap.record) {
        throw new Error("Expected final rev #5 snapshot");
      }
      expect(finalSnap.record.revision).toBe(5);
      expect(
        finalSnap.record.academic.assignments.find((a) => a.id === assignmentId)
          ?.title,
      ).toBe("Lista 3 — Final Rev 5");
    } finally {
      if (originalBroadcastChannel) {
        Object.defineProperty(
          globalThis,
          "BroadcastChannel",
          originalBroadcastChannel,
        );
      } else {
        Reflect.deleteProperty(globalThis, "BroadcastChannel");
      }
    }
  });

  it("rejects stale anchored Subject archive/delete and Assignment delete confirmations after external refresh without modifying IndexedDB", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const tabA = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const tabB = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    await tabA.loadFictionalFixture(0);
    // Create an unlinked subject at rev #2 so we can test safe delete confirmation too
    const createdEmpty = await tabA.commitCreateSubject(
      1,
      { name: "Disciplina Isolada QA", color: "#0EA5E9", term: "2026.2" },
      { id: "subj-empty-qa" },
    );
    expect(createdEmpty.ok).toBe(true);

    const linkedSubjectId = "00000000-0000-4000-8000-000000000101";
    const assignmentId = "00000000-0000-4000-8000-000000000201";

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={{
            allowed: true,
            originLabel: "http://127.0.0.1:3050",
          }}
          controllerOverride={tabA}
          todayOverride="2026-12-09"
        />,
      );
    });

    const subjectsNavBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-nav-section="subjects"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      subjectsNavBtn.click();
    });

    // 1. Anchored secondary Archive in Subject blocked-delete dialog (opened at rev #2)
    const deleteLinkedBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        `[data-sc5-delete-subject="${linkedSubjectId}"]`,
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      deleteLinkedBtn.click();
    });
    const blockedDialog = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLElement>('[role="alertdialog"]');
      expect(el).not.toBeNull();
      return el!;
    });

    // Tab B updates linkedSubject at rev #3 and focus refreshes Tab A while dialog is open
    const rev3 = await tabB.commitUpdateSubject(2, linkedSubjectId, {
      name: "Cálculo II — Atualizada Rev 3",
    });
    expect(rev3.ok).toBe(true);
    const commitsAtRev3 = driver.getStats().commits;

    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });
    await vi.waitFor(() => {
      expect(blockedDialog.textContent).toContain("revisão #2");
      expect(blockedDialog.textContent).toContain("revisão #3");
    });

    await act(async () => {
      findButtonByText(blockedDialog, "Arquivar disciplina")!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
      expect(
        container.querySelector('[data-sc5-idb-clear-feedback="warning"]'),
      ).not.toBeNull();
      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement?.isConnected).toBe(true);
    });
    expect(driver.getStats().commits).toBe(commitsAtRev3);
    const snap3 = await tabB.readCommittedSnapshot();
    expect(snap3.ok).toBe(true);
    if (!snap3.ok || !snap3.record) throw new Error("Expected rev #3 snapshot");
    expect(snap3.record.revision).toBe(3);
    expect(
      snap3.record.academic.subjects.find((s) => s.id === linkedSubjectId)
        ?.status,
    ).toBe("active");

    // 2. Anchored safe Subject delete dialog (opened at rev #3)
    const deleteEmptyBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-delete-subject="subj-empty-qa"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      deleteEmptyBtn.click();
    });
    const safeSubjDialog = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLElement>('[role="alertdialog"]');
      expect(el).not.toBeNull();
      return el!;
    });

    const rev4 = await tabB.commitUpdateSubject(3, "subj-empty-qa", {
      name: "Disciplina Isolada QA — Rev 4",
    });
    expect(rev4.ok).toBe(true);
    const commitsAtRev4 = driver.getStats().commits;

    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });
    await vi.waitFor(() => {
      expect(safeSubjDialog.textContent).toContain("revisão #3");
      expect(safeSubjDialog.textContent).toContain("revisão #4");
    });

    await act(async () => {
      findButtonByText(safeSubjDialog, "Confirmar exclusão")!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
      expect(container.textContent).toContain("Disciplina Isolada QA — Rev 4");
      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement?.isConnected).toBe(true);
    });
    expect(driver.getStats().commits).toBe(commitsAtRev4);
    const snap4 = await tabB.readCommittedSnapshot();
    expect(snap4.ok).toBe(true);
    if (!snap4.ok || !snap4.record) throw new Error("Expected rev #4 snapshot");
    expect(snap4.record.revision).toBe(4);
    expect(
      snap4.record.academic.subjects.find((s) => s.id === "subj-empty-qa")
        ?.name,
    ).toBe("Disciplina Isolada QA — Rev 4");

    // 3. Anchored Assignment delete confirmation dialog (opened at rev #4)
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          '[data-sc5-idb-nav-section="assignments"]',
        )!
        .click();
    });
    const deleteAsgnBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        `[data-sc5-delete-assignment="${assignmentId}"]`,
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      deleteAsgnBtn.click();
    });
    const deleteAsgnDialog = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLElement>('[role="alertdialog"]');
      expect(el).not.toBeNull();
      return el!;
    });

    const rev5 = await tabB.commitUpdateAssignment(4, assignmentId, {
      title: "Lista 3 — Atualizada Rev 5",
    });
    expect(rev5.ok).toBe(true);
    const commitsAtRev5 = driver.getStats().commits;

    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });
    await vi.waitFor(() => {
      expect(deleteAsgnDialog.textContent).toContain("revisão #4");
      expect(deleteAsgnDialog.textContent).toContain("revisão #5");
    });

    await act(async () => {
      findButtonByText(deleteAsgnDialog, "Confirmar exclusão")!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
      expect(container.textContent).toContain("Lista 3 — Atualizada Rev 5");
      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement?.isConnected).toBe(true);
    });
    expect(driver.getStats().commits).toBe(commitsAtRev5);
    const snap5 = await tabB.readCommittedSnapshot();
    expect(snap5.ok).toBe(true);
    if (!snap5.ok || !snap5.record) throw new Error("Expected rev #5 snapshot");
    expect(snap5.record.revision).toBe(5);
    expect(
      snap5.record.academic.assignments.find((a) => a.id === assignmentId)
        ?.title,
    ).toBe("Lista 3 — Atualizada Rev 5");
  });

  it("reverts only the Wednesday study block move via desktop sidebar Restaurar conflito inicial after subject and activity edits without reloading fixtures or double-committing", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );

    // Seed demo week (rev #1), edit Cálculo II (rev #2) and Lista 3 (rev #3), move Weds block to 16:00–17:30 (rev #4)
    const seeded = await controller.loadFictionalFixture(0);
    expect(seeded.ok).toBe(true);
    const subjectId = "00000000-0000-4000-8000-000000000101";
    const assignmentId = "00000000-0000-4000-8000-000000000201";
    const movedBlockId = "study-revisao-calculo-wed";

    const editedSubject = await controller.commitUpdateSubject(1, subjectId, {
      name: "Cálculo II — Editada QA Desktop",
      teacher: "Prof. Renato Moura",
    });
    expect(editedSubject.ok).toBe(true);

    const editedAssignment = await controller.commitUpdateAssignment(
      2,
      assignmentId,
      {
        title: "Lista 3 — Integrais Revisada QA",
        priority: "high",
      },
    );
    expect(editedAssignment.ok).toBe(true);

    const moved = await controller.commitStudyBlockMove(
      3,
      movedBlockId,
      16 * 60,
      17 * 60 + 30,
    );
    expect(moved.ok).toBe(true);

    const beforeSnap = await controller.readCommittedSnapshot();
    expect(beforeSnap.ok).toBe(true);
    if (!beforeSnap.ok || !beforeSnap.record) {
      throw new Error("Expected snapshot at rev #4 before conflict restore");
    }
    const academicJsonBefore = JSON.stringify(beforeSnap.record.academic);
    const unrelatedScheduleBefore = JSON.stringify(
      beforeSnap.record.schedule.items.filter((i) => i.id !== movedBlockId),
    );
    const commitsBefore = driver.getStats().commits;
    const revBefore = beforeSnap.record.revision;
    expect(revBefore).toBe(4);

    const loadSpy = vi.spyOn(controller, "loadFictionalFixture");
    const clearSpy = vi.spyOn(controller, "clearWorkspace");
    const undoSpy = vi.spyOn(controller, "commitUndoLastMove");

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={{
            allowed: true,
            originLabel: "http://127.0.0.1:3050",
          }}
          controllerOverride={controller}
          todayOverride="2026-12-09"
        />,
      );
    });

    const sidebarResetBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-reset-conflict="sidebar"]',
      );
      expect(btn).not.toBeNull();
      expect(btn?.textContent).toContain("Restaurar conflito inicial");
      return btn!;
    });

    // Simulate rapid double-click on "Restaurar conflito inicial": must produce strictly 1 undo call & 1 commit
    await act(async () => {
      sidebarResetBtn.click();
      sidebarResetBtn.click();
    });

    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-idb-reset-conflict="sidebar"]'),
      ).toBeNull();
      expect(container.textContent).toContain("revisão #5");
      expect(container.querySelector('[role="status"]')?.textContent).toContain(
        "13:30–15:00",
      );
      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement?.isConnected).toBe(true);
    });

    expect(loadSpy).not.toHaveBeenCalled();
    expect(clearSpy).not.toHaveBeenCalled();
    expect(undoSpy).toHaveBeenCalledTimes(1);
    expect(driver.getStats().commits).toBe(commitsBefore + 1);

    const afterSnap = await controller.readCommittedSnapshot();
    expect(afterSnap.ok).toBe(true);
    if (!afterSnap.ok || !afterSnap.record) {
      throw new Error("Expected snapshot at rev #5 after conflict restore");
    }
    expect(afterSnap.record.revision).toBe(revBefore + 1);
    expect(afterSnap.record.lastMove).toBeNull();
    expect(afterSnap.record.dataOrigin).toBe("fictional-fixture");

    // Academic envelope preserved byte-for-byte (both edits intact)
    expect(JSON.stringify(afterSnap.record.academic)).toBe(academicJsonBefore);
    expect(
      afterSnap.record.academic.subjects.find((s) => s.id === subjectId)?.name,
    ).toBe("Cálculo II — Editada QA Desktop");
    expect(
      afterSnap.record.academic.assignments.find((a) => a.id === assignmentId)
        ?.title,
    ).toBe("Lista 3 — Integrais Revisada QA");

    // Wednesday block restored to exact original 13:30–15:00 slot (810..900) and all unrelated schedule items unchanged
    const restoredBlock = afterSnap.record.schedule.items.find(
      (i) => i.id === movedBlockId,
    );
    expect(restoredBlock && !restoredBlock.allDay).toBe(true);
    if (!restoredBlock || restoredBlock.allDay) {
      throw new Error("Expected timed Wednesday study block");
    }
    expect(restoredBlock.startMinutes).toBe(13 * 60 + 30);
    expect(restoredBlock.endMinutes).toBe(15 * 60);
    expect(restoredBlock.subjectLabel).toBe("Cálculo II — Editada QA Desktop");
    expect(
      JSON.stringify(
        afterSnap.record.schedule.items.filter((i) => i.id !== movedBlockId),
      ),
    ).toBe(unrelatedScheduleBefore);
  });

  it("reverts only the schedule move via compact Configurações Restaurar conflito inicial, restores focus, and rejects stale/no-undo attempts", async () => {
    mockMatchMedia(false);

    const driver = new InMemoryTransactionalIdbDriver();
    const tabA = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const tabB = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );

    const subjectId = "00000000-0000-4000-8000-000000000101";
    const assignmentId = "00000000-0000-4000-8000-000000000201";
    const movedBlockId = "study-revisao-calculo-wed";

    await tabA.loadFictionalFixture(0);
    await tabA.commitUpdateSubject(1, subjectId, {
      name: "Cálculo II — Editada QA Compacto",
    });
    await tabA.commitUpdateAssignment(2, assignmentId, {
      title: "Lista 3 — Editada QA Compacto",
    });
    await tabA.commitStudyBlockMove(3, movedBlockId, 16 * 60, 17 * 60 + 30);

    const beforeSnap = await tabA.readCommittedSnapshot();
    expect(beforeSnap.ok).toBe(true);
    if (!beforeSnap.ok || !beforeSnap.record) {
      throw new Error("Expected rev #4 snapshot in compact test");
    }
    const academicJsonBefore = JSON.stringify(beforeSnap.record.academic);
    const unrelatedScheduleBefore = JSON.stringify(
      beforeSnap.record.schedule.items.filter((i) => i.id !== movedBlockId),
    );
    const commitsBefore = driver.getStats().commits;

    const loadSpy = vi.spyOn(tabA, "loadFictionalFixture");
    const clearSpy = vi.spyOn(tabA, "clearWorkspace");

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={{
            allowed: true,
            originLabel: "http://127.0.0.1:3050",
          }}
          controllerOverride={tabA}
          todayOverride="2026-12-09"
        />,
      );
    });

    // Navigate via compact nav to Configurações
    const compactSettingsBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-compact-nav="settings"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      compactSettingsBtn.click();
    });

    const settingsResetBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-reset-conflict="settings"]',
      );
      expect(btn).not.toBeNull();
      expect(btn?.textContent).toContain("Restaurar conflito inicial");
      return btn!;
    });

    await act(async () => {
      settingsResetBtn.click();
    });

    // Wait for undo commit (rev #5), button unmount, and deterministic focus return to sibling load-demo button
    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-idb-reset-conflict="settings"]'),
      ).toBeNull();
      expect(container.textContent).toContain("revisão #5");
      const settingsLoadBtn = container.querySelector<HTMLButtonElement>(
        "[data-sc5-idb-settings-load-fixture]",
      );
      expect(settingsLoadBtn).not.toBeNull();
      expect(document.activeElement).toBe(settingsLoadBtn);
    });

    expect(loadSpy).not.toHaveBeenCalled();
    expect(clearSpy).not.toHaveBeenCalled();
    expect(driver.getStats().commits).toBe(commitsBefore + 1);

    const afterSnap = await tabA.readCommittedSnapshot();
    expect(afterSnap.ok).toBe(true);
    if (!afterSnap.ok || !afterSnap.record) {
      throw new Error("Expected rev #5 snapshot after compact conflict restore");
    }
    expect(afterSnap.record.revision).toBe(5);
    expect(afterSnap.record.lastMove).toBeNull();
    expect(JSON.stringify(afterSnap.record.academic)).toBe(academicJsonBefore);
    const restoredBlock = afterSnap.record.schedule.items.find(
      (i) => i.id === movedBlockId,
    );
    expect(restoredBlock && !restoredBlock.allDay).toBe(true);
    if (!restoredBlock || restoredBlock.allDay) {
      throw new Error("Expected timed Wednesday block in compact test");
    }
    expect(restoredBlock.startMinutes).toBe(13 * 60 + 30);
    expect(restoredBlock.endMinutes).toBe(15 * 60);
    expect(
      JSON.stringify(
        afterSnap.record.schedule.items.filter((i) => i.id !== movedBlockId),
      ),
    ).toBe(unrelatedScheduleBefore);

    // No eligible move at rev #5 -> direct undo fails with no-undo-available and 0 writes
    const noUndoRes = await tabA.commitUndoLastMove(5);
    expect(noUndoRes.ok).toBe(false);
    if (noUndoRes.ok) {
      throw new Error("Expected no-undo-available after move already reverted");
    }
    expect(noUndoRes.reason).toBe("no-undo-available");
    expect(driver.getStats().commits).toBe(commitsBefore + 1);

    // Stale conflict restore: move again at rev #6, refresh Tab A, then Tab B edits rev #7 before Tab A clicks Restore
    const movedAgain = await tabB.commitStudyBlockMove(
      5,
      movedBlockId,
      16 * 60,
      17 * 60 + 30,
    );
    expect(movedAgain.ok).toBe(true);

    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });
    const staleResetBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-reset-conflict="settings"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });

    // Tab B commits rev #7 before Tab A clicks "Restaurar conflito inicial"
    const tabBRev7 = await tabB.commitUpdateSubject(6, subjectId, {
      name: "Cálculo II — Revisão B7",
    });
    expect(tabBRev7.ok).toBe(true);
    const commitsAtRev7 = driver.getStats().commits;

    await act(async () => {
      staleResetBtn.click();
    });

    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-idb-clear-feedback="warning"]'),
      ).not.toBeNull();
      expect(
        container.querySelector('[data-sc5-idb-reset-conflict="settings"]'),
      ).toBeNull();
      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement?.isConnected).toBe(true);
    });
    expect(loadSpy).not.toHaveBeenCalled();
    expect(driver.getStats().commits).toBe(commitsAtRev7);

    const staleAfterSnap = await tabB.readCommittedSnapshot();
    expect(staleAfterSnap.ok).toBe(true);
    if (!staleAfterSnap.ok || !staleAfterSnap.record) {
      throw new Error("Expected rev #7 intact after stale conflict restore");
    }
    expect(staleAfterSnap.record.revision).toBe(7);
    expect(
      staleAfterSnap.record.academic.subjects.find((s) => s.id === subjectId)
        ?.name,
    ).toBe("Cálculo II — Revisão B7");
    const blockAtRev7 = staleAfterSnap.record.schedule.items.find(
      (i) => i.id === movedBlockId,
    );
    expect(blockAtRev7 && !blockAtRev7.allDay ? blockAtRev7.startMinutes : null).toBe(
      16 * 60,
    );
  });

  it("persists Avaliações CRUD distinguishing 0,00 from absent grade, enforces invalid/cancel/Escape no-op, focus, archived-subject rules, derived reminders, and reload with zero localStorage access", async () => {
    const getSpy = vi.spyOn(Storage.prototype, "getItem");
    const setSpy = vi.spyOn(Storage.prototype, "setItem");
    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const seeded = await controller.loadFictionalFixture(0);
    expect(seeded.ok).toBe(true);
    const allowedGuard = {
      allowed: true as const,
      originLabel: "http://127.0.0.1:3050",
    };

    const calcId = "00000000-0000-4000-8000-000000000101";
    const archivedAlgId = "00000000-0000-4000-8000-000000000105";
    const zeroFixtureId = "00000000-0000-4000-8000-000000000304";
    const nullFixtureId = "00000000-0000-4000-8000-000000000302";
    const archivedAsmtId = "00000000-0000-4000-8000-000000000306";

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={allowedGuard}
          controllerOverride={controller}
          todayOverride="2026-12-09"
        />,
      );
    });

    // Open Avaliações via desktop sidebar
    const assessmentsNavBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-nav-section="assessments"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      assessmentsNavBtn.click();
    });

    // Verify fixture 0,00 vs absent grade and in-app 7-day reminder ("Avaliação Contínua" on 2026-12-15 = Em 6 dias)
    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-idb-section="assessments"]'),
      ).not.toBeNull();
      expect(
        container
          .querySelector(`[data-sc5-assessment-id="${zeroFixtureId}"]`)
          ?.getAttribute("data-sc5-assessment-graded"),
      ).toBe("true");
      expect(
        container.querySelector(
          `[data-sc5-assessment-grade-badge="${zeroFixtureId}"]`,
        )?.textContent,
      ).toContain("0,00");
      expect(
        container
          .querySelector(`[data-sc5-assessment-id="${nullFixtureId}"]`)
          ?.getAttribute("data-sc5-assessment-graded"),
      ).toBe("false");
      expect(
        container.querySelector(
          `[data-sc5-assessment-grade-badge="${nullFixtureId}"]`,
        )?.textContent,
      ).toContain("Sem nota (—)");
      expect(
        container.querySelector(
          '[data-sc5-reminder-id="00000000-0000-4000-8000-000000000305"]',
        )?.textContent,
      ).toContain("Em 6 dias");
    });

    const addBtn = container.querySelector<HTMLButtonElement>(
      "[data-sc5-add-assessment]",
    )!;
    const commitsAfterSeed = driver.getStats().commits;

    // 1. Open Create modal: archived subject excluded; invalid inputs (grade=11, weight=0) write 0 commits; Cancel & Escape write 0 commits & restore focus
    addBtn.focus();
    await act(async () => {
      addBtn.click();
    });
    const subjectSelect1 = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLSelectElement>(
        "#sc5-idb-asmt-subject",
      );
      expect(el).not.toBeNull();
      return el!;
    });
    const createOptionValues = Array.from(subjectSelect1.options).map(
      (o) => o.value,
    );
    expect(createOptionValues).not.toContain(archivedAlgId);
    expect(createOptionValues).toContain(calcId);

    const gradeInput1 = document.body.querySelector<HTMLInputElement>(
      "#sc5-idb-asmt-grade",
    )!;
    const weightInput1 = document.body.querySelector<HTMLInputElement>(
      "#sc5-idb-asmt-weight",
    )!;
    await setControlValue(gradeInput1, "11");
    await setControlValue(weightInput1, "0");
    await act(async () => {
      findButtonByText(document.body, "Criar avaliação")!.click();
    });
    await vi.waitFor(() => {
      expect(
        document.body.querySelector("#sc5-idb-asmt-grade-error"),
      ).not.toBeNull();
      expect(
        document.body.querySelector("#sc5-idb-asmt-weight-error"),
      ).not.toBeNull();
    });
    expect(driver.getStats().commits).toBe(commitsAfterSeed);

    await act(async () => {
      findButtonByText(document.body, "Cancelar")!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      expect(document.activeElement).toBe(addBtn);
    });
    expect(driver.getStats().commits).toBe(commitsAfterSeed);

    // Reopen and close with Escape -> 0 commits & focus returns
    await act(async () => {
      addBtn.click();
    });
    const dialogEsc = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLElement>('[role="dialog"]');
      expect(el).not.toBeNull();
      return el!;
    });
    await act(async () => {
      dialogEsc.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      expect(document.activeElement).toBe(addBtn);
    });
    expect(driver.getStats().commits).toBe(commitsAfterSeed);

    // 2. Create assessment with explicit grade 0,00 and weight 1,5 on 2026-12-12 (rev #2) -> enters reminders (Em 3 dias)
    await act(async () => {
      addBtn.click();
    });
    await vi.waitFor(() => {
      expect(
        document.body.querySelector("#sc5-idb-asmt-title"),
      ).not.toBeNull();
    });
    await setControlValue(
      document.body.querySelector<HTMLSelectElement>("#sc5-idb-asmt-subject")!,
      calcId,
    );
    await setControlValue(
      document.body.querySelector<HTMLInputElement>("#sc5-idb-asmt-title")!,
      "Prova Zero QA",
    );
    await setControlValue(
      document.body.querySelector<HTMLInputElement>("#sc5-idb-asmt-date")!,
      "2026-12-12",
    );
    await setControlValue(
      document.body.querySelector<HTMLInputElement>("#sc5-idb-asmt-grade")!,
      "0",
    );
    await setControlValue(
      document.body.querySelector<HTMLInputElement>("#sc5-idb-asmt-weight")!,
      "1,5",
    );
    await act(async () => {
      findButtonByText(document.body, "Criar avaliação")!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      expect(container.textContent).toContain("Prova Zero QA");
      expect(container.textContent).toContain("revisão #2");
      expect(
        container.querySelector("[data-sc5-assessment-reminders]")?.textContent,
      ).toContain("Em 3 dias");
    });

    // 3. Create assessment with empty grade (null) and weight 2 (rev #3)
    await act(async () => {
      addBtn.click();
    });
    await vi.waitFor(() => {
      expect(
        document.body.querySelector("#sc5-idb-asmt-title"),
      ).not.toBeNull();
    });
    await setControlValue(
      document.body.querySelector<HTMLSelectElement>("#sc5-idb-asmt-subject")!,
      calcId,
    );
    await setControlValue(
      document.body.querySelector<HTMLInputElement>("#sc5-idb-asmt-title")!,
      "Seminário Pendente QA",
    );
    await setControlValue(
      document.body.querySelector<HTMLInputElement>("#sc5-idb-asmt-date")!,
      "2026-12-20",
    );
    await setControlValue(
      document.body.querySelector<HTMLInputElement>("#sc5-idb-asmt-grade")!,
      "",
    );
    await setControlValue(
      document.body.querySelector<HTMLInputElement>("#sc5-idb-asmt-weight")!,
      "2",
    );
    await act(async () => {
      findButtonByText(document.body, "Criar avaliação")!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      expect(container.textContent).toContain("Seminário Pendente QA");
      expect(container.textContent).toContain("revisão #3");
    });

    const snapAfterCreate = await controller.readCommittedSnapshot();
    expect(snapAfterCreate.ok).toBe(true);
    if (!snapAfterCreate.ok || !snapAfterCreate.record) {
      throw new Error("Expected snapshot at rev #3");
    }
    const createdZeroRec = snapAfterCreate.record.academic.assessments.find(
      (a) => a.title === "Prova Zero QA",
    );
    const createdNullRec = snapAfterCreate.record.academic.assessments.find(
      (a) => a.title === "Seminário Pendente QA",
    );
    if (!createdZeroRec || !createdNullRec) {
      throw new Error("Expected both created assessments");
    }
    expect(createdZeroRec.grade).toBe(0);
    expect(createdZeroRec.weight).toBe(1.5);
    expect(createdNullRec.grade).toBeNull();
    expect(createdNullRec.weight).toBe(2);

    // 4. Historical edit on archived subject assessment preserves archived subject (rev #4)
    const editArchivedBtn = container.querySelector<HTMLButtonElement>(
      `[data-sc5-edit-assessment="${archivedAsmtId}"]`,
    )!;
    await act(async () => {
      editArchivedBtn.click();
    });
    const editArchSelect = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLSelectElement>(
        "#sc5-idb-asmt-subject",
      );
      expect(el).not.toBeNull();
      return el!;
    });
    expect(editArchSelect.value).toBe(archivedAlgId);
    await setControlValue(
      document.body.querySelector<HTMLInputElement>("#sc5-idb-asmt-title")!,
      "Prova Final — Revisada",
    );
    await act(async () => {
      findButtonByText(document.body, "Salvar alterações")!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      expect(container.textContent).toContain("Prova Final — Revisada");
      expect(container.textContent).toContain("revisão #4");
    });

    // 5. Delete "Seminário Pendente QA": Cancel (0 commits + exact focus) then Confirm (rev #5 + live focus)
    const delBtn = container.querySelector<HTMLButtonElement>(
      `[data-sc5-delete-assessment="${createdNullRec.id}"]`,
    )!;
    const commitsBeforeDel = driver.getStats().commits;
    delBtn.focus();
    await act(async () => {
      delBtn.click();
    });
    const delDialog1 = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLElement>('[role="alertdialog"]');
      expect(el).not.toBeNull();
      return el!;
    });
    await act(async () => {
      findButtonByText(delDialog1, "Cancelar")!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
      expect(document.activeElement).toBe(delBtn);
    });
    expect(driver.getStats().commits).toBe(commitsBeforeDel);

    await act(async () => {
      delBtn.click();
    });
    const delDialog2 = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLElement>('[role="alertdialog"]');
      expect(el).not.toBeNull();
      return el!;
    });
    await act(async () => {
      findButtonByText(delDialog2, "Confirmar exclusão")!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
      expect(container.textContent).toContain("revisão #5");
      expect(
        container.querySelector(
          `[data-sc5-assessment-id="${createdNullRec.id}"]`,
        ),
      ).toBeNull();
      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement?.isConnected).toBe(true);
    });
    expect(driver.getStats().commits).toBe(commitsBeforeDel + 1);

    // 6. Reload -> verify exact 0 vs null values survive with 0 localStorage access
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    const reloadedCtrl = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={allowedGuard}
          controllerOverride={reloadedCtrl}
          todayOverride="2026-12-09"
        />,
      );
    });
    const reloadedNav = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-nav-section="assessments"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      reloadedNav.click();
    });
    await vi.waitFor(() => {
      expect(container.textContent).toContain("Prova Zero QA");
      expect(container.textContent).toContain("0,00");
      expect(container.textContent).toContain("Sem nota (—)");
      expect(container.textContent).toContain("revisão #5");
    });
    expect(getSpy).not.toHaveBeenCalled();
    expect(setSpy).not.toHaveBeenCalled();
  });

  it("blocks stale Avaliações edit, repeat retry, pre-submit BroadcastChannel refresh, and anchored stale delete confirmation while saving after explicit reopen", async () => {
    const originalBroadcastChannel = Object.getOwnPropertyDescriptor(
      globalThis,
      "BroadcastChannel",
    );
    interface MockBroadcastPeer {
      readonly name: string;
      onmessage: ((event: MessageEvent<unknown>) => void) | null;
    }
    const activeChannels = new Set<MockBroadcastPeer>();

    class MockChannel implements MockBroadcastPeer {
      readonly name: string;
      onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
      constructor(name: string) {
        this.name = name;
        activeChannels.add(this);
      }
      postMessage(data: unknown): void {
        for (const peer of activeChannels) {
          if (peer !== this && peer.name === this.name && peer.onmessage) {
            peer.onmessage(new MessageEvent("message", { data }));
          }
        }
      }
      close(): void {
        activeChannels.delete(this);
      }
    }

    Object.defineProperty(globalThis, "BroadcastChannel", {
      configurable: true,
      writable: true,
      value: MockChannel,
    });

    try {
      const driver = new InMemoryTransactionalIdbDriver();
      const tabA = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );
      const tabB = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );
      const seeded = await tabA.loadFictionalFixture(0);
      expect(seeded.ok).toBe(true);

      const assessmentId = "00000000-0000-4000-8000-000000000301";

      await act(async () => {
        root.render(
          <IdbSchedulerPreviewApp
            guardOverride={{
              allowed: true,
              originLabel: "http://127.0.0.1:3050",
            }}
            controllerOverride={tabA}
            todayOverride="2026-12-09"
          />,
        );
      });

      const assessmentsNavBtn = await vi.waitFor(() => {
        const btn = container.querySelector<HTMLButtonElement>(
          '[data-sc5-idb-nav-section="assessments"]',
        );
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        assessmentsNavBtn.click();
      });

      // Open Edit at rev #1
      const editBtn1 = await vi.waitFor(() => {
        const btn = container.querySelector<HTMLButtonElement>(
          `[data-sc5-edit-assessment="${assessmentId}"]`,
        );
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        editBtn1.click();
      });
      const titleInput1 = await vi.waitFor(() => {
        const el = document.body.querySelector<HTMLInputElement>(
          "#sc5-idb-asmt-title",
        );
        expect(el).not.toBeNull();
        return el!;
      });
      await setControlValue(titleInput1, "Prova 1 — Rascunho Obsoleto A");

      // Tab B commits rev #2 with grade 8.25
      const rev2 = await tabB.commitUpdateAssessment(1, assessmentId, {
        title: "Prova 1 — Revisão B2",
        grade: 8.25,
      });
      expect(rev2.ok).toBe(true);
      const commitsAtRev2 = driver.getStats().commits;

      // 1. First Save rejected, refreshes UI to rev #2, keeps modal open, focuses recovery button
      await act(async () => {
        findButtonByText(document.body, "Salvar alterações")!.click();
      });
      const recoverBtn1 = await vi.waitFor(() => {
        const alert = document.body.querySelector<HTMLElement>(
          '[data-sc5-stale-draft-alert="true"]',
        );
        const recover = document.body.querySelector<HTMLButtonElement>(
          "[data-sc5-stale-draft-recover]",
        );
        expect(alert).not.toBeNull();
        expect(alert?.textContent).toContain("revisão #1");
        expect(alert?.textContent).toContain("revisão #2");
        expect(recover).not.toBeNull();
        expect(document.activeElement).toBe(recover);
        return recover!;
      });
      expect(driver.getStats().commits).toBe(commitsAtRev2);

      // 2. Repeat Save on same stale draft -> 0 commits, DB untouched at rev #2
      await act(async () => {
        findButtonByText(document.body, "Salvar alterações")!.click();
      });
      await vi.waitFor(() => {
        expect(document.body.querySelector('[role="dialog"]')).not.toBeNull();
        expect(document.activeElement).toBe(recoverBtn1);
      });
      expect(driver.getStats().commits).toBe(commitsAtRev2);
      const snap2 = await tabB.readCommittedSnapshot();
      expect(snap2.ok).toBe(true);
      if (!snap2.ok || !snap2.record) throw new Error("Expected rev #2 snapshot");
      expect(snap2.record.revision).toBe(2);
      expect(
        snap2.record.academic.assessments.find((a) => a.id === assessmentId)
          ?.title,
      ).toBe("Prova 1 — Revisão B2");

      // 3. Explicit close & reopen at rev #2 -> commits rev #3
      await act(async () => {
        recoverBtn1.click();
      });
      await vi.waitFor(() => {
        expect(document.body.querySelector('[role="dialog"]')).toBeNull();
        expect(document.activeElement).toBe(editBtn1);
      });
      await act(async () => {
        editBtn1.click();
      });
      const titleInput2 = await vi.waitFor(() => {
        const el = document.body.querySelector<HTMLInputElement>(
          "#sc5-idb-asmt-title",
        );
        expect(el).not.toBeNull();
        return el!;
      });
      expect(titleInput2.value).toBe("Prova 1 — Revisão B2");
      await setControlValue(titleInput2, "Prova 1 — Revisado A+B3");
      await act(async () => {
        findButtonByText(document.body, "Salvar alterações")!.click();
      });
      await vi.waitFor(() => {
        expect(document.body.querySelector('[role="dialog"]')).toBeNull();
        expect(container.textContent).toContain("revisão #3");
      });

      // 4. External BroadcastChannel refresh arriving BEFORE first Save -> blocked with 0 commits
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            `[data-sc5-edit-assessment="${assessmentId}"]`,
          )!
          .click();
      });
      const titleInput3 = await vi.waitFor(() => {
        const el = document.body.querySelector<HTMLInputElement>(
          "#sc5-idb-asmt-title",
        );
        expect(el).not.toBeNull();
        return el!;
      });
      await setControlValue(titleInput3, "Prova 1 — Pré-Broadcast");

      const rev4 = await tabB.commitUpdateAssessment(3, assessmentId, {
        title: "Prova 1 — Revisão B4",
        grade: 0,
      });
      expect(rev4.ok).toBe(true);
      const commitsAtRev4 = driver.getStats().commits;

      const peer = new MockChannel(IDB_PREVIEW_HINT_CHANNEL);
      await act(async () => {
        peer.postMessage({
          type: "revision-committed",
          revision: 4,
          senderId: "tab-b-asmt",
        });
      });
      peer.close();

      await vi.waitFor(() => {
        const alert = document.body.querySelector<HTMLElement>(
          '[data-sc5-stale-draft-alert="true"]',
        );
        expect(alert).not.toBeNull();
        expect(alert?.textContent).toContain("revisão #3");
        expect(alert?.textContent).toContain("revisão #4");
        expect(titleInput3.value).toBe("Prova 1 — Pré-Broadcast");
      });

      await act(async () => {
        findButtonByText(document.body, "Salvar alterações")!.click();
      });
      const recoverBtn4 = await vi.waitFor(() => {
        const btn = document.body.querySelector<HTMLButtonElement>(
          "[data-sc5-stale-draft-recover]",
        );
        expect(btn).not.toBeNull();
        expect(document.activeElement).toBe(btn);
        return btn!;
      });
      expect(driver.getStats().commits).toBe(commitsAtRev4);

      await act(async () => {
        recoverBtn4.click();
      });
      await vi.waitFor(() => {
        expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      });

      // 5. Anchored Delete confirmation opened at rev #4 -> Tab B commits rev #5 + focus refresh -> Confirm rejected with 0 commits
      const delBtn = container.querySelector<HTMLButtonElement>(
        `[data-sc5-delete-assessment="${assessmentId}"]`,
      )!;
      await act(async () => {
        delBtn.click();
      });
      const delDialog = await vi.waitFor(() => {
        const el = document.body.querySelector<HTMLElement>('[role="alertdialog"]');
        expect(el).not.toBeNull();
        return el!;
      });

      const rev5 = await tabB.commitUpdateAssessment(4, assessmentId, {
        title: "Prova 1 — Revisão B5",
      });
      expect(rev5.ok).toBe(true);
      const commitsAtRev5 = driver.getStats().commits;

      await act(async () => {
        window.dispatchEvent(new Event("focus"));
      });
      await vi.waitFor(() => {
        expect(delDialog.textContent).toContain("revisão #4");
        expect(delDialog.textContent).toContain("revisão #5");
      });

      await act(async () => {
        findButtonByText(delDialog, "Confirmar exclusão")!.click();
      });
      await vi.waitFor(() => {
        expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
        expect(
          container.querySelector('[data-sc5-idb-clear-feedback="warning"]'),
        ).not.toBeNull();
        expect(document.activeElement).not.toBe(document.body);
        expect(document.activeElement?.isConnected).toBe(true);
      });
      expect(driver.getStats().commits).toBe(commitsAtRev5);
      const snap5 = await tabB.readCommittedSnapshot();
      expect(snap5.ok).toBe(true);
      if (!snap5.ok || !snap5.record) throw new Error("Expected rev #5 snapshot");
      expect(snap5.record.revision).toBe(5);
      const liveAsmt = snap5.record.academic.assessments.find(
        (a) => a.id === assessmentId,
      );
      expect(liveAsmt?.title).toBe("Prova 1 — Revisão B5");
      expect(liveAsmt?.grade).toBe(0);
    } finally {
      if (originalBroadcastChannel) {
        Object.defineProperty(
          globalThis,
          "BroadcastChannel",
          originalBroadcastChannel,
        );
      } else {
        Reflect.deleteProperty(globalThis, "BroadcastChannel");
      }
    }
  });

  it("supports mobile/compact Avaliações navigation, editing, Voltar ao Planejar focus, and preserves assessment edits on schedule-only conflict restore", async () => {
    mockMatchMedia(false);

    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    await controller.loadFictionalFixture(0);

    const assessmentId = "00000000-0000-4000-8000-000000000302";
    const movedBlockId = "study-revisao-calculo-wed";

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={{
            allowed: true,
            originLabel: "http://127.0.0.1:3050",
          }}
          controllerOverride={controller}
          todayOverride="2026-12-09"
        />,
      );
    });

    const compactAsmtBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-compact-nav="assessments"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      compactAsmtBtn.click();
    });
    await vi.waitFor(() => {
      expect(compactAsmtBtn.getAttribute("aria-current")).toBe("page");
      expect(
        container.querySelector('[data-sc5-idb-section="assessments"]'),
      ).not.toBeNull();
      expect(container.querySelector('[role="status"]')?.textContent).toContain(
        "Avaliações",
      );
    });

    // Edit "Prova 2" from null -> 0,00 on mobile viewport (rev #2)
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          `[data-sc5-edit-assessment="${assessmentId}"]`,
        )!
        .click();
    });
    const gradeInput = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLInputElement>(
        "#sc5-idb-asmt-grade",
      );
      expect(el).not.toBeNull();
      return el!;
    });
    await setControlValue(gradeInput, "0");
    await act(async () => {
      findButtonByText(document.body, "Salvar alterações")!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      expect(container.textContent).toContain("revisão #2");
    });

    // Voltar ao Planejar focuses #sc5-idb-main
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-sc5-idb-back-to-plan]")!
        .click();
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-idb-active-section="plan"]'),
      ).not.toBeNull();
      expect(document.activeElement).toBe(
        container.querySelector("#sc5-idb-main"),
      );
    });

    // Regression 11A r3: move Weds block (rev #3) -> compact Configurações "Restaurar conflito inicial" (rev #4) preserves grade=0 edit byte-for-byte
    const moved = await controller.commitStudyBlockMove(
      2,
      movedBlockId,
      16 * 60,
      17 * 60 + 30,
    );
    expect(moved.ok).toBe(true);
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });
    await vi.waitFor(() => {
      expect(container.textContent).toContain("revisão #3");
    });
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          '[data-sc5-idb-compact-nav="settings"]',
        )!
        .click();
    });
    const resetConflictBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-reset-conflict="settings"]',
      );
      expect(btn).not.toBeNull();
      expect(btn!.disabled).toBe(false);
      return btn!;
    });
    await act(async () => {
      resetConflictBtn.click();
    });
    await vi.waitFor(() => {
      expect(container.textContent).toContain("revisão #4");
    });

    const afterUndo = await controller.readCommittedSnapshot();
    expect(afterUndo.ok).toBe(true);
    if (!afterUndo.ok || !afterUndo.record) {
      throw new Error("Expected snapshot at rev #4");
    }
    expect(
      afterUndo.record.academic.assessments.find((a) => a.id === assessmentId)
        ?.grade,
    ).toBe(0);
    const restoredBlock = afterUndo.record.schedule.items.find(
      (i) => i.id === movedBlockId,
    );
    expect(restoredBlock && !restoredBlock.allDay ? restoredBlock.startMinutes : null).toBe(
      13 * 60 + 30,
    );
  });

  it("round-trips edited Avaliações (exact 0 vs null grades and weights) through full 5.0 backup export/restore/reload and preserves moved schedule on legacy v1 import", async () => {
    const origCreateObjectURL = Object.getOwnPropertyDescriptor(
      URL,
      "createObjectURL",
    );
    const origRevokeObjectURL = Object.getOwnPropertyDescriptor(
      URL,
      "revokeObjectURL",
    );
    let capturedBlob: Blob | null = null;
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn((blob: Blob) => {
        capturedBlob = blob;
        return "blob:studycore-slice-11b-export";
      }),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    try {
      const driver = new InMemoryTransactionalIdbDriver();
      const controller = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );
      await controller.loadFictionalFixture(0);
      await controller.commitCreateAssessment(
        1,
        {
          subjectId: "00000000-0000-4000-8000-000000000101",
          title: "Avaliação Zero Backup",
          date: "2026-12-12",
          grade: 0,
          weight: 1.5,
        },
        { id: "asmt-11b-ui-zero" },
      );
      await controller.commitCreateAssessment(
        2,
        {
          subjectId: "00000000-0000-4000-8000-000000000101",
          title: "Avaliação Ausente Backup",
          date: "2026-12-16",
          grade: null,
          weight: 2.5,
        },
        { id: "asmt-11b-ui-null" },
      );
      await controller.commitStudyBlockMove(
        3,
        "study-revisao-calculo-wed",
        16 * 60,
        17 * 60 + 30,
      );

      const allowedGuard = {
        allowed: true as const,
        originLabel: "http://127.0.0.1:3050",
      };

      await act(async () => {
        root.render(
          <IdbSchedulerPreviewApp
            guardOverride={allowedGuard}
            controllerOverride={controller}
            todayOverride="2026-12-09"
          />,
        );
      });

      const settingsBtn = await vi.waitFor(() => {
        const btn = container.querySelector<HTMLButtonElement>(
          '[data-sc5-idb-nav-section="settings"]',
        );
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        settingsBtn.click();
      });

      const exportBtn = await vi.waitFor(() => {
        const btn = container.querySelector<HTMLButtonElement>(
          "[data-sc5-idb-export-trigger]",
        );
        expect(btn).not.toBeNull();
        expect(btn!.disabled).toBe(false);
        return btn!;
      });
      await act(async () => {
        exportBtn.click();
      });
      await vi.waitFor(() => {
        expect(container.textContent).toContain(
          "Backup completo 5.0 exportado da revisão #4",
        );
      });
      if (!capturedBlob) throw new Error("Expected exported 5.0 Blob");
      const exportedJson = await readBlobText(capturedBlob);

      // Clear with confirmation (rev #5)
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            '[data-sc5-idb-clear-trigger="backup-panel"]',
          )!
          .click();
      });
      const clearDialog = await vi.waitFor(() => {
        const el = document.body.querySelector<HTMLElement>('[role="alertdialog"]');
        expect(el).not.toBeNull();
        return el!;
      });
      await act(async () => {
        findButtonByText(clearDialog, "Confirmar limpeza")!.click();
      });
      await vi.waitFor(() => {
        expect(container.textContent).toContain("revisão #5");
      });

      // Import exported full 5.0 backup -> confirm (rev #6)
      const fileInput = container.querySelector<HTMLInputElement>(
        "[data-sc5-idb-import-input]",
      )!;
      await dispatchJsonFileUpload(
        fileInput,
        "studycore-slice-11b-full.json",
        exportedJson,
      );
      const confirmImportBtn = await vi.waitFor(() => {
        const btn = findButtonByText(
          container,
          "Confirmar importação no IndexedDB",
        );
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        confirmImportBtn.click();
      });
      await vi.waitFor(() => {
        expect(container.textContent).toContain(
          "Backup completo 5.0 restaurado no IndexedDB (revisão #6)",
        );
      });

      // Reload and verify exact 0 vs null grades & weights in UI + IndexedDB
      await act(async () => {
        root.unmount();
      });
      root = createRoot(container);
      const reloadedCtrl = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );
      await act(async () => {
        root.render(
          <IdbSchedulerPreviewApp
            guardOverride={allowedGuard}
            controllerOverride={reloadedCtrl}
            todayOverride="2026-12-09"
          />,
        );
      });
      const navBtn = await vi.waitFor(() => {
        const btn = container.querySelector<HTMLButtonElement>(
          '[data-sc5-idb-nav-section="assessments"]',
        );
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        navBtn.click();
      });
      await vi.waitFor(() => {
        expect(
          container.querySelector(
            '[data-sc5-assessment-grade-badge="asmt-11b-ui-zero"]',
          )?.textContent,
        ).toContain("0,00");
        expect(
          container.querySelector(
            '[data-sc5-assessment-grade-badge="asmt-11b-ui-null"]',
          )?.textContent,
        ).toContain("Sem nota (—)");
      });

      const restoredSnap = await reloadedCtrl.readCommittedSnapshot();
      expect(restoredSnap.ok).toBe(true);
      if (!restoredSnap.ok || !restoredSnap.record) {
        throw new Error("Expected rev #6 snapshot after reload");
      }
      expect(
        restoredSnap.record.academic.assessments.find(
          (a) => a.id === "asmt-11b-ui-zero",
        ),
      ).toMatchObject({ grade: 0, weight: 1.5 });
      expect(
        restoredSnap.record.academic.assessments.find(
          (a) => a.id === "asmt-11b-ui-null",
        ),
      ).toMatchObject({ grade: null, weight: 2.5 });

      // Legacy v1 import in Configurações preserves moved 16:00–17:30 schedule & restores legacy 0 vs null assessments
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            '[data-sc5-idb-nav-section="settings"]',
          )!
          .click();
      });
      const v1Input = await vi.waitFor(() => {
        const el = container.querySelector<HTMLInputElement>(
          "[data-sc5-idb-import-input]",
        );
        expect(el).not.toBeNull();
        return el!;
      });
      const legacyV1 = buildSyntheticLegacyV1FixtureJson();
      await dispatchJsonFileUpload(v1Input, legacyV1.filename, legacyV1.json);
      const confirmV1Btn = await vi.waitFor(() => {
        const btn = findButtonByText(
          container,
          "Confirmar importação no IndexedDB",
        );
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        confirmV1Btn.click();
      });
      await vi.waitFor(() => {
        expect(container.textContent).toContain(
          "Backup legado v1 importado no IndexedDB (revisão #7); a grade atual foi preservada.",
        );
      });
      const afterV1 = await reloadedCtrl.readCommittedSnapshot();
      expect(afterV1.ok).toBe(true);
      if (!afterV1.ok || !afterV1.record) {
        throw new Error("Expected rev #7 snapshot after v1 import");
      }
      expect(
        afterV1.record.academic.assessments.find(
          (a) => a.id === "00000000-0000-4000-8000-000000000304",
        )?.grade,
      ).toBe(0);
      expect(
        afterV1.record.academic.assessments.find(
          (a) => a.id === "00000000-0000-4000-8000-000000000302",
        )?.grade,
      ).toBeNull();
      const movedAfterV1 = afterV1.record.schedule.items.find(
        (i) => !i.allDay && i.id === "study-revisao-calculo-wed",
      );
      expect(
        movedAfterV1 && !movedAfterV1.allDay ? movedAfterV1.startMinutes : null,
      ).toBe(16 * 60);
    } finally {
      anchorClickSpy.mockRestore();
      if (origCreateObjectURL) {
        Object.defineProperty(URL, "createObjectURL", origCreateObjectURL);
      } else {
        Reflect.deleteProperty(URL, "createObjectURL");
      }
      if (origRevokeObjectURL) {
        Object.defineProperty(URL, "revokeObjectURL", origRevokeObjectURL);
      } else {
        Reflect.deleteProperty(URL, "revokeObjectURL");
      }
    }
  });

  it("persists Estudos CRUD (1–1440 min, totals before/after edit & delete, invalid/Cancel/Escape no-op, focus, archived history) and feeds read-only Desempenho with filters, week nav, reload, and zero localStorage", async () => {
    const getSpy = vi.spyOn(Storage.prototype, "getItem");
    const setSpy = vi.spyOn(Storage.prototype, "setItem");
    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const seeded = await controller.loadFictionalFixture(0);
    expect(seeded.ok).toBe(true);
    if (!seeded.ok) throw new Error("Expected fixture seed");
    const scheduleBefore = JSON.stringify(seeded.record.schedule);

    const allowedGuard = {
      allowed: true as const,
      originLabel: "http://127.0.0.1:3050",
    };

    const calcId = "00000000-0000-4000-8000-000000000101";
    const seId = "00000000-0000-4000-8000-000000000104";
    const archivedAlgId = "00000000-0000-4000-8000-000000000105";
    const archivedSessionId = "00000000-0000-4000-8000-000000000404";

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={allowedGuard}
          controllerOverride={controller}
          todayOverride="2026-12-09"
        />,
      );
    });

    // Open Estudos via desktop sidebar
    const studyNavBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-nav-section="study"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      studyNavBtn.click();
    });

    // Fixture totals: 270 min (4h 30min) in anchor week 07/12–13/12; 345 min all-time (incl. archived 75 min)
    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-idb-section="study"]'),
      ).not.toBeNull();
      expect(
        container.querySelector("[data-sc5-study-weekly-total]")?.textContent,
      ).toContain("270 min");
      expect(
        container.querySelector("[data-sc5-study-alltime-total]")?.textContent,
      ).toContain("345 min");
    });

    const addBtn = container.querySelector<HTMLButtonElement>(
      "[data-sc5-add-session]",
    )!;
    const commitsAfterSeed = driver.getStats().commits;

    // 1. Create modal: archived subject excluded; invalid durations (0, 1441, 45.5) write 0 commits; Cancel & Escape write 0 commits & restore focus
    addBtn.focus();
    await act(async () => {
      addBtn.click();
    });
    const subjectSelect1 = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLSelectElement>(
        "#sc5-idb-study-subject",
      );
      expect(el).not.toBeNull();
      return el!;
    });
    const createOptionValues = Array.from(subjectSelect1.options).map(
      (o) => o.value,
    );
    expect(createOptionValues).not.toContain(archivedAlgId);
    expect(createOptionValues).toContain(calcId);

    const durationInput1 = document.body.querySelector<HTMLInputElement>(
      "#sc5-idb-study-duration",
    )!;
    for (const badVal of ["0", "1441", "45.5"]) {
      await setControlValue(durationInput1, badVal);
      await act(async () => {
        findButtonByText(
          document.body.querySelector('[role="dialog"]')!,
          "Registrar sessão",
        )!.click();
      });
      await vi.waitFor(() => {
        expect(
          document.body.querySelector("#sc5-idb-study-duration-error"),
        ).not.toBeNull();
      });
    }
    expect(driver.getStats().commits).toBe(commitsAfterSeed);

    await act(async () => {
      findButtonByText(
        document.body.querySelector('[role="dialog"]')!,
        "Cancelar",
      )!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      expect(document.activeElement).toBe(addBtn);
    });
    expect(driver.getStats().commits).toBe(commitsAfterSeed);

    await act(async () => {
      addBtn.click();
    });
    const dialogEsc = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLElement>('[role="dialog"]');
      expect(el).not.toBeNull();
      return el!;
    });
    await act(async () => {
      dialogEsc.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      expect(document.activeElement).toBe(addBtn);
    });
    expect(driver.getStats().commits).toBe(commitsAfterSeed);

    // 2. Create 45 min session on 2026-12-11 (rev #2): weekly 270 -> 315 min, all-time 345 -> 390 min
    await act(async () => {
      addBtn.click();
    });
    await vi.waitFor(() => {
      expect(
        document.body.querySelector("#sc5-idb-study-duration"),
      ).not.toBeNull();
    });
    await setControlValue(
      document.body.querySelector<HTMLSelectElement>("#sc5-idb-study-subject")!,
      calcId,
    );
    await setControlValue(
      document.body.querySelector<HTMLInputElement>("#sc5-idb-study-date")!,
      "2026-12-11",
    );
    await setControlValue(
      document.body.querySelector<HTMLInputElement>("#sc5-idb-study-duration")!,
      "45",
    );
    await setControlValue(
      document.body.querySelector<HTMLTextAreaElement>("#sc5-idb-study-notes")!,
      "Exercícios de integrais múltiplas",
    );
    await act(async () => {
      findButtonByText(
        document.body.querySelector('[role="dialog"]')!,
        "Registrar sessão",
      )!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      expect(container.textContent).toContain("revisão #2");
      expect(
        container.querySelector("[data-sc5-study-weekly-total]")?.textContent,
      ).toContain("315 min");
      expect(
        container.querySelector("[data-sc5-study-alltime-total]")?.textContent,
      ).toContain("390 min");
    });

    const snapRev2 = await controller.readCommittedSnapshot();
    expect(snapRev2.ok).toBe(true);
    if (!snapRev2.ok || !snapRev2.record) throw new Error("Expected rev #2");
    expect(JSON.stringify(snapRev2.record.schedule)).toBe(scheduleBefore);
    const createdSess = snapRev2.record.academic.studySessions.find(
      (s) => s.notes === "Exercícios de integrais múltiplas",
    );
    if (!createdSess) throw new Error("Expected created study session");

    // 3. Edit created session 45 -> 75 min (rev #3): weekly 315 -> 345 min
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          `[data-sc5-edit-session="${createdSess.id}"]`,
        )!
        .click();
    });
    const editDurInput = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLInputElement>(
        "#sc5-idb-study-duration",
      );
      expect(el).not.toBeNull();
      return el!;
    });
    await setControlValue(editDurInput, "75");
    await act(async () => {
      findButtonByText(
        document.body.querySelector('[role="dialog"]')!,
        "Salvar sessão",
      )!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      expect(container.textContent).toContain("revisão #3");
      expect(
        container.querySelector("[data-sc5-study-weekly-total]")?.textContent,
      ).toContain("345 min");
    });

    // 4. Switch to all_time period -> verify archived Algoritmos session appears & allows historical edit (rev #4)
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          '[data-sc5-study-period="all_time"]',
        )!
        .click();
    });
    const editArchBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        `[data-sc5-edit-session="${archivedSessionId}"]`,
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      editArchBtn.click();
    });
    const editArchSelect = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLSelectElement>(
        "#sc5-idb-study-subject",
      );
      expect(el).not.toBeNull();
      return el!;
    });
    expect(editArchSelect.value).toBe(archivedAlgId);
    await setControlValue(
      document.body.querySelector<HTMLInputElement>("#sc5-idb-study-duration")!,
      "80",
    );
    await act(async () => {
      findButtonByText(
        document.body.querySelector('[role="dialog"]')!,
        "Salvar sessão",
      )!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      expect(container.textContent).toContain("revisão #4");
      expect(
        container.querySelector("[data-sc5-study-alltime-total]")?.textContent,
      ).toContain("425 min");
    });

    // 5. Delete created session: Cancel (0 commits + exact focus) then Confirm (rev #5, weekly 345 -> 270 min, live focus)
    const delBtn = container.querySelector<HTMLButtonElement>(
      `[data-sc5-delete-session="${createdSess.id}"]`,
    )!;
    const commitsBeforeDel = driver.getStats().commits;
    delBtn.focus();
    await act(async () => {
      delBtn.click();
    });
    const delDialog1 = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLElement>('[role="alertdialog"]');
      expect(el).not.toBeNull();
      return el!;
    });
    await act(async () => {
      findButtonByText(delDialog1, "Cancelar")!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
      expect(document.activeElement).toBe(delBtn);
    });
    expect(driver.getStats().commits).toBe(commitsBeforeDel);

    await act(async () => {
      delBtn.click();
    });
    const delDialog2 = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLElement>('[role="alertdialog"]');
      expect(el).not.toBeNull();
      return el!;
    });
    await act(async () => {
      findButtonByText(delDialog2, "Confirmar exclusão")!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
      expect(container.textContent).toContain("revisão #5");
      expect(
        container.querySelector("[data-sc5-study-weekly-total]")?.textContent,
      ).toContain("270 min");
      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement?.isConnected).toBe(true);
    });
    expect(driver.getStats().commits).toBe(commitsBeforeDel + 1);

    // 6. Switch to read-only Desempenho: verify weighted averages, ungraded —, archived history, Seg–Dom totals, filter & week nav
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          '[data-sc5-idb-nav-section="performance"]',
        )!
        .click();
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-idb-section="performance"]'),
      ).not.toBeNull();
      expect(
        container.querySelector("[data-sc5-perf-overall-average]")?.textContent,
      ).toBe("6,00");
      expect(
        container.querySelector("[data-sc5-perf-weekly-minutes-raw]")
          ?.textContent,
      ).toContain("270 min");
      expect(
        container.querySelector(`[data-sc5-perf-ungraded-row="${seId}"]`)
          ?.textContent,
      ).toContain("—");
      expect(
        container.querySelector(
          `[data-sc5-perf-archived-row="${archivedAlgId}"]`,
        )?.textContent,
      ).toContain("8,75");
      expect(
        container.querySelector('[data-sc5-perf-study-row="2026-12-07"]')
          ?.textContent,
      ).toContain("90 min");
      expect(
        container.querySelector('[data-sc5-perf-study-row="2026-12-09"]')
          ?.textContent,
      ).toContain("180 min");
    });

    // Filter Desempenho by Cálculo II -> weekly minutes becomes 90 min
    const perfFilter = container.querySelector<HTMLSelectElement>(
      "#sc5-idb-perf-study-subject-filter",
    )!;
    await setControlValue(perfFilter, calcId);
    await vi.waitFor(() => {
      expect(
        container.querySelector("[data-sc5-perf-weekly-minutes-raw]")
          ?.textContent,
      ).toContain("90 min");
      expect(
        container.querySelector(`[data-sc5-perf-distribution-row="${calcId}"]`)
          ?.textContent,
      ).toContain("100%");
    });

    // Navigate to previous week -> 0 min empty state; Jump back to Today -> 90 min
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-sc5-perf-prev-week]")!
        .click();
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector("[data-sc5-perf-study-empty]"),
      ).not.toBeNull();
      expect(
        container.querySelector("[data-sc5-perf-weekly-minutes-raw]")
          ?.textContent,
      ).toContain("0 min");
    });
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-sc5-perf-jump-today]")!
        .click();
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector("[data-sc5-perf-weekly-minutes-raw]")
          ?.textContent,
      ).toContain("90 min");
    });

    // 7. Reload and confirm persisted archived edit (80 min) & 0 localStorage accesses
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    const reloadedCtrl = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={allowedGuard}
          controllerOverride={reloadedCtrl}
          todayOverride="2026-12-09"
        />,
      );
    });
    const reloadedStudyBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-nav-section="study"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      reloadedStudyBtn.click();
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector("[data-sc5-study-alltime-total]")?.textContent,
      ).toContain("350 min");
    });
    expect(getSpy).not.toHaveBeenCalled();
    expect(setSpy).not.toHaveBeenCalled();
  });

  it("blocks stale Estudos edit/retry/BroadcastChannel/delete commits and refreshes read-only Desempenho live across tabs (including real 0,00 vs absent grade)", async () => {
    const originalBroadcastChannel = Object.getOwnPropertyDescriptor(
      globalThis,
      "BroadcastChannel",
    );
    interface MockBroadcastPeer {
      readonly name: string;
      onmessage: ((event: MessageEvent<unknown>) => void) | null;
    }
    const activeChannels = new Set<MockBroadcastPeer>();

    class MockChannel implements MockBroadcastPeer {
      readonly name: string;
      onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
      constructor(name: string) {
        this.name = name;
        activeChannels.add(this);
      }
      postMessage(data: unknown): void {
        for (const peer of activeChannels) {
          if (peer !== this && peer.name === this.name && peer.onmessage) {
            peer.onmessage(new MessageEvent("message", { data }));
          }
        }
      }
      close(): void {
        activeChannels.delete(this);
      }
    }

    Object.defineProperty(globalThis, "BroadcastChannel", {
      configurable: true,
      writable: true,
      value: MockChannel,
    });

    try {
      const driver = new InMemoryTransactionalIdbDriver();
      const tabA = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );
      const tabB = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );
      const seeded = await tabA.loadFictionalFixture(0);
      expect(seeded.ok).toBe(true);

      const sessionId = "00000000-0000-4000-8000-000000000401";
      const dbSubjectId = "00000000-0000-4000-8000-000000000103";

      await act(async () => {
        root.render(
          <IdbSchedulerPreviewApp
            guardOverride={{
              allowed: true,
              originLabel: "http://127.0.0.1:3050",
            }}
            controllerOverride={tabA}
            todayOverride="2026-12-09"
          />,
        );
      });

      const studyNavBtn = await vi.waitFor(() => {
        const btn = container.querySelector<HTMLButtonElement>(
          '[data-sc5-idb-nav-section="study"]',
        );
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        studyNavBtn.click();
      });

      // 1. Open Edit at rev #1; Tab B updates session to 105 min (rev #2); Tab A Save rejected + repeat retry blocked with 0 commits
      const editBtn1 = await vi.waitFor(() => {
        const btn = container.querySelector<HTMLButtonElement>(
          `[data-sc5-edit-session="${sessionId}"]`,
        );
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        editBtn1.click();
      });
      const durInput1 = await vi.waitFor(() => {
        const el = document.body.querySelector<HTMLInputElement>(
          "#sc5-idb-study-duration",
        );
        expect(el).not.toBeNull();
        return el!;
      });
      await setControlValue(durInput1, "100");

      const rev2 = await tabB.commitUpdateStudySession(1, sessionId, {
        durationMinutes: 105,
        notes: "Atualizado pela Aba B2",
      });
      expect(rev2.ok).toBe(true);
      const commitsAtRev2 = driver.getStats().commits;

      await act(async () => {
        findButtonByText(
          document.body.querySelector('[role="dialog"]')!,
          "Salvar sessão",
        )!.click();
      });
      const recoverBtn1 = await vi.waitFor(() => {
        const alert = document.body.querySelector<HTMLElement>(
          '[data-sc5-stale-draft-alert="true"]',
        );
        const recover = document.body.querySelector<HTMLButtonElement>(
          "[data-sc5-stale-draft-recover]",
        );
        expect(alert).not.toBeNull();
        expect(alert?.textContent).toContain("revisão #1");
        expect(alert?.textContent).toContain("revisão #2");
        expect(recover).not.toBeNull();
        expect(document.activeElement).toBe(recover);
        return recover!;
      });
      expect(driver.getStats().commits).toBe(commitsAtRev2);

      // Repeat Save on same stale draft -> 0 commits, DB untouched at rev #2 (105 min)
      await act(async () => {
        findButtonByText(
          document.body.querySelector('[role="dialog"]')!,
          "Salvar sessão",
        )!.click();
      });
      await vi.waitFor(() => {
        expect(document.body.querySelector('[role="dialog"]')).not.toBeNull();
        expect(document.activeElement).toBe(recoverBtn1);
      });
      expect(driver.getStats().commits).toBe(commitsAtRev2);

      // 2. Explicit close & reopen at rev #2 -> saves rev #3 (110 min)
      await act(async () => {
        recoverBtn1.click();
      });
      await vi.waitFor(() => {
        expect(document.body.querySelector('[role="dialog"]')).toBeNull();
        expect(document.activeElement).toBe(editBtn1);
      });
      await act(async () => {
        editBtn1.click();
      });
      const durInput2 = await vi.waitFor(() => {
        const el = document.body.querySelector<HTMLInputElement>(
          "#sc5-idb-study-duration",
        );
        expect(el).not.toBeNull();
        return el!;
      });
      expect(durInput2.value).toBe("105");
      await setControlValue(durInput2, "110");
      await act(async () => {
        findButtonByText(
          document.body.querySelector('[role="dialog"]')!,
          "Salvar sessão",
        )!.click();
      });
      await vi.waitFor(() => {
        expect(document.body.querySelector('[role="dialog"]')).toBeNull();
        expect(container.textContent).toContain("revisão #3");
      });

      // 3. Pre-submit BroadcastChannel refresh while edit modal open at rev #3 -> blocked with 0 commits
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            `[data-sc5-edit-session="${sessionId}"]`,
          )!
          .click();
      });
      const durInput3 = await vi.waitFor(() => {
        const el = document.body.querySelector<HTMLInputElement>(
          "#sc5-idb-study-duration",
        );
        expect(el).not.toBeNull();
        return el!;
      });
      await setControlValue(durInput3, "115");

      const rev4 = await tabB.commitUpdateStudySession(3, sessionId, {
        durationMinutes: 130,
      });
      expect(rev4.ok).toBe(true);
      const commitsAtRev4 = driver.getStats().commits;

      const peer1 = new MockChannel(IDB_PREVIEW_HINT_CHANNEL);
      await act(async () => {
        peer1.postMessage({
          type: "revision-committed",
          revision: 4,
          senderId: "tab-b-study",
        });
      });
      peer1.close();

      await vi.waitFor(() => {
        const alert = document.body.querySelector<HTMLElement>(
          '[data-sc5-stale-draft-alert="true"]',
        );
        expect(alert).not.toBeNull();
        expect(alert?.textContent).toContain("revisão #3");
        expect(alert?.textContent).toContain("revisão #4");
      });
      await act(async () => {
        findButtonByText(
          document.body.querySelector('[role="dialog"]')!,
          "Salvar sessão",
        )!.click();
      });
      const recoverBtn4 = await vi.waitFor(() => {
        const btn = document.body.querySelector<HTMLButtonElement>(
          "[data-sc5-stale-draft-recover]",
        );
        expect(btn).not.toBeNull();
        expect(document.activeElement).toBe(btn);
        return btn!;
      });
      expect(driver.getStats().commits).toBe(commitsAtRev4);
      await act(async () => {
        recoverBtn4.click();
      });
      await vi.waitFor(() => {
        expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      });

      // 4. Anchored Delete confirmation opened at rev #4 -> Tab B commits rev #5 + focus -> Confirm rejected with 0 commits
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            `[data-sc5-delete-session="${sessionId}"]`,
          )!
          .click();
      });
      const delDialog = await vi.waitFor(() => {
        const el = document.body.querySelector<HTMLElement>('[role="alertdialog"]');
        expect(el).not.toBeNull();
        return el!;
      });

      const rev5 = await tabB.commitUpdateStudySession(4, sessionId, {
        durationMinutes: 120,
      });
      expect(rev5.ok).toBe(true);
      const commitsAtRev5 = driver.getStats().commits;

      await act(async () => {
        window.dispatchEvent(new Event("focus"));
      });
      await vi.waitFor(() => {
        expect(delDialog.textContent).toContain("revisão #4");
        expect(delDialog.textContent).toContain("revisão #5");
      });
      await act(async () => {
        findButtonByText(delDialog, "Confirmar exclusão")!.click();
      });
      await vi.waitFor(() => {
        expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
        expect(
          container.querySelector('[data-sc5-idb-clear-feedback="warning"]'),
        ).not.toBeNull();
      });
      expect(driver.getStats().commits).toBe(commitsAtRev5);

      // 5. Switch to Desempenho -> Tab B commits a real 0,00 assessment on Banco de Dados (rev #6) & 50 min session (rev #7) -> Desempenho updates live via BroadcastChannel!
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            '[data-sc5-idb-nav-section="performance"]',
          )!
          .click();
      });
      await vi.waitFor(() => {
        // Weekly minutes at rev #5 = 120 + 120 + 60 = 300 min
        expect(
          container.querySelector("[data-sc5-perf-weekly-minutes-raw]")
            ?.textContent,
        ).toContain("300 min");
        expect(
          container.querySelector("[data-sc5-perf-overall-average]")
            ?.textContent,
        ).toBe("6,00");
      });

      const rev6 = await tabB.commitCreateAssessment(
        5,
        {
          subjectId: dbSubjectId,
          title: "Avaliação Zero BD",
          date: "2026-12-08",
          grade: 0,
          weight: 2,
        },
        { id: "asmt-11c-zero-bd" },
      );
      expect(rev6.ok).toBe(true);
      const rev7 = await tabB.commitCreateStudySession(
        6,
        {
          subjectId: dbSubjectId,
          date: "2026-12-12",
          durationMinutes: 50,
          notes: "Estudo cruzado Aba B",
        },
        { id: "sess-11c-cross-tab" },
      );
      expect(rev7.ok).toBe(true);

      const peer2 = new MockChannel(IDB_PREVIEW_HINT_CHANNEL);
      await act(async () => {
        peer2.postMessage({
          type: "revision-committed",
          revision: 7,
          senderId: "tab-b-perf",
        });
      });
      peer2.close();

      await vi.waitFor(() => {
        // Overall average: (7.50 + 4.50 + 0.00) / 3 = 4,00; Banco de Dados marked at 0,00 origin; weekly minutes 300 -> 350 min
        expect(
          container.querySelector("[data-sc5-perf-overall-average]")
            ?.textContent,
        ).toBe("4,00");
        expect(
          container.querySelector(`[data-sc5-perf-zero-origin="${dbSubjectId}"]`),
        ).not.toBeNull();
        expect(
          container.querySelector("[data-sc5-perf-weekly-minutes-raw]")
            ?.textContent,
        ).toContain("350 min");
        expect(
          container.querySelector('[data-sc5-perf-study-row="2026-12-12"]')
            ?.textContent,
        ).toContain("50 min");
      });
    } finally {
      if (originalBroadcastChannel) {
        Object.defineProperty(
          globalThis,
          "BroadcastChannel",
          originalBroadcastChannel,
        );
      } else {
        Reflect.deleteProperty(globalThis, "BroadcastChannel");
      }
    }
  });

  it("supports mobile/compact Estudos & Desempenho navigation, focus return, themes, and strict planned-block vs actual-study separation across schedule-only conflict restore", async () => {
    mockMatchMedia(false);

    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    await controller.loadFictionalFixture(0);

    const sessionId = "00000000-0000-4000-8000-000000000401";
    const movedBlockId = "study-revisao-calculo-wed";

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={{
            allowed: true,
            originLabel: "http://127.0.0.1:3050",
          }}
          controllerOverride={controller}
          todayOverride="2026-12-09"
        />,
      );
    });

    // Navigate compact Estudos -> edit 90 -> 105 min (rev #2)
    const compactStudyBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-compact-nav="study"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      compactStudyBtn.click();
    });
    await vi.waitFor(() => {
      expect(compactStudyBtn.getAttribute("aria-current")).toBe("page");
      expect(container.querySelector('[role="status"]')?.textContent).toContain(
        "Estudos",
      );
    });

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          `[data-sc5-edit-session="${sessionId}"]`,
        )!
        .click();
    });
    const durInput = await vi.waitFor(() => {
      const el = document.body.querySelector<HTMLInputElement>(
        "#sc5-idb-study-duration",
      );
      expect(el).not.toBeNull();
      return el!;
    });
    await setControlValue(durInput, "105");
    await act(async () => {
      findButtonByText(
        document.body.querySelector('[role="dialog"]')!,
        "Salvar sessão",
      )!.click();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      expect(container.textContent).toContain("revisão #2");
    });

    // Navigate compact Desempenho -> verify 285 min (105 + 120 + 60), toggle theme light -> dark -> oled, Voltar ao Planejar focuses #sc5-idb-main
    const compactPerfBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-idb-compact-nav="performance"]',
    )!;
    await act(async () => {
      compactPerfBtn.click();
    });
    await vi.waitFor(() => {
      expect(compactPerfBtn.getAttribute("aria-current")).toBe("page");
      expect(
        container.querySelector("[data-sc5-perf-weekly-minutes-raw]")
          ?.textContent,
      ).toContain("285 min");
    });

    const compactChrome = compactPerfBtn.closest("nav")?.parentElement;
    expect(compactChrome).not.toBeNull();
    const themeToggleBtn = Array.from(
      compactChrome!.querySelectorAll<HTMLButtonElement>("button"),
    ).find(
      (btn) =>
        (btn.getAttribute("role") ?? "button") === "button" &&
        btn.getAttribute("aria-label") === "Tema da prévia: mudar para Escuro",
    );
    expect(themeToggleBtn).toBeDefined();
    await act(async () => {
      themeToggleBtn!.click();
    });
    expect(
      container.querySelector(".sc5-root")?.getAttribute("data-sc5-theme"),
    ).toBe("dark");

    // Move planned Wednesday study block (rev #3) -> Desempenho weekly minutes stays strictly 285 min!
    const moved = await controller.commitStudyBlockMove(
      2,
      movedBlockId,
      16 * 60,
      17 * 60 + 30,
    );
    expect(moved.ok).toBe(true);
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });
    await vi.waitFor(() => {
      expect(container.textContent).toContain("revisão #3");
      expect(
        container.querySelector("[data-sc5-perf-weekly-minutes-raw]")
          ?.textContent,
      ).toContain("285 min");
    });

    // Voltar ao Planejar focuses #sc5-idb-main
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-sc5-idb-back-to-plan]")!
        .click();
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-idb-active-section="plan"]'),
      ).not.toBeNull();
      expect(document.activeElement).toBe(
        container.querySelector("#sc5-idb-main"),
      );
    });

    // Compact Configurações -> "Restaurar conflito inicial" (rev #4) restores 13:30–15:00 while preserving 105 min study session!
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          '[data-sc5-idb-compact-nav="settings"]',
        )!
        .click();
    });
    const resetConflictBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-reset-conflict="settings"]',
      );
      expect(btn).not.toBeNull();
      expect(btn!.disabled).toBe(false);
      return btn!;
    });
    await act(async () => {
      resetConflictBtn.click();
    });
    await vi.waitFor(() => {
      expect(container.textContent).toContain("revisão #4");
    });

    const afterUndo = await controller.readCommittedSnapshot();
    expect(afterUndo.ok).toBe(true);
    if (!afterUndo.ok || !afterUndo.record) {
      throw new Error("Expected snapshot at rev #4");
    }
    expect(
      afterUndo.record.academic.studySessions.find((s) => s.id === sessionId)
        ?.durationMinutes,
    ).toBe(105);
    const restoredBlock = afterUndo.record.schedule.items.find(
      (i) => i.id === movedBlockId,
    );
    expect(
      restoredBlock && !restoredBlock.allDay
        ? restoredBlock.startMinutes
        : null,
    ).toBe(13 * 60 + 30);
  });

  it("round-trips persisted Estudos and Desempenho metrics through full 5.0 backup export/restore/reload and preserves moved schedule on legacy v1 import", async () => {
    const origCreateObjectURL = Object.getOwnPropertyDescriptor(
      URL,
      "createObjectURL",
    );
    const origRevokeObjectURL = Object.getOwnPropertyDescriptor(
      URL,
      "revokeObjectURL",
    );
    let capturedBlob: Blob | null = null;
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn((blob: Blob) => {
        capturedBlob = blob;
        return "blob:studycore-slice-11c-export";
      }),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    try {
      const driver = new InMemoryTransactionalIdbDriver();
      const controller = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );
      await controller.loadFictionalFixture(0);
      await controller.commitCreateStudySession(
        1,
        {
          subjectId: "00000000-0000-4000-8000-000000000101",
          date: "2026-12-11",
          durationMinutes: 55,
          notes: "Sessão 11C Backup",
        },
        { id: "sess-11c-ui-bkp" },
      );
      await controller.commitStudyBlockMove(
        2,
        "study-revisao-calculo-wed",
        16 * 60,
        17 * 60 + 30,
      );

      const allowedGuard = {
        allowed: true as const,
        originLabel: "http://127.0.0.1:3050",
      };

      await act(async () => {
        root.render(
          <IdbSchedulerPreviewApp
            guardOverride={allowedGuard}
            controllerOverride={controller}
            todayOverride="2026-12-09"
          />,
        );
      });

      const settingsBtn = await vi.waitFor(() => {
        const btn = container.querySelector<HTMLButtonElement>(
          '[data-sc5-idb-nav-section="settings"]',
        );
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        settingsBtn.click();
      });

      const exportBtn = await vi.waitFor(() => {
        const btn = container.querySelector<HTMLButtonElement>(
          "[data-sc5-idb-export-trigger]",
        );
        expect(btn).not.toBeNull();
        expect(btn!.disabled).toBe(false);
        return btn!;
      });
      await act(async () => {
        exportBtn.click();
      });
      await vi.waitFor(() => {
        expect(container.textContent).toContain(
          "Backup completo 5.0 exportado da revisão #3",
        );
      });
      if (!capturedBlob) throw new Error("Expected exported 5.0 Blob");
      const exportedJson = await readBlobText(capturedBlob);

      // Clear with confirmation (rev #4)
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            '[data-sc5-idb-clear-trigger="backup-panel"]',
          )!
          .click();
      });
      const clearDialog = await vi.waitFor(() => {
        const el = document.body.querySelector<HTMLElement>('[role="alertdialog"]');
        expect(el).not.toBeNull();
        return el!;
      });
      await act(async () => {
        findButtonByText(clearDialog, "Confirmar limpeza")!.click();
      });
      await vi.waitFor(() => {
        expect(container.textContent).toContain("revisão #4");
      });

      // Import exported full 5.0 backup -> confirm (rev #5)
      const fileInput = container.querySelector<HTMLInputElement>(
        "[data-sc5-idb-import-input]",
      )!;
      await dispatchJsonFileUpload(
        fileInput,
        "studycore-slice-11c-full.json",
        exportedJson,
      );
      const confirmImportBtn = await vi.waitFor(() => {
        const btn = findButtonByText(
          container,
          "Confirmar importação no IndexedDB",
        );
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        confirmImportBtn.click();
      });
      await vi.waitFor(() => {
        expect(container.textContent).toContain(
          "Backup completo 5.0 restaurado no IndexedDB (revisão #5)",
        );
      });

      // Reload and verify 325 min (270 + 55) in Desempenho + exact session in IndexedDB
      await act(async () => {
        root.unmount();
      });
      root = createRoot(container);
      const reloadedCtrl = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );
      await act(async () => {
        root.render(
          <IdbSchedulerPreviewApp
            guardOverride={allowedGuard}
            controllerOverride={reloadedCtrl}
            todayOverride="2026-12-09"
          />,
        );
      });
      const perfNavBtn = await vi.waitFor(() => {
        const btn = container.querySelector<HTMLButtonElement>(
          '[data-sc5-idb-nav-section="performance"]',
        );
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        perfNavBtn.click();
      });
      await vi.waitFor(() => {
        expect(
          container.querySelector("[data-sc5-perf-weekly-minutes-raw]")
            ?.textContent,
        ).toContain("325 min");
        expect(
          container.querySelector('[data-sc5-perf-study-row="2026-12-11"]')
            ?.textContent,
        ).toContain("55 min");
      });

      // Legacy v1 import restores legacy 270 min while keeping moved 16:00–17:30 schedule
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            '[data-sc5-idb-nav-section="settings"]',
          )!
          .click();
      });
      const v1Input = await vi.waitFor(() => {
        const el = container.querySelector<HTMLInputElement>(
          "[data-sc5-idb-import-input]",
        );
        expect(el).not.toBeNull();
        return el!;
      });
      const legacyV1 = buildSyntheticLegacyV1FixtureJson();
      await dispatchJsonFileUpload(v1Input, legacyV1.filename, legacyV1.json);
      const confirmV1Btn = await vi.waitFor(() => {
        const btn = findButtonByText(
          container,
          "Confirmar importação no IndexedDB",
        );
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        confirmV1Btn.click();
      });
      await vi.waitFor(() => {
        expect(container.textContent).toContain(
          "Backup legado v1 importado no IndexedDB (revisão #6); a grade atual foi preservada.",
        );
      });
      const afterV1 = await reloadedCtrl.readCommittedSnapshot();
      expect(afterV1.ok).toBe(true);
      if (!afterV1.ok || !afterV1.record) {
        throw new Error("Expected rev #6 snapshot after v1 import");
      }
      expect(
        afterV1.record.academic.studySessions.find(
          (s) => s.id === "00000000-0000-4000-8000-000000000401",
        )?.durationMinutes,
      ).toBe(90);
      const movedAfterV1 = afterV1.record.schedule.items.find(
        (i) => !i.allDay && i.id === "study-revisao-calculo-wed",
      );
      expect(
        movedAfterV1 && !movedAfterV1.allDay ? movedAfterV1.startMinutes : null,
      ).toBe(16 * 60);
    } finally {
      anchorClickSpy.mockRestore();
      if (origCreateObjectURL) {
        Object.defineProperty(URL, "createObjectURL", origCreateObjectURL);
      } else {
        Reflect.deleteProperty(URL, "createObjectURL");
      }
      if (origRevokeObjectURL) {
        Object.defineProperty(URL, "revokeObjectURL", origRevokeObjectURL);
      } else {
        Reflect.deleteProperty(URL, "revokeObjectURL");
      }
    }
  });

  it("renders R01 Dashboard without false zeros during hydration, handles empty state, distinguishes 0,00 from absent grade, counts Seg–Dom actual study only, routes shortcuts inside 5.0, and performs zero DB writes or localStorage reads", async () => {
    const getSpy = vi.spyOn(Storage.prototype, "getItem");
    const setSpy = vi.spyOn(Storage.prototype, "setItem");
    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );

    // Hold initial readWorkspaceWithReceipt open to prove loading state never flashes false zeros
    let releaseRead: (() => void) | null = null;
    const origRead = driver.readWorkspaceWithReceipt.bind(driver);
    const readSpy = vi
      .spyOn(driver, "readWorkspaceWithReceipt")
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            releaseRead = () => {
              void origRead().then(resolve);
            };
          }),
      );

    const allowedGuard = {
      allowed: true as const,
      originLabel: "http://127.0.0.1:3050",
    };

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={allowedGuard}
          controllerOverride={controller}
          todayOverride="2026-12-09"
        />,
      );
    });

    // Default section remains Planejar!
    expect(
      container.querySelector('[data-sc5-idb-active-section="plan"]'),
    ).not.toBeNull();

    // Navigate to Dashboard while initial DB read is still pending
    const dashNavBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-idb-nav-section="dashboard"]',
    )!;
    await act(async () => {
      dashNavBtn.click();
    });

    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-dashboard-loading="true"]'),
      ).not.toBeNull();
      expect(
        container.querySelector("[data-sc5-dash-active-subjects]"),
      ).toBeNull();
    });

    // Release empty DB read -> clear empty state (no auto-seeded fictional data, no legacy edit links)
    await act(async () => {
      releaseRead?.();
    });
    readSpy.mockRestore();

    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-dashboard-loading="true"]'),
      ).toBeNull();
      expect(
        container.querySelector("[data-sc5-dashboard-empty]"),
      ).not.toBeNull();
    });
    const dashSection = container.querySelector(
      '[data-sc5-idb-section="dashboard"]',
    )!;
    expect(dashSection.querySelector('a[href="/disciplinas"]')).toBeNull();
    expect(dashSection.querySelector('a[href="/avaliacoes"]')).toBeNull();
    expect(driver.getStats().commits).toBe(0);

    // Create 1 active subject with 0,00 assessment -> verify 0,00 distinct from —
    const s1 = await controller.commitCreateSubject(
      0,
      { name: "Química Geral", color: "#0284C7" },
      { id: "subj-11d-zero" },
    );
    expect(s1.ok).toBe(true);
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector("[data-sc5-dash-active-subjects]")?.textContent,
      ).toBe("1");
      expect(
        container.querySelector("[data-sc5-dash-overall-average]")?.textContent,
      ).toBe("—");
      expect(
        container
          .querySelector("[data-sc5-dash-overall-average]")
          ?.getAttribute("data-sc5-dash-average-state"),
      ).toBe("ungraded");
    });

    const aZero = await controller.commitCreateAssessment(
      1,
      {
        subjectId: "subj-11d-zero",
        title: "Prova 1 — Zero Real",
        date: "2026-12-08",
        grade: 0,
        weight: 2,
      },
      { id: "asmt-11d-zero" },
    );
    expect(aZero.ok).toBe(true);
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector("[data-sc5-dash-overall-average]")?.textContent,
      ).toBe("0,00");
      expect(
        container
          .querySelector("[data-sc5-dash-overall-average]")
          ?.getAttribute("data-sc5-dash-average-state"),
      ).toBe("zero");
    });

    // Now test opt-in fixture on fresh workspace: 4 active, 1 archived, 3 pending (1 overdue), 6,00 avg, 270 min Seg–Dom (planned blocks excluded)
    const driver2 = new InMemoryTransactionalIdbDriver();
    const ctrl2 = new IdbPreviewController(
      driver2,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    await ctrl2.loadFictionalFixture(0);
    const commitsAfterSeed2 = driver2.getStats().commits;

    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={allowedGuard}
          controllerOverride={ctrl2}
          todayOverride="2026-12-09"
        />,
      );
    });
    const dashBtn2 = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-nav-section="dashboard"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      dashBtn2.click();
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector("[data-sc5-dash-active-subjects]")?.textContent,
      ).toBe("4");
      expect(
        container.querySelector("[data-sc5-dash-archived-subjects]")
          ?.textContent,
      ).toContain("1 arquivada");
      expect(
        container.querySelector("[data-sc5-dash-pending-assignments]")
          ?.textContent,
      ).toBe("3");
      expect(
        container.querySelector("[data-sc5-dash-overdue-summary]")?.textContent,
      ).toContain("1 atrasada");
      expect(
        container.querySelector("[data-sc5-dash-overall-average]")?.textContent,
      ).toBe("6,00");
      expect(
        container.querySelector("[data-sc5-dash-weekly-minutes]")?.textContent,
      ).toContain("270 min");
      expect(
        container.querySelectorAll("[data-sc5-dash-upcoming-id]").length,
      ).toBe(3);
    });

    // 5.0 shortcut routes to Atividades inside /scheduler-preview/local with 0 DB writes
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-sc5-dash-open-assignments]")!
        .click();
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-idb-section="assignments"]'),
      ).not.toBeNull();
    });
    expect(driver2.getStats().commits).toBe(commitsAfterSeed2);
    expect(getSpy).not.toHaveBeenCalled();
    expect(setSpy).not.toHaveBeenCalled();
  });

  it("renders R05 Monthly Calendar with APG keyboard grid (year rollover, leap year Feb 29, roving tabIndex without trapping Tab), multiple events & long text on same day, month announcements, and zero DB writes", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    await controller.loadFictionalFixture(0);

    const longTitle =
      "Entrega de Projeto Integrador de Engenharia de Software com Documentação Arquitetural Completa e Revisão de Requisitos Funcionais";
    const longDescription =
      "Incluir diagrama de módulos, cobertura de casos de borda, validação de datas civis, acessibilidade de teclado e resumo executivo detalhado sem cortes de texto.";

    await controller.commitCreateAssignment(
      1,
      {
        subjectId: "00000000-0000-4000-8000-000000000101",
        title: longTitle,
        dueDate: "2026-12-15",
        priority: "high",
        description: longDescription,
      },
      { id: "asgn-11d-long" },
    );
    await controller.commitCreateAssessment(
      2,
      {
        subjectId: "00000000-0000-4000-8000-000000000103",
        title: "Prova Extra Nota Zero — 15/12",
        date: "2026-12-15",
        grade: 0,
        weight: 1.5,
      },
      { id: "asmt-11d-zero-day15" },
    );

    const commitsBeforeCalendar = driver.getStats().commits;
    const allowedGuard = {
      allowed: true as const,
      originLabel: "http://127.0.0.1:3050",
    };

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={allowedGuard}
          controllerOverride={controller}
          todayOverride="2026-12-09"
        />,
      );
    });

    const calNavBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-nav-section="calendar"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      calNavBtn.click();
    });

    // Verify APG grid roles & single roving tabIndex={0} button (Tab never trapped)
    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-month-heading]')?.textContent,
      ).toBe("Dezembro de 2026");
      const grid = container.querySelector('[role="grid"]');
      expect(grid).not.toBeNull();
      expect(grid!.querySelectorAll('[role="columnheader"]').length).toBe(7);
      expect(grid!.querySelectorAll('[role="gridcell"]').length % 7).toBe(0);
      expect(
        grid!.querySelectorAll<HTMLButtonElement>('button[tabindex="0"]').length,
      ).toBe(1);
    });

    // Verify Slice 11D r2 accessibility contracts:
    // 1) Accessible names start with exact visible day (and "Hoje" for today), preserving full civil date, adjacent-month note, and event counts/types
    // 2) Decorative E/A badges live outside <button> inside aria-hidden sibling so visible button text never mismatches aria-label
    // 3) Out-of-month days avoid opacity dimming and use dashed border + high-contrast tokens
    const day01Btn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-month-day-btn="2026-12-01"]',
    )!;
    expect(day01Btn.textContent?.trim()).toBe("1");
    expect(day01Btn.getAttribute("aria-label")).toBe(
      "1 — 01/12/2026, sem entregas ou avaliações",
    );

    const day09Cell = container.querySelector<HTMLElement>(
      '[data-sc5-month-cell="2026-12-09"]',
    )!;
    const day09Btn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-month-day-btn="2026-12-09"]',
    )!;
    expect(day09Btn.textContent?.trim()).toBe("9");
    expect(day09Btn.getAttribute("aria-current")).toBe("date");
    expect(day09Btn.getAttribute("aria-label")).toMatch(
      /^9 Hoje — 09\/12\/2026, /,
    );
    expect(
      day09Btn.querySelector('[data-sc5-month-today-badge="2026-12-09"]'),
    ).toBeNull();
    const day09TodayBadge = day09Cell.querySelector<HTMLElement>(
      '[data-sc5-month-today-badge="2026-12-09"]',
    );
    expect(day09TodayBadge?.textContent).toBe("Hoje");
    expect(day09TodayBadge?.getAttribute("aria-hidden")).toBe("true");
    expect(day09TodayBadge?.className).toContain("pointer-events-none");

    const nov30Btn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-month-day-btn="2026-11-30"]',
    )!;
    expect(nov30Btn.textContent?.trim()).toBe("30");
    expect(nov30Btn.getAttribute("aria-label")).toBe(
      "30 — 30/11/2026, fora do mês exibido, sem entregas ou avaliações",
    );
    expect(nov30Btn.className).not.toContain("opacity-65");
    expect(nov30Btn.className).toContain("border-dashed");
    expect(nov30Btn.className).toContain("bg-[var(--sc5-surface-subtle)]");
    expect(nov30Btn.querySelector("span")?.className).toContain(
      "text-[var(--sc5-text-secondary)]",
    );

    // Select 2026-12-15 -> shows multiple events (1 long assignment + 2 assessments: 0,00 and null —)
    const day15Cell = container.querySelector<HTMLElement>(
      '[data-sc5-month-cell="2026-12-15"]',
    )!;
    const day15Btn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-month-day-btn="2026-12-15"]',
    )!;
    expect(day15Btn.textContent?.trim()).toBe("15");
    expect(day15Btn.getAttribute("aria-label")).toBe(
      "15 — 15/12/2026, 1 entrega, 2 avaliações",
    );
    expect(
      day15Btn.querySelector('[data-sc5-month-cell-assignments="2026-12-15"]'),
    ).toBeNull();
    expect(
      day15Btn.querySelector('[data-sc5-month-cell-assessments="2026-12-15"]'),
    ).toBeNull();
    const day15AssignChip = day15Cell.querySelector<HTMLElement>(
      '[data-sc5-month-cell-assignments="2026-12-15"]',
    );
    const day15AssessChip = day15Cell.querySelector<HTMLElement>(
      '[data-sc5-month-cell-assessments="2026-12-15"]',
    );
    expect(day15AssignChip?.textContent).toBe("E1");
    expect(day15AssessChip?.textContent).toBe("A2");
    expect(day15AssignChip?.parentElement?.getAttribute("aria-hidden")).toBe(
      "true",
    );

    await act(async () => {
      day15Btn.click();
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector("[data-sc5-calendar-selected-date]")
          ?.textContent,
      ).toBe("15/12/2026");
      const dayPanel = container.querySelector("[data-sc5-calendar-day-panel]")!;
      expect(dayPanel.textContent).toContain(longTitle);
      expect(dayPanel.textContent).toContain(longDescription);
      expect(dayPanel.textContent).toContain("Avaliação Contínua");
      expect(dayPanel.textContent).toContain("Sem nota (—)");
      expect(dayPanel.textContent).toContain("Nota 0,00");
    });

    // Keyboard APG year rollover: select 2026-12-31, press ArrowRight -> Janeiro de 2027, focus on 2027-01-01, live status announces month
    const day31Btn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-month-day-btn="2026-12-31"]',
    )!;
    day31Btn.focus();
    await act(async () => {
      day31Btn.click();
    });
    await act(async () => {
      day31Btn.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
      );
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector("[data-sc5-month-heading]")?.textContent,
      ).toBe("Janeiro de 2027");
      expect(container.querySelector('[role="status"]')?.textContent).toContain(
        "Janeiro de 2027",
      );
      const jan1Btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-month-day-btn="2027-01-01"]',
      );
      expect(jan1Btn).not.toBeNull();
      expect(document.activeElement).toBe(jan1Btn);
    });

    // Click Hoje button -> snaps back to Dezembro de 2026 & 09/12/2026
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-sc5-month-today]")!
        .click();
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector("[data-sc5-month-heading]")?.textContent,
      ).toBe("Dezembro de 2026");
      expect(
        container.querySelector("[data-sc5-calendar-selected-date]")
          ?.textContent,
      ).toBe("09/12/2026");
    });

    // Leap year February 2024 test (29 days): ArrowRight from 2024-02-28 lands and focuses 2024-02-29
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={allowedGuard}
          controllerOverride={controller}
          todayOverride="2024-02-28"
        />,
      );
    });
    const calBtnLeap = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-nav-section="calendar"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      calBtnLeap.click();
    });
    const feb28Btn = await vi.waitFor(() => {
      expect(
        container.querySelector("[data-sc5-month-heading]")?.textContent,
      ).toBe("Fevereiro de 2024");
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-month-day-btn="2024-02-28"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    feb28Btn.focus();
    await act(async () => {
      feb28Btn.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
      );
    });
    await vi.waitFor(() => {
      const feb29Btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-month-day-btn="2024-02-29"]',
      );
      expect(feb29Btn).not.toBeNull();
      expect(document.activeElement).toBe(feb29Btn);
      expect(
        container.querySelector("[data-sc5-calendar-selected-date]")
          ?.textContent,
      ).toBe("29/02/2024");
    });

    // Zero DB writes from all calendar browsing, selection, and keyboard navigation
    expect(driver.getStats().commits).toBe(commitsBeforeCalendar);
  });

  it("updates Dashboard and Monthly Calendar live after save/archive/delete, cross-tab BroadcastChannel sync, and backup reload while keeping Planejar default and weekly grid intact", async () => {
    const originalBroadcastChannel = Object.getOwnPropertyDescriptor(
      globalThis,
      "BroadcastChannel",
    );
    interface MockBroadcastPeer {
      readonly name: string;
      onmessage: ((event: MessageEvent<unknown>) => void) | null;
    }
    const activeChannels = new Set<MockBroadcastPeer>();

    class MockChannel implements MockBroadcastPeer {
      readonly name: string;
      onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
      constructor(name: string) {
        this.name = name;
        activeChannels.add(this);
      }
      postMessage(data: unknown): void {
        for (const peer of activeChannels) {
          if (peer !== this && peer.name === this.name && peer.onmessage) {
            peer.onmessage(new MessageEvent("message", { data }));
          }
        }
      }
      close(): void {
        activeChannels.delete(this);
      }
    }

    Object.defineProperty(globalThis, "BroadcastChannel", {
      configurable: true,
      writable: true,
      value: MockChannel,
    });

    try {
      const driver = new InMemoryTransactionalIdbDriver();
      const tabA = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );
      const tabB = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );
      await tabA.loadFictionalFixture(0);

      const allowedGuard = {
        allowed: true as const,
        originLabel: "http://127.0.0.1:3050",
      };

      await act(async () => {
        root.render(
          <IdbSchedulerPreviewApp
            guardOverride={allowedGuard}
            controllerOverride={tabA}
            todayOverride="2026-12-09"
          />,
        );
      });

      const dashBtn = await vi.waitFor(() => {
        const btn = container.querySelector<HTMLButtonElement>(
          '[data-sc5-idb-nav-section="dashboard"]',
        );
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        dashBtn.click();
      });
      await vi.waitFor(() => {
        expect(
          container.querySelector("[data-sc5-dash-active-subjects]")
            ?.textContent,
        ).toBe("4");
      });

      // Tab B archives Engenharia de Software (rev #2) + creates new assignment on 2026-12-18 (rev #3) + adds 40 min study (rev #4)
      const r2 = await tabB.commitToggleSubjectArchive(
        1,
        "00000000-0000-4000-8000-000000000104",
      );
      expect(r2.ok).toBe(true);
      const r3 = await tabB.commitCreateAssignment(
        2,
        {
          subjectId: "00000000-0000-4000-8000-000000000101",
          title: "Lista Sincronizada Aba B",
          dueDate: "2026-12-18",
          priority: "high",
        },
        { id: "asgn-11d-tab-b" },
      );
      expect(r3.ok).toBe(true);
      const r4 = await tabB.commitCreateStudySession(
        3,
        {
          subjectId: "00000000-0000-4000-8000-000000000101",
          date: "2026-12-10",
          durationMinutes: 40,
        },
        { id: "sess-11d-tab-b" },
      );
      expect(r4.ok).toBe(true);
      const commitsAfterTabB = driver.getStats().commits;

      const peer = new MockChannel(IDB_PREVIEW_HINT_CHANNEL);
      await act(async () => {
        peer.postMessage({
          type: "revision-committed",
          revision: 4,
          senderId: "tab-b-11d",
        });
      });
      peer.close();

      // Tab A Dashboard reflects 3 active subjects, 2 archived, 310 min study, and "Lista Sincronizada Aba B" with 0 writes by Tab A
      await vi.waitFor(() => {
        expect(
          container.querySelector("[data-sc5-dash-active-subjects]")
            ?.textContent,
        ).toBe("3");
        expect(
          container.querySelector("[data-sc5-dash-archived-subjects]")
            ?.textContent,
        ).toContain("2 arquivada");
        expect(
          container.querySelector("[data-sc5-dash-weekly-minutes]")
            ?.textContent,
        ).toContain("310 min");
        expect(container.textContent).toContain("Lista Sincronizada Aba B");
      });

      // Switch to Monthly Calendar -> 2026-12-18 shows "Lista Sincronizada Aba B"
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            '[data-sc5-idb-nav-section="calendar"]',
          )!
          .click();
      });
      const day18Btn = await vi.waitFor(() => {
        const btn = container.querySelector<HTMLButtonElement>(
          '[data-sc5-month-day-btn="2026-12-18"]',
        );
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        day18Btn.click();
      });
      await vi.waitFor(() => {
        expect(
          container.querySelector("[data-sc5-calendar-day-panel]")?.textContent,
        ).toContain("Lista Sincronizada Aba B");
      });

      // Jump to Planejar -> weekly timetable preserved & zero extra writes
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>("[data-sc5-calendar-jump-plan]")!
          .click();
      });
      await vi.waitFor(() => {
        expect(
          container.querySelector('[data-sc5-idb-active-section="plan"]'),
        ).not.toBeNull();
      });
      expect(driver.getStats().commits).toBe(commitsAfterTabB);

      // Reload confirms default section is Planejar and persisted rev #4 survives
      await act(async () => {
        root.unmount();
      });
      root = createRoot(container);
      const reloadedCtrl = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );
      await act(async () => {
        root.render(
          <IdbSchedulerPreviewApp
            guardOverride={allowedGuard}
            controllerOverride={reloadedCtrl}
            todayOverride="2026-12-09"
          />,
        );
      });
      await vi.waitFor(() => {
        expect(
          container.querySelector('[data-sc5-idb-active-section="plan"]'),
        ).not.toBeNull();
        expect(container.textContent).toContain("revisão #4");
      });
    } finally {
      if (originalBroadcastChannel) {
        Object.defineProperty(
          globalThis,
          "BroadcastChannel",
          originalBroadcastChannel,
        );
      } else {
        Reflect.deleteProperty(globalThis, "BroadcastChannel");
      }
    }
  });

  it("supports mobile/compact Dashboard and Monthly Calendar navigation, theme toggle, Voltar ao Planejar focus return, and zero DB writes", async () => {
    mockMatchMedia(false);

    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    await controller.loadFictionalFixture(0);
    const commitsAfterSeed = driver.getStats().commits;

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={{
            allowed: true,
            originLabel: "http://127.0.0.1:3050",
          }}
          controllerOverride={controller}
          todayOverride="2026-12-09"
        />,
      );
    });

    // Navigate compact Dashboard
    const compactDashBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-compact-nav="dashboard"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      compactDashBtn.click();
    });
    await vi.waitFor(() => {
      expect(compactDashBtn.getAttribute("aria-current")).toBe("page");
      expect(
        container.querySelector("[data-sc5-dash-active-subjects]")?.textContent,
      ).toBe("4");
      expect(container.querySelector('[role="status"]')?.textContent).toContain(
        "Dashboard",
      );
    });

    // Navigate compact Calendário & verify theme switch in compact bar
    const compactCalBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-idb-compact-nav="calendar"]',
    )!;
    await act(async () => {
      compactCalBtn.click();
    });
    await vi.waitFor(() => {
      expect(compactCalBtn.getAttribute("aria-current")).toBe("page");
      expect(
        container.querySelector("[data-sc5-month-heading]")?.textContent,
      ).toBe("Dezembro de 2026");
    });

    const compactChrome = compactCalBtn.closest("nav")?.parentElement;
    expect(compactChrome).not.toBeNull();
    const themeToggleBtn = Array.from(
      compactChrome!.querySelectorAll<HTMLButtonElement>("button"),
    ).find(
      (btn) =>
        (btn.getAttribute("role") ?? "button") === "button" &&
        btn.getAttribute("aria-label") === "Tema da prévia: mudar para Escuro",
    );
    expect(themeToggleBtn).toBeDefined();
    await act(async () => {
      themeToggleBtn!.click();
    });
    expect(
      container.querySelector(".sc5-root")?.getAttribute("data-sc5-theme"),
    ).toBe("dark");

    // Voltar ao Planejar restores focus to #sc5-idb-main with 0 DB writes
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-sc5-idb-back-to-plan]")!
        .click();
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-idb-active-section="plan"]'),
      ).not.toBeNull();
      expect(document.activeElement).toBe(
        container.querySelector("#sc5-idb-main"),
      );
    });
    expect(driver.getStats().commits).toBe(commitsAfterSeed);
  });

  it("executes guided one-time read-only copy from real studycore:v1, exports legacy JSON, confirms atomically without mutating studycore:v1, survives reload with post-copy 5.0 edits, exposes non-destructive rollback link, and roundtrips full 5.0 backup", async () => {
    const origCreateObjectURL = Object.getOwnPropertyDescriptor(
      URL,
      "createObjectURL",
    );
    const origRevokeObjectURL = Object.getOwnPropertyDescriptor(
      URL,
      "revokeObjectURL",
    );
    const exportedBlobs: Blob[] = [];
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn((blob: Blob) => {
        exportedBlobs.push(blob);
        return `blob:studycore-slice-12-${exportedBlobs.length}`;
      }),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    const fictionalLegacy = createFictionalLegacyEnvelope("2026-12-09");
    const legacyRaw = JSON.stringify(fictionalLegacy);
    window.localStorage.setItem(STUDYCORE_STORAGE_KEY, legacyRaw);

    const setSpy = vi.spyOn(Storage.prototype, "setItem");
    const removeSpy = vi.spyOn(Storage.prototype, "removeItem");
    const clearSpy = vi.spyOn(Storage.prototype, "clear");

    try {
      const driver = new InMemoryTransactionalIdbDriver();
      const controller = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );
      const allowedGuard = {
        allowed: true as const,
        originLabel: "http://127.0.0.1:3050",
      };

      await act(async () => {
        root.render(
          <IdbSchedulerPreviewApp
            guardOverride={allowedGuard}
            controllerOverride={controller}
          />,
        );
      });

      // Open Configurações
      const settingsNavBtn = await vi.waitFor(() => {
        const btn = container.querySelector<HTMLButtonElement>(
          '[data-sc5-idb-nav-section="settings"]',
        );
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        settingsNavBtn.click();
      });

      // 1. Explicit read-only discovery
      const discoverBtn = await vi.waitFor(() => {
        const btn = container.querySelector<HTMLButtonElement>(
          "[data-sc5-guided-transfer-discover]",
        );
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        discoverBtn.click();
      });

      // Verify review counts & zero commits yet
      await vi.waitFor(() => {
        expect(
          container.querySelector("[data-sc5-guided-transfer-review]"),
        ).not.toBeNull();
        expect(
          container.querySelector("[data-sc5-guided-review-subjects]")
            ?.textContent,
        ).toBe("5");
        expect(
          container.querySelector("[data-sc5-guided-review-assignments]")
            ?.textContent,
        ).toBe("5");
        expect(
          container.querySelector("[data-sc5-guided-review-assessments]")
            ?.textContent,
        ).toBe("6");
        expect(
          container.querySelector("[data-sc5-guided-review-sessions]")
            ?.textContent,
        ).toBe("4");
      });
      expect(driver.getStats().commits).toBe(0);

      // 2. Optional legacy JSON export before copying
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            "[data-sc5-guided-transfer-export-review]",
          )!
          .click();
      });
      expect(exportedBlobs.length).toBe(1);
      expect(driver.getStats().commits).toBe(0);

      // 3. Explicit confirmation -> atomic commit (rev #1), studycore:v1 untouched byte-for-byte
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            "[data-sc5-guided-transfer-confirm]",
          )!
          .click();
      });

      await vi.waitFor(() => {
        const receiptBox = container.querySelector(
          "[data-sc5-guided-transfer-receipt]",
        );
        expect(receiptBox).not.toBeNull();
        expect(receiptBox?.getAttribute("data-sc5-guided-transfer-status")).toBe(
          "in-sync",
        );
        expect(receiptBox?.textContent).toContain("Copiado na rev #1");
      });
      expect(driver.getStats().commits).toBe(1);
      expect(window.localStorage.getItem(STUDYCORE_STORAGE_KEY)).toBe(legacyRaw);
      expect(setSpy).not.toHaveBeenCalled();
      expect(removeSpy).not.toHaveBeenCalled();
      expect(clearSpy).not.toHaveBeenCalled();

      // 4. Verify non-destructive rollback link points to unchanged legacy root "/"
      const rollbackLink = container.querySelector<HTMLAnchorElement>(
        "[data-sc5-guided-rollback-reopen-legacy]",
      );
      expect(rollbackLink).not.toBeNull();
      expect(rollbackLink?.getAttribute("href")).toBe("/legado");

      // 5. Post-copy 5.0 edit (rev #2) + reload confirms both copied records, post-copy edit, and receipt survive
      const postEdit = await controller.commitCreateSubject(
        1,
        { name: "Inteligência Artificial (5.0)", color: "#6D28D9" },
        { id: "subj-50-post-copy-ui" },
      );
      expect(postEdit.ok).toBe(true);

      await act(async () => {
        root.unmount();
      });
      root = createRoot(container);
      await act(async () => {
        root.render(
          <IdbSchedulerPreviewApp
            guardOverride={allowedGuard}
            controllerOverride={controller}
          />,
        );
      });
      const settingsAfterReload = await vi.waitFor(() => {
        const btn = container.querySelector<HTMLButtonElement>(
          '[data-sc5-idb-nav-section="settings"]',
        );
        expect(btn).not.toBeNull();
        return btn!;
      });
      await act(async () => {
        settingsAfterReload.click();
      });
      await vi.waitFor(() => {
        const receiptBox = container.querySelector(
          "[data-sc5-guided-transfer-receipt]",
        );
        expect(receiptBox).not.toBeNull();
        expect(receiptBox?.getAttribute("data-sc5-guided-transfer-status")).toBe(
          "in-sync",
        );
        expect(container.textContent).toContain("6 disciplinas");
      });

      // 6. Export full 5.0 backup containing both copied & post-copy records
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            "[data-sc5-guided-transfer-export-v5]",
          )!
          .click();
      });
      await vi.waitFor(() => {
        expect(exportedBlobs.length).toBe(2);
      });
      expect(window.localStorage.getItem(STUDYCORE_STORAGE_KEY)).toBe(legacyRaw);
      expect(setSpy).not.toHaveBeenCalled();
      expect(removeSpy).not.toHaveBeenCalled();
      expect(clearSpy).not.toHaveBeenCalled();
    } finally {
      setSpy.mockRestore();
      removeSpy.mockRestore();
      clearSpy.mockRestore();
      window.localStorage.removeItem(STUDYCORE_STORAGE_KEY);
      anchorClickSpy.mockRestore();
      if (origCreateObjectURL) {
        Object.defineProperty(URL, "createObjectURL", origCreateObjectURL);
      }
      if (origRevokeObjectURL) {
        Object.defineProperty(URL, "revokeObjectURL", origRevokeObjectURL);
      }
    }
  });

  it("handles guided transfer cancel & Escape focus restoration, missing/invalid source fail-closed, and occupied destination block with zero writes", async () => {
    let liveLegacyRaw: string | null = null;
    const reader = createInMemoryReadOnlyLegacySourceReader(() => ({
      ok: true,
      raw: liveLegacyRaw,
    }));
    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const allowedGuard = {
      allowed: true as const,
      originLabel: "http://127.0.0.1:3050",
    };

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={allowedGuard}
          controllerOverride={controller}
          legacySourceReaderOverride={reader}
        />,
      );
    });

    const settingsBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-nav-section="settings"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      settingsBtn.click();
    });

    const discoverBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        "[data-sc5-guided-transfer-discover]",
      );
      expect(btn).not.toBeNull();
      return btn!;
    });

    // 1. No source
    await act(async () => {
      discoverBtn.click();
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-guided-transfer-empty="no-source"]'),
      ).not.toBeNull();
    });

    // 2. Invalid source -> fail closed with raw export button
    liveLegacyRaw = "{broken-json";
    await act(async () => {
      discoverBtn.click();
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector(
          '[data-sc5-guided-transfer-blocked="invalid-source"]',
        ),
      ).not.toBeNull();
      expect(
        container.querySelector("[data-sc5-guided-transfer-export-raw]"),
      ).not.toBeNull();
    });

    // 3. Valid source -> Review -> Cancel via Escape restores focus to discover button with 0 commits
    liveLegacyRaw = JSON.stringify(createFictionalLegacyEnvelope("2026-12-09"));
    await act(async () => {
      discoverBtn.click();
    });
    const reviewRegion = await vi.waitFor(() => {
      const el = container.querySelector<HTMLDivElement>(
        "[data-sc5-guided-transfer-review]",
      );
      expect(el).not.toBeNull();
      return el!;
    });
    await act(async () => {
      reviewRegion.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector("[data-sc5-guided-transfer-review]"),
      ).toBeNull();
      expect(document.activeElement).toBe(
        container.querySelector("[data-sc5-guided-transfer-discover]"),
      );
    });
    expect(driver.getStats().commits).toBe(0);

    // 4. Occupied destination -> blocks without overwrite or auto-merge
    await controller.commitCreateSubject(
      0,
      { name: "Disciplina Já No 5.0", color: "#2563EB" },
      { id: "occupied-50-ui" },
    );
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-sc5-guided-transfer-discover]")!
        .click();
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector(
          '[data-sc5-guided-transfer-blocked="destination-occupied"]',
        ),
      ).not.toBeNull();
      expect(
        container.querySelector("[data-sc5-guided-transfer-confirm]"),
      ).toBeNull();
    });
    expect(driver.getStats().commits).toBe(1);
  });

  it("blocks pre-commit legacy edits, handles interrupted transaction recovery, and surfaces commit-boundary & post-copy divergence on focus/storage/reload with dual exports and newer 5.0 edits preserved", async () => {
    const baseLegacy = createFictionalLegacyEnvelope("2026-12-09");
    let liveLegacyRaw: string | null = JSON.stringify(baseLegacy);
    const reader = createInMemoryReadOnlyLegacySourceReader(() => ({
      ok: true,
      raw: liveLegacyRaw,
    }));

    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const allowedGuard = {
      allowed: true as const,
      originLabel: "http://127.0.0.1:3050",
    };

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={allowedGuard}
          controllerOverride={controller}
          legacySourceReaderOverride={reader}
        />,
      );
    });

    const settingsBtn = await vi.waitFor(() => {
      const btn = container.querySelector<HTMLButtonElement>(
        '[data-sc5-idb-nav-section="settings"]',
      );
      expect(btn).not.toBeNull();
      return btn!;
    });
    await act(async () => {
      settingsBtn.click();
    });

    // 1. Review -> Legacy tab edits BEFORE Confirm -> Confirm aborts with 0 commits
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-sc5-guided-transfer-discover]")!
        .click();
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector("[data-sc5-guided-transfer-confirm]"),
      ).not.toBeNull();
    });
    const updatedLegacyBeforeConfirm = {
      ...baseLegacy,
      subjects: [
        ...baseLegacy.subjects,
        {
          id: "00000000-0000-4000-8000-000000000801",
          name: "Edição Legada Pré-Commit UI",
          color: "#0EA5E9",
          status: "active" as const,
        },
      ],
    };
    liveLegacyRaw = JSON.stringify(updatedLegacyBeforeConfirm);

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-sc5-guided-transfer-confirm]")!
        .click();
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector("[data-sc5-guided-transfer-error]")?.textContent,
      ).toContain("mudou após a revisão");
    });
    expect(driver.getStats().commits).toBe(0);

    // 2. Re-inspect -> interrupted transaction (quota-exceeded) -> 0 commits, nothing saved
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-sc5-guided-transfer-discover]")!
        .click();
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector("[data-sc5-guided-transfer-confirm]"),
      ).not.toBeNull();
    });
    driver.failNextWrite("quota-exceeded");
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-sc5-guided-transfer-confirm]")!
        .click();
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector("[data-sc5-guided-transfer-error]")?.textContent,
      ).toContain("Espaço do IndexedDB esgotado");
    });
    expect(driver.getStats().commits).toBe(0);
    expect(driver.getCommittedReceipt()).toBeNull();

    // 3. Re-inspect -> Confirm succeeds cleanly (rev #1), then newer 5.0 edit (rev #2), then post-copy legacy edit detected on window focus
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-sc5-guided-transfer-discover]")!
        .click();
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector("[data-sc5-guided-transfer-confirm]"),
      ).not.toBeNull();
    });
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-sc5-guided-transfer-confirm]")!
        .click();
    });
    await vi.waitFor(() => {
      expect(
        container
          .querySelector("[data-sc5-guided-transfer-receipt]")
          ?.getAttribute("data-sc5-guided-transfer-status"),
      ).toBe("in-sync");
    });

    // Newer 5.0 edit (rev #2)
    const newer50 = await controller.commitCreateSubject(
      1,
      { name: "Edição Mais Recente 5.0", color: "#10B981" },
      { id: "subj-newer-50-div" },
    );
    expect(newer50.ok).toBe(true);

    // Legacy tab modifies studycore:v1 AFTER copy -> window focus triggers read-only divergence detection
    liveLegacyRaw = JSON.stringify({
      ...updatedLegacyBeforeConfirm,
      subjects: [
        ...updatedLegacyBeforeConfirm.subjects,
        {
          id: "00000000-0000-4000-8000-000000000802",
          name: "Edição Legada Pós-Cópia UI",
          color: "#F59E0B",
          status: "active" as const,
        },
      ],
    });
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });

    await vi.waitFor(() => {
      const box = container.querySelector("[data-sc5-guided-transfer-receipt]");
      expect(box?.getAttribute("data-sc5-guided-transfer-status")).toBe(
        "diverged-modified",
      );
      expect(
        container.querySelector("[data-sc5-guided-divergence-legacy-counts]")
          ?.textContent,
      ).toContain("7 disc.");
      expect(
        container.querySelector("[data-sc5-guided-transfer-export-v5]"),
      ).not.toBeNull();
      expect(
        container.querySelector(
          "[data-sc5-guided-transfer-export-current-legacy]",
        ),
      ).not.toBeNull();
      expect(
        container.querySelector("[data-sc5-guided-transfer-export-baseline]"),
      ).not.toBeNull();
    });

    // Confirm zero silent recopy: 5.0 still has rev #2 with newer 5.0 subject and NOT the post-copy legacy edit
    const snap = await controller.readCommittedSnapshot();
    expect(snap.ok).toBe(true);
    if (snap.ok) {
      expect(snap.record?.revision).toBe(2);
      expect(
        snap.record?.academic.subjects.some((s) => s.id === "subj-newer-50-div"),
      ).toBe(true);
      expect(
        snap.record?.academic.subjects.some(
          (s) => s.id === "00000000-0000-4000-8000-000000000802",
        ),
      ).toBe(false);
    }
  });

  it("routes release-candidate-root legacy return and guided rollback links to /legado (not /), keeps fresh startup empty with zero unsolicited localStorage access, and keeps blocked fallback on /legado", async () => {
    const getSpy = vi.spyOn(Storage.prototype, "getItem");
    const setSpy = vi.spyOn(Storage.prototype, "setItem");

    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const allowedGuard = {
      allowed: true as const,
      originLabel: "http://127.0.0.1:3050",
    };

    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={allowedGuard}
          controllerOverride={controller}
          routeMode="release-candidate-root"
          legacyHomeHref="/legado"
        />,
      );
    });

    // Fresh candidate root starts empty (no auto-seeded demo, no auto-migration, zero localStorage reads/writes)
    await vi.waitFor(() => {
      const rootEl = container.querySelector(
        '[data-sc5-idb-route-mode="release-candidate-root"]',
      );
      expect(rootEl).not.toBeNull();
      expect(rootEl?.getAttribute("data-sc5-legacy-home-href")).toBe("/legado");
      expect(container.textContent).toContain("revisão #0");
    });
    expect(driver.getStats().commits).toBe(0);
    expect(getSpy).not.toHaveBeenCalled();
    expect(setSpy).not.toHaveBeenCalled();

    // Desktop sidebar return link points explicitly to /legado (not "/")
    const sidebarLegacyLink = container.querySelector<HTMLAnchorElement>(
      '[data-sc5-idb-back-to-legacy="sidebar"]',
    );
    expect(sidebarLegacyLink?.getAttribute("href")).toBe("/legado");

    // Open Configurações -> guided rollback link points explicitly to /legado (not "/")
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>('[data-sc5-idb-nav-section="settings"]')!
        .click();
    });
    await vi.waitFor(() => {
      const rollbackLink = container.querySelector<HTMLAnchorElement>(
        "[data-sc5-guided-rollback-reopen-legacy]",
      );
      expect(rollbackLink).not.toBeNull();
      expect(rollbackLink?.getAttribute("href")).toBe("/legado");
      expect(rollbackLink?.textContent).toContain("/legado");
    });
    expect(getSpy).not.toHaveBeenCalled();
    expect(setSpy).not.toHaveBeenCalled();

    // Guard-blocked screen on candidate root also links to /legado
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    await act(async () => {
      root.render(
        <IdbSchedulerPreviewApp
          guardOverride={{
            allowed: false,
            reason: "port-mismatch",
            title: "Porta de isolamento diferente da configurada",
            message: "Abra na porta dedicada 3050.",
          }}
          controllerOverride={controller}
          routeMode="release-candidate-root"
          legacyHomeHref="/legado"
        />,
      );
    });
    const blockedLink = container.querySelector<HTMLAnchorElement>(
      '[data-sc5-idb-back-to-legacy="blocked"]',
    );
    expect(blockedLink?.getAttribute("href")).toBe("/legado");
    expect(blockedLink?.textContent).toContain("/legado");
  });

  it("renders fail-closed ReleaseCandidateConfigErrorView on invalid candidate config with zero storage access and explicit /legado recovery link", async () => {
    const getSpy = vi.spyOn(Storage.prototype, "getItem");
    const setSpy = vi.spyOn(Storage.prototype, "setItem");

    const invalidConfig = evaluateReleaseCandidateConfig({
      candidateFlag: "1",
      idbPreviewFlag: "1",
      expectedPort: "",
    });
    expect(invalidConfig.mode).toBe("invalid-candidate-config");
    if (invalidConfig.mode !== "invalid-candidate-config") {
      throw new Error("Expected invalid-candidate-config");
    }

    await act(async () => {
      root.render(<ReleaseCandidateConfigErrorView config={invalidConfig} />);
    });

    const guardRoot = container.querySelector(
      '[data-sc5-rc-guard="invalid-config"]',
    );
    expect(guardRoot).not.toBeNull();
    expect(guardRoot?.getAttribute("data-sc5-rc-reason")).toBe(
      "missing-or-invalid-dedicated-port",
    );
    expect(container.textContent).toContain(
      "NEXT_PUBLIC_STUDYCORE_5_0_RELEASE_CANDIDATE=1",
    );
    expect(container.textContent).toContain(
      "NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT=3050",
    );
    const fallbackLink = container.querySelector<HTMLAnchorElement>(
      "[data-sc5-rc-legacy-fallback]",
    );
    expect(fallbackLink?.getAttribute("href")).toBe("/legado");
    expect(getSpy).not.toHaveBeenCalled();
    expect(setSpy).not.toHaveBeenCalled();
  });
});
