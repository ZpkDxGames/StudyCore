import type { IsoWeekday, ScheduleItemKind } from "../types";

export interface SchedulerCopy {
  readonly locale: "pt-BR";
  readonly brand: {
    readonly name: string;
    readonly subtitle: string;
    readonly previewBadge: string;
    readonly breadcrumbWeek: string;
    readonly breadcrumbDay: string;
    readonly sectionLabel: string;
    readonly academicToolsLabel: string;
    readonly navPlan: string;
    readonly navAssignments: string;
    readonly navAssessments: string;
    readonly navSubjects: string;
    readonly navStudy: string;
    readonly navPerformance: string;
    readonly breadcrumbAssignments: string;
    readonly breadcrumbAssessments: string;
    readonly breadcrumbSubjects: string;
    readonly breadcrumbStudy: string;
    readonly breadcrumbPerformance: string;
    readonly backToLegacy: string;
  };
  readonly storage: {
    readonly title: string;
    readonly subtitle: string;
    readonly fictionalCaption: string;
  };
  readonly controls: {
    readonly prevWeek: string;
    readonly nextWeek: string;
    readonly today: string;
    readonly viewDay: string;
    readonly viewWeek: string;
    readonly themeLabel: string;
    readonly themeLight: string;
    readonly themeDark: string;
    readonly themeOled: string;
    readonly loadFixture: string;
    readonly resetFixture: string;
    readonly resetDailyWorkFixture: string;
    readonly clearFixture: string;
    readonly closeInspector: string;
    readonly skipToSchedule: string;
  };
  readonly grid: {
    readonly title: string;
    readonly timezoneLabel: string;
    readonly allDayLabel: string;
    readonly weekOverviewTitle: string;
    readonly freeDayLabel: string;
    readonly deliverySingular: string;
    readonly deliveryPlural: string;
    readonly conflictSingular: string;
    readonly conflictPlural: string;
    readonly zeroConflictsLabel: string;
    readonly legendClass: string;
    readonly legendStudy: string;
    readonly legendAssessment: string;
    readonly legendConflict: string;
    readonly loadFootnote: string;
    readonly reviewConflictAction: string;
    readonly nextFreeWindowLabel: string;
    readonly moveBlockShort: string;
    readonly jumpToConflictAction: string;
    readonly weekZeroConflictsStatus: string;
    readonly weekPlannedHoursSuffix: string;
    readonly selectedDayPrefix: string;
    readonly demoBannerBadge: string;
  };
  readonly inspector: {
    readonly detailsPrefix: string;
    readonly recurringWeeklyLabel: string;
    readonly singleBlockLabel: string;
    readonly fixedAssessmentLabel: string;
    readonly conflictHeading: string;
    readonly overlapPrefix: string;
    readonly moveStudyTitle: string;
    readonly moveStudyBody: (fixedTitle: string) => string;
    readonly proposalHeading: string;
    readonly proposalAfterLabel: (fixedTitle: string) => string;
    readonly proposalBeforeLabel: string;
    readonly confirmMoveAction: string;
    readonly classStaysNotice: string;
    readonly noSlotAvailable: string;
    readonly conflictResolvedHeading: string;
    readonly conflictResolvedBody: (title: string, range: string) => string;
    readonly newTimePrefix: string;
    readonly lastAdjustmentSelfHeading: string;
    readonly lastAdjustmentOtherHeading: string;
    readonly inspectMovedEventAction: (title: string) => string;
    readonly undoMoveAction: string;
    readonly zeroConflictHeading: string;
    readonly zeroConflictBody: string;
    readonly emptyDayHeading: string;
    readonly emptyDayBody: string;
    readonly noSelectionHeading: string;
    readonly noSelectionBody: string;
    readonly optInHeading: string;
    readonly optInBody: string;
    readonly optInChecklist: readonly string[];
    readonly sheetDescription: string;
    readonly timelineHeading: string;
    readonly moveOnlySessionQuestion: string;
    readonly weeklyClassUnchanged: string;
    readonly beforeAfterHeading: string;
    readonly beforeLabel: string;
    readonly afterLabel: string;
    readonly fixedAnchorBadge: string;
    readonly movableBlockBadge: string;
  };
  readonly kinds: Record<ScheduleItemKind, string>;
  readonly weekdaysShort: Record<IsoWeekday, string>;
  readonly weekdaysFull: Record<IsoWeekday, string>;
  readonly monthsFull: readonly string[];
  readonly monthsShort: readonly string[];
  readonly announcements: {
    readonly fixtureLoaded: string;
    readonly fixtureCleared: string;
    readonly fixtureReset: string;
    readonly weekChanged: (rangeLabel: string) => string;
    readonly jumpedToToday: (dayLabel: string) => string;
    readonly daySelected: (dayLabel: string, conflictCount: number) => string;
    readonly rescheduled: (
      movedTitle: string,
      newRange: string,
      remainingConflicts: number,
      fixedTitle: string | null,
      fixedRange: string | null,
    ) => string;
    readonly undone: (
      restoredTitle: string,
      previousRange: string,
      conflictCount: number,
    ) => string;
  };
}

