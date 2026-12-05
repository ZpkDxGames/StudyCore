import type { CivilDate, ScheduleItem } from "../types";

export const FIXTURE_TODAY: CivilDate = "2026-12-09"; // Wednesday
export const FIXTURE_SEMESTER_START_MONDAY: CivilDate = "2026-08-24"; // Week 1 -> Dec 7 is Week 16
export const FIXTURE_TERM_END_DATE: CivilDate = "2026-12-18"; // Friday of Week 17

export const WEDNESDAY_LAB_ITEM_ID = "class-lab-dados";
export const WEDNESDAY_STUDY_BLOCK_ITEM_ID = "study-revisao-calculo-wed";

/**
 * Fictional, opt-in Semestre 2026.2 timetable fixture scoped to America/Sao_Paulo (24h).
 * Seeds the recurring Wednesday Lab (14:00–16:00) and a single movable Study Block
 * (13:30–15:00) on 2026-12-09 so the 14:00–15:00 conflict is genuinely computed.
 */
export function createFictionalWeekFixture(): readonly ScheduleItem[] {
  return [
    {
      id: "class-calculo-mon",
      title: "Cálculo II",
      subjectLabel: "Cálculo II",
      kind: "class",
      tone: "indigo",
      allDay: false,
      date: null,
      recurrence: {
        frequency: "weekly",
        weekday: 1,
        startDate: FIXTURE_SEMESTER_START_MONDAY,
        endDate: FIXTURE_TERM_END_DATE,
      },
      startMinutes: 8 * 60, // 08:00
      endMinutes: 9 * 60 + 30, // 09:30
      location: "B204",
      movable: false,
    },
    {
      id: "study-revisao-mon",
      title: "Revisão de cálculo",
      subjectLabel: "Cálculo II",
      kind: "study",
      tone: "sage",
      allDay: false,
      date: "2026-12-07",
      recurrence: null,
      startMinutes: 13 * 60, // 13:00
      endMinutes: 14 * 60, // 14:00
      movable: true,
    },
    {
      id: "class-ed-tue",
      title: "Estruturas de Dados",
      subjectLabel: "Estruturas de Dados",
      kind: "class",
      tone: "sky",
      allDay: false,
      date: null,
      recurrence: {
        frequency: "weekly",
        weekday: 2,
        startDate: FIXTURE_SEMESTER_START_MONDAY,
        endDate: FIXTURE_TERM_END_DATE,
      },
      startMinutes: 10 * 60, // 10:00
      endMinutes: 11 * 60 + 30, // 11:30
      location: "C102",
      movable: false,
    },
    {
      id: "class-calculo-wed",
      title: "Cálculo II",
      subjectLabel: "Cálculo II",
      kind: "class",
      tone: "indigo",
      allDay: false,
      date: null,
      recurrence: {
        frequency: "weekly",
        weekday: 3,
        startDate: FIXTURE_SEMESTER_START_MONDAY,
        endDate: FIXTURE_TERM_END_DATE,
      },
      startMinutes: 9 * 60, // 09:00
      endMinutes: 10 * 60 + 30, // 10:30
      location: "B204",
      movable: false,
    },
    {
      id: WEDNESDAY_STUDY_BLOCK_ITEM_ID,
      title: "Revisão de cálculo",
      subjectLabel: "Cálculo II",
      kind: "study",
      tone: "sage",
      allDay: false,
      date: FIXTURE_TODAY,
      recurrence: null,
      startMinutes: 13 * 60 + 30, // 13:30
      endMinutes: 15 * 60, // 15:00
      movable: true,
    },
    {
      id: WEDNESDAY_LAB_ITEM_ID,
      title: "Laboratório de dados",
      subjectLabel: "Banco de Dados",
      kind: "class",
      tone: "indigo",
      allDay: false,
      date: null,
      recurrence: {
        frequency: "weekly",
        weekday: 3,
        startDate: FIXTURE_SEMESTER_START_MONDAY,
        endDate: FIXTURE_TERM_END_DATE,
      },
      startMinutes: 14 * 60, // 14:00
      endMinutes: 16 * 60, // 16:00
      location: "Lab 3",
      movable: false,
    },
    {
      id: "class-mat-discreta-thu",
      title: "Matemática Discreta",
      subjectLabel: "Matemática Discreta",
      kind: "class",
      tone: "sky",
      allDay: false,
      date: null,
      recurrence: {
        frequency: "weekly",
        weekday: 4,
        startDate: FIXTURE_SEMESTER_START_MONDAY,
        endDate: FIXTURE_TERM_END_DATE,
      },
      startMinutes: 9 * 60, // 09:00
      endMinutes: 10 * 60, // 10:00
      location: "A301",
      movable: false,
    },
    {
      id: "study-exercicios-thu",
      title: "Exercícios de ED",
      subjectLabel: "Estruturas de Dados",
      kind: "study",
      tone: "sage",
      allDay: false,
      date: "2026-12-10",
      recurrence: null,
      startMinutes: 14 * 60 + 30, // 14:30
      endMinutes: 16 * 60, // 16:00
      movable: true,
    },
    {
      id: "allday-lista-05-fri",
      title: "Lista 05",
      subjectLabel: "Estruturas de Dados",
      kind: "deadline",
      tone: "neutral",
      allDay: true,
      date: "2026-12-11",
      recurrence: null,
      movable: false,
    },
    {
      id: "assessment-prova-calc-fri",
      title: "Prova de cálculo",
      subjectLabel: "Cálculo II",
      kind: "assessment",
      tone: "violet",
      allDay: false,
      date: "2026-12-11",
      recurrence: null,
      startMinutes: 11 * 60, // 11:00
      endMinutes: 12 * 60 + 30, // 12:30
      location: "B204",
      movable: false,
    },
    {
      id: "study-revisao-sat",
      title: "Revisão da semana",
      subjectLabel: "Organização",
      kind: "study",
      tone: "sage",
      allDay: false,
      date: "2026-12-12",
      recurrence: null,
      startMinutes: 10 * 60, // 10:00
      endMinutes: 11 * 60, // 11:00
      movable: true,
    },
  ];
}
