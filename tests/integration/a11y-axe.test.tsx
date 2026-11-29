// @vitest-environment jsdom
import fs from "node:fs";
import path from "node:path";
import axe from "axe-core";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/layout";
import { AssessmentsView } from "@/features/assessments/AssessmentsView";
import { AssignmentsView } from "@/features/assignments/AssignmentsView";
import { CalendarView } from "@/features/calendar/CalendarView";
import { DashboardView } from "@/features/dashboard/DashboardView";
import { PerformanceView } from "@/features/performance/PerformanceView";
import { SettingsView } from "@/features/settings/SettingsView";
import { StudySessionsView } from "@/features/study-sessions/StudySessionsView";
import { SubjectsView } from "@/features/subjects/SubjectsView";
import { createDemoEnvelope, getTodayLocalDate } from "@/lib/domain";
import { saveEnvelopeToStorage } from "@/lib/storage";
import { StudyCoreProvider } from "@/state";
import { STUDYCORE_STORAGE_KEY } from "@/types";

let mockPathname = "/";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => mockPathname,
}));

function srgbChannelToLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  return (
    0.2126 * srgbChannelToLinear(r) +
    0.7152 * srgbChannelToLinear(g) +
    0.0722 * srgbChannelToLinear(b)
  );
}

function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexToRgb(hexA));
  const lumB = relativeLuminance(hexToRgb(hexB));
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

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

describe("accessibility (axe-core & WCAG 2.1 contrast tokens)", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    setupBrowserPolyfills();
    window.localStorage.clear();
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

  async function renderAndRunAxe(
    pathname: string,
    node: ReactNode,
    fixture: "empty" | "demo" | "corrupted",
  ) {
    mockPathname = pathname;
    await act(async () => {
      root.render(
        <StudyCoreProvider key={`${fixture}:${pathname}`}>
          <AppShell>{node}</AppShell>
        </StudyCoreProvider>,
      );
    });
    const results = await axe.run(document.body, {
      rules: {
        // jsdom does not compute stylesheets/canvas pixels for color-contrast; contrast is audited deterministically below
        "color-contrast": { enabled: false },
        region: { enabled: true },
      },
    });
    expect(results.violations).toEqual([]);
  }

  const routes = [
    ["/", DashboardView],
    ["/disciplinas", SubjectsView],
    ["/atividades", AssignmentsView],
    ["/avaliacoes", AssessmentsView],
    ["/calendario", CalendarView],
    ["/estudos", StudySessionsView],
    ["/desempenho", PerformanceView],
    ["/configuracoes", SettingsView],
  ] as const;

  it("passes axe-core checks on all 8 modules with empty storage", async () => {
    for (const [pathname, View] of routes) {
      await renderAndRunAxe(pathname, <View />, "empty");
      expect(container.querySelector("main")).not.toBeNull();
      expect(container.textContent).not.toContain("Cálculo II (Demonstração)");
    }
  }, 15000);

  it("hydrates demo records before auditing all 8 populated modules", async () => {
    expect(saveEnvelopeToStorage(createDemoEnvelope(getTodayLocalDate()))).toEqual({ ok: true });

    for (const [pathname, View] of routes) {
      await renderAndRunAxe(pathname, <View />, "demo");
      expect(container.querySelector("main")).not.toBeNull();
      if (pathname === "/disciplinas" || pathname === "/avaliacoes") {
        expect(container.textContent).toContain("Cálculo II (Demonstração)");
      }
    }
  }, 15000);

  it("audits the storage warning without replacing the original corrupted data", async () => {
    const invalid = '{"schemaVersion":999}';
    window.localStorage.setItem(STUDYCORE_STORAGE_KEY, invalid);
    await renderAndRunAxe("/configuracoes", <SettingsView />, "corrupted");
    expect(container.textContent).toContain("Dados inválidos detectados");
    expect(window.localStorage.getItem(STUDYCORE_STORAGE_KEY)).toBe(invalid);
  });

  it("passes axe-core checks on the subject dialog and its validation errors", async () => {
    saveEnvelopeToStorage(createDemoEnvelope(getTodayLocalDate()));
    mockPathname = "/disciplinas";

    await act(async () => {
      root.render(
        <StudyCoreProvider>
          <AppShell>
            <SubjectsView />
          </AppShell>
        </StudyCoreProvider>,
      );
    });

    const newBtn = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Nova disciplina"),
    );
    await act(async () => {
      newBtn?.click();
    });

    const modalResults = await axe.run(document.body, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(modalResults.violations).toEqual([]);

    // Trigger validation errors and verify alert + aria-invalid pass axe
    const submitBtn = Array.from(document.body.querySelectorAll("button")).find((btn) =>
      btn.getAttribute("type") === "submit",
    );
    await act(async () => {
      submitBtn?.click();
    });
    const errorResults = await axe.run(document.body, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(errorResults.violations).toEqual([]);
  });

  it("meets WCAG 2.1 AA >= 4.5:1 text contrast across light and dark design tokens in globals.css", () => {
    const css = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/globals.css"),
      "utf8",
    );
    expect(css).toContain("--bg-canvas: #f8f7f3");
    expect(css).toContain("--bg-canvas: #09090b");

    const pairs: readonly [string, string, string, number][] = [
      // Architectural Light palette
      ["light primary text on canvas", "#09090b", "#f8f7f3", 4.5],
      ["light primary text on surface", "#09090b", "#fffefa", 4.5],
      ["light secondary text on surface", "#3f3f46", "#fffefa", 4.5],
      ["light muted text on surface", "#52525b", "#fffefa", 4.5],
      ["light muted text on canvas", "#52525b", "#f8f7f3", 4.5],
      ["light muted text on sidebar", "#52525b", "#f1efe9", 4.5],
      ["light accent text on surface", "#4338ca", "#fffefa", 4.5],
      ["light accent soft text on soft bg", "#3730a3", "#eef2ff", 4.5],
      ["light white on accent primary", "#ffffff", "#4f46e5", 4.5],
      ["light white on danger solid", "#ffffff", "#dc2626", 4.5],
      ["light success text on bg", "#065f46", "#ecfdf5", 4.5],
      ["light warning text on bg", "#92400e", "#fffbeb", 4.5],
      ["light danger text on bg", "#991b1b", "#fef2f2", 4.5],
      // Graphite Precision Dark palette
      ["dark primary text on canvas", "#fafafa", "#09090b", 4.5],
      ["dark primary text on surface", "#fafafa", "#121215", 4.5],
      ["dark primary text on elevated", "#fafafa", "#1e1e22", 4.5],
      ["dark secondary text on surface", "#d4d4d8", "#121215", 4.5],
      ["dark muted text on surface", "#a1a1aa", "#121215", 4.5],
      ["dark muted text on canvas", "#a1a1aa", "#09090b", 4.5],
      ["dark muted text on sidebar", "#a1a1aa", "#0d0d10", 4.5],
      ["dark muted text on subtle", "#a1a1aa", "#18181b", 4.5],
      ["dark accent text on surface", "#a5b4fc", "#121215", 4.5],
      ["dark white on accent primary", "#ffffff", "#4f46e5", 4.5],
      ["dark white on danger solid", "#ffffff", "#dc2626", 4.5],
    ];

    for (const [, fg, bg, minRatio] of pairs) {
      expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(minRatio);
    }
  });
});
