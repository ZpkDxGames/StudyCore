// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  IdbPreviewController,
  InMemoryTransactionalIdbDriver,
} from "@/features/scheduler-preview/idb-preview";
import { IdbSchedulerPreviewApp } from "@/features/scheduler-preview/idb-preview/IdbSchedulerPreviewApp";
import { DEFAULT_LEGACY_ENVELOPE_VALIDATOR } from "@/features/scheduler-preview/persistence/legacy-validator-bridge";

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
});
