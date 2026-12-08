import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckSquare,
  Clock,
  GraduationCap,
  LayoutDashboard,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { getLegacyHomeHref } from "@/features/scheduler-preview/idb-preview/guard";

export interface NavigationItem {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
  group: "Área de trabalho" | "Listas gerais" | "Análise e Sistema";
}

export const NAV_ITEMS: readonly NavigationItem[] = [
  {
    href: "/",
    label: "Hoje",
    description: "Resumo geral dos seus indicadores acadêmicos",
    icon: LayoutDashboard,
    group: "Área de trabalho",
  },
  {
    href: "/calendario",
    label: "Planejar",
    description: "Visão mensal de entregas e avaliações",
    icon: CalendarDays,
    group: "Área de trabalho",
  },
  {
    href: "/disciplinas",
    label: "Disciplinas",
    description: "Cadastro, arquivamento e indicadores por disciplina",
    icon: BookOpen,
    group: "Área de trabalho",
  },
  {
    href: "/atividades",
    label: "Atividades",
    description: "Prazos, prioridades, filtros e identificação de atrasos",
    icon: CheckSquare,
    group: "Listas gerais",
  },
  {
    href: "/avaliacoes",
    label: "Avaliações",
    description: "Notas, pesos e médias ponderadas em pt-BR",
    icon: GraduationCap,
    group: "Listas gerais",
  },
  {
    href: "/estudos",
    label: "Estudos",
    description: "Registro de sessões e carga horária semanal",
    icon: Clock,
    group: "Listas gerais",
  },
  {
    href: "/desempenho",
    label: "Progresso",
    description: "Gráficos e tabelas acessíveis de evolução",
    icon: BarChart3,
    group: "Análise e Sistema",
  },
  {
    href: "/configuracoes",
    label: "Configurações",
    description: "Tema, backup JSON, demonstração e armazenamento",
    icon: Settings,
    group: "Análise e Sistema",
  },
] as const;

const GROUP_ORDER = [
  "Área de trabalho",
  "Análise e Sistema",
  "Listas gerais",
] as const;

export const NAV_GROUPS: readonly {
  title: NavigationItem["group"];
  items: readonly NavigationItem[];
}[] = GROUP_ORDER.map((group) => ({
  title: group,
  items: NAV_ITEMS.filter((item) => item.group === group),
}));

export function getLegacyNavItems(): readonly NavigationItem[] {
  const homeHref = getLegacyHomeHref();
  if (homeHref === "/") {
    return NAV_ITEMS;
  }
  return NAV_ITEMS.map((item) =>
    item.href === "/" ? { ...item, href: homeHref } : item,
  );
}

export function getLegacyNavGroups(): readonly {
  title: NavigationItem["group"];
  items: readonly NavigationItem[];
}[] {
  const items = getLegacyNavItems();
  return GROUP_ORDER.map((group) => ({
    title: group,
    items: items.filter((item) => item.group === group),
  }));
}

export function isLegacyNavItemActive(
  itemHref: string,
  pathname: string | null,
): boolean {
  if (itemHref === "/" || itemHref === "/legado") {
    return pathname === "/" || pathname === "/legado";
  }
  return pathname === itemHref;
}

export function getNavItemByPathname(pathname: string): NavigationItem {
  if (pathname === "/legado") {
    return getLegacyNavItems()[0]!;
  }
  const matched = getLegacyNavItems().find((item) => item.href === pathname);
  return matched ?? getLegacyNavItems()[0]!;
}
