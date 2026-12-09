"use client";

import * as Dialog from "@radix-ui/react-dialog";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  BookOpen,
  Calendar,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Database,
  FileCheck2,
  LayoutDashboard,
  Moon,
  Settings,
  ShieldAlert,
  Sun,
  Undo2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { getTodayLocalDate } from "@/lib/domain";
import {
  STUDYCORE_STORAGE_KEY,
  type CreateAssessmentInput,
  type CreateAssignmentInput,
  type CreateStudySessionInput,
  type CreateSubjectInput,
  type UpdateAssessmentInput,
  type UpdateAssignmentInput,
  type UpdateStudySessionInput,
  type UpdateSubjectInput,
} from "@/types";
import { ConflictInspectorContent } from "../components/ConflictInspectorContent";
import { DailyWorkConfirmDialog } from "../components/DailyWorkConfirmDialog";
import { MobileInspectorSheet } from "../components/MobileInspectorSheet";
import { WeekClockGrid } from "../components/WeekClockGrid";
import { WeekFocusView } from "../components/WeekFocusView";
import {
  WEEK_GRID_END_HOUR,
  WEEK_GRID_START_MINUTES,
} from "../components/calendarContinuity";
import {
  detectConflictsForDay,
  expandScheduleForDate,
  findConflictsForOccurrence,
  makeOccurrenceId,
  proposeSafeRescheduleSlot,
} from "../engine/conflicts";
import {
  FIXTURE_SEMESTER_START_MONDAY,
  FIXTURE_TODAY,
  WEDNESDAY_LAB_ITEM_ID,
} from "../engine/fixture";
import {
  addDaysToCivilDate,
  formatTimeRange24h,
  formatWeekRangeHeading,
  getMondayOfWeek,
  getSemesterWeekNumber,
  getWeekDates,
  parseCivilDateParts,
} from "../engine/time";
import { PT_BR_COPY } from "../i18n/pt-BR";
import "../scheduler-preview.css";
import type {
  AllDayScheduleItem,
  CivilDate,
  NavigationDirection,
  ScheduleItem,
  SchedulerTheme,
  SchedulerViewMode,
  SlotProposal,
  TimedOccurrence,
  UndoRescheduleRecord,
} from "../types";
import {
  buildDefaultSyntheticFullV5FixtureJson,
  createBrowserIdbPreviewController,
} from "./browser-controller";
import {
  buildSyntheticLegacyV1FixtureJson,
  isLocallyCreatedTimedScheduleItemId,
  type CreateTimedScheduleInput,
  type IdbPreviewController,
} from "./controller";
import {
  getClientRuntimeIdbPreviewGuardSnapshot,
  getClientStudyCoreReleaseGuardSnapshot,
  getLegacyHomeHref,
  getServerRuntimeIdbPreviewGuardSnapshot,
  getServerStudyCoreReleaseGuardSnapshot,
  subscribeRuntimeIdbPreviewGuard,
  type PreviewGuardResult,
  type RuntimePreviewGuardState,
} from "./guard";
import {
  buildLegacyExportFilename,
  createBrowserReadOnlyLegacySourceReader,
} from "./guided-transfer";
import {
  createRevisionHintSubscription,
  type RevisionHintSubscription,
} from "./hints";
import { LocalAssessmentsView } from "./LocalAssessmentsView";
import { LocalAssignmentsView } from "./LocalAssignmentsView";
import { LocalDashboardView } from "./LocalDashboardView";
import { LocalMonthlyCalendarView } from "./LocalMonthlyCalendarView";
import { LocalPerformanceView } from "./LocalPerformanceView";
import {
  LocalPreviewSidebar,
  type LocalPreviewSection,
} from "./LocalPreviewSidebar";
import { LocalScheduleCreate, LocalScheduleDelete } from "./LocalScheduleCreate";
import { LocalSettingsSection } from "./LocalSettingsSection";
import { LocalStudyLogView } from "./LocalStudyLogView";
import { LocalSubjectsView } from "./LocalSubjectsView";
import type {
  GuidedTransferDivergenceReport,
  GuidedTransferReceipt,
  IdbCommitResult,
  IdbImportPlan,
  IdbWorkspaceSnapshotRecord,
  InspectGuidedTransferResult,
  ReadOnlyLegacySourceReader,
} from "./types";

const RELEASE_COPY = {
  ...PT_BR_COPY,
  storage: {
    ...PT_BR_COPY.storage,
    fictionalCaption: "Seus registros ficam neste navegador",
  },
  controls: {
    ...PT_BR_COPY.controls,
    loadFixture: "Abrir demonstração fictícia",
    themeLabel: "Tema da interface",
  },
};

const DESKTOP_MEDIA_QUERY = "(min-width: 1024px)";

function subscribeDesktopMedia(callback: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const mql = window.matchMedia(DESKTOP_MEDIA_QUERY);
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getDesktopSnapshot(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return true;
  }
  return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
}

function getServerDesktopSnapshot(): boolean {
  return true;
}

