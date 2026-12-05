// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SchedulerPreviewApp } from "@/features/scheduler-preview/SchedulerPreviewApp";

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
      jumpBtn!.click();
    });

    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.querySelector("[data-sc5-before-after]")?.textContent).toContain("16:00–17:30");

    // Resolve inside sheet and close -> focus returns cleanly to active agenda event
    const moveBtn = findButtonByText(dialog!, "Mover bloco de estudo");
    expect(moveBtn).not.toBeNull();
    await act(async () => {
      moveBtn!.click();
    });
    const closeBtn = dialog!.querySelector<HTMLButtonElement>('[aria-label="Fechar detalhes"]');
    expect(closeBtn).not.toBeNull();
    await act(async () => {
      closeBtn!.click();
    });
    const target = container.querySelector('[data-sc5-agenda-event="class-lab-dados"][aria-pressed="true"]');
    expect(target).not.toBeNull();
    await vi.waitFor(() => expect(document.activeElement).toBe(target));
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

});
