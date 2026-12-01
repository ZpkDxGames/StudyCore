// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/layout";
import { BrandMark } from "@/components/ui";
import { DashboardView } from "@/features/dashboard/DashboardView";
import { createDemoEnvelope, getTodayLocalDate } from "@/lib/domain";
import { loadEnvelopeFromStorage, saveEnvelopeToStorage } from "@/lib/storage";
import { StudyCoreProvider } from "@/state";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/",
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

describe("Milestone 2 branding, shell segmented theme switcher, and flagship dashboard", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    window.localStorage.clear();
    document.documentElement.className = "";
    delete document.documentElement.dataset.theme;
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

  it("renders the original geometric BrandMark SVG and wordmark", async () => {
    await act(async () => {
      root.render(<BrandMark size="md" showWordmark subtitle="Workspace" />);
    });

    const svg = container.querySelector("svg");
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("viewBox")).toBe("0 0 24 24");
    expect(svg?.querySelectorAll("path")).toHaveLength(3);
    expect(container.textContent).toContain("StudyCore");
    expect(container.textContent).toContain("Workspace");
  });

  it("provides a 3-state segmented theme switcher in Header that persists preference cleanly", async () => {
    await act(async () => {
      root.render(
        <StudyCoreProvider>
          <AppShell>
            <DashboardView />
          </AppShell>
        </StudyCoreProvider>,
      );
    });

    const themeGroup = container.querySelector(
      '[role="group"][aria-label="Selecionar tema da interface"]',
    );
    expect(themeGroup).not.toBeNull();

    const lightBtn = themeGroup?.querySelector(
      'button[aria-label="Ativar tema claro"]',
    ) as HTMLButtonElement | null;
    const darkBtn = themeGroup?.querySelector(
      'button[aria-label="Ativar tema escuro"]',
    ) as HTMLButtonElement | null;
    const systemBtn = themeGroup?.querySelector(
      'button[aria-label="Seguir tema do sistema"]',
    ) as HTMLButtonElement | null;

    expect(lightBtn).not.toBeNull();
    expect(darkBtn).not.toBeNull();
    expect(systemBtn?.getAttribute("aria-pressed")).toBe("true");

    await act(async () => {
      darkBtn?.click();
    });

    expect(darkBtn?.getAttribute("aria-pressed")).toBe("true");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    const savedAfterDark = loadEnvelopeFromStorage();
    expect(savedAfterDark.ok).toBe(true);
    if (savedAfterDark.ok) {
      expect(savedAfterDark.envelope.preferences.theme).toBe("dark");
    }

    await act(async () => {
      lightBtn?.click();
    });

    expect(lightBtn?.getAttribute("aria-pressed")).toBe("true");
    expect(document.documentElement.classList.contains("light")).toBe(true);
    const savedAfterLight = loadEnvelopeFromStorage();
    expect(savedAfterLight.ok).toBe(true);
    if (savedAfterLight.ok) {
      expect(savedAfterLight.envelope.preferences.theme).toBe("light");
    }
  });

  it("renders the structured onboarding workspace when empty and allows explicit demo opt-in", async () => {
    await act(async () => {
      root.render(
        <StudyCoreProvider>
          <AppShell>
            <DashboardView />
          </AppShell>
        </StudyCoreProvider>,
      );
    });

    expect(container.textContent).toContain("Nenhuma disciplina cadastrada ainda");
    expect(container.textContent).toContain("Fluxo recomendado");
    expect(container.textContent).toContain("Cadastrar primeira disciplina");

    const demoBtn = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Carregar dados demonstrativos"),
    );
    expect(demoBtn).toBeTruthy();

    await act(async () => {
      demoBtn?.click();
    });

    expect(container.textContent).toContain("Próximas entregas");
    expect(container.textContent).toContain("Semestre em números");
    expect(container.textContent).toContain("Panorama das disciplinas ativas");
  });

  it("renders unified MetricStrip, next actionable deadline, and interactive completion on populated Dashboard", async () => {
    const today = getTodayLocalDate();
    saveEnvelopeToStorage(createDemoEnvelope(today));

    await act(async () => {
      root.render(
        <StudyCoreProvider>
          <AppShell>
            <DashboardView />
          </AppShell>
        </StudyCoreProvider>,
      );
    });

    const metricStrip = container.querySelector('[aria-label="Indicadores principais"]');
    expect(metricStrip?.textContent).toContain("Disciplinas ativas");
    expect(metricStrip?.textContent).toContain("Média das ativas");
    expect(metricStrip?.textContent).toContain("Atividades pendentes");
    expect(metricStrip?.textContent).toContain("Estudo na semana");

    const nextDue = container.querySelector('[aria-label="Próximo prazo futuro"]');
    expect(nextDue?.querySelector("time")?.dateTime).toBeTruthy();
    expect(nextDue?.querySelector("button")?.getAttribute("aria-label")).toMatch(/^Concluir atividade /);

    const complete = nextDue!.querySelector("button")!;
    expect(complete.getAttribute("aria-label")).toBe("Concluir atividade Implementar Árvore AVL");
    const pendingBefore = createDemoEnvelope(today).assignments.filter(item => item.status === "pending");
    await act(async () => complete.click());

    const saved = loadEnvelopeFromStorage();
    expect(saved.ok).toBe(true);
    if (!saved.ok) throw new Error("Expected persisted demo envelope");
    expect(saved.envelope.assignments.filter(item => item.status === "pending")).toHaveLength(pendingBefore.length - 1);
    expect(saved.envelope.assignments.find(item => item.title === "Implementar Árvore AVL")?.status).toBe("completed");
    expect(nextDue!.querySelector("button")?.getAttribute("aria-label")).toBe("Concluir atividade Revisão de Casos de Uso");
  });
});
