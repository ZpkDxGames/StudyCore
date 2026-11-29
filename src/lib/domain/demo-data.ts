import { CURRENT_SCHEMA_VERSION, type LocalDateString, type StudyCoreEnvelope } from "@/types";
import { addDaysToLocalDate, getWeekBounds } from "./dates";

const DEMO_IDS = {
  calc: "00000000-0000-4000-8000-000000000101",
  ds: "00000000-0000-4000-8000-000000000102",
  se: "00000000-0000-4000-8000-000000000103",
  db: "00000000-0000-4000-8000-000000000104",
  archivedAlg: "00000000-0000-4000-8000-000000000105",
} as const;

/**
 * Generates a clearly fictional, opt-in demonstration dataset relative to referenceDate.
 * Contains no real student data or institutional credentials.
 */
export function createDemoEnvelope(referenceDate: LocalDateString): StudyCoreEnvelope {
  const week = getWeekBounds(referenceDate);

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    subjects: [
      {
        id: DEMO_IDS.calc,
        name: "Cálculo II (Demonstração)",
        color: "#4F46E5",
        teacher: "Prof. Carlos Mendes",
        term: "2026.2",
        status: "active",
      },
      {
        id: DEMO_IDS.ds,
        name: "Estruturas de Dados (Demonstração)",
        color: "#0EA5E9",
        teacher: "Profa. Mariana Costa",
        term: "2026.2",
        status: "active",
      },
      {
        id: DEMO_IDS.se,
        name: "Engenharia de Software (Demonstração)",
        color: "#10B981",
        teacher: "Prof. Rafael Oliveira",
        term: "2026.2",
        status: "active",
      },
      {
        id: DEMO_IDS.db,
        name: "Banco de Dados (Demonstração)",
        color: "#F59E0B",
        teacher: "Profa. Helena Souza",
        term: "2026.2",
        status: "active",
      },
      {
        id: DEMO_IDS.archivedAlg,
        name: "Algoritmos I (Arquivada)",
        color: "#64748B",
        teacher: "Prof. André Lima",
        term: "2026.1",
        status: "archived",
      },
    ],
    assignments: [
      {
        id: "00000000-0000-4000-8000-000000000201",
        subjectId: DEMO_IDS.calc,
        title: "Lista 3 — Integrais Múltiplas",
        dueDate: addDaysToLocalDate(referenceDate, -2),
        priority: "high",
        status: "pending",
        description: "Exercícios ímpares do capítulo 15 (registro fictício de atraso).",
      },
      {
        id: "00000000-0000-4000-8000-000000000202",
        subjectId: DEMO_IDS.ds,
        title: "Implementar Árvore AVL",
        dueDate: addDaysToLocalDate(referenceDate, 2),
        priority: "high",
        status: "pending",
        description: "Entrega com testes de rotação simples e dupla.",
      },
      {
        id: "00000000-0000-4000-8000-000000000203",
        subjectId: DEMO_IDS.se,
        title: "Revisão de Casos de Uso",
        dueDate: addDaysToLocalDate(referenceDate, 5),
        priority: "medium",
        status: "pending",
      },
      {
        id: "00000000-0000-4000-8000-000000000204",
        subjectId: DEMO_IDS.db,
        title: "Modelo Entidade-Relacionamento",
        dueDate: addDaysToLocalDate(referenceDate, -5),
        priority: "medium",
        status: "completed",
      },
      {
        id: "00000000-0000-4000-8000-000000000205",
        subjectId: DEMO_IDS.archivedAlg,
        title: "Projeto Final — Ordenação",
        dueDate: addDaysToLocalDate(referenceDate, -30),
        priority: "low",
        status: "completed",
      },
    ],
    assessments: [
      {
        id: "00000000-0000-4000-8000-000000000301",
        subjectId: DEMO_IDS.calc,
        title: "Prova 1",
        date: addDaysToLocalDate(referenceDate, -14),
        grade: 7.5,
        weight: 2,
      },
      {
        id: "00000000-0000-4000-8000-000000000302",
        subjectId: DEMO_IDS.calc,
        title: "Prova 2",
        date: addDaysToLocalDate(referenceDate, 10),
        grade: null,
        weight: 3,
      },
      {
        id: "00000000-0000-4000-8000-000000000303",
        subjectId: DEMO_IDS.ds,
        title: "Trabalho Prático 1",
        date: addDaysToLocalDate(referenceDate, -10),
        grade: 9.0,
        weight: 1,
      },
      {
        id: "00000000-0000-4000-8000-000000000304",
        subjectId: DEMO_IDS.ds,
        title: "Seminário de Complexidade",
        date: addDaysToLocalDate(referenceDate, -3),
        grade: 0,
        weight: 1,
      },
      {
        id: "00000000-0000-4000-8000-000000000305",
        subjectId: DEMO_IDS.se,
        title: "Avaliação Contínua",
        date: addDaysToLocalDate(referenceDate, 6),
        grade: null,
        weight: 1,
      },
      {
        id: "00000000-0000-4000-8000-000000000306",
        subjectId: DEMO_IDS.archivedAlg,
        title: "Prova Final",
        date: addDaysToLocalDate(referenceDate, -25),
        grade: 8.75,
        weight: 1,
      },
    ],
    studySessions: [
      {
        id: "00000000-0000-4000-8000-000000000401",
        subjectId: DEMO_IDS.calc,
        date: week.days[0] ?? referenceDate,
        durationMinutes: 90,
        notes: "Revisão de limites e derivadas parciais.",
      },
      {
        id: "00000000-0000-4000-8000-000000000402",
        subjectId: DEMO_IDS.ds,
        date: week.days[2] ?? referenceDate,
        durationMinutes: 120,
        notes: "Prática de balanceamento em árvores.",
      },
      {
        id: "00000000-0000-4000-8000-000000000403",
        subjectId: DEMO_IDS.db,
        date: referenceDate,
        durationMinutes: 60,
        notes: "Normalização até 3FN.",
      },
      {
        id: "00000000-0000-4000-8000-000000000404",
        subjectId: DEMO_IDS.archivedAlg,
        date: addDaysToLocalDate(referenceDate, -40),
        durationMinutes: 75,
        notes: "Revisão histórica de grafos.",
      },
    ],
    preferences: {
      theme: "system",
    },
  };
}