function triggerJsonDownload(filename: string, content: string): void {
  if (typeof window === "undefined") {
    return;
  }
  const blob = new Blob([content], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function isVisibleConnectedTarget(
  element: HTMLElement | null,
): element is HTMLElement {
  if (
    !element ||
    !element.isConnected ||
    element.hasAttribute("hidden") ||
    element.closest("[hidden]")
  ) {
    return false;
  }
  if (element instanceof HTMLButtonElement && element.disabled) {
    return false;
  }
  if (
    typeof window !== "undefined" &&
    typeof window.getComputedStyle === "function"
  ) {
    const style = window.getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden") {
      return false;
    }
  }
  return true;
}

interface PendingClearConsent {
  readonly expectedRevision: number;
  readonly triggerEl: HTMLElement | null;
  readonly subjectsCount: number;
  readonly assignmentsCount: number;
  readonly assessmentsCount: number;
  readonly studySessionsCount: number;
  readonly scheduleItemsCount: number;
}

type PendingFocusIntent =
  | {
      readonly seq: number;
      readonly kind: "clear-return";
      readonly preferredTrigger: HTMLElement | null;
    }
  | {
      readonly seq: number;
      readonly kind: "import-trigger";
      readonly onlyIfLostFocus?: boolean;
    }
  | {
      readonly seq: number;
      readonly kind: "guided-discover";
      readonly preferredTrigger?: HTMLElement | null;
    }
  | {
      readonly seq: number;
      readonly kind: "undo-return";
    }
  | {
      readonly seq: number;
      readonly kind: "main";
    };

type PendingFocusIntentInput =
  | {
      readonly kind: "clear-return";
      readonly preferredTrigger: HTMLElement | null;
    }
  | {
      readonly kind: "import-trigger";
      readonly onlyIfLostFocus?: boolean;
    }
  | {
      readonly kind: "guided-discover";
      readonly preferredTrigger?: HTMLElement | null;
    }
  | {
      readonly kind: "undo-return";
    }
  | {
      readonly kind: "main";
    };

export interface IdbSchedulerPreviewAppProps {
  /** Optional overrides for isolated Vitest/jsdom verification. */
  readonly guardOverride?: PreviewGuardResult;
  readonly controllerOverride?: IdbPreviewController;
  readonly legacySourceReaderOverride?: ReadOnlyLegacySourceReader;
  readonly defaultTheme?: SchedulerTheme;
  readonly todayOverride?: CivilDate;
  readonly legacyHomeHref?: "/" | "/legado";
  readonly routeMode?: "local-preview" | "release-candidate-root" | "production-root";
}

export function IdbSchedulerPreviewApp({
  guardOverride,
  controllerOverride,
  legacySourceReaderOverride,
  defaultTheme = "light",
  todayOverride,
  legacyHomeHref,
  routeMode = "local-preview",
}: IdbSchedulerPreviewAppProps) {
  const isProduction = routeMode === "production-root";
  const router = useRouter();
  const copy = isProduction ? RELEASE_COPY : PT_BR_COPY;
  const resolvedLegacyHomeHref: "/" | "/legado" =
    legacyHomeHref ?? getLegacyHomeHref();
  const isDesktop = useSyncExternalStore(
    subscribeDesktopMedia,
    getDesktopSnapshot,
    getServerDesktopSnapshot,
  );

  const runtimeGuard = useSyncExternalStore(
    subscribeRuntimeIdbPreviewGuard,
    isProduction
      ? getClientStudyCoreReleaseGuardSnapshot
      : getClientRuntimeIdbPreviewGuardSnapshot,
    isProduction
      ? getServerStudyCoreReleaseGuardSnapshot
      : getServerRuntimeIdbPreviewGuardSnapshot,
  );
  const guard: RuntimePreviewGuardState = useMemo(
    () =>
      guardOverride
        ? { status: "resolved", ...guardOverride }
        : runtimeGuard,
    [guardOverride, runtimeGuard],
  );
  const resolvedOrigin = guard.allowed ? guard.originLabel : null;

  const controllerRef = useRef<IdbPreviewController | null>(
    controllerOverride ?? null,
  );
  const getController = useCallback((): IdbPreviewController => {
    if (!controllerRef.current) {
      controllerRef.current = createBrowserIdbPreviewController();
    }
    return controllerRef.current;
  }, []);

  const legacyReaderRef = useRef<ReadOnlyLegacySourceReader | null>(
    legacySourceReaderOverride ?? null,
  );
  const getLegacyReader = useCallback((): ReadOnlyLegacySourceReader => {
    if (legacySourceReaderOverride) {
      return legacySourceReaderOverride;
    }
    if (!legacyReaderRef.current) {
      legacyReaderRef.current = createBrowserReadOnlyLegacySourceReader();
    }
    return legacyReaderRef.current;
  }, [legacySourceReaderOverride]);

  const rootContainerRef = useRef<HTMLDivElement | null>(null);
  const hintSubRef = useRef<RevisionHintSubscription | null>(null);
  const scheduleMainRef = useRef<HTMLElement | null>(null);
  const confirmButtonRef = useRef<HTMLButtonElement | null>(null);
  const undoButtonRef = useRef<HTMLButtonElement | null>(null);
  const clearConsentRef = useRef<PendingClearConsent | null>(null);
  const lastClearTriggerRef = useRef<HTMLElement | null>(null);
  const clearSubmittingRef = useRef(false);
  const replaceFixtureRevisionRef = useRef<number | null>(null);
  const pendingImportPlanRef = useRef<IdbImportPlan | null>(null);
  const importSubmittingRef = useRef(false);
  const guidedInspectionRef = useRef<InspectGuidedTransferResult | null>(null);
  const guidedTransferSubmittingRef = useRef(false);
  const academicMutationSubmittingRef = useRef(false);
  const undoSubmittingRef = useRef(false);
  const focusIntentSeqRef = useRef(0);
  const handledFocusIntentSeqRef = useRef(0);

  const [activeSection, setActiveSection] =
    useState<LocalPreviewSection>("plan");
  const [theme, setTheme] = useState<SchedulerTheme>(defaultTheme);
  const [viewMode, setViewMode] = useState<SchedulerViewMode>("week");
  const [selectedDate, setSelectedDate] = useState<CivilDate>(FIXTURE_TODAY);
  const [selectedOccurrenceId, setSelectedOccurrenceId] = useState<
    string | null
  >(null);
  const [navDirection, setNavDirection] = useState<NavigationDirection>("none");
  const [navSequence, setNavSequence] = useState(0);
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(
    null,
  );
  const [highlightSequence, setHighlightSequence] = useState(0);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [sheetTriggerEl, setSheetTriggerEl] = useState<HTMLElement | null>(
    null,
  );

  // Persistent IndexedDB state
  const [loadedOrigin, setLoadedOrigin] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [record, setRecord] = useState<IdbWorkspaceSnapshotRecord | null>(null);
  const [transferReceipt, setTransferReceipt] =
    useState<GuidedTransferReceipt | null>(null);
  const [guidedInspection, setGuidedInspection] =
    useState<InspectGuidedTransferResult | null>(null);
  const [divergenceReport, setDivergenceReport] =
    useState<GuidedTransferDivergenceReport | null>(null);
  const [transferError, setTransferError] = useState<readonly string[]>([]);
  const [transferSuccess, setTransferSuccess] = useState<string | null>(null);
  const [storageFatalError, setStorageFatalError] = useState<{
    readonly title: string;
    readonly errors: readonly string[];
  } | null>(null);
  const [pendingImportPlan, setPendingImportPlan] =
    useState<IdbImportPlan | null>(null);
  const [replaceFixtureRevision, setReplaceFixtureRevision] = useState<
    number | null
  >(null);
  const [clearConsent, setClearConsent] =
    useState<PendingClearConsent | null>(null);
  const [pendingFocusIntent, setPendingFocusIntent] =
    useState<PendingFocusIntent | null>(null);
  const [clearBanner, setClearBanner] = useState<{
    readonly tone: "success" | "warning";
    readonly message: string;
  } | null>(null);
  const [panelError, setPanelError] = useState<readonly string[]>([]);
  const [panelSuccess, setPanelSuccess] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const [announcementSequence, setAnnouncementSequence] = useState(0);

  const loadingDb =
    resolvedOrigin !== null &&
    loadedOrigin !== resolvedOrigin &&
    storageFatalError === null;

  const announce = useCallback((message: string) => {
    setLiveAnnouncement(message);
    setAnnouncementSequence((seq) => seq + 1);
  }, []);

  const updateGuidedInspection = useCallback(
    (next: InspectGuidedTransferResult | null) => {
      guidedInspectionRef.current = next;
      setGuidedInspection(next);
    },
    [],
  );

  const scheduleFocusIntent = useCallback((input: PendingFocusIntentInput) => {
    focusIntentSeqRef.current += 1;
    const seq = focusIntentSeqRef.current;
    if (input.kind === "clear-return") {
      setPendingFocusIntent({
        seq,
        kind: "clear-return",
        preferredTrigger: input.preferredTrigger,
      });
      return;
    }
    if (input.kind === "import-trigger") {
      setPendingFocusIntent({
        seq,
        kind: "import-trigger",
        onlyIfLostFocus: input.onlyIfLostFocus,
      });
      return;
    }
    if (input.kind === "guided-discover") {
      setPendingFocusIntent({
        seq,
        kind: "guided-discover",
        preferredTrigger: input.preferredTrigger,
      });
      return;
    }
    if (input.kind === "undo-return") {
      setPendingFocusIntent({ seq, kind: "undo-return" });
      return;
    }
    setPendingFocusIntent({ seq, kind: "main" });
  }, []);

  const updateClearConsent = useCallback(
    (next: PendingClearConsent | null) => {
      clearConsentRef.current = next;
      if (next !== null) {
        lastClearTriggerRef.current = next.triggerEl;
      }
      setClearConsent(next);
    },
    [],
  );

  const updateReplaceFixtureRevision = useCallback((next: number | null) => {
    replaceFixtureRevisionRef.current = next;
    setReplaceFixtureRevision(next);
  }, []);

  const updatePendingImportPlan = useCallback((next: IdbImportPlan | null) => {
    pendingImportPlanRef.current = next;
    setPendingImportPlan(next);
  }, []);

  const handleSelectSection = useCallback(
    (next: LocalPreviewSection, options?: { readonly focusMain?: boolean }) => {
      setActiveSection(next);
      if (next !== "plan") {
        setMobileSheetOpen(false);
      }
      const sectionAnnouncements: Record<LocalPreviewSection, string> = {
        plan: "Seção Planejar aberta.",
        dashboard: "Seção Dashboard somente leitura aberta.",
        calendar: "Seção Calendário mensal somente leitura aberta.",
        subjects: "Seção Disciplinas persistentes aberta.",
        assignments: "Seção Atividades persistentes aberta.",
        assessments: "Seção Avaliações persistentes aberta.",
        study: "Seção Estudos persistentes aberta.",
        performance: "Seção Desempenho somente leitura aberta.",
        settings: "Seção Configurações e backups aberta.",
      };
      announce(sectionAnnouncements[next]);
      if (options?.focusMain) {
        scheduleFocusIntent({ kind: "main" });
      }
    },
    [announce, scheduleFocusIntent],
  );

  const syncFromRecord = useCallback(
    (
      next: IdbWorkspaceSnapshotRecord | null,
      source: "external-refresh" | "local-commit" = "external-refresh",
    ) => {
      const nextRevision = next ? next.revision : 0;
      const activeClearConsent = clearConsentRef.current;
      if (
        activeClearConsent !== null &&
        nextRevision !== activeClearConsent.expectedRevision
      ) {
        updateClearConsent(null);
        const staleMsg =
          source === "external-refresh"
            ? `A revisão do banco isolado mudou em outra aba (#${activeClearConsent.expectedRevision} → #${nextRevision}). A confirmação de limpeza pendente foi cancelada para preservar os dados mais recentes.`
            : `A revisão do banco isolado avançou (#${activeClearConsent.expectedRevision} → #${nextRevision}). A confirmação de limpeza pendente foi cancelada para preservar os dados mais recentes.`;
        setPanelError([staleMsg]);
        setPanelSuccess(null);
        setClearBanner({ tone: "warning", message: staleMsg });
        announce(staleMsg);
        scheduleFocusIntent({
          kind: "clear-return",
          preferredTrigger: activeClearConsent.triggerEl,
        });
      }

      const activeImportPlan = pendingImportPlanRef.current;
      if (
        activeImportPlan !== null &&
        nextRevision !== activeImportPlan.expectedRevision
      ) {
        updatePendingImportPlan(null);
        const staleImportMsg =
          source === "external-refresh"
            ? `A revisão do banco isolado mudou em outra aba (#${activeImportPlan.expectedRevision} → #${nextRevision}). A prévia de importação pendente foi invalidada para preservar os dados mais recentes; selecione o arquivo novamente se desejar restaurar.`
            : `A revisão do banco isolado avançou (#${activeImportPlan.expectedRevision} → #${nextRevision}). A prévia de importação pendente foi invalidada; selecione o arquivo novamente se desejar restaurar.`;
        setPanelError([staleImportMsg]);
        setPanelSuccess(null);
        setClearBanner({ tone: "warning", message: staleImportMsg });
        announce(staleImportMsg);
        scheduleFocusIntent({
          kind: "import-trigger",
          onlyIfLostFocus: true,
        });
      }

      const activeReplaceRevision = replaceFixtureRevisionRef.current;
      if (
        activeReplaceRevision !== null &&
        nextRevision !== activeReplaceRevision
      ) {
        updateReplaceFixtureRevision(null);
      }

      const activeGuided = guidedInspectionRef.current;
      if (
        activeGuided?.status === "ready" &&
        nextRevision !== activeGuided.plan.expectedRevision
      ) {
        updateGuidedInspection(null);
        const staleGuidedMsg =
          source === "external-refresh"
            ? `A revisão do banco isolado mudou em outra aba (#${activeGuided.plan.expectedRevision} → #${nextRevision}). A revisão da cópia guiada foi cancelada sem gravar; faça uma nova verificação.`
            : `A revisão do banco isolado avançou (#${activeGuided.plan.expectedRevision} → #${nextRevision}). A revisão da cópia guiada foi cancelada sem gravar.`;
        setTransferError([staleGuidedMsg]);
        setTransferSuccess(null);
        announce(staleGuidedMsg);
      }

      setRecord(next);
      setStorageFatalError(null);
      if (next && next.schedule.items.length > 0) {
        setSelectedOccurrenceId((prev) => {
          if (prev) return prev;
          return makeOccurrenceId(WEDNESDAY_LAB_ITEM_ID, FIXTURE_TODAY);
        });
      } else {
        setSelectedOccurrenceId(null);
      }
    },
    [
      announce,
      scheduleFocusIntent,
      updateClearConsent,
      updateGuidedInspection,
      updatePendingImportPlan,
      updateReplaceFixtureRevision,
    ],
  );

  const runGuidedDivergenceCheck = useCallback(
    async (options: { readonly announceIfDiverged?: boolean } = {}) => {
      const checkRes = await getController().checkGuidedTransferDivergence(
        getLegacyReader(),
      );
      if (checkRes.status === "not-transferred") {
        setTransferReceipt(null);
        setDivergenceReport(null);
        return null;
      }
      if (checkRes.status === "checked") {
        setTransferReceipt(checkRes.report.receipt);
        setDivergenceReport(checkRes.report);
        if (
          options.announceIfDiverged &&
          checkRes.report.status !== "in-sync"
        ) {
          announce(checkRes.report.message);
        }
        return checkRes.report;
      }
      return null;
    },
    [announce, getController, getLegacyReader],
  );

  const refreshFromIndexedDb = useCallback(async () => {
    if (!resolvedOrigin) {
      return;
    }
    const readRes = await getController().readCommittedWorkspaceWithReceipt();
    setLoadedOrigin(resolvedOrigin);
    if (!readRes.ok) {
      setStorageFatalError({
        title:
          readRes.reason === "unsupported-version"
            ? "Versão de IndexedDB não suportada"
            : readRes.reason === "invalid-stored-state"
              ? "Estado persistido inválido no IndexedDB"
              : "IndexedDB indisponível nesta prévia",
        errors: readRes.errors,
      });
      return;
    }
    syncFromRecord(readRes.record);
    setTransferReceipt(readRes.receipt);
    if (readRes.receipt !== null) {
      await runGuidedDivergenceCheck();
    } else {
      setDivergenceReport(null);
    }
  }, [
    getController,
    resolvedOrigin,
    runGuidedDivergenceCheck,
    syncFromRecord,
  ]);

  useEffect(() => {
    if (!resolvedOrigin) {
      return;
    }
    let active = true;
    void (async () => {
      const readRes = await getController().readCommittedWorkspaceWithReceipt();
      if (!active) return;
      setLoadedOrigin(resolvedOrigin);
      if (!readRes.ok) {
        setStorageFatalError({
          title:
            readRes.reason === "unsupported-version"
              ? "Versão de IndexedDB não suportada"
              : readRes.reason === "invalid-stored-state"
                ? "Estado persistido inválido no IndexedDB"
                : "IndexedDB indisponível nesta prévia",
          errors: readRes.errors,
        });
        return;
      }
      if (isProduction && readRes.record?.dataOrigin !== "fictional-fixture") {
        setSelectedDate(todayOverride ?? getTodayLocalDate());
      }
      syncFromRecord(readRes.record);
      setTransferReceipt(readRes.receipt);
      if (readRes.receipt !== null) {
        const divRes = await getController().checkGuidedTransferDivergence(
          getLegacyReader(),
        );
        if (!active) return;
        if (divRes.status === "checked") {
          setDivergenceReport(divRes.report);
        }
      } else {
        setDivergenceReport(null);
      }
    })();

    const hintSub = createRevisionHintSubscription(() => {
      void refreshFromIndexedDb();
    });
    hintSubRef.current = hintSub;

    return () => {
      active = false;
      hintSub.dispose();
      hintSubRef.current = null;
    };
  }, [
    getController,
    getLegacyReader,
    isProduction,
    refreshFromIndexedDb,
    resolvedOrigin,
    syncFromRecord,
    todayOverride,
  ]);

  // Post-copy divergence listeners: active ONLY after a guided transfer receipt exists,
  // preserving zero unsolicited localStorage reads on clean / non-transferred workspaces.
  useEffect(() => {
    if (!resolvedOrigin || transferReceipt === null) {
      return;
    }
    const handleFocus = () => {
      void runGuidedDivergenceCheck({ announceIfDiverged: true });
    };
    const handleVisibilityChange = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        void runGuidedDivergenceCheck({ announceIfDiverged: true });
      }
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === STUDYCORE_STORAGE_KEY) {
        void runGuidedDivergenceCheck({ announceIfDiverged: true });
      }
    };
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("storage", handleStorage);
    };
  }, [resolvedOrigin, runGuidedDivergenceCheck, transferReceipt]);

  const items: readonly ScheduleItem[] = useMemo(() => {
    if (!record) {
      return [];
    }
    const subjectNameById = new Map<string, string>(
      record.academic.subjects.map((subject) => [subject.id, subject.name]),
    );
    const resolvedScheduleItems: ScheduleItem[] = record.schedule.items.map(
      (item) => {
        if (typeof item.subjectId !== "string" || item.subjectId.length === 0) {
          return item;
        }
        const linkedName = subjectNameById.get(item.subjectId);
        if (!linkedName || item.subjectLabel === linkedName) {
          return item;
        }
        return {
          ...item,
          subjectLabel: linkedName,
        };
      },
    );

    const existingAllDayKeys = new Set(
      resolvedScheduleItems
        .filter((item) => item.allDay && item.date !== null)
        .map((item) => `${item.date}::${item.title.trim().toLowerCase()}`),
    );

    const pendingAssignmentDeadlines: AllDayScheduleItem[] =
      record.academic.assignments
        .filter(
          (assignment) =>
            assignment.status === "pending" &&
            !existingAllDayKeys.has(
              `${assignment.dueDate}::${assignment.title.trim().toLowerCase()}`,
            ),
        )
        .map((assignment) => ({
          id: `deadline-assignment-${assignment.id}`,
          title: assignment.title,
          subjectLabel:
            subjectNameById.get(assignment.subjectId) ?? "Disciplina",
          kind: "deadline",
          tone: "neutral",
          allDay: true,
          date: assignment.dueDate,
          recurrence: null,
          movable: false,
        }));

    const assessmentDeadlines: AllDayScheduleItem[] =
      record.academic.assessments
        .filter(
          (assessment) =>
            !existingAllDayKeys.has(
              `${assessment.date}::${assessment.title.trim().toLowerCase()}`,
            ),
        )
        .map((assessment) => ({
          id: `allday-assessment-${assessment.id}`,
          title: assessment.title,
          subjectLabel:
            subjectNameById.get(assessment.subjectId) ?? "Disciplina",
          kind: "deadline",
          tone: "violet",
          allDay: true,
          date: assessment.date,
          recurrence: null,
          movable: false,
        }));

    return [
      ...resolvedScheduleItems,
      ...assessmentDeadlines,
      ...pendingAssignmentDeadlines,
    ];
  }, [record]);

  const fixtureLoaded = isProduction
    ? loadedOrigin !== null && loadedOrigin === resolvedOrigin
    : record !== null && record.schedule.items.length > 0;
  const hasPersistedData =
    record !== null &&
    (record.schedule.items.length > 0 ||
      record.academic.subjects.length > 0 ||
      record.academic.assignments.length > 0 ||
      record.academic.assessments.length > 0 ||
      record.academic.studySessions.length > 0);
  const activeSubjectsCount = useMemo(
    () =>
      record
        ? record.academic.subjects.filter((s) => s.status === "active").length
        : 0,
    [record],
  );
  const pendingAssignmentsCount = useMemo(
    () =>
      record
        ? record.academic.assignments.filter((a) => a.status === "pending")
            .length
        : 0,
    [record],
  );
  const assessmentsCount = record ? record.academic.assessments.length : 0;
  const studySessionsCount = record ? record.academic.studySessions.length : 0;
  const isFictionalClock = record?.dataOrigin === "fictional-fixture";
  const referenceToday: CivilDate = useMemo(() => {
    if (todayOverride) {
      return todayOverride;
    }
    if (isFictionalClock) {
      return FIXTURE_TODAY;
    }
    return resolvedOrigin ? getTodayLocalDate() : FIXTURE_TODAY;
  }, [isFictionalClock, resolvedOrigin, todayOverride]);
  const currentRevision = record ? record.revision : 0;

  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);
  const weekMonday = weekDates[0] ?? getMondayOfWeek(selectedDate);
  const weekExtendsOutsideGrid = useMemo(
    () => isProduction && weekDates.some((date) =>
      expandScheduleForDate(items, date).timed.some(
        ({ startMinutes, endMinutes }) =>
          startMinutes < WEEK_GRID_START_MINUTES || endMinutes > WEEK_GRID_END_HOUR * 60,
      ),
    ),
    [isProduction, items, weekDates],
  );
  const weekHeading = useMemo(
    () => formatWeekRangeHeading(weekDates, copy),
    [weekDates, copy],
  );
  const semesterWeekNumber = useMemo(
    () => getSemesterWeekNumber(weekMonday, FIXTURE_SEMESTER_START_MONDAY),
    [weekMonday],
  );
  const yearLabel = parseCivilDateParts(weekMonday).year;

  const selectedDaySchedule = useMemo(
    () => expandScheduleForDate(items, selectedDate),
    [items, selectedDate],
  );
  const selectedDayConflicts = useMemo(
    () => detectConflictsForDay(selectedDaySchedule.timed),
    [selectedDaySchedule.timed],
  );

  const selectedOccurrence: TimedOccurrence | null = useMemo(() => {
    if (!selectedOccurrenceId) {
      return null;
    }
    return (
      selectedDaySchedule.timed.find(
        (occ) => occ.occurrenceId === selectedOccurrenceId,
      ) ?? null
    );
  }, [selectedDaySchedule.timed, selectedOccurrenceId]);

  const occurrenceConflict = useMemo(() => {
    if (!selectedOccurrence) {
      return null;
    }
    return (
      findConflictsForOccurrence(
        selectedOccurrence.occurrenceId,
        selectedDayConflicts,
      )[0] ?? null
    );
  }, [selectedOccurrence, selectedDayConflicts]);

  const conflictCounterpart: TimedOccurrence | null = useMemo(() => {
    if (!occurrenceConflict || !selectedOccurrence) {
      return null;
    }
    const otherId =
      occurrenceConflict.firstOccurrenceId === selectedOccurrence.occurrenceId
        ? occurrenceConflict.secondOccurrenceId
        : occurrenceConflict.firstOccurrenceId;
    return (
      selectedDaySchedule.timed.find((occ) => occ.occurrenceId === otherId) ??
      null
    );
  }, [occurrenceConflict, selectedOccurrence, selectedDaySchedule.timed]);

  const activeProposal: SlotProposal | null = useMemo(() => {
    if (!occurrenceConflict) {
      return null;
    }
    return proposeSafeRescheduleSlot(
      occurrenceConflict,
      selectedDaySchedule.timed,
    );
  }, [occurrenceConflict, selectedDaySchedule.timed]);

  const lastReschedule: UndoRescheduleRecord | null = useMemo(() => {
    const m = record?.lastMove;
    if (!m) {
      return null;
    }
    return {
      itemId: m.itemId,
      occurrenceId: makeOccurrenceId(m.itemId, m.date),
      title: m.title,
      date: m.date,
      previousStartMinutes: m.previousStartMinutes,
      previousEndMinutes: m.previousEndMinutes,
      newStartMinutes: m.newStartMinutes,
      newEndMinutes: m.newEndMinutes,
      revision: m.committedAtRevision,
    };
  }, [record]);

  const resolveClearReturnFocusTarget = useCallback(
    (preferredTrigger: HTMLElement | null): HTMLElement | null => {
      if (isVisibleConnectedTarget(preferredTrigger)) {
        return preferredTrigger;
      }
      const root = rootContainerRef.current;
      if (isDesktop) {
        const sidebar = root?.querySelector<HTMLElement>(
          'aside[aria-label="Navegação e controles da prévia"]',
        );
        const sidebarLoadBtn =
          Array.from(
            sidebar?.querySelectorAll<HTMLButtonElement>("button") ?? [],
          ).find(
            (btn) =>
              btn.textContent?.includes(copy.controls.loadFixture) &&
              isVisibleConnectedTarget(btn),
          ) ?? null;
        if (sidebarLoadBtn) {
          return sidebarLoadBtn;
        }
      }
      const backupClearBtn =
        root?.querySelector<HTMLButtonElement>(
          '[data-sc5-idb-clear-trigger="backup-panel"]',
        ) ?? null;
      if (isVisibleConnectedTarget(backupClearBtn)) {
        return backupClearBtn;
      }
      const anyLoadBtn =
        Array.from(root?.querySelectorAll<HTMLButtonElement>("button") ?? []).find(
          (btn) =>
            btn.textContent?.includes(copy.controls.loadFixture) &&
            isVisibleConnectedTarget(btn) &&
            (isDesktop || !btn.closest("aside")),
        ) ?? null;
      if (anyLoadBtn) {
        return anyLoadBtn;
      }
      return isVisibleConnectedTarget(scheduleMainRef.current)
        ? scheduleMainRef.current
        : null;
    },
    [copy.controls.loadFixture, isDesktop],
  );

  // Commit-synchronized focus restoration for clear dialog, backup import/cancel,
  // and section return. Waits until async mutations finish (busy === false) and
  // the clear AlertDialog is closed so buttons are enabled and final DOM is mounted.
  useEffect(() => {
    if (!pendingFocusIntent) {
      return;
    }
    if (pendingFocusIntent.seq <= handledFocusIntentSeqRef.current) {
      return;
    }
    if (busy || clearConsent !== null) {
      return;
    }

    if (
      pendingFocusIntent.kind === "import-trigger" &&
      pendingFocusIntent.onlyIfLostFocus &&
      document.activeElement !== document.body &&
      document.activeElement?.isConnected
    ) {
      handledFocusIntentSeqRef.current = pendingFocusIntent.seq;
      return;
    }

    if (pendingFocusIntent.kind === "clear-return") {
      const target = resolveClearReturnFocusTarget(
        pendingFocusIntent.preferredTrigger,
      );
      if (target) {
        target.focus({ preventScroll: true });
      }
      handledFocusIntentSeqRef.current = pendingFocusIntent.seq;
      return;
    }

    if (pendingFocusIntent.kind === "import-trigger") {
      const importBtn =
        rootContainerRef.current?.querySelector<HTMLButtonElement>(
          "[data-sc5-idb-import-trigger]",
        ) ?? null;
      if (isVisibleConnectedTarget(importBtn)) {
        importBtn.focus({ preventScroll: true });
      } else if (isVisibleConnectedTarget(scheduleMainRef.current)) {
        scheduleMainRef.current.focus({ preventScroll: true });
      }
      handledFocusIntentSeqRef.current = pendingFocusIntent.seq;
      return;
    }

    if (pendingFocusIntent.kind === "guided-discover") {
      const preferred = pendingFocusIntent.preferredTrigger ?? null;
      const discoverBtn =
        rootContainerRef.current?.querySelector<HTMLButtonElement>(
          "[data-sc5-guided-transfer-discover], [data-sc5-guided-transfer-recheck]",
        ) ?? null;
      if (isVisibleConnectedTarget(preferred)) {
        preferred.focus({ preventScroll: true });
      } else if (isVisibleConnectedTarget(discoverBtn)) {
        discoverBtn.focus({ preventScroll: true });
      } else if (isVisibleConnectedTarget(scheduleMainRef.current)) {
        scheduleMainRef.current.focus({ preventScroll: true });
      }
      handledFocusIntentSeqRef.current = pendingFocusIntent.seq;
      return;
    }

    if (pendingFocusIntent.kind === "undo-return") {
      if (isVisibleConnectedTarget(confirmButtonRef.current)) {
        confirmButtonRef.current.focus({ preventScroll: true });
      } else if (activeSection === "settings") {
        const settingsLoadBtn =
          rootContainerRef.current?.querySelector<HTMLButtonElement>(
            "[data-sc5-idb-settings-load-fixture]",
          ) ?? null;
        if (isVisibleConnectedTarget(settingsLoadBtn)) {
          settingsLoadBtn.focus({ preventScroll: true });
        } else if (isVisibleConnectedTarget(scheduleMainRef.current)) {
          scheduleMainRef.current.focus({ preventScroll: true });
        }
      } else if (isVisibleConnectedTarget(scheduleMainRef.current)) {
        scheduleMainRef.current.focus({ preventScroll: true });
      }
      handledFocusIntentSeqRef.current = pendingFocusIntent.seq;
      return;
    }

    if (isVisibleConnectedTarget(scheduleMainRef.current)) {
      scheduleMainRef.current.focus({ preventScroll: true });
    }
    handledFocusIntentSeqRef.current = pendingFocusIntent.seq;
  }, [
    activeSection,
    busy,
    clearConsent,
    pendingFocusIntent,
    resolveClearReturnFocusTarget,
  ]);

  const executeLoadFictionalFixture = useCallback(
    async (expectedRevisionOverride?: number) => {
      setBusy(true);
      setPanelError([]);
      setPanelSuccess(null);
      setClearBanner(null);
      const targetRevision = expectedRevisionOverride ?? currentRevision;
      const res = await getController().loadFictionalFixture(targetRevision);
      setBusy(false);

      if (!res.ok) {
        setPanelError(res.errors);
        announce(res.errors[0] ?? "Não foi possível carregar a semana fictícia.");
        if (res.reason === "stale-revision") {
          await refreshFromIndexedDb();
        }
        return;
      }

      updatePendingImportPlan(null);
      syncFromRecord(res.record);
      setSelectedDate(FIXTURE_TODAY);
      setSelectedOccurrenceId(
        makeOccurrenceId(WEDNESDAY_LAB_ITEM_ID, FIXTURE_TODAY),
      );
      hintSubRef.current?.notifyCommitted(res.record.revision);
      const msg = `Semana fictícia gravada no IndexedDB isolado (revisão #${res.record.revision}).`;
      setPanelSuccess(msg);
      announce(msg);
    },
    [
      announce,
      currentRevision,
      getController,
      refreshFromIndexedDb,
      syncFromRecord,
      updatePendingImportPlan,
    ],
  );

  const handleRequestLoadFixture = useCallback(() => {
    if (isProduction) {
      // The released workspace never installs demo fixtures over personal data.
      router.push("/scheduler-preview");
      return;
    }
    const hasProtectedUserOrImportedData =
      record !== null &&
      record.dataOrigin !== "fictional-fixture" &&
      (record.academic.subjects.length > 0 ||
        record.academic.assignments.length > 0 ||
        record.academic.assessments.length > 0 ||
        record.academic.studySessions.length > 0 ||
        record.schedule.items.length > 0);
    if (hasProtectedUserOrImportedData) {
      updateReplaceFixtureRevision(currentRevision);
      return;
    }
    void executeLoadFictionalFixture();
  }, [
    currentRevision,
    executeLoadFictionalFixture,
    isProduction,
    record,
    router,
    updateReplaceFixtureRevision,
  ]);

  const runAtomicAcademicMutation = useCallback(
    async (
      run: () => Promise<IdbCommitResult>,
      formatSuccessMessage: (committed: IdbWorkspaceSnapshotRecord) => string,
    ): Promise<IdbCommitResult> => {
      if (academicMutationSubmittingRef.current) {
        return {
          ok: false,
          reason: "invalid-operation",
          errors: [
            "Já existe uma gravação em andamento no IndexedDB isolado. Aguarde a conclusão.",
          ],
        };
      }
      academicMutationSubmittingRef.current = true;
      setBusy(true);
      setPanelError([]);
      setPanelSuccess(null);
      setClearBanner(null);

      try {
        const res = await run();
        if (!res.ok) {
          setPanelError(res.errors);
          const errorMsg =
            res.errors[0] ??
            "Não foi possível confirmar a alteração no IndexedDB isolado.";
          setClearBanner({ tone: "warning", message: errorMsg });
          announce(errorMsg);
          if (res.reason === "stale-revision") {
            await refreshFromIndexedDb();
          }
          return res;
        }

        syncFromRecord(res.record, "local-commit");
        hintSubRef.current?.notifyCommitted(res.record.revision);
        const msg = formatSuccessMessage(res.record);
        setPanelSuccess(msg);
        announce(msg);
        return res;
      } finally {
        setBusy(false);
        academicMutationSubmittingRef.current = false;
      }
    },
    [announce, refreshFromIndexedDb, syncFromRecord],
  );

  const handleCreateSchedule = useCallback(
    async (input: CreateTimedScheduleInput, expectedRevision: number) => {
      const res = await runAtomicAcademicMutation(
        () => getController().createTimedScheduleItem(input, expectedRevision),
        () => `Horário “${input.title.trim()}” salvo neste navegador.`,
      );
      return res.ok ? null : (res.errors[0] ?? "Não foi possível salvar o horário.");
    },
    [getController, runAtomicAcademicMutation],
  );

  const handleDeleteSchedule = useCallback(
    async (itemId: string, expectedRevision: number) => {
      const res = await runAtomicAcademicMutation(
        () => getController().deleteCreatedTimedScheduleItem(itemId, expectedRevision),
        () => "Horário excluído.",
      );
      if (res.ok) {
        setMobileSheetOpen(false);
        setSelectedOccurrenceId(null);
        scheduleFocusIntent({ kind: "main" });
      }
      return res.ok ? null : (res.errors[0] ?? "Não foi possível excluir o horário.");
    },
    [getController, runAtomicAcademicMutation, scheduleFocusIntent],
  );

  const handleRejectStaleDraft = useCallback(
    async (message: string) => {
      setPanelError([message]);
      setPanelSuccess(null);
      setClearBanner({ tone: "warning", message });
      announce(message);
      await refreshFromIndexedDb();
    },
    [announce, refreshFromIndexedDb],
  );

  const handleCreateSubject = useCallback(
    (input: CreateSubjectInput, expectedRevision: number) =>
      runAtomicAcademicMutation(
        () => getController().commitCreateSubject(expectedRevision, input),
        (committed) =>
          `Disciplina "${input.name.trim()}" salva no IndexedDB isolado (revisão #${committed.revision}).`,
      ),
    [getController, runAtomicAcademicMutation],
  );

  const handleUpdateSubject = useCallback(
    (subjectId: string, input: UpdateSubjectInput, expectedRevision: number) =>
      runAtomicAcademicMutation(
        () =>
          getController().commitUpdateSubject(
            expectedRevision,
            subjectId,
            input,
          ),
        (committed) =>
          `Disciplina atualizada no IndexedDB isolado (revisão #${committed.revision}).`,
      ),
    [getController, runAtomicAcademicMutation],
  );

  const handleToggleArchiveSubject = useCallback(
    (subjectId: string, expectedRevision: number) =>
      runAtomicAcademicMutation(
        () =>
          getController().commitToggleSubjectArchive(
            expectedRevision,
            subjectId,
          ),
        (committed) => {
          const updated = committed.academic.subjects.find(
            (s) => s.id === subjectId,
          );
          return updated?.status === "archived"
            ? `Disciplina "${updated.name}" arquivada no IndexedDB isolado (revisão #${committed.revision}); registros históricos preservados.`
            : `Disciplina "${updated?.name ?? ""}" reativada no IndexedDB isolado (revisão #${committed.revision}).`;
        },
      ),
    [getController, runAtomicAcademicMutation],
  );

  const handleDeleteSubject = useCallback(
    (subjectId: string, expectedRevision: number) =>
      runAtomicAcademicMutation(
        () => getController().commitDeleteSubject(expectedRevision, subjectId),
        (committed) =>
          `Disciplina excluída com segurança do IndexedDB isolado (revisão #${committed.revision}).`,
      ),
    [getController, runAtomicAcademicMutation],
  );

  const handleCreateAssignment = useCallback(
    (input: CreateAssignmentInput, expectedRevision: number) =>
      runAtomicAcademicMutation(
        () => getController().commitCreateAssignment(expectedRevision, input),
        (committed) =>
          `Atividade "${input.title.trim()}" salva no IndexedDB isolado (revisão #${committed.revision}).`,
      ),
    [getController, runAtomicAcademicMutation],
  );

  const handleUpdateAssignment = useCallback(
    (
      assignmentId: string,
      input: UpdateAssignmentInput,
      expectedRevision: number,
    ) =>
      runAtomicAcademicMutation(
        () =>
          getController().commitUpdateAssignment(
            expectedRevision,
            assignmentId,
            input,
          ),
        (committed) =>
          `Atividade atualizada no IndexedDB isolado (revisão #${committed.revision}).`,
      ),
    [getController, runAtomicAcademicMutation],
  );

  const handleToggleAssignmentStatus = useCallback(
    (assignmentId: string, expectedRevision: number) =>
      runAtomicAcademicMutation(
        () =>
          getController().commitToggleAssignmentStatus(
            expectedRevision,
            assignmentId,
          ),
        (committed) => {
          const updated = committed.academic.assignments.find(
            (a) => a.id === assignmentId,
          );
          return updated?.status === "completed"
            ? `Atividade "${updated.title}" concluída no IndexedDB isolado (revisão #${committed.revision}).`
            : `Atividade "${updated?.title ?? ""}" reaberta no IndexedDB isolado (revisão #${committed.revision}).`;
        },
      ),
    [getController, runAtomicAcademicMutation],
  );

  const handleDeleteAssignment = useCallback(
    (assignmentId: string, expectedRevision: number) =>
      runAtomicAcademicMutation(
        () =>
          getController().commitDeleteAssignment(
            expectedRevision,
            assignmentId,
          ),
        (committed) =>
          `Atividade excluída do IndexedDB isolado (revisão #${committed.revision}).`,
      ),
    [getController, runAtomicAcademicMutation],
  );

  const handleCreateAssessment = useCallback(
    (input: CreateAssessmentInput, expectedRevision: number) =>
      runAtomicAcademicMutation(
        () => getController().commitCreateAssessment(expectedRevision, input),
        (committed) =>
          `Avaliação "${input.title.trim()}" salva no IndexedDB isolado (revisão #${committed.revision}).`,
      ),
    [getController, runAtomicAcademicMutation],
  );

  const handleUpdateAssessment = useCallback(
    (
      assessmentId: string,
      input: UpdateAssessmentInput,
      expectedRevision: number,
    ) =>
      runAtomicAcademicMutation(
        () =>
          getController().commitUpdateAssessment(
            expectedRevision,
            assessmentId,
            input,
          ),
        (committed) =>
          `Avaliação atualizada no IndexedDB isolado (revisão #${committed.revision}).`,
      ),
    [getController, runAtomicAcademicMutation],
  );

  const handleDeleteAssessment = useCallback(
    (assessmentId: string, expectedRevision: number) =>
      runAtomicAcademicMutation(
        () =>
          getController().commitDeleteAssessment(
            expectedRevision,
            assessmentId,
          ),
        (committed) =>
          `Avaliação excluída do IndexedDB isolado (revisão #${committed.revision}).`,
      ),
    [getController, runAtomicAcademicMutation],
  );

  const handleCreateStudySession = useCallback(
    (input: CreateStudySessionInput, expectedRevision: number) =>
      runAtomicAcademicMutation(
        () =>
          getController().commitCreateStudySession(expectedRevision, input),
        (committed) =>
          `Sessão de estudo (${input.durationMinutes} min) salva no IndexedDB isolado (revisão #${committed.revision}).`,
      ),
    [getController, runAtomicAcademicMutation],
  );

  const handleUpdateStudySession = useCallback(
    (
      sessionId: string,
      input: UpdateStudySessionInput,
      expectedRevision: number,
    ) =>
      runAtomicAcademicMutation(
        () =>
          getController().commitUpdateStudySession(
            expectedRevision,
            sessionId,
            input,
          ),
        (committed) =>
          `Sessão de estudo atualizada no IndexedDB isolado (revisão #${committed.revision}).`,
      ),
    [getController, runAtomicAcademicMutation],
  );

  const handleDeleteStudySession = useCallback(
    (sessionId: string, expectedRevision: number) =>
      runAtomicAcademicMutation(
        () =>
          getController().commitDeleteStudySession(expectedRevision, sessionId),
        (committed) =>
          `Sessão de estudo excluída do IndexedDB isolado (revisão #${committed.revision}).`,
      ),
    [getController, runAtomicAcademicMutation],
  );

  const handleNavigateWeek = useCallback((deltaWeeks: -1 | 1) => {
    setSelectedDate((current) => addDaysToCivilDate(current, deltaWeeks * 7));
  }, []);

  const handleJumpToReferenceToday = useCallback(() => {
    setSelectedDate(referenceToday);
  }, [referenceToday]);

  const handleJumpToScheduleDate = useCallback(
    (date: CivilDate) => {
      setSelectedDate(date);
      setSelectedOccurrenceId(null);
      setNavDirection("none");
      setNavSequence((seq) => seq + 1);
      handleSelectSection("plan", { focusMain: true });
    },
    [handleSelectSection],
  );

  const handleRequestClearDb = useCallback(
    (triggerEl?: HTMLElement | null) => {
      if (busy || storageFatalError !== null) {
        return;
      }
      const fallbackActive =
        typeof document !== "undefined" &&
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      updateClearConsent({
        expectedRevision: currentRevision,
        triggerEl: triggerEl ?? fallbackActive,
        subjectsCount: record?.academic.subjects.length ?? 0,
        assignmentsCount: record?.academic.assignments.length ?? 0,
        assessmentsCount: record?.academic.assessments.length ?? 0,
        studySessionsCount: record?.academic.studySessions.length ?? 0,
        scheduleItemsCount: record?.schedule.items.length ?? 0,
      });
    },
    [busy, currentRevision, record, storageFatalError, updateClearConsent],
  );

  const handleConfirmClearDb = useCallback(async () => {
    const consent = clearConsentRef.current;
    if (!consent || clearSubmittingRef.current) {
      return;
    }
    clearSubmittingRef.current = true;
    lastClearTriggerRef.current = consent.triggerEl;
    updateClearConsent(null);

    setBusy(true);
    setPanelError([]);
    setPanelSuccess(null);
    setClearBanner(null);

    try {
      const res = await getController().clearWorkspace(consent.expectedRevision);
      if (!res.ok) {
        setPanelError(res.errors);
        const errorMsg =
          res.errors[0] ?? "Não foi possível limpar o IndexedDB isolado.";
        setClearBanner({ tone: "warning", message: errorMsg });
        announce(errorMsg);
        if (res.reason === "stale-revision") {
          await refreshFromIndexedDb();
        }
        scheduleFocusIntent({
          kind: "clear-return",
          preferredTrigger: consent.triggerEl,
        });
        return;
      }

      setMobileSheetOpen(false);
      updatePendingImportPlan(null);
      updateReplaceFixtureRevision(null);
      updateGuidedInspection(null);
      setTransferReceipt(null);
      setDivergenceReport(null);
      setTransferError([]);
      setTransferSuccess(null);
      syncFromRecord(res.record, "local-commit");
      hintSubRef.current?.notifyCommitted(res.record.revision);
      const msg = `Prévia local isolada limpa (revisão #${res.record.revision}): dados acadêmicos e grade de horários desta prévia foram apagados; o StudyCore atual permanece intacto.`;
      setPanelSuccess(msg);
      setClearBanner({ tone: "success", message: msg });
      announce(msg);
      scheduleFocusIntent({
        kind: "clear-return",
        preferredTrigger: consent.triggerEl,
      });
    } finally {
      setBusy(false);
      clearSubmittingRef.current = false;
    }
  }, [
    announce,
    getController,
    refreshFromIndexedDb,
    scheduleFocusIntent,
    syncFromRecord,
    updateClearConsent,
    updateGuidedInspection,
    updatePendingImportPlan,
    updateReplaceFixtureRevision,
  ]);

  const handleConfirmReschedule = useCallback(
    async (proposal: SlotProposal) => {
      setBusy(true);
      setPanelError([]);
      setPanelSuccess(null);
      setClearBanner(null);
      const res = await getController().commitStudyBlockMove(
        currentRevision,
        proposal.targetItemId,
        proposal.proposedStartMinutes,
        proposal.proposedEndMinutes,
      );
      setBusy(false);

      if (!res.ok) {
        setPanelError(res.errors);
        announce(res.errors[0] ?? "Movimento não confirmado no IndexedDB.");
        if (res.reason === "stale-revision") {
          await refreshFromIndexedDb();
        }
        return;
      }

      syncFromRecord(res.record, "local-commit");
      setHighlightedItemId(proposal.targetItemId);
      setHighlightSequence((seq) => seq + 1);
      hintSubRef.current?.notifyCommitted(res.record.revision);
      const range = formatTimeRange24h(
        proposal.proposedStartMinutes,
        proposal.proposedEndMinutes,
      );
      const msg = `Bloco ${proposal.targetTitle} salvo em ${range} no IndexedDB (revisão #${res.record.revision}). Conflito resolvido.`;
      setPanelSuccess(msg);
      announce(msg);

      if (typeof window !== "undefined") {
        window.requestAnimationFrame(() => {
          if (undoButtonRef.current?.isConnected) {
            undoButtonRef.current.focus();
          }
        });
      }
    },
    [announce, currentRevision, getController, refreshFromIndexedDb, syncFromRecord],
  );

  const handleUndoReschedule = useCallback(async () => {
    if (undoSubmittingRef.current || !lastReschedule) {
      return;
    }
    const expectedRevision = lastReschedule.revision;
    const previousItemId = lastReschedule.itemId;
    const previousRange = formatTimeRange24h(
      lastReschedule.previousStartMinutes,
      lastReschedule.previousEndMinutes,
    );

    undoSubmittingRef.current = true;
    setBusy(true);
    setPanelError([]);
    setPanelSuccess(null);
    setClearBanner(null);

    try {
      const res = await getController().commitUndoLastMove(expectedRevision);

      if (!res.ok) {
        const errorMsg =
          res.errors[0] ?? "Desfazer bloqueado pelo IndexedDB.";
        setPanelError(res.errors);
        setClearBanner({ tone: "warning", message: errorMsg });
        announce(errorMsg);
        if (res.reason === "stale-revision") {
          await refreshFromIndexedDb();
        }
        scheduleFocusIntent({ kind: "undo-return" });
        return;
      }

      syncFromRecord(res.record, "local-commit");
      setHighlightedItemId(previousItemId);
      setHighlightSequence((seq) => seq + 1);
      hintSubRef.current?.notifyCommitted(res.record.revision);
      const msg = `Movimentação desfeita e confirmada no IndexedDB (revisão #${res.record.revision}). Horário ${previousRange} restaurado; demais dados preservados.`;
      setPanelSuccess(msg);
      setClearBanner({ tone: "success", message: msg });
      announce(msg);
      scheduleFocusIntent({ kind: "undo-return" });
    } finally {
      setBusy(false);
      undoSubmittingRef.current = false;
    }
  }, [
    announce,
    getController,
    lastReschedule,
    refreshFromIndexedDb,
    scheduleFocusIntent,
    syncFromRecord,
  ]);

  const handleExportFullV5 = useCallback(async () => {
    setBusy(true);
    setPanelError([]);
    setPanelSuccess(null);
    const res = await getController().exportConsistentBackup();
    setBusy(false);

    if (!res.ok) {
      setPanelError(res.errors);
      announce(res.errors[0] ?? "Não foi possível exportar o backup.");
      return;
    }

    triggerJsonDownload(res.filename, res.json);
    const msg = `Backup completo 5.0 exportado da revisão #${res.revision} (${res.filename}).`;
    setPanelSuccess(msg);
    announce(msg);
  }, [announce, getController]);

  const handleSelectImportFile = useCallback(
    async (rawJson: string) => {
      setBusy(true);
      setPanelError([]);
      setPanelSuccess(null);
      updatePendingImportPlan(null);
      const res = await getController().planBackupImport(rawJson);
      setBusy(false);

      if (!res.ok) {
        setPanelError(res.errors);
        announce(res.errors[0] ?? "Arquivo de backup inválido.");
        return;
      }

      updatePendingImportPlan(res.plan);
      if (res.plan.status === "rejected-dangling-references") {
        announce(
          "Importação rejeitada por referências ausentes de disciplina. Nenhum dado foi alterado.",
        );
      } else {
        announce(
          "Backup validado. Revise a prévia e confirme para gravar no IndexedDB isolado.",
        );
      }
    },
    [announce, getController, updatePendingImportPlan],
  );

  const handleCancelImportPlan = useCallback(() => {
    updatePendingImportPlan(null);
    announce("Prévia de importação cancelada. Nenhum dado foi alterado.");
    scheduleFocusIntent({ kind: "import-trigger" });
  }, [announce, scheduleFocusIntent, updatePendingImportPlan]);

  const handleConfirmImportPlan = useCallback(async () => {
    const plan = pendingImportPlanRef.current;
    if (!plan || importSubmittingRef.current) {
      return;
    }
    importSubmittingRef.current = true;
    setBusy(true);
    setPanelError([]);
    setPanelSuccess(null);
    setClearBanner(null);

    try {
      const res = await getController().confirmBackupImport(plan);

      if (!res.ok) {
        setPanelError(res.errors);
        const errorMsg =
          res.errors[0] ?? "Importação não confirmada no IndexedDB.";
        setClearBanner({ tone: "warning", message: errorMsg });
        announce(errorMsg);
        if (res.reason === "stale-revision") {
          updatePendingImportPlan(null);
          await refreshFromIndexedDb();
          scheduleFocusIntent({ kind: "import-trigger" });
        }
        return;
      }

      updatePendingImportPlan(null);
      syncFromRecord(res.record, "local-commit");
      hintSubRef.current?.notifyCommitted(res.record.revision);
      const msg =
        res.record.dataOrigin === "imported-legacy"
          ? `Backup legado v1 importado no IndexedDB (revisão #${res.record.revision}); a grade atual foi preservada.`
          : `Backup completo 5.0 restaurado no IndexedDB (revisão #${res.record.revision}).`;
      setPanelSuccess(msg);
      announce(msg);
      scheduleFocusIntent({ kind: "import-trigger" });
    } finally {
      setBusy(false);
      importSubmittingRef.current = false;
    }
  }, [
    announce,
    getController,
    refreshFromIndexedDb,
    scheduleFocusIntent,
    syncFromRecord,
    updatePendingImportPlan,
  ]);

  const handleDownloadSyntheticLegacyV1 = useCallback(() => {
    const fixture = buildSyntheticLegacyV1FixtureJson();
    triggerJsonDownload(fixture.filename, fixture.json);
    const msg = `Fixture sintético legado v1 (somente QA) baixado: ${fixture.filename}.`;
    setPanelSuccess(msg);
    announce(msg);
  }, [announce]);

  const handleDownloadSyntheticFullV5 = useCallback(() => {
    const fixture = buildDefaultSyntheticFullV5FixtureJson();
    if (!fixture.ok) {
      setPanelError(fixture.errors);
      return;
    }
    triggerJsonDownload(fixture.filename, fixture.json);
    const msg = `Fixture sintético completo 5.0 (somente QA) baixado: ${fixture.filename}.`;
    setPanelSuccess(msg);
    announce(msg);
  }, [announce]);

  const handleInspectGuidedLegacy = useCallback(async () => {
    if (busy || storageFatalError !== null) {
      return;
    }
    setBusy(true);
    setTransferError([]);
    setTransferSuccess(null);
    try {
      const res = await getController().inspectGuidedLegacyTransfer(
        getLegacyReader(),
      );
      if (res.status === "already-transferred") {
        updateGuidedInspection(null);
        setTransferReceipt(res.receipt);
        setDivergenceReport(res.divergence);
        announce(res.divergence.message);
        return;
      }
      updateGuidedInspection(res);
      if (res.status === "ready") {
        announce(
          `Dados legados prontos para revisão: ${res.plan.sourceSummary.subjectsCount} disciplina(s), ${res.plan.sourceSummary.assignmentsCount} atividade(s), ${res.plan.sourceSummary.assessmentsCount} avaliação(ões) e ${res.plan.sourceSummary.studySessionsCount} sessão(ões). Nenhuma gravação realizada ainda.`,
        );
      } else if (res.status === "destination-occupied") {
        announce(res.message);
      } else if (res.status === "no-source" || res.status === "empty-source") {
        announce(res.message);
      } else {
        announce(
          res.errors[0] ??
            "Não foi possível preparar a cópia guiada de studycore:v1.",
        );
      }
    } finally {
      setBusy(false);
    }
  }, [
    announce,
    busy,
    getController,
    getLegacyReader,
    storageFatalError,
    updateGuidedInspection,
  ]);

  const handleCancelGuidedReview = useCallback(
    (returnFocusEl?: HTMLElement | null) => {
      updateGuidedInspection(null);
      setTransferError([]);
      setTransferSuccess(null);
      announce(
        "Revisão da cópia guiada cancelada. Nenhum dado foi gravado no StudyCore 5.0 nem alterado em studycore:v1.",
      );
      scheduleFocusIntent({
        kind: "guided-discover",
        preferredTrigger: returnFocusEl ?? null,
      });
    },
    [announce, scheduleFocusIntent, updateGuidedInspection],
  );

  const handleConfirmGuidedTransfer = useCallback(async () => {
    const activeInspection = guidedInspectionRef.current;
    if (
      !activeInspection ||
      activeInspection.status !== "ready" ||
      guidedTransferSubmittingRef.current ||
      storageFatalError !== null
    ) {
      return;
    }
    guidedTransferSubmittingRef.current = true;
    setBusy(true);
    setTransferError([]);
    setTransferSuccess(null);

    try {
      const res = await getController().confirmGuidedLegacyTransfer(
        activeInspection.plan,
        getLegacyReader(),
      );

      if (!res.ok) {
        updateGuidedInspection(null);
        setTransferError(res.errors);
        const msg =
          res.errors[0] ?? "Cópia guiada não confirmada; nenhum dado foi gravado.";
        announce(msg);
        if (
          res.reason === "stale-revision" ||
          res.reason === "already-transferred" ||
          res.reason === "destination-occupied"
        ) {
          await refreshFromIndexedDb();
        }
        scheduleFocusIntent({ kind: "guided-discover" });
        return;
      }

      updateGuidedInspection(null);
      syncFromRecord(res.record, "local-commit");
      setTransferReceipt(res.receipt);
      setDivergenceReport(res.divergence);
      hintSubRef.current?.notifyCommitted(res.record.revision);

      if (res.commitBoundaryDrift) {
        setTransferSuccess(null);
        announce(res.divergence.message);
      } else {
        const msg = `Cópia única concluída na revisão #${res.record.revision}: ${res.receipt.copiedSummary.subjectsCount} disciplina(s), ${res.receipt.copiedSummary.assignmentsCount} atividade(s), ${res.receipt.copiedSummary.assessmentsCount} avaliação(ões) e ${res.receipt.copiedSummary.studySessionsCount} sessão(ões). A chave studycore:v1 permanece intacta.`;
        setTransferSuccess(msg);
        announce(msg);
      }
      scheduleFocusIntent({ kind: "guided-discover" });
    } finally {
      setBusy(false);
      guidedTransferSubmittingRef.current = false;
    }
  }, [
    announce,
    getController,
    getLegacyReader,
    refreshFromIndexedDb,
    scheduleFocusIntent,
    storageFatalError,
    syncFromRecord,
    updateGuidedInspection,
  ]);

  const handleRecheckGuidedDivergence = useCallback(async () => {
    if (busy || storageFatalError !== null) {
      return;
    }
    setBusy(true);
    setTransferError([]);
    try {
      const report = await runGuidedDivergenceCheck();
      if (report) {
        announce(report.message);
      }
    } finally {
      setBusy(false);
    }
  }, [announce, busy, runGuidedDivergenceCheck, storageFatalError]);

  const handleExportLegacyJson = useCallback(
    (
      kind: "review-copy" | "current-legacy" | "copied-baseline" | "raw-legacy",
      rawJson: string,
    ) => {
      const filename = buildLegacyExportFilename(kind, referenceToday);
      triggerJsonDownload(filename, rawJson);
      const msg = `Cópia do legado exportada em JSON: ${filename}. A chave studycore:v1 não foi alterada.`;
      setTransferSuccess(msg);
      announce(msg);
    },
    [announce, referenceToday],
  );

  const clearDialogDescription = useMemo(() => {
    if (!clearConsent) {
      return "";
    }
    const academicSummary = `${clearConsent.subjectsCount} disciplina(s), ${clearConsent.assignmentsCount} atividade(s), ${clearConsent.assessmentsCount} avaliação(ões) e ${clearConsent.studySessionsCount} sessão(ões) de estudo`;
    const scheduleSummary = `${clearConsent.scheduleItemsCount} compromisso(s) na grade de horários`;
    return `Esta ação apagará permanentemente os dados acadêmicos (${academicSummary}) e a grade de horários (${scheduleSummary}) salvos ${isProduction ? "neste navegador para o StudyCore 5.0" : "somente no IndexedDB isolado desta prévia local"} (revisão #${clearConsent.expectedRevision}). ${isProduction ? "Os registros da versão anterior não serão alterados." : "Nenhum dado do StudyCore atual será alterado."}`;
  }, [clearConsent, isProduction]);

  // 1a. Neutral origin-verification screen (identical on SSR and initial hydration)
  if (guard.status === "checking") {
    return (
      <div
        className="sc5-root flex min-h-screen items-center justify-center p-4"
        data-sc5-theme={theme}
        data-sc5-idb-guard="checking"
      >
        <main
          aria-busy="true"
          className="sc5-panel w-full max-w-lg rounded-2xl p-6"
        >
          <div className="flex items-center gap-2.5 text-[var(--sc5-text-muted)]">
            <Database className="h-5 w-5 shrink-0" aria-hidden="true" />
            <p className="text-xs font-semibold tracking-[0.08em] uppercase">
              {isProduction ? "StudyCore 5.0" : "StudyCore 5.0 · Prévia Local Isolada"}
            </p>
          </div>
          <h1 className="mt-2 text-xl font-bold tracking-tight text-[var(--sc5-text)]">
            {guard.title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--sc5-text-secondary)]">
            {guard.message}
          </p>
        </main>
      </div>
    );
  }

  // 1b. Hard fail-closed guard screen (default builds or non-loopback/wrong-port origins)
  if (!guard.allowed) {
    return (
      <div
        className="sc5-root flex min-h-screen items-center justify-center p-4"
        data-sc5-theme={theme}
        data-sc5-idb-guard="blocked"
      >
        <main className="sc5-panel w-full max-w-lg rounded-2xl p-6">
          <div className="flex items-center gap-2.5 text-[var(--sc5-conflict-heading)]">
            <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
            <p className="text-xs font-semibold tracking-[0.08em] uppercase">
              {isProduction ? "StudyCore 5.0" : "StudyCore 5.0 · Prévia Isolada Bloqueada"}
            </p>
          </div>
          <h1 className="mt-2 text-xl font-bold tracking-tight text-[var(--sc5-text)]">
            {guard.title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--sc5-text-secondary)]">
            {guard.message}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              href={resolvedLegacyHomeHref}
              data-sc5-idb-back-to-legacy="blocked"
              className="sc5-focus-ring inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-sm font-semibold text-[var(--sc5-accent-ink)]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>
                {resolvedLegacyHomeHref === "/legado"
                  ? "Abrir StudyCore legado (/legado)"
                  : "Voltar ao StudyCore atual"}
              </span>
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const showWeekGrid = isDesktop && viewMode === "week";
  const effectiveSheetOpen =
    activeSection === "plan" && !isDesktop && mobileSheetOpen;

  const inspectorProps = {
    copy,
    fixtureLoaded,
    selectedDate,
    dayTimedCount: selectedDaySchedule.timed.length,
    selectedOccurrence,
    occurrenceConflict,
    conflictCounterpart,
    proposal: activeProposal,
    lastReschedule,
    confirmButtonRef,
    undoButtonRef,
    onLoadFixture: handleRequestLoadFixture,
    onConfirmReschedule: (proposal: SlotProposal) => {
      void handleConfirmReschedule(proposal);
    },
    onUndoReschedule: () => {
      void handleUndoReschedule();
    },
  };

  const deleteSchedule =
    isProduction && selectedOccurrence &&
    isLocallyCreatedTimedScheduleItemId(selectedOccurrence.itemId) ? (
      <LocalScheduleDelete
        itemId={selectedOccurrence.itemId}
        title={selectedOccurrence.title}
        revision={currentRevision}
        theme={theme}
        busy={busy}
        onDelete={handleDeleteSchedule}
      />
    ) : null;

  return (
    <div
      ref={rootContainerRef}
      className="sc5-root min-h-screen w-full overflow-x-clip"
      data-sc5-theme={theme}
      data-sc5-idb-guard="allowed"
      data-sc5-idb-route-mode={routeMode}
      data-sc5-legacy-home-href={resolvedLegacyHomeHref}
      data-sc5-idb-active-section={activeSection}
    >
      <a
        href="#sc5-idb-main"
        className="sc5-focus-ring sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[var(--sc5-accent)] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-[var(--sc5-accent-ink)]"
      >
        {activeSection === "settings"
          ? "Pular para configurações e backups"
          : activeSection === "subjects"
            ? "Pular para disciplinas"
            : activeSection === "assignments"
              ? "Pular para atividades"
              : copy.controls.skipToSchedule}
      </a>

      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-sc5-live-seq={announcementSequence}
        className="sr-only"
      >
        {liveAnnouncement}
      </div>

      <div className="mx-auto flex min-h-screen w-full max-w-[1680px] flex-col gap-3 p-3 sm:gap-4 sm:p-4 lg:flex-row lg:gap-5 lg:p-5">
        <LocalPreviewSidebar
          copy={copy}
          isProduction={isProduction}
          theme={theme}
          busy={busy}
          activeSection={activeSection}
          currentRevision={currentRevision}
          fixtureLoaded={fixtureLoaded}
          hasPersistedData={hasPersistedData}
          hasUndoableMove={lastReschedule !== null}
          hasPendingImportPlan={pendingImportPlan !== null}
          activeSubjectsCount={activeSubjectsCount}
          pendingAssignmentsCount={pendingAssignmentsCount}
          assessmentsCount={assessmentsCount}
          studySessionsCount={studySessionsCount}
          legacyHomeHref={resolvedLegacyHomeHref}
          onSelectSection={(section) => handleSelectSection(section)}
          onFocusMain={() => scheduleMainRef.current?.focus()}
          onThemeChange={setTheme}
          onLoadFixture={handleRequestLoadFixture}
          onResetFixture={() => {
            void handleUndoReschedule();
          }}
          onClearFixture={(triggerEl) => {
            handleRequestClearDb(triggerEl);
          }}
        />

        <div className="flex min-w-0 flex-1 flex-col gap-3 sm:gap-4">
          {/* Compact mobile/tablet bar with Planejar, Disciplinas, Atividades & Configurações navigation */}
          {!isDesktop ? (
            <div className="sc5-panel flex flex-col gap-2.5 rounded-2xl px-3 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  {!isProduction ? <Link
                    href={resolvedLegacyHomeHref}
                    data-sc5-idb-back-to-legacy="compact"
                    aria-label={copy.brand.backToLegacy}
                    className="sc5-focus-ring inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)]"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </Link> : null}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[var(--sc5-text)]">
                      {isProduction ? "StudyCore 5.0" : "StudyCore · IDB Local"}
                    </p>
                    <p className="truncate text-[10px] font-semibold text-[var(--sc5-text-muted)]">
                      {isProduction ? "Organização acadêmica" : `Revisão #${currentRevision} · isolado`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {!isProduction && !fixtureLoaded ? (
                    <button
                      type="button"
                      disabled={busy || storageFatalError !== null}
                      onClick={handleRequestLoadFixture}
                      className="sc5-focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--sc5-accent)] px-3 text-xs font-semibold text-[var(--sc5-accent-ink)] disabled:opacity-50"
                    >
                      <Database className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Fictícios</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    aria-label={`${copy.controls.themeLabel}: mudar para ${
                      theme === "light"
                        ? copy.controls.themeDark
                        : copy.controls.themeLight
                    }`}
                    onClick={() =>
                      setTheme((prev) => (prev === "light" ? "dark" : "light"))
                    }
                    className="sc5-focus-ring inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)]"
                  >
                    {theme === "light" ? (
                      <Moon className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Sun className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <nav
                aria-label={isProduction ? "Seções do StudyCore" : "Seções da prévia local"}
                className="grid grid-cols-2 gap-1.5 border-t border-[var(--sc5-border)] pt-2 sm:grid-cols-3"
              >
                <button
                  type="button"
                  data-sc5-idb-compact-nav="plan"
                  aria-current={activeSection === "plan" ? "page" : undefined}
                  onClick={() => handleSelectSection("plan")}
                  className={`sc5-focus-ring inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                    activeSection === "plan"
                      ? "border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)]"
                      : "border-transparent bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:text-[var(--sc5-text)]"
                  }`}
                >
                  <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{copy.brand.navPlan}</span>
                </button>
                <button
                  type="button"
                  data-sc5-idb-compact-nav="dashboard"
                  aria-current={
                    activeSection === "dashboard" ? "page" : undefined
                  }
                  onClick={() => handleSelectSection("dashboard")}
                  className={`sc5-focus-ring inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                    activeSection === "dashboard"
                      ? "border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)]"
                      : "border-transparent bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:text-[var(--sc5-text)]"
                  }`}
                >
                  <LayoutDashboard
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">Dashboard</span>
                </button>
                <button
                  type="button"
                  data-sc5-idb-compact-nav="calendar"
                  aria-current={
                    activeSection === "calendar" ? "page" : undefined
                  }
                  onClick={() => handleSelectSection("calendar")}
                  className={`sc5-focus-ring inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                    activeSection === "calendar"
                      ? "border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)]"
                      : "border-transparent bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:text-[var(--sc5-text)]"
                  }`}
                >
                  <CalendarDays
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">Calendário</span>
                </button>
                <button
                  type="button"
                  data-sc5-idb-compact-nav="subjects"
                  aria-current={
                    activeSection === "subjects" ? "page" : undefined
                  }
                  onClick={() => handleSelectSection("subjects")}
                  className={`sc5-focus-ring inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                    activeSection === "subjects"
                      ? "border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)]"
                      : "border-transparent bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:text-[var(--sc5-text)]"
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Disciplinas</span>
                </button>
                <button
                  type="button"
                  data-sc5-idb-compact-nav="assignments"
                  aria-current={
                    activeSection === "assignments" ? "page" : undefined
                  }
                  onClick={() => handleSelectSection("assignments")}
                  className={`sc5-focus-ring inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                    activeSection === "assignments"
                      ? "border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)]"
                      : "border-transparent bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:text-[var(--sc5-text)]"
                  }`}
                >
                  <CheckSquare
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">Atividades</span>
                </button>
                <button
                  type="button"
                  data-sc5-idb-compact-nav="assessments"
                  aria-current={
                    activeSection === "assessments" ? "page" : undefined
                  }
                  onClick={() => handleSelectSection("assessments")}
                  className={`sc5-focus-ring inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                    activeSection === "assessments"
                      ? "border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)]"
                      : "border-transparent bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:text-[var(--sc5-text)]"
                  }`}
                >
                  <FileCheck2
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">Avaliações</span>
                </button>
                <button
                  type="button"
                  data-sc5-idb-compact-nav="study"
                  aria-current={activeSection === "study" ? "page" : undefined}
                  onClick={() => handleSelectSection("study")}
                  className={`sc5-focus-ring inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                    activeSection === "study"
                      ? "border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)]"
                      : "border-transparent bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:text-[var(--sc5-text)]"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Estudos</span>
                </button>
                <button
                  type="button"
                  data-sc5-idb-compact-nav="performance"
                  aria-current={
                    activeSection === "performance" ? "page" : undefined
                  }
                  onClick={() => handleSelectSection("performance")}
                  className={`sc5-focus-ring inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                    activeSection === "performance"
                      ? "border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)]"
                      : "border-transparent bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:text-[var(--sc5-text)]"
                  }`}
                >
                  <BarChart3
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">Desempenho</span>
                </button>
                <button
                  type="button"
                  data-sc5-idb-compact-nav="settings"
                  aria-current={
                    activeSection === "settings" ? "page" : undefined
                  }
                  onClick={() => handleSelectSection("settings")}
                  className={`sc5-focus-ring inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                    activeSection === "settings"
                      ? "border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)]"
                      : "border-transparent bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:text-[var(--sc5-text)]"
                  }`}
                >
                  <Settings className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Configurações</span>
                  {pendingImportPlan !== null ? (
                    <span
                      aria-label="Importação pendente de confirmação"
                      className="rounded-full bg-[var(--sc5-surface)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--sc5-text)]"
                    >
                      1
                    </span>
                  ) : null}
                </button>
              </nav>
            </div>
          ) : null}

          {/* Honest IndexedDB fatal error screen (no hidden fallback to writable store) */}
          {storageFatalError ? (
            <section
              role="alert"
              className="rounded-2xl border border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] p-5"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--sc5-conflict-heading)]">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h2>{storageFatalError.title}</h2>
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[var(--sc5-conflict-ink)]">
                {storageFatalError.errors.map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => {
                  void refreshFromIndexedDb();
                }}
                className="sc5-focus-ring mt-3 inline-flex min-h-11 items-center rounded-full border border-[var(--sc5-conflict-border)] bg-[var(--sc5-surface)] px-4 py-2 text-xs font-semibold text-[var(--sc5-text)]"
              >
                Tentar ler novamente
              </button>
            </section>
          ) : null}

          {/* Section-aware Header */}
          {activeSection === "plan" ? (
            <header className="flex flex-col gap-3 px-0.5 pt-0.5 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold tracking-[0.1em] text-[var(--sc5-text-muted)]">
                  {isProduction ? "PLANEJAR" : "PRÉVIA ISOLADA IDB"} / {showWeekGrid ? "GRADE SEMANAL" : "SEMANA EM FOCO"}
                </p>
                <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--sc5-text)] sm:text-3xl">
                  {weekHeading}
                </h1>
                <p className="mt-0.5 text-xs font-medium text-[var(--sc5-text-muted)]">
                  {yearLabel}
                  {!isProduction || isFictionalClock
                    ? semesterWeekNumber !== null
                      ? ` · Semana ${semesterWeekNumber} do semestre`
                      : " · Fora do período letivo"
                    : null}
                  {isProduction
                    ? loadingDb ? " · Carregando seus dados..." : " · Dados neste navegador"
                    : loadingDb
                      ? " · Carregando IndexedDB isolado..."
                      : ` · IndexedDB revisão #${currentRevision}`}
                </p>
                {showWeekGrid && weekExtendsOutsideGrid ? (
                  <button
                    type="button"
                    onClick={() => setViewMode("day")}
                    className="sc5-focus-ring mt-1 inline-flex min-h-11 items-center text-xs font-semibold text-[var(--sc5-text-secondary)] underline underline-offset-2"
                  >
                    Ver horários fora da grade na agenda diária
                  </button>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isProduction ? (
                  <LocalScheduleCreate
                    selectedDate={selectedDate}
                    revision={currentRevision}
                    subjects={record?.academic.subjects}
                    busy={busy || loadingDb || storageFatalError !== null}
                    theme={theme}
                    onCreate={handleCreateSchedule}
                  />
                ) : null}
                <div
                  role="group"
                  aria-label="Navegação de semana"
                  className="sc5-control-group inline-flex items-center rounded-full p-1"
                >
                  <button
                    type="button"
                    aria-label={copy.controls.prevWeek}
                    onClick={() => {
                      setSelectedDate((d) => addDaysToCivilDate(d, -7));
                      setNavDirection("backward");
                      setNavSequence((s) => s + 1);
                    }}
                    className="sc5-focus-ring inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-subtle)] lg:h-9 lg:w-9"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDate(referenceToday);
                      setSelectedOccurrenceId(null);
                      setNavDirection("none");
                      setNavSequence((s) => s + 1);
                    }}
                    className="sc5-focus-ring inline-flex min-h-11 items-center justify-center rounded-full px-3.5 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] lg:min-h-9"
                  >
                    {copy.controls.today}
                  </button>
                  <button
                    type="button"
                    aria-label={copy.controls.nextWeek}
                    onClick={() => {
                      setSelectedDate((d) => addDaysToCivilDate(d, 7));
                      setNavDirection("forward");
                      setNavSequence((s) => s + 1);
                    }}
                    className="sc5-focus-ring inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-subtle)] lg:h-9 lg:w-9"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {isDesktop ? (
                  <div
                    role="group"
                    aria-label="Modo de visualização"
                    className="sc5-control-group inline-flex items-center rounded-full p-1"
                  >
                    <button
                      type="button"
                      aria-pressed={viewMode === "day"}
                      onClick={() => setViewMode("day")}
                      className={`sc5-focus-ring inline-flex min-h-9 items-center justify-center rounded-full px-3.5 text-xs font-semibold ${
                        viewMode === "day"
                          ? "bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)]"
                          : "text-[var(--sc5-text-muted)] hover:text-[var(--sc5-text)]"
                      }`}
                    >
                      {copy.controls.viewDay}
                    </button>
                    <button
                      type="button"
                      aria-pressed={viewMode === "week"}
                      onClick={() => setViewMode("week")}
                      className={`sc5-focus-ring inline-flex min-h-9 items-center justify-center rounded-full px-3.5 text-xs font-semibold ${
                        viewMode === "week"
                          ? "bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)]"
                          : "text-[var(--sc5-text-muted)] hover:text-[var(--sc5-text)]"
                      }`}
                    >
                      {copy.controls.viewWeek}
                    </button>
                  </div>
                ) : null}
              </div>
            </header>
          ) : (
            <header className="flex flex-col gap-3 px-0.5 pt-0.5 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold tracking-[0.1em] text-[var(--sc5-text-muted)]">
                  {isProduction ? "ORGANIZAÇÃO ACADÊMICA" : activeSection === "dashboard"
                    ? "PRÉVIA ISOLADA IDB / DASHBOARD"
                    : activeSection === "calendar"
                      ? "PRÉVIA ISOLADA IDB / CALENDÁRIO MENSAL"
                      : activeSection === "subjects"
                        ? "PRÉVIA ISOLADA IDB / DISCIPLINAS"
                        : activeSection === "assignments"
                          ? "PRÉVIA ISOLADA IDB / ATIVIDADES"
                          : activeSection === "assessments"
                            ? "PRÉVIA ISOLADA IDB / AVALIAÇÕES"
                            : activeSection === "study"
                              ? "PRÉVIA ISOLADA IDB / ESTUDOS"
                              : activeSection === "performance"
                                ? "PRÉVIA ISOLADA IDB / DESEMPENHO"
                                : "PRÉVIA ISOLADA IDB / CONFIGURAÇÕES"}
                </p>
                <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--sc5-text)] sm:text-3xl">
                  {activeSection === "dashboard"
                    ? "Dashboard"
                    : activeSection === "calendar"
                      ? "Calendário mensal"
                      : activeSection === "subjects"
                        ? "Disciplinas"
                        : activeSection === "assignments"
                          ? "Atividades"
                          : activeSection === "assessments"
                            ? "Avaliações"
                            : activeSection === "study"
                              ? "Estudos"
                              : activeSection === "performance"
                                ? "Desempenho"
                                : "Configurações e backups"}
                </h1>
                <p className="mt-0.5 text-xs font-medium text-[var(--sc5-text-muted)]">
                  {isProduction
                    ? loadingDb ? "Carregando seus dados..." : "Dados neste navegador"
                    : loadingDb
                      ? "Carregando IndexedDB isolado..."
                      : `IndexedDB revisão #${currentRevision} · ${guard.originLabel}`}
                </p>
              </div>

              <button
                type="button"
                data-sc5-idb-back-to-plan
                onClick={() =>
                  handleSelectSection("plan", { focusMain: true })
                }
                className="sc5-focus-ring inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-4 py-2 text-xs font-semibold text-[var(--sc5-text)] transition-colors hover:bg-[var(--sc5-surface-subtle)]"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Voltar ao Planejar</span>
              </button>
            </header>
          )}

          {/* Persisted move confirmation & reload-safe Undo bar (shown on Planejar) */}
          {activeSection === "plan" && lastReschedule ? (
            <div
              role="region"
              aria-label="Confirmação persistida de reagendamento"
              className="flex flex-col gap-2.5 rounded-2xl border border-[var(--sc5-resolved-border)] bg-[var(--sc5-resolved-surface)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sc5-resolved-heading)]"
                  aria-hidden="true"
                />
                <p className="text-xs font-medium leading-relaxed text-[var(--sc5-resolved-ink)] sm:text-sm">
                  <strong>{lastReschedule.title}</strong> salvo em{" "}
                  <span className="font-semibold tabular-nums">
                    {formatTimeRange24h(
                      lastReschedule.newStartMinutes,
                      lastReschedule.newEndMinutes,
                    )}
                  </span>{" "}
                  (revisão #{lastReschedule.revision}).
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  void handleUndoReschedule();
                }}
                className="sc5-focus-ring inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[var(--sc5-resolved-border)] bg-[var(--sc5-surface)] px-4 py-2 text-xs font-semibold text-[var(--sc5-text)] disabled:opacity-50"
              >
                <Undo2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{copy.inspector.undoMoveAction}</span>
              </button>
            </div>
          ) : null}

          {/* Visible feedback for clear confirmation or stale-tab / rejected mutation */}
          {clearBanner ? (
            <div
              role="region"
              aria-label="Resultado da limpeza da prévia isolada"
              data-sc5-idb-clear-feedback={clearBanner.tone}
              className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs font-medium leading-relaxed sm:text-sm ${
                clearBanner.tone === "success"
                  ? "border-[var(--sc5-resolved-border)] bg-[var(--sc5-resolved-surface)] text-[var(--sc5-resolved-ink)]"
                  : "border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] text-[var(--sc5-conflict-ink)]"
              }`}
            >
              {clearBanner.tone === "success" ? (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sc5-resolved-heading)]"
                  aria-hidden="true"
                />
              ) : (
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sc5-conflict-heading)]"
                  aria-hidden="true"
                />
              )}
              <p>{clearBanner.message}</p>
            </div>
          ) : null}

          {/* Main workspace: Planejar, Disciplinas, Atividades OR Configurações (single persistent state source) */}
          {!storageFatalError ? (
            <main
              id="sc5-idb-main"
              ref={scheduleMainRef}
              tabIndex={-1}
              className="flex min-w-0 flex-1 items-start gap-4 focus:outline-none lg:gap-5"
            >
              {activeSection === "plan" ? (
                <>
                  {showWeekGrid ? (
                    <WeekClockGrid
                      copy={copy}
                      fixtureLoaded={fixtureLoaded}
                      weekDates={weekDates}
                      items={items}
                      selectedDate={selectedDate}
                      selectedOccurrenceId={selectedOccurrenceId}
                      highlightedItemId={highlightedItemId}
                      highlightSequence={highlightSequence}
                      navDirection={navDirection}
                      navSequence={navSequence}
                      onSelectDate={(date) => {
                        setSelectedDate(date);
                        setSelectedOccurrenceId(null);
                      }}
                      onSelectOccurrence={(occ, triggerEl) => {
                        setSelectedDate(occ.date);
                        setSelectedOccurrenceId(occ.occurrenceId);
                        if (!isDesktop) {
                          setSheetTriggerEl(triggerEl);
                          setMobileSheetOpen(true);
                        }
                      }}
                      onLoadFixture={handleRequestLoadFixture}
                    />
                  ) : (
                    <WeekFocusView
                      copy={copy}
                      fixtureLoaded={fixtureLoaded}
                      weekDates={weekDates}
                      items={items}
                      selectedDate={selectedDate}
                      selectedOccurrenceId={selectedOccurrenceId}
                      highlightedItemId={highlightedItemId}
                      highlightSequence={highlightSequence}
                      navDirection={navDirection}
                      navSequence={navSequence}
                      onSelectDate={(date) => {
                        setSelectedDate(date);
                        setSelectedOccurrenceId(null);
                      }}
                      onInspectOccurrence={(occ, triggerEl) => {
                        setSelectedDate(occ.date);
                        setSelectedOccurrenceId(occ.occurrenceId);
                        if (!isDesktop) {
                          setSheetTriggerEl(triggerEl);
                          setMobileSheetOpen(true);
                        }
                      }}
                      onQuickMoveProposal={(proposal) => {
                        void handleConfirmReschedule(proposal);
                      }}
                      onLoadFixture={handleRequestLoadFixture}
                    />
                  )}

                  {isDesktop ? (
                    <aside
                      aria-label="Detalhes do compromisso e resolução de conflitos"
                      className="sc5-panel w-[292px] shrink-0 rounded-2xl p-5 xl:w-[324px]"
                    >
                      <ConflictInspectorContent
                        {...inspectorProps}
                        showCloseButton={selectedOccurrenceId !== null}
                        onClose={() => setSelectedOccurrenceId(null)}
                      />
                      {deleteSchedule}
                    </aside>
                  ) : null}
                </>
              ) : activeSection === "dashboard" ? (
                <LocalDashboardView
                  copy={copy}
                  busy={busy}
                  loadingDb={loadingDb}
                  record={record}
                  today={referenceToday}
                  isFictionalClock={isFictionalClock}
                  onLoadFixture={handleRequestLoadFixture}
                  onOpenSection={(section) => handleSelectSection(section)}
                  onJumpToScheduleDate={handleJumpToScheduleDate}
                />
              ) : activeSection === "calendar" ? (
                <LocalMonthlyCalendarView
                  copy={copy}
                  busy={busy}
                  loadingDb={loadingDb}
                  record={record}
                  today={referenceToday}
                  isFictionalClock={isFictionalClock}
                  onLoadFixture={handleRequestLoadFixture}
                  onOpenSection={(section) => handleSelectSection(section)}
                  onJumpToScheduleDate={handleJumpToScheduleDate}
                  onAnnounce={announce}
                />
              ) : activeSection === "subjects" ? (
                <LocalSubjectsView
                  copy={copy}
                  theme={theme}
                  busy={busy}
                  record={record}
                  today={referenceToday}
                  onLoadFixture={handleRequestLoadFixture}
                  onCreateSubject={handleCreateSubject}
                  onUpdateSubject={handleUpdateSubject}
                  onToggleArchiveSubject={handleToggleArchiveSubject}
                  onDeleteSubject={handleDeleteSubject}
                  onRejectStaleDraft={handleRejectStaleDraft}
                />
              ) : activeSection === "assignments" ? (
                <LocalAssignmentsView
                  copy={copy}
                  theme={theme}
                  busy={busy}
                  record={record}
                  selectedDate={selectedDate}
                  today={referenceToday}
                  isFictionalClock={isFictionalClock}
                  onLoadFixture={handleRequestLoadFixture}
                  onOpenSubjects={() => handleSelectSection("subjects")}
                  onJumpToScheduleDate={handleJumpToScheduleDate}
                  onCreateAssignment={handleCreateAssignment}
                  onUpdateAssignment={handleUpdateAssignment}
                  onToggleAssignmentStatus={handleToggleAssignmentStatus}
                  onDeleteAssignment={handleDeleteAssignment}
                  onRejectStaleDraft={handleRejectStaleDraft}
                />
              ) : activeSection === "assessments" ? (
                <LocalAssessmentsView
                  copy={copy}
                  theme={theme}
                  busy={busy}
                  record={record}
                  selectedDate={selectedDate}
                  today={referenceToday}
                  isFictionalClock={isFictionalClock}
                  onLoadFixture={handleRequestLoadFixture}
                  onOpenSubjects={() => handleSelectSection("subjects")}
                  onJumpToScheduleDate={handleJumpToScheduleDate}
                  onCreateAssessment={handleCreateAssessment}
                  onUpdateAssessment={handleUpdateAssessment}
                  onDeleteAssessment={handleDeleteAssessment}
                  onRejectStaleDraft={handleRejectStaleDraft}
                />
              ) : activeSection === "study" ? (
                <LocalStudyLogView
                  copy={copy}
                  theme={theme}
                  busy={busy}
                  record={record}
                  selectedDate={selectedDate}
                  today={referenceToday}
                  isFictionalClock={isFictionalClock}
                  onLoadFixture={handleRequestLoadFixture}
                  onOpenSubjects={() => handleSelectSection("subjects")}
                  onOpenPerformance={() => handleSelectSection("performance")}
                  onNavigateWeek={handleNavigateWeek}
                  onJumpToToday={handleJumpToReferenceToday}
                  onCreateStudySession={handleCreateStudySession}
                  onUpdateStudySession={handleUpdateStudySession}
                  onDeleteStudySession={handleDeleteStudySession}
                  onRejectStaleDraft={handleRejectStaleDraft}
                />
              ) : activeSection === "performance" ? (
                <LocalPerformanceView
                  copy={copy}
                  busy={busy}
                  record={record}
                  selectedDate={selectedDate}
                  today={referenceToday}
                  isFictionalClock={isFictionalClock}
                  onLoadFixture={handleRequestLoadFixture}
                  onNavigateWeek={handleNavigateWeek}
                  onJumpToToday={handleJumpToReferenceToday}
                  onOpenAssessments={() => handleSelectSection("assessments")}
                  onOpenStudy={() => handleSelectSection("study")}
                />
              ) : (
                <LocalSettingsSection
                  isProduction={isProduction}
                  copy={copy}
                  theme={theme}
                  fixtureLoaded={fixtureLoaded}
                  hasUndoableMove={lastReschedule !== null}
                  originLabel={guard.originLabel}
                  record={record}
                  busy={busy}
                  pendingPlan={pendingImportPlan}
                  panelError={panelError}
                  panelSuccess={panelSuccess}
                  onThemeChange={setTheme}
                  onLoadFixture={handleRequestLoadFixture}
                  onResetFixture={() => {
                    void handleUndoReschedule();
                  }}
                  onRefresh={() => {
                    void refreshFromIndexedDb();
                  }}
                  onExportFullV5={() => {
                    void handleExportFullV5();
                  }}
                  onSelectImportFile={(rawJson) => {
                    void handleSelectImportFile(rawJson);
                  }}
                  onConfirmImportPlan={() => {
                    void handleConfirmImportPlan();
                  }}
                  onCancelImportPlan={handleCancelImportPlan}
                  onDownloadSyntheticLegacyV1={handleDownloadSyntheticLegacyV1}
                  onDownloadSyntheticFullV5={handleDownloadSyntheticFullV5}
                  onRequestClearDb={(triggerEl) => {
                    handleRequestClearDb(triggerEl);
                  }}
                  guidedTransfer={{
                    legacyHomeHref: resolvedLegacyHomeHref,
                    transferReceipt,
                    inspection: guidedInspection,
                    divergenceReport,
                    transferError,
                    transferSuccess,
                    onInspectLegacy: () => {
                      void handleInspectGuidedLegacy();
                    },
                    onConfirmTransfer: () => {
                      void handleConfirmGuidedTransfer();
                    },
                    onCancelReview: (returnFocusEl) => {
                      handleCancelGuidedReview(returnFocusEl);
                    },
                    onRecheckDivergence: () => {
                      void handleRecheckGuidedDivergence();
                    },
                    onExportLegacyJson: handleExportLegacyJson,
                  }}
                />
              )}
            </main>
          ) : null}
        </div>
      </div>

      {/* Compact viewport accessible inspector sheet */}
      <MobileInspectorSheet
        open={effectiveSheetOpen}
        theme={theme}
        title={
          selectedOccurrence?.title ??
          (fixtureLoaded
            ? copy.inspector.noSelectionHeading
            : copy.inspector.optInHeading)
        }
        description={copy.inspector.sheetDescription}
        getReturnFocusTarget={() => {
          if (isVisibleConnectedTarget(sheetTriggerEl)) {
            return sheetTriggerEl;
          }
          const schedule = scheduleMainRef.current;
          const conflictTrigger =
            schedule?.querySelector<HTMLButtonElement>(
              "[data-sc5-conflict-trigger]",
            ) ?? null;
          if (isVisibleConnectedTarget(conflictTrigger)) {
            return conflictTrigger;
          }
          const selectedEvent =
            schedule?.querySelector<HTMLButtonElement>(
              '[data-sc5-agenda-event][aria-pressed="true"]',
            ) ?? null;
          if (isVisibleConnectedTarget(selectedEvent)) {
            return selectedEvent;
          }
          return isVisibleConnectedTarget(schedule) ? schedule : null;
        }}
        onOpenChange={setMobileSheetOpen}
      >
        <ConflictInspectorContent
          {...inspectorProps}
          showCloseButton
          onClose={() => setMobileSheetOpen(false)}
        />
        {deleteSchedule}
      </MobileInspectorSheet>

      {/* Shared accessible confirmation dialog for every clear entry point */}
      <DailyWorkConfirmDialog
        open={clearConsent !== null}
        theme={theme}
        title={isProduction ? "Limpar todos os dados do StudyCore 5.0?" : "Limpar todos os dados desta prévia local?"}
        description={clearDialogDescription}
        cancelLabel="Cancelar"
        confirmLabel="Confirmar limpeza"
        getReturnFocusTarget={() =>
          resolveClearReturnFocusTarget(lastClearTriggerRef.current)
        }
        onOpenChange={(open) => {
          if (!open) {
            updateClearConsent(null);
            if (!clearSubmittingRef.current) {
              scheduleFocusIntent({
                kind: "clear-return",
                preferredTrigger: lastClearTriggerRef.current,
              });
            }
          }
        }}
        onConfirm={() => {
          void handleConfirmClearDb();
        }}
      />

      {/* Explicit replace prompt when fictional fixture would replace imported academic records */}
      <Dialog.Root
        open={replaceFixtureRevision !== null}
        onOpenChange={(open) => {
          if (!open) {
            updateReplaceFixtureRevision(null);
          }
        }}
      >
        <Dialog.Portal>
          <div className="sc5-root" data-sc5-theme={theme}>
            <Dialog.Overlay className="sc5-sheet-overlay fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px]" />
            <Dialog.Content className="sc5-panel fixed top-1/2 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl p-5 focus:outline-none">
              <Dialog.Title className="text-base font-semibold text-[var(--sc5-text)]">
                Substituir dados importados pela semana fictícia?
              </Dialog.Title>
              <Dialog.Description className="mt-2 text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
                O IndexedDB isolado contém registros acadêmicos importados.
                Carregar a semana fictícia substituirá ambos os conjuntos por
                dados fictícios coerentes (nenhuma mesclagem automática é feita).
              </Dialog.Description>
              <div className="mt-4 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => updateReplaceFixtureRevision(null)}
                  className="sc5-focus-ring inline-flex min-h-11 items-center rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-4 py-2 text-xs font-semibold text-[var(--sc5-text)]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    const anchoredRev = replaceFixtureRevision;
                    updateReplaceFixtureRevision(null);
                    void executeLoadFictionalFixture(anchoredRev ?? undefined);
                  }}
                  className="sc5-focus-ring inline-flex min-h-11 items-center rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-xs font-semibold text-[var(--sc5-accent-ink)]"
                >
                  Substituir por semana fictícia
                </button>
              </div>
            </Dialog.Content>
          </div>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
