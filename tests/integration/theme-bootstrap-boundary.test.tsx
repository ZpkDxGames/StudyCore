// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { act, isValidElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RootLayout from "@/app/layout";
import HomePage from "@/app/page";
import { RootShellGate } from "@/components/layout/RootShellGate";
import { DashboardView } from "@/features/dashboard/DashboardView";
import {
  evaluateIdbPreviewGuard,
  IdbPreviewController,
  InMemoryTransactionalIdbDriver,
  ROOT_DETACHED_HTML_ATTR,
} from "@/features/scheduler-preview/idb-preview";
import { IdbSchedulerPreviewApp } from "@/features/scheduler-preview/idb-preview/IdbSchedulerPreviewApp";
import { createFictionalLegacyEnvelope } from "@/features/scheduler-preview/persistence";
import { DEFAULT_LEGACY_ENVELOPE_VALIDATOR } from "@/features/scheduler-preview/persistence/legacy-validator-bridge";
import { STUDYCORE_STORAGE_KEY } from "@/types";

let mockPathname = "/";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => mockPathname,
}));

vi.mock("geist/font/sans", () => ({
  GeistSans: { variable: "font-geist-sans" },
}));

vi.mock("geist/font/mono", () => ({
  GeistMono: { variable: "font-geist-mono" },
}));

vi.mock("next/script", () => ({
  default: () => null,
}));

vi.mock("@/app/globals.css", () => ({}));

const THEME_INIT_PATH = path.resolve(process.cwd(), "public/theme-init.js");
const THEME_INIT_SOURCE = readFileSync(THEME_INIT_PATH, "utf8");