export const PT_BR_COPY: SchedulerCopy = {
  locale: "pt-BR",
  brand: {
    name: "StudyCore",
    subtitle: "PRÉVIA 5.0 · 2026.2",
    previewBadge: "Prévia isolada em memória",
    breadcrumbWeek: "PLANEJAR / GRADE SEMANAL",
    breadcrumbDay: "PLANEJAR / SEMANA EM FOCO",
    sectionLabel: "ÁREA DE ESTUDO",
    academicToolsLabel: "FERRAMENTAS",
    navPlan: "Planejar",
    navAssignments: "Atividades",
    navAssessments: "Avaliações",
    navSubjects: "Disciplinas",
    navStudy: "Estudos",
    navPerformance: "Desempenho",
    breadcrumbAssignments: "TRABALHO DIÁRIO / ATIVIDADES",
    breadcrumbAssessments: "TRABALHO DIÁRIO / AVALIAÇÕES E LEMBRETES",
    breadcrumbSubjects: "FERRAMENTAS ACADÊMICAS / DISCIPLINAS",
    breadcrumbStudy: "FERRAMENTAS ACADÊMICAS / REGISTRO DE ESTUDOS",
    breadcrumbPerformance: "FERRAMENTAS ACADÊMICAS / DESEMPENHO",
    backToLegacy: "Voltar ao StudyCore atual",
  },
  storage: {
    title: "Estado em memória",
    subtitle: "Dados fictícios · sem gravação local",
    fictionalCaption: "Dados fictícios para revisão · sem leitura do armazenamento atual",
  },
  controls: {
    prevWeek: "Semana anterior",
    nextWeek: "Próxima semana",
    today: "Hoje",
    viewDay: "Dia",
    viewWeek: "Semana",
    themeLabel: "Tema da prévia",
    themeLight: "Claro",
    themeDark: "Escuro",
    themeOled: "OLED",
    loadFixture: "Carregar semana fictícia",
    resetFixture: "Restaurar conflito inicial",
    resetDailyWorkFixture: "Restaurar cenário inicial",
    clearFixture: "Limpar prévia",
    closeInspector: "Fechar detalhes",
    skipToSchedule: "Ir para a grade de horários",
  },
  grid: {
    title: "GRADE SEMANAL",
    timezoneLabel: "Fuso · Brasília (UTC−3)",
    allDayLabel: "DIA TODO",
    weekOverviewTitle: "VISÃO DA SEMANA",
    freeDayLabel: "Livre",
    deliverySingular: "+ 1 entrega",
    deliveryPlural: "entregas",
    conflictSingular: "1 conflito",
    conflictPlural: "conflitos",
    zeroConflictsLabel: "Sem conflitos",
    legendClass: "Aula semanal",
    legendStudy: "Bloco de estudo",
    legendAssessment: "Avaliação",
    legendConflict: "Conflito de horário",
    loadFootnote: "Carga mostrada = horas marcadas; inclui sobreposições.",
    reviewConflictAction: "Revisar conflito",
    nextFreeWindowLabel: "Próxima janela livre",
    moveBlockShort: "Mover bloco",
    jumpToConflictAction: "Resolver conflito",
    weekZeroConflictsStatus: "Sem conflitos na semana",
    weekPlannedHoursSuffix: "planejadas",
    selectedDayPrefix: "Em foco",
    demoBannerBadge: "Demonstração fictícia · em memória",
  },
  inspector: {
    detailsPrefix: "DETALHES",
    recurringWeeklyLabel: "Aula semanal",
    singleBlockLabel: "Bloco único · movível",
    fixedAssessmentLabel: "Avaliação · horário fixo",
    conflictHeading: "Conflito de horário",
    overlapPrefix: "Sobreposição",
    moveStudyTitle: "Mova o bloco de estudo",
    moveStudyBody: (fixedTitle) =>
      `para liberar o horário de ${fixedTitle}.`,
    proposalHeading: "SUGESTÃO DE NOVO HORÁRIO",
    proposalAfterLabel: (fixedTitle) => `após ${fixedTitle} · sem conflitos`,
    proposalBeforeLabel: "antes da aula · sem conflitos",
    confirmMoveAction: "Mover bloco de estudo",
    classStaysNotice:
      "A aula recorrente fica no horário atual. Nenhuma mudança acontece até você confirmar.",
    noSlotAvailable:
      "Não há janela livre suficiente no mesmo dia para realocar este bloco sem novos conflitos.",
    conflictResolvedHeading: "Conflito resolvido",
    conflictResolvedBody: (title, range) =>
      `Novo horário de ${title}: ${range}. A aula semanal permaneceu no horário original.`,
    newTimePrefix: "Novo horário de",
    lastAdjustmentSelfHeading: "Último ajuste nesta sessão",
    lastAdjustmentOtherHeading: "Último ajuste do dia (outro compromisso)",
    inspectMovedEventAction: (title) => `Ver detalhes de ${title}`,
    undoMoveAction: "Desfazer movimentação",
    zeroConflictHeading: "Horário livre de conflitos",
    zeroConflictBody:
      "Este compromisso não se sobrepõe a nenhuma outra aula, avaliação ou sessão de estudo neste dia.",
    emptyDayHeading: "Dia livre",
    emptyDayBody:
      "Nenhum compromisso agendado nesta data. Bom espaço para descanso ou para realocar estudos sem pressa.",
    noSelectionHeading: "Nenhum compromisso selecionado",
    noSelectionBody:
      "Escolha um bloco na grade ou na agenda do dia para ver detalhes e resolver conflitos de horário.",
    optInHeading: "Prévia isolada com dados fictícios opcionais",
    optInBody:
      "Esta prévia não lê nem altera seus registros do StudyCore atual. Carregue a semana fictícia (7–13 de dezembro) para testar a detecção de conflito entre uma aula semanal e um bloco de estudo.",
    optInChecklist: [
      "Aula recorrente toda quarta-feira: Laboratório de dados (14:00–16:00)",
      "Bloco único movível em 9 de dezembro: Revisão de cálculo (13:30–15:00)",
      "Sobreposição calculada automaticamente (14:00–15:00) com sugestão segura e desfazer",
    ],
    sheetDescription:
      "Detalhes do compromisso selecionado, sobreposição calculada e ação segura de reagendamento.",
    timelineHeading: "HORÁRIOS SOBREPOSTOS",
    moveOnlySessionQuestion: "Mover só esta sessão?",
    weeklyClassUnchanged: "A aula semanal não muda.",
    beforeAfterHeading: "RESUMO DA MUDANÇA",
    beforeLabel: "Antes",
    afterLabel: "Depois",
    fixedAnchorBadge: "Fixa · semanal",
    movableBlockBadge: "Movível",
  },
  kinds: {
    class: "Aula",
    study: "Estudo",
    assessment: "Avaliação",
    deadline: "Entrega",
  },
  weekdaysShort: {
    1: "SEG",
    2: "TER",
    3: "QUA",
    4: "QUI",
    5: "SEX",
    6: "SÁB",
    7: "DOM",
  },
  weekdaysFull: {
    1: "Segunda-feira",
    2: "Terça-feira",
    3: "Quarta-feira",
    4: "Quinta-feira",
    5: "Sexta-feira",
    6: "Sábado",
    7: "Domingo",
  },
  monthsFull: [
    "janeiro",
    "fevereiro",
    "março",
    "abril",
    "maio",
    "junho",
    "julho",
    "agosto",
    "setembro",
    "outubro",
    "novembro",
    "dezembro",
  ],
  monthsShort: [
    "JAN",
    "FEV",
    "MAR",
    "ABR",
    "MAI",
    "JUN",
    "JUL",
    "AGO",
    "SET",
    "OUT",
    "NOV",
    "DEZ",
  ],
  announcements: {
    fixtureLoaded:
      "Semana fictícia de revisão carregada em memória. Quarta-feira, 9 de dezembro, tem 1 conflito de horário entre 14:00 e 15:00.",
    fixtureCleared:
      "Dados fictícios removidos da prévia em memória. Nenhum dado local foi alterado.",
    fixtureReset:
      "Cenário fictício inicial restaurado com o conflito de quarta-feira em 14:00–15:00.",
    weekChanged: (rangeLabel) => `Exibindo semana de ${rangeLabel}.`,
    jumpedToToday: (dayLabel) => `Retornou para hoje: ${dayLabel}.`,
    daySelected: (dayLabel, conflictCount) =>
      conflictCount > 0
        ? `${dayLabel} selecionado. ${conflictCount} ${conflictCount === 1 ? "conflito de horário" : "conflitos de horário"}.`
        : `${dayLabel} selecionado. Sem conflitos de horário.`,
    rescheduled: (
      movedTitle,
      newRange,
      remainingConflicts,
      fixedTitle,
      fixedRange,
    ) => {
      const fixedPart =
        fixedTitle && fixedRange
          ? ` ${fixedTitle} permanece em ${fixedRange}.`
          : "";
      const conflictPart =
        remainingConflicts === 0
          ? " Conflito do dia resolvido."
          : ` Ainda há ${remainingConflicts} ${remainingConflicts === 1 ? "conflito" : "conflitos"} no dia.`;
      return `Novo horário de ${movedTitle}: ${newRange}.${conflictPart}${fixedPart}`;
    },
    undone: (restoredTitle, previousRange, conflictCount) =>
      `Movimentação desfeita. ${restoredTitle} voltou para ${previousRange}${conflictCount > 0 ? ` e ${conflictCount} ${conflictCount === 1 ? "conflito foi restaurado" : "conflitos foram restaurados"}` : ""}.`,
  },
};
