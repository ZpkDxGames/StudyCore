"use client";

import { useSyncExternalStore } from "react";

const changed = "studycore:workspace-navigation";

function subscribe(refresh: () => void) {
  function restore(event: PopStateEvent) {
    refresh();
    const position = event.state?.workspacePosition;
    if (position) requestAnimationFrame(() => {
      document.getElementById(position.id)?.focus({ preventScroll: true });
      window.scrollTo(0, position.y);
    });
  }
  window.addEventListener(changed, refresh);
  window.addEventListener("popstate", restore);
  return () => {
    window.removeEventListener(changed, refresh);
    window.removeEventListener("popstate", restore);
  };
}

export function useWorkspaceParams() {
  const search = useSyncExternalStore(subscribe, () => location.search, () => "");
  return new URLSearchParams(search);
}

export function navigateWorkspace(changes: Record<string, string | null>, replace = false) {
  const url = new URL(location.href);
  const fromList = !url.searchParams.has("disciplina") && (!url.searchParams.has("dia") || url.searchParams.has("mes"));
  for (const [name, value] of Object.entries(changes)) {
    if (value === null) url.searchParams.delete(name);
    else url.searchParams.set(name, value);
  }
  if (!replace) {
    history.replaceState({ ...history.state, workspacePosition: {
      id: document.activeElement?.id, y: window.scrollY,
    } }, "");
    const previousDistance = history.state?.listDistance;
    const listDistance = fromList ? 1 : previousDistance ? previousDistance + 1 : undefined;
    history.pushState({ workspaceParent: true, origin: document.activeElement?.id, listDistance }, "", url);
  } else history.replaceState({ ...history.state, workspacePosition: undefined }, "", url);
  window.dispatchEvent(new Event(changed));
}

export function returnWorkspace(fallback: Record<string, string | null>) {
  if (history.state?.workspaceParent) history.back();
  else navigateWorkspace(fallback, true);
}

export function returnToList(fallback: Record<string, string | null>, focusId: string) {
  if (history.state?.listDistance) {
    history.go(-history.state.listDistance);
  } else {
    navigateWorkspace(fallback, true);
    requestAnimationFrame(() => document.getElementById(focusId)?.focus());
  }
}

export interface ContextFormProps {
  onQuickClose?: () => void;
  quickOrigin?: HTMLElement | null | (() => HTMLElement | null);
  initialSubjectId?: string;
  initialDate?: string;
  onSaved?: (id: string, date: string, subjectId: string) => void;
}