function setupMatchMedia(
  options: {
    readonly prefersDark?: boolean;
    readonly desktop?: boolean;
    readonly reducedMotion?: boolean;
  } = {},
) {
  const { prefersDark = false, desktop = true, reducedMotion = false } = options;
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: query.includes("prefers-color-scheme: dark")
        ? prefersDark
        : query.includes("1024px")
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

function seedFictionalLegacyDarkEnvelope(): string {
  const base = createFictionalLegacyEnvelope("2026-12-09");
  const darkEnvelope = {
    ...base,
    preferences: {
      ...base.preferences,
      theme: "dark" as const,
    },
  };
  const raw = JSON.stringify(darkEnvelope);
  window.localStorage.setItem(STUDYCORE_STORAGE_KEY, raw);
  return raw;
}

function resetDocumentThemeState() {
  document.documentElement.className = "";
  delete document.documentElement.dataset.theme;
  document.documentElement.removeAttribute(ROOT_DETACHED_HTML_ATTR);
}

/**
 * Executes the real RootLayout SSR html attribute contract + the real
 * public/theme-init.js script against jsdom's live window/document/localStorage.
 */
function runRealDocumentStartupBootstrap(pathname: string): {
  readonly rootDetachedAttr: string | undefined;
} {
  resetDocumentThemeState();

  const layoutElement = RootLayout({ children: null });
  if (!isValidElement(layoutElement)) {
    throw new Error("Expected RootLayout to return a valid React element");
  }
  const htmlProps = layoutElement.props as Record<string, unknown>;
  const rootDetachedRaw = htmlProps[ROOT_DETACHED_HTML_ATTR];
  const rootDetachedAttr =
    typeof rootDetachedRaw === "string" ? rootDetachedRaw : undefined;

  if (rootDetachedAttr !== undefined) {
    document.documentElement.setAttribute(
      ROOT_DETACHED_HTML_ATTR,
      rootDetachedAttr,
    );
  }

  window.history.replaceState({}, "", pathname);
  vm.runInNewContext(THEME_INIT_SOURCE, { window, document });

  return { rootDetachedAttr };
}

describe("StudyCore 5.0 Slice 13 r2 startup theme-init & storage boundary", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    mockPathname = "/";
    window.localStorage.clear();
    resetDocumentThemeState();
    window.history.replaceState({}, "", "/");
    setupMatchMedia({ prefersDark: false, desktop: true, reducedMotion: false });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    window.localStorage.clear();
    resetDocumentThemeState();
    window.history.replaceState({}, "", "/");
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("preserves legacy first-paint dark and system theme from studycore:v1 on explicitly opted-out /, /legado, and legacy deep links while keeping /scheduler-preview routes isolated", () => {
    vi.stubEnv("NEXT_PUBLIC_STUDYCORE_5_0_RELEASE_CANDIDATE", "0");
    vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW", "");
    vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT", "");

    seedFictionalLegacyDarkEnvelope();
    const getSpy = vi.spyOn(Storage.prototype, "getItem");

    const legacyRoutes = [
      "/",
      "/legado",
      "/calendario",
      "/disciplinas",
      "/atividades",
      "/avaliacoes",
      "/estudos",
      "/desempenho",
      "/configuracoes",
    ];

    for (const route of legacyRoutes) {
      getSpy.mockClear();
      const { rootDetachedAttr } = runRealDocumentStartupBootstrap(route);
      expect(rootDetachedAttr).toBeUndefined();
      expect(getSpy).toHaveBeenCalledWith(STUDYCORE_STORAGE_KEY);
      expect(document.documentElement.classList.contains("dark")).toBe(true);
      expect(document.documentElement.classList.contains("light")).toBe(false);
      expect(document.documentElement.dataset.theme).toBe("dark");
    }

    // System preference fallback also works on ordinary "/" when no saved override is set
    window.localStorage.clear();
    setupMatchMedia({ prefersDark: true, desktop: true });
    getSpy.mockClear();
    runRealDocumentStartupBootstrap("/");
    expect(getSpy).toHaveBeenCalledWith(STUDYCORE_STORAGE_KEY);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.dataset.theme).toBe("dark");

    // Both isolated preview routes must still skip legacy localStorage reads
    seedFictionalLegacyDarkEnvelope();
    setupMatchMedia({ prefersDark: false, desktop: true });
    for (const previewRoute of [
      "/scheduler-preview",
      "/scheduler-preview/local",
    ]) {
      getSpy.mockClear();
      runRealDocumentStartupBootstrap(previewRoute);
      expect(getSpy).not.toHaveBeenCalled();
      expect(document.documentElement.classList.contains("dark")).toBe(false);
      expect(document.documentElement.dataset.theme).toBeUndefined();
    }
  });

  it("opens the released workspace without flags or legacy startup reads and leaves recovery at /legado", async () => {
    vi.stubEnv("NEXT_PUBLIC_STUDYCORE_5_0_RELEASE_CANDIDATE", "");
    vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW", "");
    vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT", "");
    const home = HomePage();
    expect(home.type).toBe(IdbSchedulerPreviewApp);
    expect(home.props.routeMode).toBe("production-root");
    expect(home.props.legacyHomeHref).toBe("/legado");

    const oldBytes = seedFictionalLegacyDarkEnvelope();
    const getSpy = vi.spyOn(Storage.prototype, "getItem");
    const setSpy = vi.spyOn(Storage.prototype, "setItem");
    expect(runRealDocumentStartupBootstrap("/").rootDetachedAttr).toBe("1");
    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    await act(async () => {
      root.render(
        <RootShellGate>
          <IdbSchedulerPreviewApp
            routeMode="production-root"
            legacyHomeHref="/legado"
            controllerOverride={controller}
          />
        </RootShellGate>,
      );
    });
    await vi.waitFor(() => {
      expect(container.querySelector('[data-sc5-idb-route-mode="production-root"]')).not.toBeNull();
    });
    expect(container.querySelector('[data-sc5-idb-back-to-legacy]')).toBeNull();
    expect(getSpy).not.toHaveBeenCalled();
    expect(setSpy).not.toHaveBeenCalled();
    expect(driver.getStats().commits).toBe(0);

    runRealDocumentStartupBootstrap("/legado");
    expect(getSpy).toHaveBeenCalledWith(STUDYCORE_STORAGE_KEY);
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(window.localStorage.getItem(STUDYCORE_STORAGE_KEY)).toBe(oldBytes);
  });

  it("skips legacy startup reads on enabled candidate / (fresh and seeded-before-consent), loads theme and data on client navigation candidate / -> /legado, and avoids re-reading when returning to / before consent", async () => {
    vi.stubEnv("NEXT_PUBLIC_STUDYCORE_5_0_RELEASE_CANDIDATE", "1");
    vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW", "1");
    vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT", "3050");

    const allowedGuard = {
      allowed: true as const,
      originLabel: "http://127.0.0.1:3050",
    };

    // 1) Enabled candidate fresh root ("/") — zero legacy localStorage access
    const getSpy = vi.spyOn(Storage.prototype, "getItem");
    const setSpy = vi.spyOn(Storage.prototype, "setItem");

    const freshBootstrap = runRealDocumentStartupBootstrap("/");
    expect(freshBootstrap.rootDetachedAttr).toBe("1");
    expect(getSpy).not.toHaveBeenCalled();
    expect(setSpy).not.toHaveBeenCalled();
    expect(document.documentElement.dataset.theme).toBeUndefined();

    const freshDriver = new InMemoryTransactionalIdbDriver();
    const freshController = new IdbPreviewController(
      freshDriver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    mockPathname = "/";
    await act(async () => {
      root.render(
        <RootShellGate>
          <IdbSchedulerPreviewApp
            guardOverride={allowedGuard}
            controllerOverride={freshController}
            routeMode="release-candidate-root"
            legacyHomeHref="/legado"
          />
        </RootShellGate>,
      );
    });
    await vi.waitFor(() => {
      expect(container.textContent).toContain("revisão #0");
    });
    expect(getSpy).not.toHaveBeenCalled();
    expect(setSpy).not.toHaveBeenCalled();
    expect(freshDriver.getStats().commits).toBe(0);

    // 2) Enabled candidate root ("/") with seeded fictional legacy dark record BEFORE consent — still zero legacy reads
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    seedFictionalLegacyDarkEnvelope();
    getSpy.mockClear();
    setSpy.mockClear();

    const seededBootstrap = runRealDocumentStartupBootstrap("/");
    expect(seededBootstrap.rootDetachedAttr).toBe("1");
    expect(getSpy).not.toHaveBeenCalled();
    expect(setSpy).not.toHaveBeenCalled();
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.dataset.theme).toBeUndefined();

    const seededDriver = new InMemoryTransactionalIdbDriver();
    const seededController = new IdbPreviewController(
      seededDriver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    mockPathname = "/";
    await act(async () => {
      root.render(
        <RootShellGate>
          <IdbSchedulerPreviewApp
            guardOverride={allowedGuard}
            controllerOverride={seededController}
            routeMode="release-candidate-root"
            legacyHomeHref="/legado"
          />
        </RootShellGate>,
      );
    });
    await vi.waitFor(() => {
      expect(container.textContent).toContain("revisão #0");
    });
    expect(getSpy).not.toHaveBeenCalled();
    expect(setSpy).not.toHaveBeenCalled();

    // 3) Actual client navigation: candidate "/" -> "/legado"
    // RootShellGate mounts StudyCoreProvider + AppShell + ThemeEffect; both legacy dark theme and data appear
    mockPathname = "/legado";
    window.history.replaceState({}, "", "/legado");
    await act(async () => {
      root.render(
        <RootShellGate>
          <DashboardView />
        </RootShellGate>,
      );
    });
    await vi.waitFor(() => {
      expect(document.documentElement.classList.contains("dark")).toBe(true);
      expect(document.documentElement.dataset.theme).toBe("dark");
      expect(container.textContent).toContain("Cálculo II (Demonstração)");
    });
    expect(getSpy).toHaveBeenCalledWith(STUDYCORE_STORAGE_KEY);

    // 4) Actual client navigation back: "/legado" -> candidate "/" (before consent) — zero re-reads of studycore:v1
    getSpy.mockClear();
    setSpy.mockClear();
    mockPathname = "/";
    window.history.replaceState({}, "", "/");
    await act(async () => {
      root.render(
        <RootShellGate>
          <IdbSchedulerPreviewApp
            guardOverride={allowedGuard}
            controllerOverride={seededController}
            routeMode="release-candidate-root"
            legacyHomeHref="/legado"
          />
        </RootShellGate>,
      );
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector('[data-sc5-idb-route-mode="release-candidate-root"]'),
      ).not.toBeNull();
      expect(container.textContent).toContain("revisão #0");
    });
    expect(getSpy).not.toHaveBeenCalled();
    expect(setSpy).not.toHaveBeenCalled();

    // 5) Hard reload on /legado & legacy deep links in candidate build still applies first-paint dark theme; preview routes stay isolated
    for (const legacyRoute of ["/legado", "/disciplinas", "/configuracoes"]) {
      getSpy.mockClear();
      const res = runRealDocumentStartupBootstrap(legacyRoute);
      expect(res.rootDetachedAttr).toBe("1");
      expect(getSpy).toHaveBeenCalledWith(STUDYCORE_STORAGE_KEY);
      expect(document.documentElement.classList.contains("dark")).toBe(true);
      expect(document.documentElement.dataset.theme).toBe("dark");
    }

    for (const previewRoute of [
      "/scheduler-preview",
      "/scheduler-preview/local",
    ]) {
      getSpy.mockClear();
      runRealDocumentStartupBootstrap(previewRoute);
      expect(getSpy).not.toHaveBeenCalled();
      expect(document.documentElement.classList.contains("dark")).toBe(false);
    }
  });

  it("prevents both studycore:v1 reads and IndexedDB opens on invalid candidate config and wrong-port candidate / while keeping /legado intact", async () => {
    seedFictionalLegacyDarkEnvelope();

    const originalIndexedDb = Object.getOwnPropertyDescriptor(
      globalThis,
      "indexedDB",
    );
    const idbOpenSpy = vi.fn(() => {
      throw new Error("IndexedDB must not be opened when candidate root is blocked");
    });
    const idbDeleteSpy = vi.fn(() => {
      throw new Error("IndexedDB must not be deleted when candidate root is blocked");
    });
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      writable: true,
      value: {
        open: idbOpenSpy,
        deleteDatabase: idbDeleteSpy,
      },
    });

    const getSpy = vi.spyOn(Storage.prototype, "getItem");
    const setSpy = vi.spyOn(Storage.prototype, "setItem");

    try {
      // Case A: Invalid / partial candidate config (missing dedicated port)
      vi.stubEnv("NEXT_PUBLIC_STUDYCORE_5_0_RELEASE_CANDIDATE", "1");
      vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW", "1");
      vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT", "");

      const invalidBootstrap = runRealDocumentStartupBootstrap("/");
      expect(invalidBootstrap.rootDetachedAttr).toBe("1");
      expect(getSpy).not.toHaveBeenCalled();
      expect(setSpy).not.toHaveBeenCalled();
      expect(idbOpenSpy).not.toHaveBeenCalled();

      mockPathname = "/";
      await act(async () => {
        root.render(
          <RootShellGate>
            <HomePage />
          </RootShellGate>,
        );
      });
      const invalidGuardEl = container.querySelector(
        '[data-sc5-rc-guard="invalid-config"]',
      );
      expect(invalidGuardEl).not.toBeNull();
      expect(invalidGuardEl?.getAttribute("data-sc5-rc-reason")).toBe(
        "missing-or-invalid-dedicated-port",
      );
      expect(
        container
          .querySelector<HTMLAnchorElement>("[data-sc5-rc-legacy-fallback]")
          ?.getAttribute("href"),
      ).toBe("/legado");
      expect(getSpy).not.toHaveBeenCalled();
      expect(setSpy).not.toHaveBeenCalled();
      expect(idbOpenSpy).not.toHaveBeenCalled();
      expect(idbDeleteSpy).not.toHaveBeenCalled();

      // Case B: Valid candidate config opened on WRONG PORT (:3051 instead of :3050)
      await act(async () => {
        root.unmount();
      });
      root = createRoot(container);

      vi.stubEnv("NEXT_PUBLIC_STUDYCORE_5_0_RELEASE_CANDIDATE", "1");
      vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW", "1");
      vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT", "3050");

      const wrongPortBootstrap = runRealDocumentStartupBootstrap("/");
      expect(wrongPortBootstrap.rootDetachedAttr).toBe("1");
      expect(getSpy).not.toHaveBeenCalled();
      expect(setSpy).not.toHaveBeenCalled();
      expect(idbOpenSpy).not.toHaveBeenCalled();

      const wrongPortGuard = evaluateIdbPreviewGuard({
        envEnabled: true,
        expectedPort: "3050",
        protocol: "http:",
        hostname: "127.0.0.1",
        port: "3051",
      });
      expect(wrongPortGuard.allowed).toBe(false);

      mockPathname = "/";
      await act(async () => {
        root.render(
          <RootShellGate>
            <IdbSchedulerPreviewApp
              guardOverride={wrongPortGuard}
              routeMode="release-candidate-root"
              legacyHomeHref="/legado"
            />
          </RootShellGate>,
        );
      });
      expect(
        container.querySelector('[data-sc5-idb-guard="blocked"]'),
      ).not.toBeNull();
      expect(
        container
          .querySelector<HTMLAnchorElement>('[data-sc5-idb-back-to-legacy="blocked"]')
          ?.getAttribute("href"),
      ).toBe("/legado");
      expect(getSpy).not.toHaveBeenCalled();
      expect(setSpy).not.toHaveBeenCalled();
      expect(idbOpenSpy).not.toHaveBeenCalled();
      expect(idbDeleteSpy).not.toHaveBeenCalled();

      // /legado hard reload still applies first-paint dark theme cleanly
      runRealDocumentStartupBootstrap("/legado");
      expect(getSpy).toHaveBeenCalledWith(STUDYCORE_STORAGE_KEY);
      expect(document.documentElement.classList.contains("dark")).toBe(true);
      expect(document.documentElement.dataset.theme).toBe("dark");
      expect(idbOpenSpy).not.toHaveBeenCalled();
    } finally {
      if (originalIndexedDb) {
        Object.defineProperty(globalThis, "indexedDB", originalIndexedDb);
      } else {
        Reflect.deleteProperty(globalThis, "indexedDB");
      }
    }
  });

  it("preserves legitimate explicit guided inspection and post-receipt divergence monitoring on candidate / after zero-read startup", async () => {
    vi.stubEnv("NEXT_PUBLIC_STUDYCORE_5_0_RELEASE_CANDIDATE", "1");
    vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW", "1");
    vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT", "3050");

    const originalLegacyRaw = seedFictionalLegacyDarkEnvelope();
    const getSpy = vi.spyOn(Storage.prototype, "getItem");
    const setSpy = vi.spyOn(Storage.prototype, "setItem");

    // Startup bootstrap reads nothing before consent
    runRealDocumentStartupBootstrap("/");
    expect(getSpy).not.toHaveBeenCalled();

    const driver = new InMemoryTransactionalIdbDriver();
    const controller = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    mockPathname = "/";
    await act(async () => {
      root.render(
        <RootShellGate>
          <IdbSchedulerPreviewApp
            guardOverride={{
              allowed: true,
              originLabel: "http://127.0.0.1:3050",
            }}
            controllerOverride={controller}
            routeMode="release-candidate-root"
            legacyHomeHref="/legado"
          />
        </RootShellGate>,
      );
    });
    await vi.waitFor(() => {
      expect(container.textContent).toContain("revisão #0");
    });

    // Opening Configurações alone still does NOT read studycore:v1
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>('[data-sc5-idb-nav-section="settings"]')!
        .click();
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector("[data-sc5-guided-transfer-discover]"),
      ).not.toBeNull();
    });
    expect(getSpy).not.toHaveBeenCalled();
    expect(setSpy).not.toHaveBeenCalled();

    // Explicit user inspection legitimately reads studycore:v1 without mutating it
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-sc5-guided-transfer-discover]")!
        .click();
    });
    await vi.waitFor(() => {
      expect(
        container.querySelector("[data-sc5-guided-transfer-review]"),
      ).not.toBeNull();
    });
    expect(getSpy).toHaveBeenCalledWith(STUDYCORE_STORAGE_KEY);
    expect(setSpy).not.toHaveBeenCalled();

    // Explicit confirmation copies once without touching studycore:v1
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-sc5-guided-transfer-confirm]")!
        .click();
    });
    await vi.waitFor(() => {
      const receiptEl = container.querySelector(
        "[data-sc5-guided-transfer-receipt]",
      );
      expect(receiptEl).not.toBeNull();
      expect(receiptEl?.getAttribute("data-sc5-guided-transfer-status")).toBe(
        "in-sync",
      );
    });
    expect(setSpy).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(STUDYCORE_STORAGE_KEY)).toBe(
      originalLegacyRaw,
    );

    // Post-receipt divergence check detects external legacy edits cleanly
    const parsedLegacy = JSON.parse(originalLegacyRaw) as ReturnType<
      typeof createFictionalLegacyEnvelope
    >;
    const editedLegacyRaw = JSON.stringify({
      ...parsedLegacy,
      preferences: {
        ...parsedLegacy.preferences,
        theme: "light",
      },
    });
    setSpy.mockRestore();
    window.localStorage.setItem(STUDYCORE_STORAGE_KEY, editedLegacyRaw);

    await act(async () => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: STUDYCORE_STORAGE_KEY,
          oldValue: originalLegacyRaw,
          newValue: editedLegacyRaw,
        }),
      );
    });
    await vi.waitFor(() => {
      const receiptEl = container.querySelector(
        "[data-sc5-guided-transfer-receipt]",
      );
      expect(receiptEl?.getAttribute("data-sc5-guided-transfer-status")).toBe(
        "diverged-modified",
      );
    });
  });
});
