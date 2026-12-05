"use client";

import * as Dialog from "@radix-ui/react-dialog";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Moon,
  ShieldAlert,
  Sun,
  Undo2,
} from "lucide-react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ConflictInspectorContent } from "../components/ConflictInspectorContent";
import { MobileInspectorSheet } from "../components/MobileInspectorSheet";
import { SchedulerSidebar } from "../components/SchedulerSidebar";
import { WeekClockGrid } from "../components/WeekClockGrid";
import { WeekFocusView } from "../components/WeekFocusView";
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
  CivilDate,
  NavigationDirection,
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
  type IdbPreviewController,
} from "./controller";
import {
  evaluateRuntimeIdbPreviewGuard,
  type PreviewGuardResult,
} from "./guard";
import {
  createRevisionHintSubscription,
  type RevisionHintSubscription,
} from "./hints";
import { IsolatedBackupPanel } from "./IsolatedBackupPanel";
import type { IdbImportPlan, IdbWorkspaceSnapshotRecord } from "./types";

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
  if (!element || !element.isConnected || element.hasAttribute("hidden")) {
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

export interface IdbSchedulerPreviewAppProps {
  /** Optional overrides for isolated Vitest/jsdom verification. */
  readonly guardOverride?: PreviewGuardResult;
  readonly controllerOverride?: IdbPreviewController;
  readonly defaultTheme?: SchedulerTheme;
}

export function IdbSchedulerPreviewApp({
  guardOverride,
  controllerOverride,
  defaultTheme = "light",
}: IdbSchedulerPreviewAppProps) {
  const copy = PT_BR_COPY;
  const isDesktop = useSyncExternalStore(
    subscribeDesktopMedia,
    getDesktopSnapshot,
    getServerDesktopSnapshot,
  );

  const [guard] = useState<PreviewGuardResult>(() =>
    guardOverride ?? evaluateRuntimeIdbPreviewGuard(),
  );

  const controllerRef = useRef<IdbPreviewController | null>(
    controllerOverride ?? null,
  );
  const getController = useCallback((): IdbPreviewController => {
    if (!controllerRef.current) {
      controllerRef.current = createBrowserIdbPreviewController();
    }
    return controllerRef.current;
  }, []);

  const hintSubRef = useRef<RevisionHintSubscription | null>(null);
  const scheduleMainRef = useRef<HTMLElement | null>(null);
  const confirmButtonRef = useRef<HTMLButtonElement | null>(null);
  const undoButtonRef = useRef<HTMLButtonElement | null>(null);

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
  const [loadingDb, setLoadingDb] = useState<boolean>(guard.allowed);
  const [busy, setBusy] = useState(false);
  const [record, setRecord] = useState<IdbWorkspaceSnapshotRecord | null>(null);
  const [storageFatalError, setStorageFatalError] = useState<{
    readonly title: string;
    readonly errors: readonly string[];
  } | null>(null);
  const [pendingImportPlan, setPendingImportPlan] =
    useState<IdbImportPlan | null>(null);
  const [replaceFixtureDialogOpen, setReplaceFixtureDialogOpen] =
    useState(false);
  const [panelError, setPanelError] = useState<readonly string[]>([]);
  const [panelSuccess, setPanelSuccess] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const [announcementSequence, setAnnouncementSequence] = useState(0);

  const announce = useCallback((message: string) => {
    setLiveAnnouncement(message);
    setAnnouncementSequence((seq) => seq + 1);
  }, []);

  const syncFromRecord = useCallback(
    (next: IdbWorkspaceSnapshotRecord | null) => {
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
    [],
  );

  const refreshFromIndexedDb = useCallback(async () => {
    if (!guard.allowed) {
      return;
    }
    const readRes = await getController().readCommittedSnapshot();
    setLoadingDb(false);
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
  }, [getController, guard.allowed, syncFromRecord]);

  useEffect(() => {
    if (!guard.allowed) {
      return;
    }
    let active = true;
    void (async () => {
      const readRes = await getController().readCommittedSnapshot();
      if (!active) return;
      setLoadingDb(false);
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
  }, [getController, guard.allowed, refreshFromIndexedDb, syncFromRecord]);

  const items = useMemo(
    () => (record ? record.schedule.items : []),
    [record],
  );
  const fixtureLoaded = record !== null && items.length > 0;
  const currentRevision = record ? record.revision : 0;

  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);
  const weekMonday = weekDates[0] ?? getMondayOfWeek(selectedDate);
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

  const executeLoadFictionalFixture = useCallback(async () => {
    setBusy(true);
    setPanelError([]);
    setPanelSuccess(null);
    const res = await getController().loadFictionalFixture(currentRevision);
    setBusy(false);

    if (!res.ok) {
      setPanelError(res.errors);
      announce(res.errors[0] ?? "Não foi possível carregar a semana fictícia.");
      if (res.reason === "stale-revision") {
        await refreshFromIndexedDb();
      }
      return;
    }

    syncFromRecord(res.record);
    setSelectedDate(FIXTURE_TODAY);
    setSelectedOccurrenceId(
      makeOccurrenceId(WEDNESDAY_LAB_ITEM_ID, FIXTURE_TODAY),
    );
    setPendingImportPlan(null);
    hintSubRef.current?.notifyCommitted(res.record.revision);
    const msg = `Semana fictícia gravada no IndexedDB isolado (revisão #${res.record.revision}).`;
    setPanelSuccess(msg);
    announce(msg);
  }, [announce, currentRevision, getController, refreshFromIndexedDb, syncFromRecord]);

  const handleRequestLoadFixture = useCallback(() => {
    const hasImportedAcademic =
      record !== null &&
      (record.dataOrigin === "imported-legacy" ||
        record.dataOrigin === "imported-full-v5") &&
      record.academic.subjects.length > 0;
    if (hasImportedAcademic) {
      setReplaceFixtureDialogOpen(true);
      return;
    }
    void executeLoadFictionalFixture();
  }, [executeLoadFictionalFixture, record]);

  const handleClearDb = useCallback(async () => {
    setBusy(true);
    setPanelError([]);
    setPanelSuccess(null);
    const res = await getController().clearWorkspace(currentRevision);
    setBusy(false);

    if (!res.ok) {
      setPanelError(res.errors);
      if (res.reason === "stale-revision") {
        await refreshFromIndexedDb();
      }
      return;
    }

    setMobileSheetOpen(false);
    setPendingImportPlan(null);
    syncFromRecord(res.record);
    hintSubRef.current?.notifyCommitted(res.record.revision);
    const msg = `Banco isolado limpo (revisão #${res.record.revision}).`;
    setPanelSuccess(msg);
    announce(msg);
  }, [announce, currentRevision, getController, refreshFromIndexedDb, syncFromRecord]);

  const handleConfirmReschedule = useCallback(
    async (proposal: SlotProposal) => {
      setBusy(true);
      setPanelError([]);
      setPanelSuccess(null);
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

      syncFromRecord(res.record);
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
    setBusy(true);
    setPanelError([]);
    setPanelSuccess(null);
    const res = await getController().commitUndoLastMove(currentRevision);
    setBusy(false);

    if (!res.ok) {
      setPanelError(res.errors);
      announce(res.errors[0] ?? "Desfazer bloqueado pelo IndexedDB.");
      if (res.reason === "stale-revision") {
        await refreshFromIndexedDb();
      }
      return;
    }

    const previousItemId = lastReschedule?.itemId ?? null;
    syncFromRecord(res.record);
    if (previousItemId) {
      setHighlightedItemId(previousItemId);
      setHighlightSequence((seq) => seq + 1);
    }
    hintSubRef.current?.notifyCommitted(res.record.revision);
    const msg = `Movimentação desfeita e confirmada no IndexedDB (revisão #${res.record.revision}). Conflito de 14:00–15:00 restaurado.`;
    setPanelSuccess(msg);
    announce(msg);

    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        if (confirmButtonRef.current?.isConnected) {
          confirmButtonRef.current.focus();
        }
      });
    }
  }, [
    announce,
    currentRevision,
    getController,
    lastReschedule,
    refreshFromIndexedDb,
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
      setPendingImportPlan(null);
      const res = await getController().planBackupImport(rawJson);
      setBusy(false);

      if (!res.ok) {
        setPanelError(res.errors);
        announce(res.errors[0] ?? "Arquivo de backup inválido.");
        return;
      }

      setPendingImportPlan(res.plan);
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
    [announce, getController],
  );

  const handleConfirmImportPlan = useCallback(async () => {
    if (!pendingImportPlan) {
      return;
    }
    setBusy(true);
    setPanelError([]);
    setPanelSuccess(null);
    const res = await getController().confirmBackupImport(pendingImportPlan);
    setBusy(false);

    if (!res.ok) {
      setPanelError(res.errors);
      announce(res.errors[0] ?? "Importação não confirmada no IndexedDB.");
      if (res.reason === "stale-revision") {
        setPendingImportPlan(null);
        await refreshFromIndexedDb();
      }
      return;
    }

    setPendingImportPlan(null);
    syncFromRecord(res.record);
    hintSubRef.current?.notifyCommitted(res.record.revision);
    const msg =
      res.record.dataOrigin === "imported-legacy"
        ? `Backup legado v1 importado no IndexedDB (revisão #${res.record.revision}); a grade atual foi preservada.`
        : `Backup completo 5.0 restaurado no IndexedDB (revisão #${res.record.revision}).`;
    setPanelSuccess(msg);
    announce(msg);
  }, [
    announce,
    getController,
    pendingImportPlan,
    refreshFromIndexedDb,
    syncFromRecord,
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

  // 1. Hard fail-closed guard screen (default builds or non-loopback origins)
  if (!guard.allowed) {
    return (
      <div
        className="sc5-root flex min-h-screen items-center justify-center p-4"
        data-sc5-theme={theme}
      >
        <main className="sc5-panel w-full max-w-lg rounded-2xl p-6">
          <div className="flex items-center gap-2.5 text-[var(--sc5-conflict-heading)]">
            <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
            <p className="text-xs font-semibold tracking-[0.08em] uppercase">
              StudyCore 5.0 · Prévia Isolada Bloqueada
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
              href="/"
              className="sc5-focus-ring inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-sm font-semibold text-[var(--sc5-accent-ink)]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Voltar ao StudyCore atual</span>
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const showWeekGrid = isDesktop && viewMode === "week";
  const effectiveSheetOpen = !isDesktop && mobileSheetOpen;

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

  return (
    <div
      className="sc5-root min-h-screen w-full overflow-x-clip"
      data-sc5-theme={theme}
    >
      <a
        href="#sc5-idb-main"
        className="sc5-focus-ring sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[var(--sc5-accent)] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-[var(--sc5-accent-ink)]"
      >
        {copy.controls.skipToSchedule}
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
        <SchedulerSidebar
          copy={{
            ...copy,
            brand: {
              ...copy.brand,
              subtitle: "PRÉVIA IDB · LOCAL",
            },
            storage: {
              ...copy.storage,
              title: "IndexedDB isolado",
              subtitle: `Revisão #${currentRevision} · sem studycore:v1`,
            },
          }}
          theme={theme}
          fixtureLoaded={fixtureLoaded}
          hasUndoableMove={lastReschedule !== null}
          onThemeChange={setTheme}
          onLoadFixture={handleRequestLoadFixture}
          onResetFixture={handleRequestLoadFixture}
          onClearFixture={() => {
            void handleClearDb();
          }}
          onFocusSchedule={() => scheduleMainRef.current?.focus()}
        />

        <div className="flex min-w-0 flex-1 flex-col gap-3 sm:gap-4">
          {/* Compact mobile/tablet bar */}
          {!isDesktop ? (
            <div className="sc5-panel flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <Link
                  href="/"
                  aria-label={copy.brand.backToLegacy}
                  className="sc5-focus-ring inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)]"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </Link>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--sc5-text)]">
                    StudyCore · IDB Local
                  </p>
                  <p className="truncate text-[10px] font-semibold text-[var(--sc5-text-muted)]">
                    Revisão #{currentRevision} · isolado
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {!fixtureLoaded ? (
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

          {/* Header */}
          <header className="flex flex-col gap-3 px-0.5 pt-0.5 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold tracking-[0.1em] text-[var(--sc5-text-muted)]">
                {showWeekGrid
                  ? "PRÉVIA ISOLADA IDB / GRADE SEMANAL"
                  : "PRÉVIA ISOLADA IDB / SEMANA EM FOCO"}
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--sc5-text)] sm:text-3xl">
                {weekHeading}
              </h1>
              <p className="mt-0.5 text-xs font-medium text-[var(--sc5-text-muted)]">
                {yearLabel}
                {semesterWeekNumber !== null
                  ? ` · Semana ${semesterWeekNumber} do semestre`
                  : " · Fora do período letivo"}
                {loadingDb
                  ? " · Carregando IndexedDB isolado..."
                  : ` · IndexedDB revisão #${currentRevision}`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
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
                    setSelectedDate(FIXTURE_TODAY);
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

          {/* Persisted move confirmation & reload-safe Undo bar */}
          {lastReschedule ? (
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

          {/* Approved scheduler workspace */}
          {!storageFatalError ? (
            <main
              id="sc5-idb-main"
              ref={scheduleMainRef}
              tabIndex={-1}
              className="flex min-w-0 flex-1 items-start gap-4 focus:outline-none lg:gap-5"
            >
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
                </aside>
              ) : null}
            </main>
          ) : null}

          {/* Isolated Backup & QA Fixtures Panel */}
          {!storageFatalError ? (
            <IsolatedBackupPanel
              originLabel={guard.originLabel}
              record={record}
              busy={busy}
              pendingPlan={pendingImportPlan}
              panelError={panelError}
              panelSuccess={panelSuccess}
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
              onCancelImportPlan={() => setPendingImportPlan(null)}
              onDownloadSyntheticLegacyV1={handleDownloadSyntheticLegacyV1}
              onDownloadSyntheticFullV5={handleDownloadSyntheticFullV5}
              onRequestClearDb={() => {
                void handleClearDb();
              }}
            />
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
      </MobileInspectorSheet>

      {/* Explicit replace prompt when fictional fixture would replace imported academic records */}
      <Dialog.Root
        open={replaceFixtureDialogOpen}
        onOpenChange={setReplaceFixtureDialogOpen}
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
                  onClick={() => setReplaceFixtureDialogOpen(false)}
                  className="sc5-focus-ring inline-flex min-h-11 items-center rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-4 py-2 text-xs font-semibold text-[var(--sc5-text)]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setReplaceFixtureDialogOpen(false);
                    void executeLoadFictionalFixture();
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
