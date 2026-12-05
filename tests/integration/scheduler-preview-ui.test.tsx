// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SchedulerPreviewApp } from "@/features/scheduler-preview/SchedulerPreviewApp";

function mockMatchMedia(desktopMatches: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: query.includes("1024px") ? desktopMatches : false,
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

});
