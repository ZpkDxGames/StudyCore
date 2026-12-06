// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  captureGridReadingAnchor,
  computeRestoredGridScroll,
  intersectUsableBounds,
  isRectWithinUsableBounds,
} from "@/features/scheduler-preview/components/calendarContinuity";
import { computeDropdownViewportLayout } from "@/features/scheduler-preview/components/CompactSectionNav";
import { PreviewSheetSurface } from "@/features/scheduler-preview/components/primitives/PreviewSheetSurface";
import {
  computeSheetLocalScrollTop,
  SchedulerPreviewApp,
} from "@/features/scheduler-preview/SchedulerPreviewApp";

function mockViewportWidth(widthPx: number) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => {
      const minWidthMatch = query.match(/min-width:\s*(\d+)px/);
      const matches = minWidthMatch ? widthPx >= Number(minWidthMatch[1]) : false;
      return {
        matches,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      };
    },
  });
}

function mockMatchMedia(desktopMatches: boolean) {
  mockViewportWidth(desktopMatches ? 1440 : 390);
}

function findButtonByText(root: ParentNode, text: string): HTMLButtonElement | null {
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>("button"));
  return buttons.find((btn) => btn.textContent?.includes(text)) ?? null;
}

function setFieldValue(
  element: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
  value: string,
) {
  const proto =
    element instanceof HTMLSelectElement
      ? HTMLSelectElement.prototype
      : element instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  setter?.call(element, value);
  element.dispatchEvent(
    new Event(element instanceof HTMLSelectElement ? "change" : "input", {
      bubbles: true,
    }),
  );
}

