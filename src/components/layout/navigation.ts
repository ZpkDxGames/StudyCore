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

export interface NavigationItem {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
  group: "Visão Geral" | "Acadêmico" | "Análise e Sistema";
}

export const NAV_ITEMS: readonly NavigationItem[] = [
  {
    href: "/",
    label: "Dashboard",
    description: "Resumo geral dos seus indicadores acadêmicos",
    icon: LayoutDashboard,
    group: "Visão Geral",
  },
  {
    href: "/disciplinas",
    label: "Disciplinas",
    description: "Cadastro, arquivamento e indicadores por disciplina",
    icon: BookOpen,
    group: "Acadêmico",
  },
  {
    href: "/atividades",
    label: "Atividades",
    description: "Prazos, prioridades, filtros e identificação de atrasos",
    icon: CheckSquare,
    group: "Acadêmico",
  },
  {
    href: "/avaliacoes",
    label: "Avaliações",
    description: "Notas, pesos e médias ponderadas em pt-BR",
    icon: GraduationCap,
    group: "Acadêmico",
  },
  {
    href: "/calendario",
    label: "Calendário",
    description: "Visão mensal de entregas e avaliações",
    icon: CalendarDays,
    group: "Acadêmico",
  },
  {
    href: "/estudos",
    label: "Estudos",
    description: "Registro de sessões e carga horária semanal",
    icon: Clock,
    group: "Acadêmico",
  },
  {
    href: "/desempenho",
    label: "Desempenho",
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

export const NAV_GROUPS: readonly {
  title: NavigationItem["group"];
  items: readonly NavigationItem[];
}[] = (["Visão Geral", "Acadêmico", "Análise e Sistema"] as const).map((group) => ({
  title: group,
  items: NAV_ITEMS.filter((item) => item.group === group),
}));

export function getNavItemByPathname(pathname: string): NavigationItem {
  const matched = NAV_ITEMS.find((item) => item.href === pathname);
  return matched ?? NAV_ITEMS[0]!;
}
