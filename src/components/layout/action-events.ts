export type CreateKind = "assignment" | "study";

export function requestCreate(kind: CreateKind, origin: HTMLElement | null) {
  window.dispatchEvent(new CustomEvent("studycore:create", { detail: { kind, origin } }));
}

export function announce(message: string) {
  window.dispatchEvent(new CustomEvent("studycore:announce", { detail: message }));
}