describe("SchedulerPreviewApp isolated conflict -> move -> undo workflow", () => {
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
    window.history.replaceState(null, "", "/");
    vi.restoreAllMocks();
  });

  it("stays strictly in-memory with zero localStorage reads or writes across opt-in load, move, undo, and empty-day navigation", async () => {
    const getItemSpy = vi.spyOn(Storage.prototype, "getItem");
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");
    const removeItemSpy = vi.spyOn(Storage.prototype, "removeItem");
    const clearSpy = vi.spyOn(Storage.prototype, "clear");

    await act(async () => {
      root.render(<SchedulerPreviewApp />);
    });

    // Starts in opt-in empty state without fictional data preloaded
    expect(container.textContent).toContain("Carregar semana fictícia");
    expect(container.querySelectorAll("[data-sc5-event-id], [data-sc5-agenda-event]")).toHaveLength(0);
    expect(findButtonByText(container, "Revisar conflito")).toBeNull();
    expect(findButtonByText(container, "Mover bloco de estudo")).toBeNull();

    // 1. Opt in to load the fictional week fixture
    const loadBtn = findButtonByText(container, "Carregar semana fictícia");
    expect(loadBtn).not.toBeNull();
    await act(async () => {
      loadBtn!.click();
    });

    // Computed 14:00–15:00 conflict and 16:00–17:30 proposal appear
    const wednesday = container.querySelector('[data-sc5-day-column="2026-12-09"]');
    for (const [id, time] of [
      ["class-lab-dados", "14:00–16:00"],
      ["study-revisao-calculo-wed", "13:30–15:00"],
    ]) {
      const event = wednesday?.querySelector(`button[data-sc5-event-id="${id}"][data-has-conflict="true"]`);
      expect(event?.getAttribute("aria-label")).toContain(time);
    }
    expect(container.querySelector('aside [aria-label*="se sobrepõem das 14:00–15:00"]')).not.toBeNull();
    expect(container.textContent).toContain("Laboratório de dados");
    expect(container.textContent).toContain("14:00–15:00");
    expect(container.textContent).toContain("16:00–17:30");

    // 2. Confirm reschedule of the Study Block
    const confirmBtn = findButtonByText(container, "Mover bloco de estudo");
    expect(confirmBtn).not.toBeNull();
    await act(async () => {
      confirmBtn!.click();
    });

    expect(container.textContent).toContain("Conflito resolvido");
    expect(container.textContent).toContain("Desfazer movimentação");
    const liveRegion = container.querySelector('[role="status"][aria-live="polite"]');
    expect(liveRegion?.textContent).toContain("16:00–17:30");

    // 3. Undo and visibly restore the 14:00–15:00 overlap
    const undoBtn = findButtonByText(container, "Desfazer movimentação");
    expect(undoBtn).not.toBeNull();
    await act(async () => {
      undoBtn!.click();
    });

    expect(container.textContent).toContain("14:00–15:00");
    expect(findButtonByText(container, "Mover bloco de estudo")).not.toBeNull();
    expect(liveRegion?.textContent).toContain("13:30–15:00");

    // 4. Select Sunday Dec 13 -> empty-day state
    const sundayHeader = container.querySelector<HTMLButtonElement>(
      '[data-sc5-week-header="2026-12-13"]',
    );
    expect(sundayHeader).not.toBeNull();
    await act(async () => {
      sundayHeader!.click();
    });
    expect(container.textContent).toContain("Dia livre");

    // 5. Navigate to next week -> recurring Wed Lab appears with zero conflict
    const nextWeekBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Próxima semana"]',
    );
    expect(nextWeekBtn).not.toBeNull();
    await act(async () => {
      nextWeekBtn!.click();
    });
    expect(container.textContent).toContain("14–20 de dezembro");
    expect(container.textContent).toContain("Laboratório de dados");
    expect(container.textContent).not.toContain("14:00–15:00");

    // Verify ZERO localStorage access occurred
    expect(getItemSpy).not.toHaveBeenCalled();
    expect(setItemSpy).not.toHaveBeenCalled();
    expect(removeItemSpy).not.toHaveBeenCalled();
    expect(clearSpy).not.toHaveBeenCalled();
  });

  it("renders Study B compact week strip and opens conflict details in an accessible sheet on phone viewports", async () => {
    mockMatchMedia(false);

    await act(async () => {
      root.render(<SchedulerPreviewApp defaultFixtureLoaded />);
    });

    // Thin week strip tablist is rendered (no cramped 7-column clock grid)
    expect(container.querySelector('[role="tablist"]')).not.toBeNull();
    expect(container.textContent).toContain("9 de dezembro");
    expect(container.textContent).toContain("14:00–15:00 em conflito");

    // Open accessible sheet via "Revisar conflito"
    const reviewBtn = findButtonByText(container, "Revisar conflito");
    expect(reviewBtn).not.toBeNull();
    await act(async () => {
      reviewBtn!.click();
    });

    // Radix Dialog sheet is rendered in document.body portal
    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain("14:00–15:00");
    expect(dialog?.textContent).toContain("16:00–17:30");

    // Confirm move from inside the sheet
    const moveBtn = findButtonByText(dialog!, "Mover bloco de estudo");
    expect(moveBtn).not.toBeNull();
    await act(async () => {
      moveBtn!.click();
    });
    expect(dialog?.textContent).toContain("Conflito resolvido");

    // Undo from inside the sheet
    const undoBtn = findButtonByText(dialog!, "Desfazer movimentação");
    expect(undoBtn).not.toBeNull();
    await act(async () => {
      undoBtn!.click();
    });
    expect(dialog?.textContent).toContain("14:00–15:00");
  });
  it.each([true, false])("returns focus to the current agenda control after move (undo=%s)", async (undo) => {
    mockMatchMedia(false);
    await act(async () => root.render(<SchedulerPreviewApp defaultFixtureLoaded />));
    const click = async (scope: ParentNode, label: string) => {
      const button = findButtonByText(scope, label);
      expect(button).not.toBeNull();
      await act(async () => button!.click());
    };
    await click(container, "Revisar conflito");
    const dialog = document.querySelector('[role="dialog"]')!;
    await click(dialog, "Mover bloco de estudo");
    if (undo) await click(dialog, "Desfazer movimentação");
    const target = container.querySelector(undo
      ? "[data-sc5-conflict-trigger]"
      : '[data-sc5-agenda-event="class-lab-dados"][aria-pressed="true"]');
    expect(target).not.toBeNull();
    const close = dialog.querySelector<HTMLButtonElement>('[aria-label="Fechar detalhes"]')!;
    await act(async () => close.click());
    await vi.waitFor(() => expect(document.activeElement).toBe(target));
  });

  it("surfaces fictional demo labeling, computed overlap band, Before -> After summary, and Resolver conflito jump on desktop", async () => {
    mockMatchMedia(true);

    await act(async () => {
      root.render(<SchedulerPreviewApp defaultFixtureLoaded />);
    });

    // Clear demo labeling and anchored day context in header
    expect(container.textContent).toContain("Demonstração fictícia · em memória");
    expect(container.textContent).toContain("Em foco: Quarta-feira, 9 de dezembro");

    // Header conflict status + computed overlap intersection band + Before -> After card
    expect(container.querySelector('[data-sc5-week-status="conflict"]')?.textContent).toContain("1 conflito");
    expect(container.querySelector('[data-sc5-day-column="2026-12-09"] [data-sc5-overlap-band]')).not.toBeNull();
    const beforeAfter = container.querySelector("[data-sc5-before-after]");
    expect(beforeAfter?.textContent).toContain("13:30–15:00");
    expect(beforeAfter?.textContent).toContain("16:00–17:30");
    expect(beforeAfter?.textContent).toContain("Fixa · semanal");
    expect(beforeAfter?.textContent).toContain("Movível");

    // Navigate away to Sunday Dec 13, then jump straight back via header "Resolver conflito"
    const sundayHeader = container.querySelector<HTMLButtonElement>('[data-sc5-week-header="2026-12-13"]');
    expect(sundayHeader).not.toBeNull();
    await act(async () => {
      sundayHeader!.click();
    });
    expect(container.textContent).toContain("Em foco: Domingo, 13 de dezembro");

    const jumpBtn = container.querySelector<HTMLButtonElement>("[data-sc5-header-conflict-action]");
    expect(jumpBtn).not.toBeNull();
    await act(async () => {
      jumpBtn!.click();
    });
    expect(container.textContent).toContain("Em foco: Quarta-feira, 9 de dezembro");
    expect(container.querySelector("[data-sc5-before-after]")).not.toBeNull();

    // Resolving transitions header status to clear and removes overlap band; undo restores both
    const confirmBtn = findButtonByText(container, "Mover bloco de estudo");
    expect(confirmBtn).not.toBeNull();
    await act(async () => {
      confirmBtn!.click();
    });
    expect(container.querySelector('[data-sc5-week-status="clear"]')?.textContent).toContain(
      "Sem conflitos na semana",
    );
    expect(container.querySelector('[data-sc5-day-column="2026-12-09"] [data-sc5-overlap-band]')).toBeNull();

    const undoBtn = findButtonByText(container, "Desfazer movimentação");
    expect(undoBtn).not.toBeNull();
    await act(async () => {
      undoBtn!.click();
    });
    expect(container.querySelector('[data-sc5-week-status="conflict"]')).not.toBeNull();
    expect(container.querySelector('[data-sc5-day-column="2026-12-09"] [data-sc5-overlap-band]')).not.toBeNull();
  });

  it("jumps to conflict and opens the mobile inspector sheet from the header action on phone viewports", async () => {
    mockMatchMedia(false);

    await act(async () => {
      root.render(<SchedulerPreviewApp defaultFixtureLoaded />);
    });

    // Switch to Sunday Dec 13 on the compact strip
    const sundayTab = container.querySelector<HTMLButtonElement>('[data-sc5-strip-day="2026-12-13"]');
    expect(sundayTab).not.toBeNull();
    await act(async () => {
      sundayTab!.click();
    });
    expect(container.textContent).toContain("13 de dezembro");

    // Click header "Resolver conflito" -> switches back to Wed Dec 9 and opens dialog with Before -> After card
    const jumpBtn = container.querySelector<HTMLButtonElement>("[data-sc5-header-conflict-action]");
    expect(jumpBtn).not.toBeNull();
    await act(async () => {
      jumpBtn!.focus();
      jumpBtn!.click();
    });

    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.querySelector("[data-sc5-before-after]")?.textContent).toContain("16:00–17:30");

    // Resolve inside sheet and close -> header conflict trigger was replaced by the sole Plan banner Undo button
    const moveBtn = findButtonByText(dialog!, "Mover bloco de estudo");
    expect(moveBtn).not.toBeNull();
    await act(async () => {
      moveBtn!.focus();
      moveBtn!.click();
    });
    const closeBtn = dialog!.querySelector<HTMLButtonElement>('[aria-label="Fechar detalhes"]');
    expect(closeBtn).not.toBeNull();
    await act(async () => {
      closeBtn!.focus();
      closeBtn!.click();
    });
    const bannerUndo = container.querySelector<HTMLButtonElement>(
      '[data-sc5-undo-action="banner"]',
    );
    expect(bannerUndo).not.toBeNull();
    expect(document.querySelectorAll("[data-sc5-undo-action]")).toHaveLength(1);
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
      expect(document.activeElement).toBe(bannerUndo);
      expect(document.activeElement?.isConnected).toBe(true);
    });
  });

  it("keeps week grid, day panel, inspector, and single status slot mounted without remount flashes across day clicks, rapid week nav, move, and undo", async () => {
    mockMatchMedia(true);

    await act(async () => {
      root.render(<SchedulerPreviewApp defaultFixtureLoaded />);
    });

    // CSS-driven responsive shells match between SSR and hydration at >=1280px (xl) without mount/unmount swaps
    expect(container.querySelector("[data-sc5-compact-bar]")?.className).toContain("xl:hidden");
    expect(container.querySelector("[data-sc5-desktop-week-shell]")?.className).toContain("xl:flex");
    expect(container.querySelector("[data-sc5-compact-agenda-shell]")?.className).toContain("xl:hidden");

    const gridBody = container.querySelector("[data-sc5-week-grid-body]");
    const wedColumn = container.querySelector('[data-sc5-day-column="2026-12-09"]');
    const focusBody = container.querySelector("[data-sc5-focus-day-body]");
    expect(gridBody).not.toBeNull();
    expect(wedColumn).not.toBeNull();
    expect(focusBody).not.toBeNull();

    // Same-week day clicks must NOT remount the 7-day clock grid or its columns
    for (const date of ["2026-12-07", "2026-12-13", "2026-12-09"]) {
      const headerBtn = container.querySelector<HTMLButtonElement>(`[data-sc5-week-header="${date}"]`);
      expect(headerBtn).not.toBeNull();
      await act(async () => {
        headerBtn!.click();
      });
      expect(container.querySelector("[data-sc5-week-grid-body]")).toBe(gridBody);
      expect(container.querySelector("[data-sc5-focus-day-body]")).toBe(focusBody);
    }
    expect(container.querySelector('[data-sc5-day-column="2026-12-09"]')).toBe(wedColumn);

    // Rapid repeat week navigation keeps grid body and weekday column shells mounted
    const nextWeekBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Próxima semana"]')!;
    const prevWeekBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Semana anterior"]')!;
    for (let i = 0; i < 3; i += 1) {
      await act(async () => {
        nextWeekBtn.click();
      });
    }
    for (let i = 0; i < 3; i += 1) {
      await act(async () => {
        prevWeekBtn.click();
      });
    }
    expect(container.querySelector("[data-sc5-week-grid-body]")).toBe(gridBody);
    expect(container.querySelector('[data-sc5-day-column="2026-12-09"]')).toBe(wedColumn);

    // Switching events, moving, and undoing on a populated day keeps inspector body mounted
    const inspectorBody = container.querySelector("aside [data-sc5-inspector-body]");
    expect(inspectorBody).not.toBeNull();
    const otherEvent = container.querySelector<HTMLButtonElement>(
      'button[data-sc5-event-id="class-calculo-wed"]',
    );
    expect(otherEvent).not.toBeNull();
    await act(async () => {
      otherEvent!.click();
    });
    expect(container.querySelector("aside [data-sc5-inspector-body]")).toBe(inspectorBody);

    // Resolving and undoing keep a single stable status slot (zero stacked second banner)
    const labEvent = container.querySelector<HTMLButtonElement>(
      'button[data-sc5-event-id="class-lab-dados"]',
    );
    await act(async () => {
      labEvent!.click();
    });
    expect(container.querySelectorAll("[data-sc5-week-status]")).toHaveLength(1);

    const confirmBtn = findButtonByText(container, "Mover bloco de estudo")!;
    await act(async () => {
      confirmBtn.click();
    });
    expect(container.querySelectorAll("[data-sc5-week-status]")).toHaveLength(1);
    expect(container.querySelector('[data-sc5-week-status="clear"]')?.getAttribute("role")).toBe("region");
    expect(container.querySelector("aside [data-sc5-inspector-body]")).toBe(inspectorBody);

    const undoBtn = findButtonByText(container, "Desfazer movimentação")!;
    await act(async () => {
      undoBtn.click();
    });
    expect(container.querySelectorAll("[data-sc5-week-status]")).toHaveLength(1);
    expect(container.querySelector('[data-sc5-week-status="conflict"]')).not.toBeNull();
  });

  it("keeps visible label tokens inside accessible names across all 17 desktop week buttons and 7 week-strip tabs", async () => {
    mockMatchMedia(true);

    await act(async () => {
      root.render(<SchedulerPreviewApp defaultFixtureLoaded />);
    });

    const normalizeLabel = (value: string) =>
      value
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();

    const getVisibleButtonText = (button: HTMLElement): string => {
      const clone = button.cloneNode(true) as HTMLElement;
      clone.querySelectorAll('[aria-hidden="true"], .sr-only').forEach((node) => node.remove());
      return clone.textContent ?? "";
    };

    const dayHeaders = Array.from(
      container.querySelectorAll<HTMLButtonElement>("[data-sc5-desktop-week-shell] [data-sc5-week-header]"),
    );
    const eventButtons = Array.from(
      container.querySelectorAll<HTMLButtonElement>("[data-sc5-desktop-week-shell] [data-sc5-event-id]"),
    );
    const stripTabs = Array.from(
      container.querySelectorAll<HTMLButtonElement>('[data-sc5-compact-agenda-shell] [role="tab"]'),
    );

    expect(dayHeaders).toHaveLength(7);
    expect(eventButtons).toHaveLength(10);
    expect(stripTabs).toHaveLength(7);

    // Day headers and strip tabs compute accessible name from native text + sr-only (no mismatch override)
    for (const header of dayHeaders) {
      expect(header.getAttribute("aria-label")).toBeNull();
      expect(header.textContent).toContain("de dezembro");
    }
    for (const tab of stripTabs) {
      expect(tab.getAttribute("aria-label")).toBeNull();
      expect(tab.textContent).toContain("de dezembro");
    }

    // Every desktop event button's aria-label must contain its normalized visible text verbatim
    for (const eventBtn of eventButtons) {
      const ariaLabel = eventBtn.getAttribute("aria-label");
      expect(ariaLabel).not.toBeNull();
      const visibleNorm = normalizeLabel(getVisibleButtonText(eventBtn));
      const ariaNorm = normalizeLabel(ariaLabel!);
      expect(visibleNorm.length).toBeGreaterThan(0);
      expect(ariaNorm).toContain(visibleNorm);
    }
  });

  it("offers labeled Claro, Escuro, and OLED ephemeral theme controls on desktop and compact screens with zero localStorage access", async () => {
    const getItemSpy = vi.spyOn(Storage.prototype, "getItem");
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");

    mockMatchMedia(true);
    await act(async () => {
      root.render(<SchedulerPreviewApp defaultFixtureLoaded />);
    });

    const previewRoot = container.querySelector<HTMLElement>(".sc5-root");
    expect(previewRoot?.getAttribute("data-sc5-theme")).toBe("light");

    for (const variant of ["sidebar", "compact"] as const) {
      const group = container.querySelector(`[data-sc5-theme-control="${variant}"]`);
      expect(group).not.toBeNull();
      const buttons = Array.from(group!.querySelectorAll<HTMLButtonElement>("button"));
      expect(buttons.map((b) => b.textContent?.trim())).toEqual(["Claro", "Escuro", "OLED"]);
    }

    // Switch through Escuro -> OLED -> Claro via compact control and verify desktop stays in sync
    const compactOled = container.querySelector<HTMLButtonElement>(
      '[data-sc5-theme-control="compact"] [data-sc5-theme-option="oled"]',
    )!;
    await act(async () => {
      compactOled.click();
    });
    expect(previewRoot?.getAttribute("data-sc5-theme")).toBe("oled");
    expect(
      container
        .querySelector('[data-sc5-theme-control="sidebar"] [data-sc5-theme-option="oled"]')
        ?.getAttribute("aria-pressed"),
    ).toBe("true");

    const sidebarDark = container.querySelector<HTMLButtonElement>(
      '[data-sc5-theme-control="sidebar"] [data-sc5-theme-option="dark"]',
    )!;
    await act(async () => {
      sidebarDark.click();
    });
    expect(previewRoot?.getAttribute("data-sc5-theme")).toBe("dark");
    expect(
      container
        .querySelector('[data-sc5-theme-control="compact"] [data-sc5-theme-option="dark"]')
        ?.getAttribute("aria-pressed"),
    ).toBe("true");

    expect(getItemSpy).not.toHaveBeenCalled();
    expect(setItemSpy).not.toHaveBeenCalled();
  });

  it("preserves mobile sheet mount and internal keyboard focus across move and undo without animated overlay blur", async () => {
    mockMatchMedia(false);

    await act(async () => {
      root.render(<SchedulerPreviewApp defaultFixtureLoaded />);
    });

    const reviewBtn = findButtonByText(container, "Revisar conflito")!;
    await act(async () => {
      reviewBtn.click();
    });

    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"]');
    const overlay = document.body.querySelector<HTMLElement>(".sc5-sheet-overlay");
    const sheetInspector = dialog?.querySelector<HTMLElement>("[data-sc5-inspector-body]");
    expect(dialog).not.toBeNull();
    expect(overlay).not.toBeNull();
    expect(overlay?.className).not.toContain("backdrop-blur");
    expect(sheetInspector).not.toBeNull();

    // Move inside sheet -> sheet and inspector do NOT remount; focus moves to Undo inside sheet
    const moveBtn = findButtonByText(dialog!, "Mover bloco de estudo")!;
    await act(async () => {
      moveBtn.click();
    });
    expect(document.body.querySelector('[role="dialog"]')).toBe(dialog);
    expect(dialog?.querySelector("[data-sc5-inspector-body]")).toBe(sheetInspector);
    await vi.waitFor(() => {
      expect(dialog!.contains(document.activeElement)).toBe(true);
      expect(document.activeElement?.textContent).toContain("Desfazer movimentação");
    });

    // Undo inside sheet -> sheet and inspector still do NOT remount; focus returns to Confirm inside sheet
    const undoBtn = findButtonByText(dialog!, "Desfazer movimentação")!;
    await act(async () => {
      undoBtn.click();
    });
    expect(document.body.querySelector('[role="dialog"]')).toBe(dialog);
    expect(dialog?.querySelector("[data-sc5-inspector-body]")).toBe(sheetInspector);
    await vi.waitFor(() => {
      expect(dialog!.contains(document.activeElement)).toBe(true);
      expect(document.activeElement?.textContent).toContain("Mover bloco de estudo");
    });

    // Close -> focus returns to visible conflict trigger
    const closeBtn = dialog!.querySelector<HTMLButtonElement>('[aria-label="Fechar detalhes"]')!;
    await act(async () => {
      closeBtn.click();
    });
    const conflictTrigger = container.querySelector("[data-sc5-conflict-trigger]");
    expect(conflictTrigger).not.toBeNull();
    await vi.waitFor(() => expect(document.activeElement).toBe(conflictTrigger));
  });

  it("uses compact agenda/week strip and accessible xl:hidden sheet at 1024px intermediate width, switching to inline desktop grid at 1280px+", async () => {
    // At 1024px (<1280px xl threshold), compact agenda + accessible sheet handles conflict inspection
    mockViewportWidth(1024);
    await act(async () => {
      root.render(<SchedulerPreviewApp defaultFixtureLoaded />);
    });

    const sidebar = container.querySelector('aside[aria-label="Navegação e controles da prévia"]');
    const desktopInspector = container.querySelector(
      'aside[aria-label="Detalhes do compromisso e resolução de conflitos"]',
    );
    expect(sidebar?.className).toContain("xl:flex");
    expect(sidebar?.className).not.toContain("lg:flex");
    expect(desktopInspector?.className).toContain("xl:block");
    expect(desktopInspector?.className).not.toContain("lg:block");

    // Clicking Revisar conflito at 1024px opens the accessible sheet (styled xl:hidden, not lg:hidden)
    const reviewBtn = findButtonByText(container, "Revisar conflito")!;
    expect(reviewBtn).not.toBeNull();
    await act(async () => {
      reviewBtn.click();
    });

    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.className).toContain("xl:hidden");
    expect(dialog?.className).not.toContain("lg:hidden");

    // Closing restores focus back to the conflict trigger
    const closeBtn = dialog!.querySelector<HTMLButtonElement>('[aria-label="Fechar detalhes"]')!;
    await act(async () => {
      closeBtn.click();
    });
    await vi.waitFor(() => expect(document.activeElement).toBe(reviewBtn));

    // At 1280px (>= xl threshold), clicking an event stays in persistent side inspector without opening sheet
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    mockViewportWidth(1280);
    await act(async () => {
      root.render(<SchedulerPreviewApp defaultFixtureLoaded />);
    });
    const wedEvent = container.querySelector<HTMLButtonElement>(
      'button[data-sc5-event-id="class-lab-dados"]',
    )!;
    await act(async () => {
      wedEvent.click();
    });
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
  });

  it("renders a solid sticky action footer with before/after times and scroll padding in the 390px conflict sheet without altering desktop aside", async () => {
    mockViewportWidth(390);
    await act(async () => {
      root.render(<SchedulerPreviewApp defaultFixtureLoaded />);
    });

    // Desktop aside never uses the compact sticky sheet footer
    expect(container.querySelector("aside [data-sc5-sheet-action-footer]")).toBeNull();

    const reviewBtn = findButtonByText(container, "Revisar conflito")!;
    await act(async () => {
      reviewBtn.click();
    });

    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialog.className).toContain("sc5-sheet-scroll");

    const moveFooter = dialog.querySelector<HTMLElement>('[data-sc5-sheet-action-footer="move"]');
    expect(moveFooter).not.toBeNull();
    expect(moveFooter?.className).toContain("sc5-sheet-sticky-footer");
    expect(moveFooter?.textContent).toContain("13:30–15:00");
    expect(moveFooter?.textContent).toContain("16:00–17:30");
    expect(moveFooter?.textContent).toContain("Mover bloco de estudo");

    // Confirming move transitions sticky footer to Undo while keeping focus inside dialog
    const moveBtn = findButtonByText(moveFooter!, "Mover bloco de estudo")!;
    await act(async () => {
      moveBtn.click();
    });

    const undoFooter = dialog.querySelector<HTMLElement>('[data-sc5-sheet-action-footer="undo"]');
    expect(undoFooter).not.toBeNull();
    expect(undoFooter?.className).toContain("sc5-sheet-sticky-footer");
    expect(undoFooter?.textContent).toContain("13:30–15:00");
    expect(undoFooter?.textContent).toContain("16:00–17:30");
    expect(undoFooter?.textContent).toContain("Desfazer movimentação");
    await vi.waitFor(() => {
      expect(undoFooter!.contains(document.activeElement)).toBe(true);
    });
  });

  it("supports opt-in empty state, real Activities CRUD with Zod validation, filters, and live schedule sync with zero localStorage access", async () => {
    const getItemSpy = vi.spyOn(Storage.prototype, "getItem");
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");

    mockViewportWidth(1440);
    await act(async () => {
      root.render(<SchedulerPreviewApp />);
    });

    // Switch to Atividades before opt-in -> shows honest opt-in empty state
    const navAssignments = container.querySelector<HTMLButtonElement>(
      '[data-sc5-nav-section="assignments"]',
    )!;
    expect(navAssignments).not.toBeNull();
    await act(async () => {
      navAssignments.click();
    });
    expect(
      container.querySelector('[data-sc5-daily-assignments="unloaded"]'),
    ).not.toBeNull();

    // Load fictional scenario from inside Atividades
    const loadBtn = findButtonByText(container, "Carregar semana fictícia")!;
    expect(loadBtn).not.toBeNull();
    await act(async () => {
      loadBtn.click();
    });
    expect(
      container.querySelector('[data-sc5-daily-assignments="loaded"]'),
    ).not.toBeNull();
    expect(container.querySelectorAll("[data-sc5-assignment-id]")).toHaveLength(4);

    // Filter by Atrasadas -> only Lista 04 — Séries e Integrais appears
    const overdueTab = container.querySelector<HTMLButtonElement>(
      '[data-sc5-assignment-filter="overdue"]',
    )!;
    await act(async () => {
      overdueTab.click();
    });
    const overdueRows = container.querySelectorAll("[data-sc5-assignment-id]");
    expect(overdueRows).toHaveLength(1);
    expect(overdueRows[0]?.textContent).toContain("Lista 04 — Séries e Integrais");

    // Return to Todas
    const allTab = container.querySelector<HTMLButtonElement>(
      '[data-sc5-assignment-filter="all"]',
    )!;
    await act(async () => {
      allTab.click();
    });

    // Create a new assignment: first submit empty title to verify inline Zod validation
    const addBtn = container.querySelector<HTMLButtonElement>(
      "[data-sc5-add-assignment]",
    )!;
    await act(async () => {
      addBtn.click();
    });
    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialog).not.toBeNull();
    const saveBtn = findButtonByText(dialog, "Criar atividade")!;
    expect(saveBtn).not.toBeNull();
    await act(async () => {
      saveBtn.click();
    });
    expect(dialog.querySelector("#sc5-asgn-title-error")?.textContent).toContain(
      "título da atividade",
    );

    // Fill valid fields due on 2026-12-09 and submit
    const titleInput = dialog.querySelector<HTMLInputElement>("#sc5-asgn-title")!;
    const dateInput = dialog.querySelector<HTMLInputElement>("#sc5-asgn-dueDate")!;
    await act(async () => {
      setFieldValue(titleInput, "Entrega prática de IA");
      setFieldValue(dateInput, "2026-12-09");
    });
    await act(async () => {
      saveBtn.click();
    });
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect(container.querySelector("main")?.textContent).toContain(
      "Entrega prática de IA",
    );

    // Verify live sync to Planejar on 2026-12-09 all-day lane
    const navPlan = container.querySelector<HTMLButtonElement>(
      '[data-sc5-nav-section="plan"]',
    )!;
    await act(async () => {
      navPlan.click();
    });
    expect(container.querySelector("main")?.textContent).toContain(
      "Entrega prática de IA",
    );

    // Return to Atividades, complete the new activity, and verify it disappears from Planejar (zero stale work)
    await act(async () => {
      navAssignments.click();
    });
    const createdRow = Array.from(
      container.querySelectorAll<HTMLElement>("[data-sc5-assignment-id]"),
    ).find((row) => row.textContent?.includes("Entrega prática de IA"))!;
    expect(createdRow).not.toBeNull();
    const createdId = createdRow.getAttribute("data-sc5-assignment-id")!;
    const toggleBtn = createdRow.querySelector<HTMLButtonElement>(
      `[data-sc5-toggle-assignment="${createdId}"]`,
    )!;
    await act(async () => {
      toggleBtn.click();
    });
    expect(
      container
        .querySelector(`[data-sc5-assignment-id="${createdId}"]`)
        ?.getAttribute("data-sc5-assignment-status"),
    ).toBe("completed");

    await act(async () => {
      navPlan.click();
    });
    expect(container.querySelector("main")?.textContent).not.toContain(
      "Entrega prática de IA",
    );

    // Return to Atividades and delete via accessible confirmation dialog (cancel keeps, confirm deletes)
    await act(async () => {
      navAssignments.click();
    });
    const deleteBtn = container.querySelector<HTMLButtonElement>(
      `[data-sc5-delete-assignment="${createdId}"]`,
    )!;
    await act(async () => {
      deleteBtn.click();
    });
    const alertDialog = document.body.querySelector<HTMLElement>('[role="alertdialog"]')!;
    expect(alertDialog).not.toBeNull();
    const cancelDelete = findButtonByText(alertDialog, "Cancelar")!;
    expect(cancelDelete).not.toBeNull();
    await act(async () => {
      cancelDelete.click();
    });
    expect(
      container.querySelector(`[data-sc5-assignment-id="${createdId}"]`),
    ).not.toBeNull();

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(`[data-sc5-delete-assignment="${createdId}"]`)!
        .click();
    });
    const confirmAlertDialog = document.body.querySelector<HTMLElement>(
      '[role="alertdialog"]',
    )!;
    const confirmDelete = findButtonByText(confirmAlertDialog, "Confirmar exclusão")!;
    expect(confirmDelete).not.toBeNull();
    await act(async () => {
      confirmDelete.click();
    });
    expect(
      container.querySelector(`[data-sc5-assignment-id="${createdId}"]`),
    ).toBeNull();

    expect(getItemSpy).not.toHaveBeenCalled();
    expect(setItemSpy).not.toHaveBeenCalled();
    window.history.replaceState(null, "", "/");
  });

  it("computes deterministic in-app assessment reminders pointing to the exact record, jumps to the schedule day, and recalculates on date shift", async () => {
    mockViewportWidth(1440);
    await act(async () => {
      root.render(<SchedulerPreviewApp defaultFixtureLoaded />);
    });

    // Open Avaliações via sidebar navigation
    const navAssessments = container.querySelector<HTMLButtonElement>(
      '[data-sc5-nav-section="assessments"]',
    )!;
    await act(async () => {
      navAssessments.click();
    });

    const remindersRegion = container.querySelector(
      "[data-sc5-assessment-reminders]",
    )!;
    expect(remindersRegion).not.toBeNull();
    const reminderCards = remindersRegion.querySelectorAll("[data-sc5-reminder-id]");
    expect(reminderCards).toHaveLength(2);
    expect(remindersRegion.textContent).toContain("Prova de cálculo");
    expect(remindersRegion.textContent).toContain("Em 2 dias");
    expect(remindersRegion.textContent).toContain("Defesa prática — Lab 3");
    expect(remindersRegion.textContent).toContain("Em 6 dias");
    // Past assessment is NOT shown in upcoming reminders
    expect(remindersRegion.textContent).not.toContain("Prova 1 — Estruturas");

    // Honest out-of-scope notice points to legacy /avaliacoes
    expect(container.querySelector('a[href="/avaliacoes"]')).not.toBeNull();

    // Clicking Abrir detalhes on Defesa prática — Lab 3 shows the exact same record in the detail pane
    const detailsBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-reminder-details="assessment-defesa-lab-bd"]',
    )!;
    await act(async () => {
      detailsBtn.click();
    });
    const detailPane = container.querySelector("[data-sc5-assessment-detail]")!;
    expect(detailPane.textContent).toContain("Defesa prática — Lab 3");
    expect(detailPane.textContent).toContain("15/12/2026");
    expect(detailPane.textContent).toContain("15:00–16:30");
    expect(detailPane.textContent).toContain("Lab 3");

    // Clicking Ver na agenda on Prova de cálculo jumps straight to Planejar on 2026-12-11
    const jumpBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-reminder-schedule="assessment-prova-calc-fri"]',
    )!;
    await act(async () => {
      jumpBtn.click();
    });
    expect(
      container.querySelector(".sc5-root")?.getAttribute("data-sc5-active-section"),
    ).toBe("plan");
    expect(container.textContent).toContain("Em foco: Sexta-feira, 11 de dezembro");

    // Return to Avaliações and switch reminder anchor to Dia selecionado (2026-12-11) -> Prova de cálculo becomes Hoje
    await act(async () => {
      navAssessments.click();
    });
    const selectedDateAnchorBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-reminder-anchor="selected_date"]',
    )!;
    await act(async () => {
      selectedDateAnchorBtn.click();
    });
    const shiftedCard = container.querySelector(
      '[data-sc5-reminder-id="assessment-prova-calc-fri"]',
    )!;
    expect(shiftedCard.textContent).toContain("Hoje");
    window.history.replaceState(null, "", "/");
  });

  it("preserves in-memory edits across browser Back/Forward navigation and resets cleanly on Restaurar cenário inicial", async () => {
    mockViewportWidth(1440);
    await act(async () => {
      root.render(<SchedulerPreviewApp defaultFixtureLoaded />);
    });

    // Move study block in Planejar
    const confirmBtn = findButtonByText(container, "Mover bloco de estudo")!;
    await act(async () => {
      confirmBtn.click();
    });
    expect(container.textContent).toContain("Sem conflitos na semana");

    // Switch to Atividades and complete Lista 05
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>('[data-sc5-nav-section="assignments"]')!
        .click();
    });
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          '[data-sc5-toggle-assignment="asgn-lista-05-ed"]',
        )!
        .click();
    });
    expect(
      container
        .querySelector('[data-sc5-assignment-id="asgn-lista-05-ed"]')
        ?.getAttribute("data-sc5-assignment-status"),
    ).toBe("completed");

    // Simulate browser Back to Planejar via popstate -> in-memory move and activity edit remain intact
    await act(async () => {
      window.dispatchEvent(
        new PopStateEvent("popstate", { state: { sc5Section: "plan" } }),
      );
    });
    expect(
      container.querySelector(".sc5-root")?.getAttribute("data-sc5-active-section"),
    ).toBe("plan");
    expect(container.textContent).toContain("Sem conflitos na semana");

    // Simulate Forward back to Atividades -> completed status is still intact
    await act(async () => {
      window.dispatchEvent(
        new PopStateEvent("popstate", { state: { sc5Section: "assignments" } }),
      );
    });
    expect(
      container
        .querySelector('[data-sc5-assignment-id="asgn-lista-05-ed"]')
        ?.getAttribute("data-sc5-assignment-status"),
    ).toBe("completed");

    // Click Restaurar cenário inicial -> Lista 05 returns to pending and conflict returns in Planejar
    const resetBtn = findButtonByText(container, "Restaurar cenário inicial")!;
    expect(resetBtn).not.toBeNull();
    await act(async () => {
      resetBtn.click();
    });
    expect(
      container
        .querySelector('[data-sc5-assignment-id="asgn-lista-05-ed"]')
        ?.getAttribute("data-sc5-assignment-status"),
    ).toBe("pending");

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>('[data-sc5-nav-section="plan"]')!
        .click();
    });
    expect(
      container.querySelector('[data-sc5-week-status="conflict"]'),
    ).not.toBeNull();

    // Clean hash left by pushState
    window.history.replaceState(null, "", "/");
  });

  it("renders accessible phone disclosure below 768px and 6-section inline tablet navigation at 768px without disturbing legacy back link", async () => {
    mockViewportWidth(390);
    await act(async () => {
      root.render(<SchedulerPreviewApp defaultFixtureLoaded />);
    });

    const compactBar = container.querySelector("[data-sc5-compact-bar]")!;
    expect(compactBar.querySelector('a[href="/"]')).not.toBeNull();

    // Phone (<768px): single disclosure trigger showing active section; tablet inline bar is CSS-hidden below md
    const trigger = compactBar.querySelector<HTMLButtonElement>(
      "[data-sc5-compact-nav-trigger]",
    )!;
    expect(trigger).not.toBeNull();
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(trigger.textContent).toContain("Planejar");
    expect(
      compactBar.querySelector("[data-sc5-tablet-nav-list]")?.className,
    ).toContain("hidden");
    expect(
      compactBar.querySelector("[data-sc5-tablet-nav-list]")?.className,
    ).toContain("md:grid");

    // Navigate to Atividades, Avaliações, Disciplinas, Estudos, and Desempenho via phone disclosure
    for (const [section, label, selector] of [
      ["assignments", "Atividades", '[data-sc5-daily-assignments="loaded"]'],
      ["assessments", "Avaliações", '[data-sc5-daily-assessments="loaded"]'],
      ["subjects", "Disciplinas", '[data-sc5-academic-subjects="loaded"]'],
      ["study", "Estudos", '[data-sc5-academic-study="loaded"]'],
      ["performance", "Desempenho", '[data-sc5-academic-performance="loaded"]'],
    ] as const) {
      await act(async () => {
        trigger.click();
      });
      const panel = compactBar.querySelector("[data-sc5-compact-nav-panel]")!;
      expect(panel).not.toBeNull();
      // Disclosure uses native buttons inside <nav>, never ARIA menu/menuitem roles
      expect(panel.querySelector('[role="menu"], [role="menuitem"]')).toBeNull();

      await act(async () => {
        panel
          .querySelector<HTMLButtonElement>(
            `[data-sc5-mobile-nav-option="${section}"]`,
          )!
          .click();
      });
      expect(compactBar.querySelector("[data-sc5-compact-nav-panel]")).toBeNull();
      expect(trigger.getAttribute("aria-expanded")).toBe("false");
      expect(trigger.textContent).toContain(label);
      expect(container.querySelector(selector)).not.toBeNull();
    }

    // Tablet (768px): inline 6-section navigation buttons remain intact and functional
    mockViewportWidth(768);
    expect(
      compactBar.querySelectorAll("[data-sc5-compact-nav-section]"),
    ).toHaveLength(6);
    await act(async () => {
      compactBar
        .querySelector<HTMLButtonElement>(
          '[data-sc5-compact-nav-section="plan"]',
        )!
        .click();
    });
    expect(
      container.querySelector(".sc5-root")?.getAttribute("data-sc5-active-section"),
    ).toBe("plan");

    window.history.replaceState(null, "", "/");
  });

  it("exposes Restaurar cenário inicial directly from Atividades after assignment-only edits on both desktop and compact viewports", async () => {
    // Desktop (>=1280px): edit an assignment without touching any timetable conflict, then reset from sidebar
    mockViewportWidth(1440);
    await act(async () => {
      root.render(
        <SchedulerPreviewApp defaultFixtureLoaded defaultSection="assignments" />,
      );
    });

    const lista05Row = () =>
      container.querySelector('[data-sc5-assignment-id="asgn-lista-05-ed"]');
    expect(lista05Row()?.getAttribute("data-sc5-assignment-status")).toBe("pending");

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          '[data-sc5-toggle-assignment="asgn-lista-05-ed"]',
        )!
        .click();
    });
    expect(lista05Row()?.getAttribute("data-sc5-assignment-status")).toBe("completed");

    // Visible sidebar reset button says "Restaurar cenário inicial" (not conflict-only wording)
    const desktopResetBtn = findButtonByText(container, "Restaurar cenário inicial");
    expect(desktopResetBtn).not.toBeNull();
    await act(async () => {
      desktopResetBtn!.click();
    });
    expect(lista05Row()?.getAttribute("data-sc5-assignment-status")).toBe("pending");

    // Compact (<1280px): assignment-only edit also resets via compact bar accessible label
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    mockViewportWidth(390);
    await act(async () => {
      root.render(
        <SchedulerPreviewApp defaultFixtureLoaded defaultSection="assignments" />,
      );
    });

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          '[data-sc5-toggle-assignment="asgn-lista-05-ed"]',
        )!
        .click();
    });
    expect(lista05Row()?.getAttribute("data-sc5-assignment-status")).toBe("completed");

    const compactResetBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-compact-bar] button[aria-label="Restaurar cenário inicial"]',
    );
    expect(compactResetBtn).not.toBeNull();
    await act(async () => {
      compactResetBtn!.click();
    });
    expect(lista05Row()?.getAttribute("data-sc5-assignment-status")).toBe("pending");

    window.history.replaceState(null, "", "/");
  });

  it("restores focus to the exact Excluir button on Escape/Cancelar and focuses logical neighbor or section fallback on confirmed deletion in Atividades and Avaliações", async () => {
    const pressEscape = async (target: HTMLElement) => {
      await act(async () => {
        target.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Escape",
            code: "Escape",
            bubbles: true,
            cancelable: true,
          }),
        );
      });
    };

    // 1. Atividades at compact 390px: Escape & Cancelar return to exact Excluir button; Confirm focuses next row; filtered-empty focuses Limpar filtros
    mockViewportWidth(390);
    await act(async () => {
      root.render(
        <SchedulerPreviewApp defaultFixtureLoaded defaultSection="assignments" />,
      );
    });

    const firstDeleteBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-delete-assignment="asgn-lista-04-calc"]',
    )!;
    expect(firstDeleteBtn).not.toBeNull();
    await act(async () => {
      firstDeleteBtn.focus();
      firstDeleteBtn.click();
    });

    const alertDialogEsc = document.body.querySelector<HTMLElement>(
      '[role="alertdialog"]',
    )!;
    expect(alertDialogEsc).not.toBeNull();
    // Safe initial focus lands inside dialog on Cancelar
    await vi.waitFor(() => {
      expect(alertDialogEsc.contains(document.activeElement)).toBe(true);
      expect(document.activeElement?.textContent).toContain("Cancelar");
    });

    // Escape closes dialog and restores exact invoking Excluir button (not BODY)
    await pressEscape(alertDialogEsc);
    expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(firstDeleteBtn);
    });

    // Cancelar click also restores exact invoking Excluir button
    await act(async () => {
      firstDeleteBtn.click();
    });
    const alertDialogCancel = document.body.querySelector<HTMLElement>(
      '[role="alertdialog"]',
    )!;
    const cancelBtn = findButtonByText(alertDialogCancel, "Cancelar")!;
    await act(async () => {
      cancelBtn.click();
    });
    expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(firstDeleteBtn);
    });

    // Confirmed deletion removes invoking row and moves focus to logical next neighbor (not BODY)
    await act(async () => {
      firstDeleteBtn.click();
    });
    const alertDialogConfirm = document.body.querySelector<HTMLElement>(
      '[role="alertdialog"]',
    )!;
    const confirmBtn = findButtonByText(
      alertDialogConfirm,
      "Confirmar exclusão",
    )!;
    await act(async () => {
      confirmBtn.click();
    });
    expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
    const nextNeighborBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-delete-assignment="asgn-roteiro-lab-bd"]',
    )!;
    expect(nextNeighborBtn).not.toBeNull();
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(nextNeighborBtn);
    });

    // Deleting the sole row under an active filter ("Concluídas") falls back cleanly to "Limpar filtros"
    const completedTab = container.querySelector<HTMLButtonElement>(
      '[data-sc5-assignment-filter="completed"]',
    )!;
    await act(async () => {
      completedTab.click();
    });
    const soleDeleteBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-delete-assignment="asgn-resumo-grafos-md"]',
    )!;
    await act(async () => {
      soleDeleteBtn.click();
    });
    const filteredConfirmBtn = findButtonByText(
      document.body.querySelector<HTMLElement>('[role="alertdialog"]')!,
      "Confirmar exclusão",
    )!;
    await act(async () => {
      filteredConfirmBtn.click();
    });
    const clearFiltersBtn = container.querySelector<HTMLButtonElement>(
      "[data-sc5-clear-assignment-filters]",
    )!;
    expect(clearFiltersBtn).not.toBeNull();
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(clearFiltersBtn);
    });

    // Related create modal Escape recovery returns focus to Nova atividade
    const addAsgnBtn = container.querySelector<HTMLButtonElement>(
      "[data-sc5-add-assignment]",
    )!;
    await act(async () => {
      addAsgnBtn.focus();
      addAsgnBtn.click();
    });
    const createDialog = document.body.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(createDialog).not.toBeNull();
    await pressEscape(createDialog);
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(addAsgnBtn);
    });

    // 2. Avaliações at 1440px: shared DailyWorkConfirmDialog restores exact trigger on Escape/Cancel and neighbor/add fallback on confirm
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    mockViewportWidth(1440);
    await act(async () => {
      root.render(
        <SchedulerPreviewApp defaultFixtureLoaded defaultSection="assessments" />,
      );
    });

    const firstAsmtDeleteBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-delete-assessment="assessment-p1-ed"]',
    )!;
    expect(firstAsmtDeleteBtn).not.toBeNull();
    await act(async () => {
      firstAsmtDeleteBtn.focus();
      firstAsmtDeleteBtn.click();
    });
    const asmtDialogEsc = document.body.querySelector<HTMLElement>(
      '[role="alertdialog"]',
    )!;
    await pressEscape(asmtDialogEsc);
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(firstAsmtDeleteBtn);
    });

    // Confirm delete first assessment -> moves focus to next remaining row (Prova de cálculo)
    await act(async () => {
      firstAsmtDeleteBtn.click();
    });
    const asmtConfirmBtn = findButtonByText(
      document.body.querySelector<HTMLElement>('[role="alertdialog"]')!,
      "Confirmar exclusão",
    )!;
    await act(async () => {
      asmtConfirmBtn.click();
    });
    const nextAsmtDeleteBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-delete-assessment="assessment-prova-calc-fri"]',
    )!;
    expect(nextAsmtDeleteBtn).not.toBeNull();
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(nextAsmtDeleteBtn);
    });

    // Deleting the remaining assessments falls back to Nova avaliação (never BODY)
    for (const remainingId of [
      "assessment-prova-calc-fri",
      "assessment-defesa-lab-bd",
    ]) {
      const btn = container.querySelector<HTMLButtonElement>(
        `[data-sc5-delete-assessment="${remainingId}"]`,
      )!;
      await act(async () => {
        btn.click();
      });
      const confirm = findButtonByText(
        document.body.querySelector<HTMLElement>('[role="alertdialog"]')!,
        "Confirmar exclusão",
      )!;
      await act(async () => {
        confirm.click();
      });
    }
    const addAsmtBtn = container.querySelector<HTMLButtonElement>(
      "[data-sc5-add-assessment]",
    )!;
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(addAsmtBtn);
    });

    window.history.replaceState(null, "", "/");
  });

  it("keeps all compact controls inside a semantic banner header and avoids duplicate landmarks across all 6 preview sections", async () => {
    for (const width of [320, 390, 767, 768, 1279, 1280, 1440]) {
      mockViewportWidth(width);
      for (const section of [
        "plan",
        "assignments",
        "assessments",
        "subjects",
        "study",
        "performance",
      ] as const) {
        await act(async () => {
          root.render(
            <SchedulerPreviewApp
              defaultFixtureLoaded
              defaultSection={section}
            />,
          );
        });

        // Exactly one <main> landmark across every section and width
        const mains = container.querySelectorAll("main");
        expect(mains).toHaveLength(1);
        const main = mains[0]!;
        expect(main.id).toBe("sc5-main-schedule");

        // Compact bar is a top-level semantic <header> (banner) hidden at xl+, containing back link, theme controls, and one labelled nav
        const compactBar = container.querySelector<HTMLElement>(
          "[data-sc5-compact-bar]",
        )!;
        expect(compactBar.tagName).toBe("HEADER");
        expect(compactBar.className).toContain("xl:hidden");
        expect(main.contains(compactBar)).toBe(false);
        expect(compactBar.querySelector('a[href="/"]')).not.toBeNull();
        expect(
          compactBar.querySelector('[data-sc5-theme-control="compact"]'),
        ).not.toBeNull();
        const compactNavs = compactBar.querySelectorAll(
          'nav[aria-label="ÁREA DE ESTUDO"]',
        );
        expect(compactNavs).toHaveLength(1);

        // Section <header> sits inside <main> so only compactBar is a top-level banner (zero duplicate banner landmarks)
        const allHeaders = Array.from(container.querySelectorAll("header"));
        const topLevelHeaders = allHeaders.filter((el) => !el.closest("main"));
        expect(topLevelHeaders).toEqual([compactBar]);
        expect(main.querySelectorAll("header")).toHaveLength(1);

        // Desktop sidebar is strictly hidden below xl (1280px), guaranteeing zero duplicate visible nav/landmarks at 1279 vs 1280
        const desktopSidebar = container.querySelector<HTMLElement>(
          'aside[aria-label="Navegação e controles da prévia"]',
        )!;
        expect(desktopSidebar.className).toContain("hidden");
        expect(desktopSidebar.className).toContain("xl:flex");
        expect(
          desktopSidebar.querySelector('nav[aria-label="ÁREA DE ESTUDO"]'),
        ).not.toBeNull();

        // Every visible interactive button/link/select in the preview root belongs to a semantic landmark (except the sr-only skip link)
        const controls = Array.from(
          container.querySelectorAll<HTMLElement>("button, a[href], select"),
        );
        for (const control of controls) {
          if (control.getAttribute("href") === "#sc5-main-schedule") {
            continue;
          }
          expect(control.closest("header, nav, main, aside")).not.toBeNull();
        }

        await act(async () => {
          root.unmount();
        });
        root = createRoot(container);
      }
    }

    window.history.replaceState(null, "", "/");
  });

  it("supports end-to-end Disciplinas, Estudos, and Desempenho flows with shared identity, safe delete protection, exact weighted/zero grades, focus recovery, and zero localStorage I/O", async () => {
    const getItemSpy = vi.spyOn(Storage.prototype, "getItem");
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");

    const pressEscape = async (target: HTMLElement) => {
      await act(async () => {
        target.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Escape",
            code: "Escape",
            bubbles: true,
            cancelable: true,
          }),
        );
      });
    };

    mockViewportWidth(1440);
    await act(async () => {
      root.render(<SchedulerPreviewApp defaultSection="subjects" />);
    });

    // 1. Disciplinas starts unloaded with explicit opt-in fixture button
    expect(
      container.querySelector('[data-sc5-academic-subjects="unloaded"]'),
    ).not.toBeNull();
    const loadBtn = findButtonByText(container, "Carregar semana fictícia")!;
    expect(loadBtn).not.toBeNull();
    await act(async () => {
      loadBtn.click();
    });
    expect(
      container.querySelector('[data-sc5-academic-subjects="loaded"]'),
    ).not.toBeNull();

    // 2. Rename Cálculo II -> Cálculo II — Turma A and verify propagation to Planejar
    const editCalcBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-edit-subject="subj-calc-2"]',
    )!;
    expect(editCalcBtn).not.toBeNull();
    await act(async () => {
      editCalcBtn.click();
    });
    const subjectDialog = document.body.querySelector<HTMLElement>(
      '[role="dialog"]',
    )!;
    expect(subjectDialog).not.toBeNull();
    const nameInput = subjectDialog.querySelector<HTMLInputElement>(
      "#sc5-subj-name",
    )!;
    await act(async () => {
      setFieldValue(nameInput, "Cálculo II — Turma A");
    });
    await act(async () => {
      findButtonByText(subjectDialog, "Salvar alterações")!.click();
    });
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect(
      container.querySelector('[data-sc5-subject-id="subj-calc-2"]')
        ?.textContent,
    ).toContain("Cálculo II — Turma A");

    const navPlan = container.querySelector<HTMLButtonElement>(
      '[data-sc5-nav-section="plan"]',
    )!;
    const navSubjects = container.querySelector<HTMLButtonElement>(
      '[data-sc5-nav-section="subjects"]',
    )!;
    const navStudy = container.querySelector<HTMLButtonElement>(
      '[data-sc5-nav-section="study"]',
    )!;
    const navPerformance = container.querySelector<HTMLButtonElement>(
      '[data-sc5-nav-section="performance"]',
    )!;

    await act(async () => {
      navPlan.click();
    });
    expect(container.querySelector("main")?.textContent).toContain(
      "Cálculo II — Turma A",
    );

    // 3. Return to Disciplinas: deleting referenced subject is blocked, explains schedule dependencies, offers archiving, and restores focus on Escape
    await act(async () => {
      navSubjects.click();
    });
    const calcDeleteBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-delete-subject="subj-calc-2"]',
    )!;
    await act(async () => {
      calcDeleteBtn.focus();
      calcDeleteBtn.click();
    });
    const blockedDialog = document.body.querySelector<HTMLElement>(
      '[role="alertdialog"]',
    )!;
    expect(blockedDialog).not.toBeNull();
    expect(blockedDialog.textContent).toContain("bloco(s) na agenda");
    expect(
      findButtonByText(blockedDialog, "Arquivar disciplina"),
    ).not.toBeNull();
    expect(findButtonByText(blockedDialog, "Confirmar exclusão")).toBeNull();

    await pressEscape(blockedDialog);
    expect(document.body.querySelector('[role="alertdialog"]')).toBeNull();
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(calcDeleteBtn);
    });
    expect(
      container.querySelector('[data-sc5-subject-id="subj-calc-2"]'),
    ).not.toBeNull();

    // 4. Create unreferenced subject "Compiladores" and safely delete it with confirmation + live focus recovery
    const addSubjectBtn = container.querySelector<HTMLButtonElement>(
      "[data-sc5-add-subject]",
    )!;
    await act(async () => {
      addSubjectBtn.click();
    });
    const createSubjDialog = document.body.querySelector<HTMLElement>(
      '[role="dialog"]',
    )!;
    await act(async () => {
      setFieldValue(
        createSubjDialog.querySelector<HTMLInputElement>("#sc5-subj-name")!,
        "Compiladores",
      );
    });
    await act(async () => {
      findButtonByText(createSubjDialog, "Criar disciplina")!.click();
    });
    const createdSubjRow = Array.from(
      container.querySelectorAll<HTMLElement>("[data-sc5-subject-id]"),
    ).find((row) => row.textContent?.includes("Compiladores"))!;
    expect(createdSubjRow).not.toBeNull();
    const createdSubjId = createdSubjRow.getAttribute("data-sc5-subject-id")!;
    const createdSubjDeleteBtn = container.querySelector<HTMLButtonElement>(
      `[data-sc5-delete-subject="${createdSubjId}"]`,
    )!;
    await act(async () => {
      createdSubjDeleteBtn.click();
    });
    const safeDeleteDialog = document.body.querySelector<HTMLElement>(
      '[role="alertdialog"]',
    )!;
    const confirmSubjDelete = findButtonByText(
      safeDeleteDialog,
      "Confirmar exclusão",
    )!;
    expect(confirmSubjDelete).not.toBeNull();
    await act(async () => {
      confirmSubjDelete.click();
    });
    expect(
      container.querySelector(`[data-sc5-subject-id="${createdSubjId}"]`),
    ).toBeNull();
    await vi.waitFor(() => {
      expect(document.activeElement).not.toBe(document.body);
      expect(container.contains(document.activeElement)).toBe(true);
    });

    // 5. Estudos: manual log excludes planned study blocks (270 min), validates duration, logs Sunday boundary (+35 -> 305 min), and restores focus on delete
    await act(async () => {
      navStudy.click();
    });
    expect(
      container.querySelector('[data-sc5-academic-study="loaded"]'),
    ).not.toBeNull();
    expect(
      container.querySelector("[data-sc5-study-weekly-total]")?.textContent,
    ).toContain("270 min");

    const addSessionBtn = container.querySelector<HTMLButtonElement>(
      "[data-sc5-add-session]",
    )!;
    await act(async () => {
      addSessionBtn.click();
    });
    const studyDialog = document.body.querySelector<HTMLElement>(
      '[role="dialog"]',
    )!;
    const durationInput = studyDialog.querySelector<HTMLInputElement>(
      "#sc5-study-duration",
    )!;
    const dateInput = studyDialog.querySelector<HTMLInputElement>(
      "#sc5-study-date",
    )!;
    // Invalid duration "0" is rejected inline
    await act(async () => {
      setFieldValue(durationInput, "0");
    });
    await act(async () => {
      findButtonByText(studyDialog, "Salvar sessão")!.click();
    });
    expect(
      studyDialog.querySelector("#sc5-study-duration-error"),
    ).not.toBeNull();

    // Valid Sunday boundary session (2026-12-13, 35 min) updates weekly total to 305 min
    await act(async () => {
      setFieldValue(dateInput, "2026-12-13");
      setFieldValue(durationInput, "35");
    });
    await act(async () => {
      findButtonByText(studyDialog, "Salvar sessão")!.click();
    });
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect(
      container.querySelector("[data-sc5-study-weekly-total]")?.textContent,
    ).toContain("305 min");

    const sundaySessionRow = Array.from(
      container.querySelectorAll<HTMLElement>("[data-sc5-session-id]"),
    ).find((row) => row.textContent?.includes("13/12/2026"))!;
    expect(sundaySessionRow).not.toBeNull();
    const sundaySessionId =
      sundaySessionRow.getAttribute("data-sc5-session-id")!;
    const sundayDeleteBtn = container.querySelector<HTMLButtonElement>(
      `[data-sc5-delete-session="${sundaySessionId}"]`,
    )!;
    await act(async () => {
      sundayDeleteBtn.focus();
      sundayDeleteBtn.click();
    });
    const sessEscDialog = document.body.querySelector<HTMLElement>(
      '[role="alertdialog"]',
    )!;
    await pressEscape(sessEscDialog);
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(sundayDeleteBtn);
    });

    await act(async () => {
      sundayDeleteBtn.click();
    });
    const sessConfirmBtn = findButtonByText(
      document.body.querySelector<HTMLElement>('[role="alertdialog"]')!,
      "Confirmar exclusão",
    )!;
    await act(async () => {
      sessConfirmBtn.click();
    });
    expect(
      container.querySelector("[data-sc5-study-weekly-total]")?.textContent,
    ).toContain("270 min");
    await vi.waitFor(() => {
      expect(document.activeElement).not.toBe(document.body);
      expect(container.contains(document.activeElement)).toBe(true);
    });

    // 6. Desempenho: opted-in mixed-weight + zero sample renders exact averages (5,50 / 8,00 / 8,50 / 0,00 / —) + renamed subject + study filter
    await act(async () => {
      navPerformance.click();
    });
    expect(
      container.querySelector('[data-sc5-academic-performance="loaded"]'),
    ).not.toBeNull();
    expect(container.querySelector('a[href="/avaliacoes"]')).not.toBeNull();
    expect(container.querySelector('a[href="/desempenho"]')).not.toBeNull();

    const loadGradedBtn = container.querySelector<HTMLButtonElement>(
      "[data-sc5-load-graded-sample]",
    )!;
    expect(loadGradedBtn).not.toBeNull();
    await act(async () => {
      loadGradedBtn.click();
    });
    expect(
      container.querySelector("[data-sc5-perf-overall-average]")?.textContent,
    ).toBe("5,50");
    expect(
      container.querySelector('[data-sc5-perf-grade-row="subj-calc-2"]')
        ?.textContent,
    ).toContain("Cálculo II — Turma A");
    expect(
      container.querySelector('[data-sc5-perf-grade-row="subj-calc-2"]')
        ?.textContent,
    ).toContain("8,00");
    expect(
      container.querySelector('[data-sc5-perf-grade-row="subj-bd"]')
        ?.textContent,
    ).toContain("0,00");
    expect(
      container.querySelector('[data-sc5-perf-ungraded-row="subj-md"]')
        ?.textContent,
    ).toContain("—");

    // Filter weekly study breakdown to Cálculo II -> 120 min (2h)
    const studyFilterSelect = container.querySelector<HTMLSelectElement>(
      "#sc5-perf-study-subject-filter",
    )!;
    await act(async () => {
      setFieldValue(studyFilterSelect, "subj-calc-2");
    });
    expect(
      container.querySelector("[data-sc5-perf-weekly-minutes]")?.textContent,
    ).toBe("2h");

    // 7. Browser Back/Forward preserves Academic Tools edits, and Restaurar cenário inicial resets cleanly
    await act(async () => {
      window.dispatchEvent(
        new PopStateEvent("popstate", { state: { sc5Section: "subjects" } }),
      );
    });
    expect(
      container.querySelector('[data-sc5-subject-id="subj-calc-2"]')
        ?.textContent,
    ).toContain("Cálculo II — Turma A");

    const resetBtn = findButtonByText(container, "Restaurar cenário inicial")!;
    expect(resetBtn).not.toBeNull();
    await act(async () => {
      resetBtn.click();
    });
    expect(
      container.querySelector('[data-sc5-subject-id="subj-calc-2"]')
        ?.textContent,
    ).toContain("Cálculo II");
    expect(
      container.querySelector('[data-sc5-subject-id="subj-calc-2"]')
        ?.textContent,
    ).not.toContain("Turma A");

    expect(getItemSpy).not.toHaveBeenCalled();
    expect(setItemSpy).not.toHaveBeenCalled();
    window.history.replaceState(null, "", "/");
  });

  it("renders valid HTML5 definition-list markup (zero invalid siblings inside dl > div) in Desempenho at 320px and 390px while preserving KPI values and tables", async () => {
    const assertValidDefinitionLists = (rootEl: HTMLElement) => {
      const lists = Array.from(rootEl.querySelectorAll("dl"));
      expect(lists.length).toBeGreaterThan(0);

      for (const dl of lists) {
        for (const child of Array.from(dl.children)) {
          expect(["DT", "DD", "DIV", "SCRIPT", "TEMPLATE"]).toContain(
            child.tagName,
          );
          if (child.tagName === "DIV") {
            const groupTags = Array.from(child.children).map(
              (el) => el.tagName,
            );
            expect(groupTags.length).toBeGreaterThanOrEqual(2);
            for (const tag of groupTags) {
              expect(["DT", "DD", "SCRIPT", "TEMPLATE"]).toContain(tag);
            }
            expect(groupTags).toContain("DT");
            expect(groupTags).toContain("DD");
          }
        }
      }

      for (const item of Array.from(rootEl.querySelectorAll("dt, dd"))) {
        const parent = item.parentElement;
        expect(parent).not.toBeNull();
        const validParent =
          parent!.tagName === "DL" ||
          (parent!.tagName === "DIV" && parent!.parentElement?.tagName === "DL");
        expect(validParent).toBe(true);
      }
    };

    for (const width of [320, 390]) {
      mockViewportWidth(width);
      await act(async () => {
        root.render(
          <SchedulerPreviewApp
            defaultFixtureLoaded
            defaultSection="performance"
          />,
        );
      });

      assertValidDefinitionLists(container);

      // Exact KPI metrics, supporting captions inside <dd>, and table equivalents remain intact
      expect(
        container.querySelector("[data-sc5-perf-overall-average]")?.textContent,
      ).toBe("8,50");
      expect(
        container.querySelector("[data-sc5-perf-evaluated-count]")?.textContent,
      ).toBe("1/4");
      expect(
        container.querySelector("[data-sc5-perf-weekly-minutes]")?.textContent,
      ).toBe("4h 30min");
      expect(container.querySelectorAll("table")).toHaveLength(2);

      // Verify after loading opted-in mixed-weight + zero-grade sample too
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>("[data-sc5-load-graded-sample]")!
          .click();
      });
      assertValidDefinitionLists(container);
      expect(
        container.querySelector("[data-sc5-perf-overall-average]")?.textContent,
      ).toBe("5,50");

      await act(async () => {
        root.unmount();
      });
      root = createRoot(container);
    }

    window.history.replaceState(null, "", "/");
  });

  it("handles phone disclosure Escape focus recovery, outside dismissal, non-color current cue, useful post-selection focus, breakpoint exit (767->768), and hashchange", async () => {
    const tabletListeners = new Set<(event: MediaQueryListEvent) => void>();
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: (query: string) => {
        const minWidthMatch = query.match(/min-width:\s*(\d+)px/);
        const matches = minWidthMatch ? 390 >= Number(minWidthMatch[1]) : false;
        return {
          matches,
          media: query,
          onchange: null,
          addEventListener: (
            type: string,
            cb: (event: MediaQueryListEvent) => void,
          ) => {
            if (type === "change" && query.includes("768px")) {
              tabletListeners.add(cb);
            }
          },
          removeEventListener: (
            type: string,
            cb: (event: MediaQueryListEvent) => void,
          ) => {
            if (type === "change" && query.includes("768px")) {
              tabletListeners.delete(cb);
            }
          },
          addListener: () => {},
          removeListener: () => {},
          dispatchEvent: () => false,
        };
      },
    });

    await act(async () => {
      root.render(<SchedulerPreviewApp defaultFixtureLoaded />);
    });

    const trigger = container.querySelector<HTMLButtonElement>(
      "[data-sc5-compact-nav-trigger]",
    )!;
    expect(trigger).not.toBeNull();
    expect(trigger.className).toContain("min-h-11");

    // 1. Open disclosure -> shows 6 options with non-color "Atual" + aria-current="page" on Planejar + scroll clamping
    await act(async () => {
      trigger.focus();
      trigger.click();
    });
    const panel = container.querySelector<HTMLElement>(
      "[data-sc5-compact-nav-panel]",
    )!;
    expect(panel).not.toBeNull();
    expect(panel.className).toContain("overflow-y-auto");
    expect(panel.querySelectorAll("[data-sc5-mobile-nav-option]")).toHaveLength(
      6,
    );
    const activeOption = panel.querySelector<HTMLButtonElement>(
      '[data-sc5-mobile-nav-option="plan"]',
    )!;
    expect(activeOption.getAttribute("aria-current")).toBe("page");
    expect(activeOption.textContent).toContain("Atual");

    // 2. Escape dismisses disclosure and restores exact focus to trigger
    await act(async () => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          code: "Escape",
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    expect(container.querySelector("[data-sc5-compact-nav-panel]")).toBeNull();
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(trigger);

    // 3. Outside pointer dismissal closes disclosure cleanly
    await act(async () => {
      trigger.click();
    });
    expect(
      container.querySelector("[data-sc5-compact-nav-panel]"),
    ).not.toBeNull();
    await act(async () => {
      container
        .querySelector("main")!
        .dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    });
    expect(container.querySelector("[data-sc5-compact-nav-panel]")).toBeNull();

    // 4. Breakpoint transition >=768px auto-dismisses open disclosure
    await act(async () => {
      trigger.click();
    });
    expect(
      container.querySelector("[data-sc5-compact-nav-panel]"),
    ).not.toBeNull();
    await act(async () => {
      for (const listener of tabletListeners) {
        listener({ matches: true } as MediaQueryListEvent);
      }
    });
    expect(container.querySelector("[data-sc5-compact-nav-panel]")).toBeNull();

    // 5. Selecting another section moves useful focus to #sc5-main-schedule (never BODY)
    await act(async () => {
      trigger.click();
    });
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          '[data-sc5-mobile-nav-option="performance"]',
        )!
        .click();
    });
    expect(
      container.querySelector(".sc5-root")?.getAttribute("data-sc5-active-section"),
    ).toBe("performance");
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(
        container.querySelector("#sc5-main-schedule"),
      );
    });

    // 6. Direct hashchange updates section cleanly
    window.history.replaceState(null, "", "#estudos");
    await act(async () => {
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(
      container.querySelector(".sc5-root")?.getAttribute("data-sc5-active-section"),
    ).toBe("study");

    window.history.replaceState(null, "", "/");
  });

  it("renders accessible Desempenho charts without aria-prohibited-attr, marks true zero at origin without nonzero bar, separates ungraded subjects, and handles empty/single weekly study states", async () => {
    mockViewportWidth(1440);
    await act(async () => {
      root.render(
        <SchedulerPreviewApp
          defaultFixtureLoaded
          defaultSection="performance"
        />,
      );
    });

    const perfRoot = container.querySelector<HTMLElement>(
      '[data-sc5-academic-performance="loaded"]',
    )!;
    expect(perfRoot).not.toBeNull();

    // No generic <div> inside Desempenho carries aria-label (prevents axe aria-prohibited-attr)
    const divsWithAriaLabel = Array.from(
      perfRoot.querySelectorAll("div[aria-label]"),
    ).filter((el) => !el.hasAttribute("role"));
    expect(divsWithAriaLabel).toHaveLength(0);

    // Visual charts are decorative (aria-hidden="true") paired with real named semantic tables
    expect(
      perfRoot
        .querySelector("[data-sc5-perf-grade-chart]")
        ?.getAttribute("aria-hidden"),
    ).toBe("true");
    expect(
      perfRoot
        .querySelector("[data-sc5-perf-study-chart]")
        ?.getAttribute("aria-hidden"),
    ).toBe("true");
    expect(perfRoot.querySelectorAll("table")).toHaveLength(2);

    // Opt in to mixed-weight + real zero sample
    await act(async () => {
      perfRoot
        .querySelector<HTMLButtonElement>("[data-sc5-load-graded-sample]")!
        .click();
    });

    // Explicit 0-10 scale labels present
    const scaleText =
      perfRoot.querySelector("[data-sc5-perf-grade-scale]")?.textContent ?? "";
    expect(scaleText).toContain("0");
    expect(scaleText).toContain("2,5");
    expect(scaleText).toContain("5");
    expect(scaleText).toContain("7,5");
    expect(scaleText).toContain("10");

    // True zero (Banco de Dados = 0,00) is marked at origin with ZERO-length bar (no filled bar segment!)
    expect(
      perfRoot.querySelector('[data-sc5-perf-zero-origin="subj-bd"]'),
    ).not.toBeNull();
    expect(
      perfRoot.querySelector('[data-sc5-perf-origin-marker="subj-bd"]'),
    ).not.toBeNull();
    expect(
      perfRoot.querySelector('[data-sc5-perf-grade-fill="subj-bd"]'),
    ).toBeNull();

    // Positive averages render proportional bars (Cálculo II = 80%, Estruturas de Dados = 85%)
    expect(
      perfRoot
        .querySelector<HTMLElement>('[data-sc5-perf-grade-fill="subj-calc-2"]')
        ?.style.width,
    ).toBe("80%");
    expect(
      perfRoot
        .querySelector<HTMLElement>('[data-sc5-perf-grade-fill="subj-ed"]')
        ?.style.width,
    ).toBe("85%");

    // Ungraded Matemática Discreta is separated outside 0-10 chart (never plotted as zero)
    expect(
      perfRoot.querySelector('[data-sc5-perf-ungraded-pill="subj-md"]'),
    ).not.toBeNull();
    expect(
      perfRoot.querySelector('[data-sc5-perf-grade-bar="subj-md"]'),
    ).toBeNull();

    // Exact fixture totals remain 5,50 overall & 270 min (4h 30min) weekly study with nice y-axis ticks (90m / 45m / 0m)
    expect(
      perfRoot.querySelector("[data-sc5-perf-overall-average]")?.textContent,
    ).toBe("5,50");
    expect(
      perfRoot.querySelector("[data-sc5-perf-weekly-minutes]")?.textContent,
    ).toBe("4h 30min");
    expect(
      perfRoot.querySelector("[data-sc5-perf-study-scale]")?.textContent,
    ).toContain("90m");
    expect(
      perfRoot.querySelector('[data-sc5-perf-study-state="normal"]'),
    ).not.toBeNull();

    // Single-record state: filter by Estruturas de Dados (only Tue 90 min)
    const subjectFilter = perfRoot.querySelector<HTMLSelectElement>(
      "#sc5-perf-study-subject-filter",
    )!;
    await act(async () => {
      setFieldValue(subjectFilter, "subj-ed");
    });
    expect(
      perfRoot.querySelector('[data-sc5-perf-study-state="single"]'),
    ).not.toBeNull();
    expect(
      perfRoot.querySelector("[data-sc5-perf-weekly-minutes]")?.textContent,
    ).toBe("1h 30min");

    // All-zero state: filter by Matemática Discreta (0 min in Dec 7-13) shows empty card + preserves 7-day table
    await act(async () => {
      setFieldValue(subjectFilter, "subj-md");
    });
    expect(perfRoot.querySelector("[data-sc5-perf-study-empty]")).not.toBeNull();
    expect(perfRoot.querySelectorAll("[data-sc5-perf-study-row]")).toHaveLength(
      7,
    );
    expect(perfRoot.querySelector('a[href="/avaliacoes"]')).not.toBeNull();
    expect(perfRoot.querySelector('a[href="/desempenho"]')).not.toBeNull();

    window.history.replaceState(null, "", "/");
  });

  it("preserves keyboard focus across 767/768 and 1279/1280 breakpoint changes for both trigger and focused options without stealing focus from content", async () => {
    let currentWidth = 767;
    const listenersByQuery = new Map<
      string,
      Set<(event: MediaQueryListEvent) => void>
    >();

    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: (query: string) => {
        const minWidthMatch = query.match(/min-width:\s*(\d+)px/);
        const minWidth = minWidthMatch ? Number(minWidthMatch[1]) : 0;
        return {
          get matches() {
            return currentWidth >= minWidth;
          },
          media: query,
          onchange: null,
          addEventListener: (
            type: string,
            cb: (event: MediaQueryListEvent) => void,
          ) => {
            if (type !== "change") {
              return;
            }
            const set = listenersByQuery.get(query) ?? new Set();
            set.add(cb);
            listenersByQuery.set(query, set);
          },
          removeEventListener: (
            type: string,
            cb: (event: MediaQueryListEvent) => void,
          ) => {
            if (type !== "change") {
              return;
            }
            listenersByQuery.get(query)?.delete(cb);
          },
          addListener: () => {},
          removeListener: () => {},
          dispatchEvent: () => false,
        };
      },
    });

    const resizeTo = async (nextWidth: number, simulateBrowserBlur = true) => {
      const prevWidth = currentWidth;
      currentWidth = nextWidth;
      await act(async () => {
        // Real Chromium drops activeElement to document.body when display:none hides the focused control
        if (simulateBrowserBlur && document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        for (const [query, callbacks] of listenersByQuery.entries()) {
          const minWidthMatch = query.match(/min-width:\s*(\d+)px/);
          if (!minWidthMatch) {
            continue;
          }
          const minWidth = Number(minWidthMatch[1]);
          const prevMatches = prevWidth >= minWidth;
          const nextMatches = nextWidth >= minWidth;
          if (prevMatches !== nextMatches) {
            for (const cb of callbacks) {
              cb({
                matches: nextMatches,
                media: query,
              } as MediaQueryListEvent);
            }
          }
        }
        window.dispatchEvent(new Event("resize"));
      });
    };

    await act(async () => {
      root.render(<SchedulerPreviewApp defaultFixtureLoaded />);
    });

    const trigger = container.querySelector<HTMLButtonElement>(
      "[data-sc5-compact-nav-trigger]",
    )!;

    // 1. 767 -> 768 while focused on phone option "Planejar" -> closes dropdown & focuses inline "Planejar"
    await act(async () => {
      trigger.click();
    });
    const planMobileOption = container.querySelector<HTMLButtonElement>(
      '[data-sc5-mobile-nav-option="plan"]',
    )!;
    await act(async () => {
      planMobileOption.focus();
    });
    expect(document.activeElement).toBe(planMobileOption);

    await resizeTo(768);
    expect(container.querySelector("[data-sc5-compact-nav-panel]")).toBeNull();
    expect(document.activeElement).toBe(
      container.querySelector('[data-sc5-compact-nav-section="plan"]'),
    );

    // 2. 768 -> 767 while focused on inline "Desempenho" -> focuses phone disclosure trigger (not BODY)
    const inlinePerfBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-compact-nav-section="performance"]',
    )!;
    await act(async () => {
      inlinePerfBtn.focus();
    });
    expect(document.activeElement).toBe(inlinePerfBtn);

    await resizeTo(767);
    expect(document.activeElement).toBe(trigger);

    // 3. 767 -> 768 while focused on phone trigger on "Estudos" -> focuses inline "Estudos"
    await act(async () => {
      trigger.click();
    });
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>('[data-sc5-mobile-nav-option="study"]')!
        .click();
    });
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(
        container.querySelector("#sc5-main-schedule"),
      );
    });
    await act(async () => {
      trigger.focus();
    });
    await resizeTo(768);
    expect(document.activeElement).toBe(
      container.querySelector('[data-sc5-compact-nav-section="study"]'),
    );

    // 4. 1279 -> 1280 while focused on inline "Desempenho" -> focuses desktop sidebar "Desempenho"
    await resizeTo(1279, false);
    await act(async () => {
      inlinePerfBtn.focus();
    });
    await resizeTo(1280);
    expect(document.activeElement).toBe(
      container.querySelector('[data-sc5-nav-section="performance"]'),
    );

    // 5. 1280 -> 1279 while focused on desktop sidebar "Avaliações" -> focuses inline "Avaliações"
    const desktopAsmtBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-nav-section="assessments"]',
    )!;
    await act(async () => {
      desktopAsmtBtn.focus();
    });
    await resizeTo(1279);
    expect(document.activeElement).toBe(
      container.querySelector('[data-sc5-compact-nav-section="assessments"]'),
    );

    // 6. Never steal focus from non-nav content controls across breakpoint resizes
    const contentControl = container.querySelector<HTMLButtonElement>(
      "main button",
    )!;
    expect(contentControl).not.toBeNull();
    await act(async () => {
      contentControl.focus();
    });
    expect(document.activeElement).toBe(contentControl);
    await resizeTo(767, false);
    expect(document.activeElement).toBe(contentControl);
    await resizeTo(1280, false);
    expect(document.activeElement).toBe(contentControl);

    window.history.replaceState(null, "", "/");
  });

  it("clamps the open phone dropdown strictly within the visual viewport across 320x568, 390x400, 667x375, scrolled, and large-text/zoom states", async () => {
    // 1. Pure geometry verification against all reported short/scrolled/zoomed viewports
    const phone320 = computeDropdownViewportLayout(
      { top: 152, bottom: 196, height: 44 },
      { top: 0, height: 568 },
    );
    expect(phone320.placement).toBe("below");
    expect(196 + phone320.gap + phone320.maxHeight).toBeLessThanOrEqual(568);
    expect(phone320.maxHeight).toBe(352);

    const short390 = computeDropdownViewportLayout(
      { top: 152, bottom: 196, height: 44 },
      { top: 0, height: 400 },
    );
    expect(short390.placement).toBe("below");
    expect(196 + short390.gap + short390.maxHeight).toBeLessThanOrEqual(400);
    expect(short390.maxHeight).toBe(184);

    const landscape667 = computeDropdownViewportLayout(
      { top: 88, bottom: 132, height: 44 },
      { top: 0, height: 375 },
    );
    expect(landscape667.placement).toBe("below");
    expect(132 + landscape667.gap + landscape667.maxHeight).toBeLessThanOrEqual(
      375,
    );
    expect(landscape667.maxHeight).toBe(223);

    const scrolledShort = computeDropdownViewportLayout(
      { top: 52, bottom: 96, height: 44 },
      { top: 0, height: 400 },
    );
    expect(scrolledShort.placement).toBe("below");
    expect(96 + scrolledShort.gap + scrolledShort.maxHeight).toBeLessThanOrEqual(
      400,
    );
    expect(scrolledShort.maxHeight).toBe(284);

    // Large text / zoomed low anchor: flips above when space below is cramped and space above is larger
    const zoomedLowAnchor = computeDropdownViewportLayout(
      { top: 290, bottom: 334, height: 44 },
      { top: 0, height: 400 },
    );
    expect(zoomedLowAnchor.placement).toBe("above");
    expect(290 - zoomedLowAnchor.gap - zoomedLowAnchor.maxHeight).toBeGreaterThanOrEqual(
      0,
    );
    expect(zoomedLowAnchor.maxHeight).toBe(270);

    // 2. Live DOM integration: panel applies measured maxHeight/placement and updates on scroll & zoom
    mockViewportWidth(390);
    const originalInnerHeight = window.innerHeight;
    Object.defineProperty(window, "innerHeight", {
      writable: true,
      configurable: true,
      value: 400,
    });

    await act(async () => {
      root.render(<SchedulerPreviewApp defaultFixtureLoaded />);
    });

    const trigger = container.querySelector<HTMLButtonElement>(
      "[data-sc5-compact-nav-trigger]",
    )!;
    let mockRect = {
      top: 152,
      bottom: 196,
      left: 12,
      right: 378,
      width: 366,
      height: 44,
      x: 12,
      y: 152,
      toJSON: () => ({}),
    };
    vi.spyOn(trigger, "getBoundingClientRect").mockImplementation(() => mockRect);

    await act(async () => {
      trigger.click();
    });

    const panel = container.querySelector<HTMLElement>(
      "[data-sc5-compact-nav-panel]",
    )!;
    expect(panel).not.toBeNull();
    expect(panel.getAttribute("data-sc5-panel-placement")).toBe("below");
    expect(panel.style.maxHeight).toBe("184px");
    expect(panel.className).toContain("overflow-y-auto");
    expect(panel.querySelectorAll("[data-sc5-mobile-nav-option]")).toHaveLength(
      6,
    );

    // Simulate page scroll shifting anchor higher -> panel expands dynamically to 284px still within 400px
    mockRect = { ...mockRect, top: 52, bottom: 96, y: 52 };
    await act(async () => {
      window.dispatchEvent(new Event("scroll"));
    });
    expect(panel.getAttribute("data-sc5-panel-placement")).toBe("below");
    expect(panel.style.maxHeight).toBe("284px");

    // Simulate large-text / zoomed low anchor -> panel flips above cleanly within viewport
    mockRect = { ...mockRect, top: 290, bottom: 334, y: 290 };
    await act(async () => {
      window.dispatchEvent(new Event("resize"));
    });
    expect(panel.getAttribute("data-sc5-panel-placement")).toBe("above");
    expect(panel.style.maxHeight).toBe("270px");

    Object.defineProperty(window, "innerHeight", {
      writable: true,
      configurable: true,
      value: originalInnerHeight,
    });
    window.history.replaceState(null, "", "/");
  });

  it("adopts PreviewButton, PreviewStatusBanner, and PreviewSheetSurface in Planejar mobile with reliable focus restoration across Radix close lifecycle and a single polite status live region", async () => {
    mockMatchMedia(false);
    window.history.replaceState(null, "", "/scheduler-preview");

    await act(async () => {
      root.render(<SchedulerPreviewApp />);
    });

    // Unloaded state: single polite role="status" live region, neutral banner without duplicate aria-live
    const initialLiveRegions = document.querySelectorAll('[role="status"]');
    expect(initialLiveRegions).toHaveLength(1);
    expect(initialLiveRegions[0]?.getAttribute("aria-live")).toBe("polite");

    const unloadedBanner = container.querySelector<HTMLElement>(
      '[data-sc5-week-status="empty"]',
    )!;
    expect(unloadedBanner).not.toBeNull();
    expect(unloadedBanner.getAttribute("data-sc5-status-tone")).toBe("neutral");
    expect(unloadedBanner.getAttribute("role")).toBeNull();
    expect(unloadedBanner.getAttribute("aria-live")).toBeNull();

    // Switch compact theme to Escuro so PreviewSheetSurface portal inherits dark tokens
    const darkBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-theme-control="compact"] [data-sc5-theme-option="dark"]',
    )!;
    expect(darkBtn).not.toBeNull();
    await act(async () => {
      darkBtn.click();
    });

    // Load fictional week via shared primary PreviewButton
    const loadBtn = unloadedBanner.querySelector<HTMLButtonElement>(
      '[data-sc5-button-variant="primary"]',
    )!;
    expect(loadBtn).not.toBeNull();
    await act(async () => {
      loadBtn.click();
    });

    const conflictBanner = container.querySelector<HTMLElement>(
      '[data-sc5-week-status="conflict"]',
    )!;
    expect(conflictBanner).not.toBeNull();
    expect(conflictBanner.getAttribute("data-sc5-status-tone")).toBe("conflict");
    expect(document.querySelectorAll('[role="status"]')).toHaveLength(1);

    // 1. Pre-undo Escape: establish real trigger focus precondition, then await completed Radix Dialog close lifecycle
    const reviewBtn = conflictBanner.querySelector<HTMLButtonElement>(
      "[data-sc5-header-conflict-action]",
    )!;
    expect(reviewBtn.getAttribute("data-sc5-button-variant")).toBe("primary");
    await act(async () => {
      reviewBtn.focus();
      reviewBtn.click();
    });

    const firstSheet = document.querySelector<HTMLElement>(
      "[data-sc5-sheet-surface]",
    )!;
    expect(firstSheet).not.toBeNull();
    expect(
      firstSheet
        .closest(".sc5-root[data-sc5-theme]")
        ?.getAttribute("data-sc5-theme"),
    ).toBe("dark");
    expect(
      firstSheet.querySelector('[data-sc5-status-tone="conflict"]'),
    ).not.toBeNull();
    await vi.waitFor(() => {
      expect(firstSheet.contains(document.activeElement)).toBe(true);
    });

    await act(async () => {
      (document.activeElement ?? firstSheet).dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          code: "Escape",
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    await vi.waitFor(() => {
      expect(document.querySelector("[data-sc5-sheet-surface]")).toBeNull();
      expect(document.activeElement).toBe(reviewBtn);
      expect(document.activeElement?.isConnected).toBe(true);
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(document.activeElement).toBe(reviewBtn);

    // 2. Post-Move -> Post-Undo -> Escape: original trigger unmounted during Move and replaced after Undo
    await act(async () => {
      reviewBtn.focus();
      reviewBtn.click();
    });
    const sheet = document.querySelector<HTMLElement>(
      "[data-sc5-sheet-surface]",
    )!;
    const confirmBtn = sheet.querySelector<HTMLButtonElement>(
      '[data-sc5-sheet-action-footer="move"] [data-sc5-button-variant="primary"]',
    )!;
    expect(confirmBtn).not.toBeNull();
    expect(confirmBtn.textContent).toContain("Mover bloco de estudo");

    await act(async () => {
      confirmBtn.focus();
      confirmBtn.click();
    });

    expect(
      sheet.querySelector('[data-sc5-status-tone="resolved"]'),
    ).toBeNull();
    expect(
      sheet.querySelector('[data-sc5-last-move-note="other"]'),
    ).not.toBeNull();
    const resolvedHeaderBanner = container.querySelector<HTMLElement>(
      '[data-sc5-week-status="clear"][data-sc5-status-tone="resolved"]',
    )!;
    expect(resolvedHeaderBanner).not.toBeNull();
    expect(
      resolvedHeaderBanner.querySelector("[data-sc5-undo-action]"),
    ).toBeNull();
    expect(document.querySelectorAll("[data-sc5-undo-action]")).toHaveLength(1);
    expect(document.querySelectorAll('[role="status"]')).toHaveLength(1);

    const undoBtn = sheet.querySelector<HTMLButtonElement>(
      '[data-sc5-sheet-action-footer="undo"] [data-sc5-undo-action="sheet"][data-sc5-button-variant="resolved"]',
    )!;
    expect(undoBtn).not.toBeNull();
    await act(async () => {
      undoBtn.focus();
      undoBtn.click();
    });

    const restoredConflictBanner = container.querySelector<HTMLElement>(
      '[data-sc5-week-status="conflict"][data-sc5-status-tone="conflict"]',
    )!;
    expect(restoredConflictBanner).not.toBeNull();
    const restoredReviewBtn = restoredConflictBanner.querySelector<HTMLButtonElement>(
      "[data-sc5-header-conflict-action]",
    )!;
    expect(restoredReviewBtn).not.toBeNull();
    expect(restoredReviewBtn).not.toBe(reviewBtn);
    expect(document.querySelectorAll('[role="status"]')).toHaveLength(1);

    // Close sheet with Escape: await completed Radix close lifecycle and assert exact replacement button + non-clobber
    await act(async () => {
      sheet.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          code: "Escape",
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    await vi.waitFor(() => {
      expect(document.querySelector("[data-sc5-sheet-surface]")).toBeNull();
      expect(document.activeElement).toBe(restoredReviewBtn);
      expect(document.activeElement?.isConnected).toBe(true);
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(document.activeElement).toBe(restoredReviewBtn);

    // 3. Post-Move close via X button (when no conflict trigger exists): focus settles on connected visible element inside main
    await act(async () => {
      restoredReviewBtn.focus();
      restoredReviewBtn.click();
    });
    const resolvedSheet = document.querySelector<HTMLElement>(
      "[data-sc5-sheet-surface]",
    )!;
    const moveAgainBtn = resolvedSheet.querySelector<HTMLButtonElement>(
      '[data-sc5-sheet-action-footer="move"] [data-sc5-button-variant="primary"]',
    )!;
    await act(async () => {
      moveAgainBtn.focus();
      moveAgainBtn.click();
    });
    const closeBtn = resolvedSheet.querySelector<HTMLButtonElement>(
      '[data-sc5-button-variant="icon"][aria-label="Fechar detalhes"]',
    )!;
    expect(closeBtn).not.toBeNull();
    await act(async () => {
      closeBtn.focus();
      closeBtn.click();
    });
    await vi.waitFor(() => {
      expect(document.querySelector("[data-sc5-sheet-surface]")).toBeNull();
      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement?.isConnected).toBe(true);
      expect(
        container
          .querySelector("#sc5-main-schedule")
          ?.contains(document.activeElement),
      ).toBe(true);
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(document.activeElement).not.toBe(document.body);
    expect(
      container
        .querySelector("#sc5-main-schedule")
        ?.contains(document.activeElement),
    ).toBe(true);
  });

  it("wires desktop Planejar shared controls without stealing user focus on external dismissal and leaves the published Desempenho native subject select untouched", async () => {
    mockViewportWidth(1440);
    await act(async () => {
      root.render(<SchedulerPreviewApp defaultFixtureLoaded />);
    });

    // Desktop Planejar inline inspector and header adopt shared PreviewButton & PreviewStatusBanner with 1 polite status region
    expect(document.querySelectorAll('[role="status"]')).toHaveLength(1);
    const aside = container.querySelector<HTMLElement>(
      'aside[aria-label="Detalhes do compromisso e resolução de conflitos"]',
    )!;
    expect(
      aside.querySelector('[data-sc5-status-tone="conflict"]'),
    ).not.toBeNull();

    const confirmBtn = aside.querySelector<HTMLButtonElement>(
      '[data-sc5-button-variant="primary"]',
    )!;
    expect(confirmBtn.textContent).toContain("Mover bloco de estudo");
    await act(async () => {
      confirmBtn.click();
    });

    expect(
      aside.querySelector('[data-sc5-status-tone="resolved"]'),
    ).toBeNull();
    expect(aside.querySelector("[data-sc5-undo-action]")).toBeNull();
    expect(
      aside.querySelector('[data-sc5-last-move-note="other"]'),
    ).not.toBeNull();
    const resolvedBanner = container.querySelector<HTMLElement>(
      '[data-sc5-week-status="clear"][data-sc5-status-tone="resolved"]',
    )!;
    expect(resolvedBanner).not.toBeNull();
    expect(document.querySelectorAll("[data-sc5-undo-action]")).toHaveLength(1);
    expect(document.querySelectorAll('[role="status"]')).toHaveLength(1);

    const undoBtn = resolvedBanner.querySelector<HTMLButtonElement>(
      '[data-sc5-undo-action="banner"][data-sc5-button-variant="resolved"]',
    )!;
    expect(undoBtn).not.toBeNull();
    await act(async () => {
      undoBtn.click();
    });
    expect(
      container.querySelector(
        '[data-sc5-week-status="conflict"][data-sc5-status-tone="conflict"]',
      ),
    ).not.toBeNull();

    // Ordinary desktop inspector close uses PreviewButton icon variant
    const closeInspectorBtn = aside.querySelector<HTMLButtonElement>(
      '[data-sc5-button-variant="icon"][aria-label="Fechar detalhes"]',
    )!;
    expect(closeInspectorBtn).not.toBeNull();
    await act(async () => {
      closeInspectorBtn.click();
    });
    expect(aside.textContent).toContain("Nenhum compromisso selecionado");

    // Verify published Desempenho native <select> remains byte-for-byte intact and filters 270 -> 120 -> 270 min
    const perfNavBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-nav-section="performance"]',
    )!;
    await act(async () => {
      perfNavBtn.click();
    });
    const nativeSelect = container.querySelector<HTMLSelectElement>(
      "select#sc5-perf-study-subject-filter",
    )!;
    expect(nativeSelect).not.toBeNull();
    expect(nativeSelect.tagName).toBe("SELECT");
    expect(
      container.querySelector("[data-sc5-perf-weekly-minutes]")?.textContent,
    ).toBe("4h 30min");

    await act(async () => {
      setFieldValue(nativeSelect, "subj-calc-2");
    });
    expect(
      container.querySelector("[data-sc5-perf-weekly-minutes]")?.textContent,
    ).toBe("2h");

    await act(async () => {
      setFieldValue(nativeSelect, "all");
    });
    expect(
      container.querySelector("[data-sc5-perf-weekly-minutes]")?.textContent,
    ).toBe("4h 30min");

    // Isolated PreviewSheetSurface check: closing when focus already moved to another user target never steals focus
    let triggerEl: HTMLButtonElement | null = null;
    let userTargetEl: HTMLButtonElement | null = null;
    const renderControlledSheet = async (isOpen: boolean) => {
      await act(async () => {
        root.render(
          <div className="sc5-root" data-sc5-theme="oled">
            <button
              type="button"
              ref={(el) => {
                triggerEl = el;
              }}
            >
              Abrir folha
            </button>
            <button
              type="button"
              ref={(el) => {
                userTargetEl = el;
              }}
            >
              Destino do usuário
            </button>
            <PreviewSheetSurface
              open={isOpen}
              theme="oled"
              title="Detalhes"
              description="Detalhes do conflito"
              hideDesktopClass="xl:hidden"
              getReturnFocusTarget={() => triggerEl}
              onOpenChange={() => {}}
            >
              <button type="button">Ação interna</button>
            </PreviewSheetSurface>
          </div>,
        );
      });
    };

    await renderControlledSheet(true);
    const oledSheet = document.querySelector<HTMLElement>(
      "[data-sc5-sheet-surface]",
    )!;
    expect(oledSheet).not.toBeNull();
    expect(
      oledSheet
        .closest(".sc5-root[data-sc5-theme]")
        ?.getAttribute("data-sc5-theme"),
    ).toBe("oled");

    // Close sheet and move user focus to another live target before FocusScope's async onCloseAutoFocus fires:
    // neither SheetUnmountFocusGuard nor onCloseAutoFocus may steal focus from the user's new target
    await renderControlledSheet(false);
    await act(async () => {
      userTargetEl!.focus();
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await vi.waitFor(() => {
      expect(document.querySelector("[data-sc5-sheet-surface]")).toBeNull();
      expect(document.activeElement).toBe(userTargetEl);
    });
  });

  it("keeps single-owner Undo in the desktop Plan banner, neutral pt-BR copy, primary event details with moved-event navigation, and unrelated event isolation", async () => {
    mockViewportWidth(1440);
    await act(async () => {
      root.render(<SchedulerPreviewApp defaultFixtureLoaded />);
    });

    const aside = container.querySelector<HTMLElement>(
      'aside[aria-label="Detalhes do compromisso e resolução de conflitos"]',
    )!;
    const confirmBtn = aside.querySelector<HTMLButtonElement>(
      '[data-sc5-button-variant="primary"]',
    )!;
    await act(async () => {
      confirmBtn.focus();
      confirmBtn.click();
    });

    // 1. Neutral pt-BR copy (no hard-coded gendered "movido") and strictly 1 polite announcer
    const liveRegions = document.querySelectorAll(
      '[role="status"][aria-live="polite"]',
    );
    expect(liveRegions).toHaveLength(1);
    const liveText = liveRegions[0]?.textContent ?? "";
    expect(liveText).toContain("Novo horário de Revisão de cálculo: 16:00–17:30");
    expect(liveText.toLowerCase()).not.toContain("movido");
    expect((container.textContent ?? "").toLowerCase()).not.toContain("movido");

    // 2. Single persistent Undo in Plan header banner, 0 competing Undo or green card in desktop aside
    const allUndoButtons = document.querySelectorAll("[data-sc5-undo-action]");
    expect(allUndoButtons).toHaveLength(1);
    const bannerUndo = container.querySelector<HTMLButtonElement>(
      '[data-sc5-week-status="clear"] [data-sc5-undo-action="banner"]',
    )!;
    expect(bannerUndo).not.toBeNull();
    expect(aside.querySelector("[data-sc5-undo-action]")).toBeNull();
    expect(aside.querySelector('[data-sc5-status-tone="resolved"]')).toBeNull();
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(bannerUndo);
    });

    // 3. Details remain about the selected event (Laboratório de dados) with compact note for Revisão de cálculo
    expect(aside.querySelector("h2")?.textContent).toBe("Laboratório de dados");
    expect(
      aside.querySelector("[data-sc5-inspector-subject]")?.textContent,
    ).toBe("Banco de Dados");
    expect(aside.querySelector("[data-sc5-inspector-time]")?.textContent).toContain(
      "14:00–16:00",
    );
    expect(aside.textContent).toContain("Horário livre de conflitos");

    const otherNote = aside.querySelector<HTMLElement>(
      '[data-sc5-last-move-note="other"]',
    )!;
    expect(otherNote).not.toBeNull();
    expect(otherNote.textContent).toContain("Revisão de cálculo");
    expect(otherNote.textContent).toContain("13:30–15:00");
    expect(otherNote.textContent).toContain("16:00–17:30");

    // 4. Real navigation from the compact note to the moved event updates details + keeps valid focus
    const inspectMovedBtn = otherNote.querySelector<HTMLButtonElement>(
      "[data-sc5-inspect-moved-event]",
    )!;
    expect(inspectMovedBtn).not.toBeNull();
    expect(inspectMovedBtn.textContent).toContain(
      "Ver detalhes de Revisão de cálculo",
    );
    await act(async () => {
      inspectMovedBtn.focus();
      inspectMovedBtn.click();
    });

    const movedHeading = aside.querySelector("h2")!;
    expect(movedHeading.textContent).toBe("Revisão de cálculo");
    expect(
      aside.querySelector("[data-sc5-inspector-subject]")?.textContent,
    ).toBe("Cálculo II");
    expect(aside.querySelector("[data-sc5-inspector-time]")?.textContent).toContain(
      "16:00–17:30",
    );
    expect(aside.querySelector('[data-sc5-last-move-note="self"]')).not.toBeNull();
    expect(aside.querySelector('[data-sc5-last-move-note="other"]')).toBeNull();
    expect(document.querySelectorAll("[data-sc5-undo-action]")).toHaveLength(1);
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(movedHeading);
      expect(aside.contains(document.activeElement)).toBe(true);
    });

    // 5. Unrelated event on the same day (Wed 09:00 Cálculo II) shows zero last-move note
    const wedMorningClass = container.querySelector<HTMLButtonElement>(
      'button[data-sc5-event-id="class-calculo-wed"]',
    )!;
    await act(async () => {
      wedMorningClass.click();
    });
    expect(aside.querySelector("h2")?.textContent).toBe("Cálculo II");
    expect(aside.querySelector("[data-sc5-inspector-time]")?.textContent).toContain(
      "09:00–10:30",
    );
    expect(aside.querySelector("[data-sc5-last-move-note]")).toBeNull();
    expect(document.querySelectorAll("[data-sc5-undo-action]")).toHaveLength(1);

    // 6. Unrelated event on Monday Dec 7 with the same title ("Revisão de cálculo") shows zero last-move note while Undo stays available
    const monStudyBlock = container.querySelector<HTMLButtonElement>(
      'button[data-sc5-event-id="study-revisao-mon"]',
    )!;
    await act(async () => {
      monStudyBlock.click();
    });
    expect(aside.querySelector("h2")?.textContent).toBe("Revisão de cálculo");
    expect(aside.querySelector("[data-sc5-inspector-time]")?.textContent).toContain(
      "13:00–14:00",
    );
    expect(aside.querySelector("[data-sc5-last-move-note]")).toBeNull();
    expect(document.querySelectorAll("[data-sc5-undo-action]")).toHaveLength(1);

    // 7. Clicking the Plan banner Undo from an unrelated event restores Wednesday's conflict and keeps valid focus
    const activeBannerUndo = container.querySelector<HTMLButtonElement>(
      '[data-sc5-undo-action="banner"]',
    )!;
    await act(async () => {
      activeBannerUndo.focus();
      activeBannerUndo.click();
    });
    expect(document.querySelectorAll("[data-sc5-undo-action]")).toHaveLength(0);
    expect(
      container.querySelector('[data-sc5-week-status="conflict"]'),
    ).not.toBeNull();
    expect(liveRegions[0]?.textContent).toContain("13:30–15:00");
    await vi.waitFor(() => {
      const headerConflictAction = container.querySelector<HTMLButtonElement>(
        "[data-sc5-header-conflict-action]",
      );
      expect(document.activeElement).toBe(headerConflictAction);
      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement?.isConnected).toBe(true);
    });
  });

  it("hands off the single Undo cleanly between the mobile modal sheet and Plan banner and isolates unrelated events on phone viewports", async () => {
    mockViewportWidth(390);
    await act(async () => {
      root.render(<SchedulerPreviewApp defaultFixtureLoaded />);
    });

    const headerConflictBtn = container.querySelector<HTMLButtonElement>(
      "[data-sc5-header-conflict-action]",
    )!;
    await act(async () => {
      headerConflictBtn.focus();
      headerConflictBtn.click();
    });

    const sheet = document.querySelector<HTMLElement>(
      "[data-sc5-sheet-surface]",
    )!;
    const moveBtn = sheet.querySelector<HTMLButtonElement>(
      '[data-sc5-sheet-action-footer="move"] [data-sc5-button-variant="primary"]',
    )!;
    await act(async () => {
      moveBtn.focus();
      moveBtn.click();
    });

    // 1. While modal is open: strictly 1 Undo (inside modal sticky footer), 0 behind modal, neutral copy
    expect(document.querySelectorAll("[data-sc5-undo-action]")).toHaveLength(1);
    const sheetUndo = sheet.querySelector<HTMLButtonElement>(
      '[data-sc5-undo-action="sheet"]',
    )!;
    expect(sheetUndo).not.toBeNull();
    expect(
      container.querySelector('[data-sc5-undo-action="banner"]'),
    ).toBeNull();
    expect((sheet.textContent ?? "").toLowerCase()).not.toContain("movido");
    expect(
      sheet.querySelector("[data-sc5-inspector-body] h2")?.textContent,
    ).toBe("Laboratório de dados");
    expect(
      sheet.querySelector("[data-sc5-inspector-subject]")?.textContent,
    ).toBe("Banco de Dados");
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(sheetUndo);
    });

    // 2. Navigate to moved event inside the open modal: stays inside modal, keeps focus trapped on real inspector heading, switches to "self" note
    const inspectMovedBtn = sheet.querySelector<HTMLButtonElement>(
      "[data-sc5-inspect-moved-event]",
    )!;
    await act(async () => {
      inspectMovedBtn.focus();
      inspectMovedBtn.click();
    });
    const inspectorHeading = sheet.querySelector<HTMLHeadingElement>(
      "[data-sc5-inspector-body] h2",
    )!;
    expect(inspectorHeading).not.toBeNull();
    expect(inspectorHeading.textContent).toBe("Revisão de cálculo");
    expect(sheet.querySelector('[data-sc5-last-move-note="self"]')).not.toBeNull();
    expect(document.querySelectorAll("[data-sc5-undo-action]")).toHaveLength(1);
    await vi.waitFor(() => {
      expect(sheet.contains(document.activeElement)).toBe(true);
      expect(document.activeElement).toBe(inspectorHeading);
    });

    // 3. Dismiss modal via Escape: Plan banner immediately takes over as the single Undo and receives valid return focus
    await act(async () => {
      (document.activeElement ?? sheet).dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          code: "Escape",
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    await vi.waitFor(() => {
      expect(document.querySelector("[data-sc5-sheet-surface]")).toBeNull();
      const bannerUndo = container.querySelector<HTMLButtonElement>(
        '[data-sc5-undo-action="banner"]',
      );
      expect(bannerUndo).not.toBeNull();
      expect(document.querySelectorAll("[data-sc5-undo-action]")).toHaveLength(1);
      expect(document.activeElement).toBe(bannerUndo);
      expect(document.activeElement?.isConnected).toBe(true);
    });

    // 4. Open an unrelated Monday event in the phone sheet: zero last-move note, zero misplaced Undo inside sheet or behind modal
    const monStripBtn = container.querySelector<HTMLButtonElement>(
      '[data-sc5-strip-day="2026-12-07"]',
    )!;
    await act(async () => {
      monStripBtn.click();
    });
    const monAgendaEvent = container.querySelector<HTMLButtonElement>(
      '[data-sc5-agenda-event="class-calculo-mon"]',
    )!;
    await act(async () => {
      monAgendaEvent.focus();
      monAgendaEvent.click();
    });
    const monSheet = document.querySelector<HTMLElement>(
      "[data-sc5-sheet-surface]",
    )!;
    expect(monSheet).not.toBeNull();
    expect(
      monSheet.querySelector("[data-sc5-inspector-body] h2")?.textContent,
    ).toBe("Cálculo II");
    expect(monSheet.querySelector("[data-sc5-last-move-note]")).toBeNull();
    expect(monSheet.querySelector("[data-sc5-undo-action]")).toBeNull();
    expect(document.querySelectorAll("[data-sc5-undo-action]")).toHaveLength(0);

    // 5. Close Monday's sheet with Escape: focus returns to Monday's event trigger and Plan banner Undo immediately reappears
    await act(async () => {
      (document.activeElement ?? monSheet).dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          code: "Escape",
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    await vi.waitFor(() => {
      expect(document.querySelector("[data-sc5-sheet-surface]")).toBeNull();
      expect(document.activeElement).toBe(monAgendaEvent);
      expect(document.querySelectorAll("[data-sc5-undo-action]")).toHaveLength(1);
    });

    // 6. Click Plan banner Undo: restores conflict and lands focus on connected visible conflict trigger (never BODY)
    const returnedBannerUndo = container.querySelector<HTMLButtonElement>(
      '[data-sc5-undo-action="banner"]',
    )!;
    await act(async () => {
      returnedBannerUndo.focus();
      returnedBannerUndo.click();
    });
    expect(document.querySelectorAll("[data-sc5-undo-action]")).toHaveLength(0);
    expect(
      container.querySelector('[data-sc5-week-status="conflict"]'),
    ).not.toBeNull();
    await vi.waitFor(() => {
      const restoredAction = container.querySelector<HTMLButtonElement>(
        "[data-sc5-header-conflict-action]",
      );
      expect(document.activeElement).toBe(restoredAction);
      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement?.isConnected).toBe(true);
    });
  });

  it("scrolls only the short-phone sheet just enough to keep the focused inspector heading unclipped without jumping page scroll or sticky-footer occlusion", async () => {
    mockViewportWidth(390);
    const scrollToSpy = vi
      .spyOn(window, "scrollTo")
      .mockImplementation(() => {});
    const scrollBySpy = vi
      .spyOn(window, "scrollBy")
      .mockImplementation(() => {});

    try {
      await act(async () => {
        root.render(
          <SchedulerPreviewApp defaultFixtureLoaded defaultTheme="dark" />,
        );
      });

      const headerConflictBtn = container.querySelector<HTMLButtonElement>(
        "[data-sc5-header-conflict-action]",
      )!;
      await act(async () => {
        headerConflictBtn.focus();
        headerConflictBtn.click();
      });

      const sheet = document.querySelector<HTMLElement>(
        "[data-sc5-sheet-surface]",
      )!;
      const moveBtn = sheet.querySelector<HTMLButtonElement>(
        '[data-sc5-sheet-action-footer="move"] [data-sc5-button-variant="primary"]',
      )!;
      await act(async () => {
        moveBtn.focus();
        moveBtn.click();
      });

      const inspectorHeading = sheet.querySelector<HTMLHeadingElement>(
        "[data-sc5-inspector-body] h2",
      )!;
      const stickyFooter = sheet.querySelector<HTMLElement>(
        '[data-sc5-sheet-action-footer="undo"]',
      )!;
      expect(inspectorHeading).not.toBeNull();
      expect(stickyFooter).not.toBeNull();

      const makeRect = (
        left: number,
        top: number,
        width: number,
        height: number,
      ): DOMRect => ({
        x: left,
        y: top,
        left,
        top,
        width,
        height,
        right: left + width,
        bottom: top + height,
        toJSON: () => ({}),
      });

      // Reproduce exact 390x400 Chromium geometry: sheet y=56..400, scrollTop=130, heading y=-24.5..3.5, sticky footer y=312..400
      sheet.scrollTop = 130;
      Object.defineProperty(sheet, "scrollHeight", {
        configurable: true,
        value: 520,
      });
      Object.defineProperty(sheet, "clientHeight", {
        configurable: true,
        value: 344,
      });
      vi.spyOn(sheet, "getBoundingClientRect").mockImplementation(() =>
        makeRect(0, 56, 390, 344),
      );
      vi.spyOn(stickyFooter, "getBoundingClientRect").mockImplementation(() =>
        makeRect(0, 312, 390, 88),
      );
      vi.spyOn(inspectorHeading, "getBoundingClientRect").mockImplementation(
        () => {
          const top = 105.5 - sheet.scrollTop;
          return makeRect(16, top, 320, 28);
        },
      );

      // Confirm pre-activation clipped geometry matches the 390x400 repro
      const clippedBefore = inspectorHeading.getBoundingClientRect();
      expect(clippedBefore.top).toBe(-24.5);
      expect(clippedBefore.bottom).toBe(3.5);

      const inspectMovedBtn = sheet.querySelector<HTMLButtonElement>(
        "[data-sc5-inspect-moved-event]",
      )!;
      await act(async () => {
        inspectMovedBtn.focus();
        inspectMovedBtn.click();
      });

      await vi.waitFor(() => {
        expect(inspectorHeading.textContent).toBe("Revisão de cálculo");
        expect(document.activeElement).toBe(inspectorHeading);
        expect(sheet.contains(document.activeElement)).toBe(true);
        expect(sheet.scrollTop).toBe(33);
      });

      // Heading is now visibly unclipped inside [sheetTop+16, stickyFooterTop-16] and page scroll never moved
      const visibleAfter = inspectorHeading.getBoundingClientRect();
      expect(visibleAfter.top).toBeGreaterThanOrEqual(56 + 16);
      expect(visibleAfter.bottom).toBeLessThanOrEqual(312 - 16);
      expect(scrollToSpy).not.toHaveBeenCalled();
      expect(scrollBySpy).not.toHaveBeenCalled();
      expect(window.scrollY).toBe(0);

      // Boundary checks for sheet-local scroll math (already visible, sticky-footer occlusion, top clamp, unmeasured no-op)
      expect(
        computeSheetLocalScrollTop({
          scrollTop: 33,
          scrollHeight: 520,
          clientHeight: 344,
          sheetTop: 56,
          sheetBottom: 400,
          headingTop: 72.5,
          headingBottom: 100.5,
          stickyFooterTop: 312,
        }),
      ).toBe(33);
      expect(
        computeSheetLocalScrollTop({
          scrollTop: 0,
          scrollHeight: 520,
          clientHeight: 344,
          sheetTop: 56,
          sheetBottom: 400,
          headingTop: 295,
          headingBottom: 323,
          stickyFooterTop: 312,
        }),
      ).toBe(27);
      expect(
        computeSheetLocalScrollTop({
          scrollTop: 10,
          scrollHeight: 520,
          clientHeight: 344,
          sheetTop: 56,
          sheetBottom: 400,
          headingTop: 20,
          headingBottom: 48,
          stickyFooterTop: 312,
        }),
      ).toBe(0);
      expect(
        computeSheetLocalScrollTop({
          scrollTop: 130,
          scrollHeight: 0,
          clientHeight: 0,
          sheetTop: 0,
          sheetBottom: 0,
          headingTop: 0,
          headingBottom: 0,
          stickyFooterTop: null,
        }),
      ).toBe(130);
    } finally {
      scrollToSpy.mockRestore();
      scrollBySpy.mockRestore();
    }
  });

  it("preserves selected date/event and desktop grid reading anchor across resizes, zoom/reflow round trips, and deliberate navigation without overriding user scroll", async () => {
    let currentWidth = 1440;
    const listenersByQuery = new Map<
      string,
      Set<(event: MediaQueryListEvent) => void>
    >();

    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: (query: string) => ({
        get matches() {
          if (query.includes("prefers-reduced-motion")) {
            return true;
          }
          const minWidthMatch = query.match(/min-width:\s*(\d+)px/);
          return minWidthMatch ? currentWidth >= Number(minWidthMatch[1]) : false;
        },
        media: query,
        onchange: null,
        addEventListener: (
          type: string,
          cb: (event: MediaQueryListEvent) => void,
        ) => {
          if (type !== "change") {
            return;
          }
          const set = listenersByQuery.get(query) ?? new Set();
          set.add(cb);
          listenersByQuery.set(query, set);
        },
        removeEventListener: (
          type: string,
          cb: (event: MediaQueryListEvent) => void,
        ) => {
          if (type !== "change") {
            return;
          }
          listenersByQuery.get(query)?.delete(cb);
        },
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }),
    });

    const resizeTo = async (nextWidth: number) => {
      const prevWidth = currentWidth;
      currentWidth = nextWidth;
      await act(async () => {
        for (const [query, callbacks] of listenersByQuery.entries()) {
          const minWidthMatch = query.match(/min-width:\s*(\d+)px/);
          if (!minWidthMatch) {
            continue;
          }
          const minWidth = Number(minWidthMatch[1]);
          const prevMatches = prevWidth >= minWidth;
          const nextMatches = nextWidth >= minWidth;
          if (prevMatches !== nextMatches) {
            for (const cb of callbacks) {
              cb({
                matches: nextMatches,
                media: query,
              } as MediaQueryListEvent);
            }
          }
        }
        window.dispatchEvent(new Event("resize"));
      });
    };

    await act(async () => {
      root.render(<SchedulerPreviewApp defaultFixtureLoaded />);
    });

    const gridScroll = container.querySelector<HTMLElement>(
      "[data-sc5-week-grid-scroll]",
    )!;
    expect(gridScroll).not.toBeNull();
    expect(
      gridScroll.querySelector("[data-sc5-week-grid-sticky-header]"),
    ).not.toBeNull();

    let mockClientHeight = 420;
    let mockClientWidth = 560;
    const mockScrollHeight = 658;
    const mockScrollWidth = 700;

    Object.defineProperty(gridScroll, "clientHeight", {
      configurable: true,
      get: () => mockClientHeight,
    });
    Object.defineProperty(gridScroll, "clientWidth", {
      configurable: true,
      get: () => mockClientWidth,
    });
    Object.defineProperty(gridScroll, "scrollHeight", {
      configurable: true,
      get: () => mockScrollHeight,
    });
    Object.defineProperty(gridScroll, "scrollWidth", {
      configurable: true,
      get: () => mockScrollWidth,
    });

    // 1. Select Thursday Dec 10 event on desktop and scroll mid-grid (vertical + horizontal)
    const thuEvent = container.querySelector<HTMLButtonElement>(
      '[data-sc5-desktop-week-shell] [data-sc5-occurrence-id="study-exercicios-thu@2026-12-10"]',
    )!;
    expect(thuEvent).not.toBeNull();
    await act(async () => {
      thuEvent.click();
    });
    await act(async () => {
      gridScroll.scrollTop = 196;
      gridScroll.scrollLeft = 92;
      gridScroll.dispatchEvent(new Event("scroll"));
    });

    // 2. Height-only resize clamps vertical scroll in-range (maxScrollTop = 158) while keeping horizontal anchor
    mockClientHeight = 500;
    await act(async () => {
      window.dispatchEvent(new Event("resize"));
    });
    await vi.waitFor(() => {
      expect(gridScroll.scrollTop).toBe(158);
      expect(gridScroll.scrollLeft).toBe(92);
    });

    // 3. Widening desktop grid clamps horizontal scroll cleanly to 0 while keeping vertical reading position
    mockClientWidth = 700;
    await act(async () => {
      window.dispatchEvent(new Event("resize"));
    });
    await vi.waitFor(() => {
      expect(gridScroll.scrollTop).toBe(158);
      expect(gridScroll.scrollLeft).toBe(0);
    });

    // 4. Round-trip 1440 -> 1279 -> 720 (200% zoom) -> 1440 preserves exact selected date/event and restores scroll after browser display:none wipe
    await resizeTo(1279);
    expect(
      container
        .querySelector('[data-sc5-strip-day="2026-12-10"]')
        ?.getAttribute("aria-selected"),
    ).toBe("true");
    expect(
      container
        .querySelector(
          '[data-sc5-compact-agenda-shell] [data-sc5-occurrence-id="study-exercicios-thu@2026-12-10"]',
        )
        ?.getAttribute("aria-pressed"),
    ).toBe("true");

    // Simulate Chromium resetting display:none grid scrollTop to 0 while away at 720px (200% zoom)
    mockClientHeight = 0;
    mockClientWidth = 0;
    gridScroll.scrollTop = 0;
    await resizeTo(720);
    expect(
      container
        .querySelector('[data-sc5-strip-day="2026-12-10"]')
        ?.getAttribute("aria-selected"),
    ).toBe("true");

    // Return to 1440px -> saved mid-grid position (158) is restored, not stuck at 0
    mockClientHeight = 420;
    mockClientWidth = 700;
    await resizeTo(1440);
    await vi.waitFor(() => {
      expect(gridScroll.scrollTop).toBe(158);
    });
    expect(
      container
        .querySelector(
          '[data-sc5-desktop-week-shell] [data-sc5-occurrence-id="study-exercicios-thu@2026-12-10"]',
        )
        ?.getAttribute("data-selected"),
    ).toBe("true");

    // 5. Round-trip with selection change while on compact (390px -> Wed Lab 14:00 -> 1440px) anchors to newly selected event time
    await resizeTo(390);
    const wedTab = container.querySelector<HTMLButtonElement>(
      '[data-sc5-strip-day="2026-12-09"]',
    )!;
    await act(async () => {
      wedTab.click();
    });
    const wedLabCompact = container.querySelector<HTMLButtonElement>(
      '[data-sc5-compact-agenda-shell] [data-sc5-occurrence-id="class-lab-dados@2026-12-09"]',
    )!;
    await act(async () => {
      wedLabCompact.click();
    });
    const closeSheetBtn = document.querySelector<HTMLButtonElement>(
      '[data-sc5-sheet-surface] [aria-label="Fechar detalhes"]',
    );
    if (closeSheetBtn) {
      await act(async () => {
        closeSheetBtn.click();
      });
    }
    gridScroll.scrollTop = 0;
    mockClientHeight = 420;
    mockClientWidth = 700;
    await resizeTo(1440);
    await vi.waitFor(() => {
      // 14:00 minus 30-min lead = 13:30 -> 308px, clamped to maxScrollTop = 238
      expect(gridScroll.scrollTop).toBe(238);
    });

    // 6. User scrolling and deliberate week navigation are never overridden by stale resize anchors
    await act(async () => {
      gridScroll.scrollTop = 112;
      gridScroll.dispatchEvent(new Event("scroll"));
    });
    const nextWeekBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Próxima semana"]',
    )!;
    await act(async () => {
      nextWeekBtn.click();
    });
    expect(gridScroll.scrollTop).toBe(112);

    // 7. Pure helper boundary verification (hidden 0x0 guard, day-column horizontal anchor)
    expect(
      captureGridReadingAnchor(
        {
          scrollTop: 0,
          scrollLeft: 0,
          scrollHeight: 0,
          scrollWidth: 0,
          clientHeight: 0,
          clientWidth: 0,
        },
        {
          weekMonday: "2026-12-07",
          selectedDate: "2026-12-09",
          selectedOccurrenceId: null,
        },
      ),
    ).toBeNull();
    const anchored = captureGridReadingAnchor(
      {
        scrollTop: 224,
        scrollLeft: 92,
        scrollHeight: 658,
        scrollWidth: 700,
        clientHeight: 420,
        clientWidth: 560,
      },
      {
        weekMonday: "2026-12-07",
        selectedDate: "2026-12-09",
        selectedOccurrenceId: "class-lab-dados@2026-12-09",
      },
    );
    expect(anchored).not.toBeNull();
    expect(
      computeRestoredGridScroll(
        {
          scrollTop: 0,
          scrollLeft: 0,
          scrollHeight: 658,
          scrollWidth: 700,
          clientHeight: 420,
          clientWidth: 560,
        },
        anchored,
        {
          weekMonday: "2026-12-07",
          selectedDate: "2026-12-09",
          selectedOccurrenceId: "class-lab-dados@2026-12-09",
          selectedEventStartMinutes: 840,
          selectedDayIndex: 2,
          isSurfaceReturn: true,
        },
      ),
    ).toEqual({ scrollTop: 224, scrollLeft: 92 });
  });

  it("transfers keyboard focus to the matching visible day/event across 1279 <-> 1280 without stealing focus from outside controls or open dialogs", async () => {
    let currentWidth = 1280;
    const listenersByQuery = new Map<
      string,
      Set<(event: MediaQueryListEvent) => void>
    >();

    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: (query: string) => ({
        get matches() {
          const minWidthMatch = query.match(/min-width:\s*(\d+)px/);
          return minWidthMatch ? currentWidth >= Number(minWidthMatch[1]) : false;
        },
        media: query,
        onchange: null,
        addEventListener: (
          type: string,
          cb: (event: MediaQueryListEvent) => void,
        ) => {
          if (type !== "change") {
            return;
          }
          const set = listenersByQuery.get(query) ?? new Set();
          set.add(cb);
          listenersByQuery.set(query, set);
        },
        removeEventListener: (
          type: string,
          cb: (event: MediaQueryListEvent) => void,
        ) => {
          if (type !== "change") {
            return;
          }
          listenersByQuery.get(query)?.delete(cb);
        },
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }),
    });

    const resizeTo = async (nextWidth: number, simulateBrowserBlur = true) => {
      const prevWidth = currentWidth;
      currentWidth = nextWidth;
      await act(async () => {
        if (simulateBrowserBlur && document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        for (const [query, callbacks] of listenersByQuery.entries()) {
          const minWidthMatch = query.match(/min-width:\s*(\d+)px/);
          if (!minWidthMatch) {
            continue;
          }
          const minWidth = Number(minWidthMatch[1]);
          const prevMatches = prevWidth >= minWidth;
          const nextMatches = nextWidth >= minWidth;
          if (prevMatches !== nextMatches) {
            for (const cb of callbacks) {
              cb({
                matches: nextMatches,
                media: query,
              } as MediaQueryListEvent);
            }
          }
        }
        window.dispatchEvent(new Event("resize"));
      });
    };

    await act(async () => {
      root.render(<SchedulerPreviewApp defaultFixtureLoaded />);
    });

    // 1. Desktop focused event -> compact matching event on 1280 -> 1279
    const desktopLab = container.querySelector<HTMLButtonElement>(
      '[data-sc5-desktop-week-shell] [data-sc5-occurrence-id="class-lab-dados@2026-12-09"]',
    )!;
    await act(async () => {
      desktopLab.focus();
    });
    expect(document.activeElement).toBe(desktopLab);

    await resizeTo(1279);
    const compactLab = container.querySelector<HTMLButtonElement>(
      '[data-sc5-compact-agenda-shell] [data-sc5-occurrence-id="class-lab-dados@2026-12-09"]',
    )!;
    expect(document.activeElement).toBe(compactLab);

    // 2. Compact focused event -> desktop matching event on 1279 -> 1280
    await resizeTo(1280);
    expect(document.activeElement).toBe(desktopLab);

    // 3. Desktop off-day event -> compact matching day tab fallback (never BODY)
    const desktopMonStudy = container.querySelector<HTMLButtonElement>(
      '[data-sc5-desktop-week-shell] [data-sc5-event-id="study-revisao-mon"]',
    )!;
    await act(async () => {
      desktopMonStudy.focus();
    });
    await resizeTo(1279);
    const monStripTab = container.querySelector<HTMLButtonElement>(
      '[data-sc5-strip-day="2026-12-07"]',
    )!;
    expect(document.activeElement).toBe(monStripTab);

    // 4. Rapid repeated resizes across 1279 <-> 1280 settle cleanly on matching desktop day header
    await resizeTo(1280);
    await resizeTo(768);
    await resizeTo(1280);
    const monDesktopHeader = container.querySelector<HTMLButtonElement>(
      '[data-sc5-week-header="2026-12-07"]',
    )!;
    expect(document.activeElement).toBe(monDesktopHeader);

    // 5. Same-surface phone/tablet resizes (390x844 <-> 390x400 <-> 667x375 <-> 768) do not disturb compact focus
    await resizeTo(390);
    await act(async () => {
      compactLab.focus();
    });
    await resizeTo(667, false);
    await resizeTo(768, false);
    await resizeTo(390, false);
    expect(document.activeElement).toBe(compactLab);

    // 6. Outside visible control focus is NEVER stolen on breakpoint crossings
    const todayBtn = findButtonByText(container, "Hoje")!;
    await act(async () => {
      todayBtn.focus();
    });
    expect(document.activeElement).toBe(todayBtn);
    await resizeTo(1280, false);
    expect(document.activeElement).toBe(todayBtn);
    await resizeTo(1279, false);
    expect(document.activeElement).toBe(todayBtn);

    // 7. Open dialog focus is NEVER stolen by calendar focus continuity
    const headerConflictBtn = container.querySelector<HTMLButtonElement>(
      "[data-sc5-header-conflict-action]",
    )!;
    await act(async () => {
      headerConflictBtn.focus();
      headerConflictBtn.click();
    });
    const sheet = document.querySelector<HTMLElement>(
      "[data-sc5-sheet-surface]",
    )!;
    await vi.waitFor(() => {
      expect(sheet.contains(document.activeElement)).toBe(true);
    });
    await resizeTo(667, false);
    expect(sheet.contains(document.activeElement)).toBe(true);
  });

  it("prevents document scroll jumps at 390x400 and preserves Slice 09A r2 move -> Ver detalhes -> Undo behavior", async () => {
    mockViewportWidth(390);
    const scrollToSpy = vi
      .spyOn(window, "scrollTo")
      .mockImplementation(() => {});
    const scrollBySpy = vi
      .spyOn(window, "scrollBy")
      .mockImplementation(() => {});

    try {
      await act(async () => {
        root.render(
          <SchedulerPreviewApp defaultFixtureLoaded defaultTheme="dark" />,
        );
      });

      // Short portrait <-> landscape resize at scrollY=0 never jumps page scroll
      await act(async () => {
        window.dispatchEvent(new Event("resize"));
      });
      expect(scrollToSpy).not.toHaveBeenCalled();
      expect(scrollBySpy).not.toHaveBeenCalled();
      expect(window.scrollY).toBe(0);

      // Full 09A r2 flow: Resolver conflito -> Mover -> Ver detalhes -> Undo
      const headerConflictBtn = container.querySelector<HTMLButtonElement>(
        "[data-sc5-header-conflict-action]",
      )!;
      await act(async () => {
        headerConflictBtn.focus();
        headerConflictBtn.click();
      });

      const sheet = document.querySelector<HTMLElement>(
        "[data-sc5-sheet-surface]",
      )!;
      const moveBtn = sheet.querySelector<HTMLButtonElement>(
        '[data-sc5-sheet-action-footer="move"] [data-sc5-button-variant="primary"]',
      )!;
      await act(async () => {
        moveBtn.focus();
        moveBtn.click();
      });

      expect(document.querySelectorAll("[data-sc5-undo-action]")).toHaveLength(
        1,
      );
      expect(document.querySelectorAll('[role="status"]')).toHaveLength(1);
      expect((sheet.textContent ?? "").toLowerCase()).not.toContain("movido");

      const inspectMovedBtn = sheet.querySelector<HTMLButtonElement>(
        "[data-sc5-inspect-moved-event]",
      )!;
      await act(async () => {
        inspectMovedBtn.focus();
        inspectMovedBtn.click();
      });
      const inspectorHeading = sheet.querySelector<HTMLHeadingElement>(
        "[data-sc5-inspector-body] h2",
      )!;
      await vi.waitFor(() => {
        expect(inspectorHeading.textContent).toBe("Revisão de cálculo");
        expect(document.activeElement).toBe(inspectorHeading);
      });

      const sheetUndo = sheet.querySelector<HTMLButtonElement>(
        '[data-sc5-undo-action="sheet"]',
      )!;
      await act(async () => {
        sheetUndo.focus();
        sheetUndo.click();
      });
      expect(
        container.querySelector('[data-sc5-week-status="conflict"]'),
      ).not.toBeNull();
      expect(scrollToSpy).not.toHaveBeenCalled();
      expect(scrollBySpy).not.toHaveBeenCalled();
      expect(window.scrollY).toBe(0);
    } finally {
      scrollToSpy.mockRestore();
      scrollBySpy.mockRestore();
    }
  });

  it("transfers calendar focus only to targets genuinely inside the usable viewport (rejecting off-screen 390x400/667x375 events and clipped/occluded rects while keeping exact focus at 1279x780)", async () => {
    let currentWidth = 1280;
    let currentHeight = 780;
    const listenersByQuery = new Map<
      string,
      Set<(event: MediaQueryListEvent) => void>
    >();

    const prevInnerWidth = Object.getOwnPropertyDescriptor(
      window,
      "innerWidth",
    );
    const prevInnerHeight = Object.getOwnPropertyDescriptor(
      window,
      "innerHeight",
    );
    const prevVisualViewport = Object.getOwnPropertyDescriptor(
      window,
      "visualViewport",
    );

    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      get: () => currentWidth,
    });
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      get: () => currentHeight,
    });
    Object.defineProperty(window, "visualViewport", {
      configurable: true,
      get: () => ({
        offsetLeft: 0,
        offsetTop: 0,
        width: currentWidth,
        height: currentHeight,
        scale: 1,
      }),
    });

    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: (query: string) => ({
        get matches() {
          const minWidthMatch = query.match(/min-width:\s*(\d+)px/);
          return minWidthMatch ? currentWidth >= Number(minWidthMatch[1]) : false;
        },
        media: query,
        onchange: null,
        addEventListener: (
          type: string,
          cb: (event: MediaQueryListEvent) => void,
        ) => {
          if (type !== "change") {
            return;
          }
          const set = listenersByQuery.get(query) ?? new Set();
          set.add(cb);
          listenersByQuery.set(query, set);
        },
        removeEventListener: (
          type: string,
          cb: (event: MediaQueryListEvent) => void,
        ) => {
          if (type !== "change") {
            return;
          }
          listenersByQuery.get(query)?.delete(cb);
        },
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }),
    });

    const makeRect = (
      left: number,
      top: number,
      width: number,
      height: number,
    ): DOMRect => ({
      x: left,
      y: top,
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
      toJSON: () => ({}),
    });

    const resizeViewport = async (
      nextWidth: number,
      nextHeight: number,
      simulateBrowserBlur = true,
    ) => {
      const prevWidth = currentWidth;
      currentWidth = nextWidth;
      currentHeight = nextHeight;
      await act(async () => {
        if (simulateBrowserBlur && document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        for (const [query, callbacks] of listenersByQuery.entries()) {
          const minWidthMatch = query.match(/min-width:\s*(\d+)px/);
          if (!minWidthMatch) {
            continue;
          }
          const minWidth = Number(minWidthMatch[1]);
          const prevMatches = prevWidth >= minWidth;
          const nextMatches = nextWidth >= minWidth;
          if (prevMatches !== nextMatches) {
            for (const cb of callbacks) {
              cb({
                matches: nextMatches,
                media: query,
              } as MediaQueryListEvent);
            }
          }
        }
        window.dispatchEvent(new Event("resize"));
      });
    };

    const scrollToSpy = vi
      .spyOn(window, "scrollTo")
      .mockImplementation(() => {});
    const scrollBySpy = vi
      .spyOn(window, "scrollBy")
      .mockImplementation(() => {});

    try {
      await act(async () => {
        root.render(<SchedulerPreviewApp defaultFixtureLoaded />);
      });

      const desktopReview = container.querySelector<HTMLButtonElement>(
        '[data-sc5-desktop-week-shell] [data-sc5-occurrence-id="study-revisao-calculo-wed@2026-12-09"]',
      )!;
      const compactReview = container.querySelector<HTMLButtonElement>(
        '[data-sc5-compact-agenda-shell] [data-sc5-occurrence-id="study-revisao-calculo-wed@2026-12-09"]',
      )!;
      const compactWedTab = container.querySelector<HTMLButtonElement>(
        '[data-sc5-compact-agenda-shell] [data-sc5-strip-day="2026-12-09"]',
      )!;
      const compactConflictBtn = container.querySelector<HTMLButtonElement>(
        "[data-sc5-compact-agenda-shell] [data-sc5-conflict-trigger]",
      )!;
      const calendarHeading = container.querySelector<HTMLElement>(
        "[data-sc5-calendar-heading]",
      )!;

      let compactReviewRect = makeRect(16, 831, 358, 88);
      let compactWedTabRect = makeRect(120, 320, 48, 58);
      let compactConflictRect = makeRect(16, 520, 160, 44);
      let headingRect = makeRect(16, 148, 260, 32);

      vi.spyOn(compactReview, "getBoundingClientRect").mockImplementation(
        () => compactReviewRect,
      );
      vi.spyOn(compactWedTab, "getBoundingClientRect").mockImplementation(
        () => compactWedTabRect,
      );
      vi.spyOn(compactConflictBtn, "getBoundingClientRect").mockImplementation(
        () => compactConflictRect,
      );
      vi.spyOn(calendarHeading, "getBoundingClientRect").mockImplementation(
        () => headingRect,
      );

      // Select and focus desktop "Revisão de cálculo" at 1280x780
      await act(async () => {
        desktopReview.focus();
        desktopReview.click();
      });
      expect(document.activeElement).toBe(desktopReview);
      expect(compactReview.getAttribute("aria-pressed")).toBe("true");

      // 1. 1280x780 -> 390x400 with off-screen agenda event (y=831..919):
      //    off-screen event MUST NOT take focus; visible same-day tab takes focus while event stays selected
      await resizeViewport(390, 400);
      expect(document.activeElement).not.toBe(compactReview);
      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement).toBe(compactWedTab);
      expect(compactReview.getAttribute("aria-pressed")).toBe("true");
      expect(scrollToSpy).not.toHaveBeenCalled();
      expect(scrollBySpy).not.toHaveBeenCalled();
      expect(window.scrollY).toBe(0);

      // 2. 1280x780 -> 667x375 where exact event (y=710..799) is off-screen AND same-day strip tab (y=340..402) is clipped:
      //    falls back to visible calendar heading (y=115..150), keeping event selected
      await resizeViewport(1280, 780, false);
      await act(async () => {
        desktopReview.focus();
      });
      compactReviewRect = makeRect(16, 710, 620, 89);
      compactWedTabRect = makeRect(200, 340, 80, 62);
      compactConflictRect = makeRect(16, 460, 160, 44);
      headingRect = makeRect(16, 115, 260, 35);
      await resizeViewport(667, 375);
      expect(document.activeElement).not.toBe(compactReview);
      expect(document.activeElement).not.toBe(compactWedTab);
      expect(document.activeElement).toBe(calendarHeading);
      expect(compactReview.getAttribute("aria-pressed")).toBe("true");

      // 3. 1280x780 -> 1279x780 where exact event (y=520..608) IS genuinely within the usable viewport:
      //    exact corresponding event takes focus
      await resizeViewport(1280, 780, false);
      await act(async () => {
        desktopReview.focus();
      });
      compactReviewRect = makeRect(16, 520, 620, 88);
      compactWedTabRect = makeRect(200, 290, 80, 62);
      headingRect = makeRect(16, 115, 260, 35);
      await resizeViewport(1279, 780);
      expect(document.activeElement).toBe(compactReview);

      // 4. Pure boundary geometry checks: visualViewport offsets, sticky header, sticky time rail, clipping scrollport
      const phoneBounds = intersectUsableBounds({
        left: 0,
        top: 0,
        right: 390,
        bottom: 400,
      });
      expect(
        isRectWithinUsableBounds(makeRect(16, 831, 358, 88), phoneBounds),
      ).toBe(false);
      expect(
        isRectWithinUsableBounds(makeRect(16, 148, 260, 32), phoneBounds),
      ).toBe(true);

      const zoomedVisualBounds = intersectUsableBounds({
        left: 40,
        top: 120,
        right: 235,
        bottom: 320,
      });
      expect(
        isRectWithinUsableBounds(
          makeRect(50, 90, 120, 40),
          zoomedVisualBounds,
        ),
      ).toBe(false);
      expect(
        isRectWithinUsableBounds(
          makeRect(50, 140, 120, 40),
          zoomedVisualBounds,
        ),
      ).toBe(true);

      const gridUsableBounds = intersectUsableBounds(
        { left: 0, top: 0, right: 1280, bottom: 780 },
        [{ left: 260, top: 180, right: 940, bottom: 620 }],
        { top: 278, left: 318 },
      );
      // Occluded under sticky header (top=250 < 278)
      expect(
        isRectWithinUsableBounds(makeRect(340, 250, 90, 60), gridUsableBounds),
      ).toBe(false);
      // Occluded behind sticky time rail (left=290 < 318)
      expect(
        isRectWithinUsableBounds(makeRect(290, 300, 90, 60), gridUsableBounds),
      ).toBe(false);
      // Clipped below scrollport bottom (bottom=650 > 620)
      expect(
        isRectWithinUsableBounds(makeRect(340, 590, 90, 60), gridUsableBounds),
      ).toBe(false);
      // Fully visible inside grid scrollport and below sticky header / right of time rail
      expect(
        isRectWithinUsableBounds(makeRect(340, 300, 90, 60), gridUsableBounds),
      ).toBe(true);
    } finally {
      scrollToSpy.mockRestore();
      scrollBySpy.mockRestore();
      if (prevInnerWidth) {
        Object.defineProperty(window, "innerWidth", prevInnerWidth);
      }
      if (prevInnerHeight) {
        Object.defineProperty(window, "innerHeight", prevInnerHeight);
      }
      if (prevVisualViewport) {
        Object.defineProperty(window, "visualViewport", prevVisualViewport);
      } else {
        delete (window as unknown as { visualViewport?: unknown })
          .visualViewport;
      }
    }
  });

  it("keeps desktop grid scrollTop=33 across 1360x780 -> 390x400 -> 1360x780 when selection changed on desktop without scrolling, while still re-anchoring when selection changes in compact view", async () => {
    let currentWidth = 1360;
    const listenersByQuery = new Map<
      string,
      Set<(event: MediaQueryListEvent) => void>
    >();

    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: (query: string) => ({
        get matches() {
          const minWidthMatch = query.match(/min-width:\s*(\d+)px/);
          return minWidthMatch ? currentWidth >= Number(minWidthMatch[1]) : false;
        },
        media: query,
        onchange: null,
        addEventListener: (
          type: string,
          cb: (event: MediaQueryListEvent) => void,
        ) => {
          if (type !== "change") {
            return;
          }
          const set = listenersByQuery.get(query) ?? new Set();
          set.add(cb);
          listenersByQuery.set(query, set);
        },
        removeEventListener: (
          type: string,
          cb: (event: MediaQueryListEvent) => void,
        ) => {
          if (type !== "change") {
            return;
          }
          listenersByQuery.get(query)?.delete(cb);
        },
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }),
    });

    const scrollToSpy = vi
      .spyOn(window, "scrollTo")
      .mockImplementation(() => {});
    const scrollBySpy = vi
      .spyOn(window, "scrollBy")
      .mockImplementation(() => {});

    try {
      await act(async () => {
        root.render(<SchedulerPreviewApp defaultFixtureLoaded />);
      });

      const gridScroll = container.querySelector<HTMLElement>(
        "[data-sc5-week-grid-scroll]",
      )!;
      expect(gridScroll).not.toBeNull();

      // Reproduce exact 1360x780 maxScrollTop = 153 (658 - 505 = 153), NOT a taller clamp of 33
      let mockClientHeight = 505;
      let mockClientWidth = 700;
      const mockScrollHeight = 658;
      const mockScrollWidth = 700;

      Object.defineProperty(gridScroll, "clientHeight", {
        configurable: true,
        get: () => mockClientHeight,
      });
      Object.defineProperty(gridScroll, "clientWidth", {
        configurable: true,
        get: () => mockClientWidth,
      });
      Object.defineProperty(gridScroll, "scrollHeight", {
        configurable: true,
        get: () => mockScrollHeight,
      });
      Object.defineProperty(gridScroll, "scrollWidth", {
        configurable: true,
        get: () => mockScrollWidth,
      });

      const resizeTo = async (
        nextWidth: number,
        gridDimsBeforeListeners: { height: number; width: number; wipeScroll?: boolean },
      ) => {
        const prevWidth = currentWidth;
        currentWidth = nextWidth;
        // Real Chromium applies display:none and zeroes metrics BEFORE React/JS listeners run
        mockClientHeight = gridDimsBeforeListeners.height;
        mockClientWidth = gridDimsBeforeListeners.width;
        if (gridDimsBeforeListeners.wipeScroll) {
          gridScroll.scrollTop = 0;
          gridScroll.scrollLeft = 0;
        }
        await act(async () => {
          for (const [query, callbacks] of listenersByQuery.entries()) {
            const minWidthMatch = query.match(/min-width:\s*(\d+)px/);
            if (!minWidthMatch) {
              continue;
            }
            const minWidth = Number(minWidthMatch[1]);
            const prevMatches = prevWidth >= minWidth;
            const nextMatches = nextWidth >= minWidth;
            if (prevMatches !== nextMatches) {
              for (const cb of callbacks) {
                cb({
                  matches: nextMatches,
                  media: query,
                } as MediaQueryListEvent);
              }
            }
          }
          window.dispatchEvent(new Event("resize"));
        });
      };

      // 1. Scroll desktop grid to scrollTop=33 while Laboratório de dados is selected
      expect(
        container
          .querySelector(
            '[data-sc5-desktop-week-shell] [data-sc5-occurrence-id="class-lab-dados@2026-12-09"]',
          )
          ?.getAttribute("data-selected"),
      ).toBe("true");
      await act(async () => {
        gridScroll.scrollTop = 33;
        gridScroll.dispatchEvent(new Event("scroll"));
      });
      expect(gridScroll.scrollTop).toBe(33);

      // 2. Focus & select already-visible Revisão de cálculo on desktop WITHOUT scrolling the grid again
      const desktopReview = container.querySelector<HTMLButtonElement>(
        '[data-sc5-desktop-week-shell] [data-sc5-occurrence-id="study-revisao-calculo-wed@2026-12-09"]',
      )!;
      await act(async () => {
        desktopReview.focus();
        desktopReview.click();
      });
      expect(desktopReview.getAttribute("data-selected")).toBe("true");
      expect(gridScroll.scrollTop).toBe(33);

      // 3. Resize to 390x400 (display:none zeroes grid metrics before listeners), do NOTHING on phone, return to 1360x780
      await resizeTo(390, { height: 0, width: 0, wipeScroll: true });
      await resizeTo(1360, { height: 505, width: 700 });

      await vi.waitFor(() => {
        expect(gridScroll.scrollTop).toBe(33);
      });
      expect(desktopReview.getAttribute("data-selected")).toBe("true");
      expect(
        container
          .querySelector('[data-sc5-week-header="2026-12-09"]')
          ?.getAttribute("aria-pressed"),
      ).toBe("true");
      expect(scrollToSpy).not.toHaveBeenCalled();
      expect(scrollBySpy).not.toHaveBeenCalled();
      expect(window.scrollY).toBe(0);

      // 4. Control case: leave desktop again, DO change selection on phone (Thu 14:30 Exercícios de ED), return to 1360x780 -> re-anchors to 153
      await resizeTo(390, { height: 0, width: 0, wipeScroll: true });
      const thuTab = container.querySelector<HTMLButtonElement>(
        '[data-sc5-strip-day="2026-12-10"]',
      )!;
      await act(async () => {
        thuTab.click();
      });
      const thuEventCompact = container.querySelector<HTMLButtonElement>(
        '[data-sc5-compact-agenda-shell] [data-sc5-occurrence-id="study-exercicios-thu@2026-12-10"]',
      )!;
      await act(async () => {
        thuEventCompact.click();
      });
      const closeBtn = document.querySelector<HTMLButtonElement>(
        '[data-sc5-sheet-surface] [aria-label="Fechar detalhes"]',
      );
      if (closeBtn) {
        await act(async () => {
          closeBtn.click();
        });
      }

      await resizeTo(1360, { height: 505, width: 700 });
      await vi.waitFor(() => {
        expect(gridScroll.scrollTop).toBe(153);
      });
      expect(
        container
          .querySelector(
            '[data-sc5-desktop-week-shell] [data-sc5-occurrence-id="study-exercicios-thu@2026-12-10"]',
          )
          ?.getAttribute("data-selected"),
      ).toBe("true");

      // 5. Pure helper confirmation for separated lastDesktopSelection baseline
      const anchorAt33 = captureGridReadingAnchor(
        {
          scrollTop: 33,
          scrollLeft: 0,
          scrollHeight: 658,
          scrollWidth: 700,
          clientHeight: 505,
          clientWidth: 700,
        },
        {
          weekMonday: "2026-12-07",
          selectedDate: "2026-12-09",
          selectedOccurrenceId: "class-lab-dados@2026-12-09",
        },
      );
      expect(
        computeRestoredGridScroll(
          {
            scrollTop: 0,
            scrollLeft: 0,
            scrollHeight: 658,
            scrollWidth: 700,
            clientHeight: 505,
            clientWidth: 700,
          },
          anchorAt33,
          {
            weekMonday: "2026-12-07",
            selectedDate: "2026-12-09",
            selectedOccurrenceId: "study-revisao-calculo-wed@2026-12-09",
            selectedEventStartMinutes: 810,
            selectedDayIndex: 2,
            isSurfaceReturn: true,
            lastDesktopSelection: {
              weekMonday: "2026-12-07",
              selectedDate: "2026-12-09",
              selectedOccurrenceId: "study-revisao-calculo-wed@2026-12-09",
            },
          },
        ),
      ).toEqual({ scrollTop: 33, scrollLeft: 0 });
    } finally {
      scrollToSpy.mockRestore();
      scrollBySpy.mockRestore();
    }
  });
});
