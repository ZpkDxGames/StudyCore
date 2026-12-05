import type { KeyValueStorageAdapter } from "./types";

export type StorageOperation = "getItem" | "setItem" | "removeItem";
export type InjectedFaultKind = "unavailable" | "quota-exceeded";

export interface StorageMutationEvent {
  readonly operation: "setItem" | "removeItem";
  readonly key: string;
  readonly succeeded: boolean;
  readonly faultInjected?: InjectedFaultKind;
}

export interface StorageFaultRule {
  readonly operation: StorageOperation;
  readonly fault: InjectedFaultKind;
  /** Optional exact storage key filter. Omit to match any key. */
  readonly key?: string;
  /**
   * 1-based matching call index to fail on. Omit to fail every matching call.
   */
  readonly onMatchCall?: number;
  /** If true, fail once when matched and then stop firing. */
  readonly once?: boolean;
}

export function createStorageError(kind: InjectedFaultKind, detail: string): Error {
  const error = new Error(detail);
  error.name =
    kind === "quota-exceeded" ? "QuotaExceededError" : "SecurityError";
  return error;
}

export function classifyStorageError(error: unknown): InjectedFaultKind {
  if (error instanceof Error) {
    if (
      error.name === "QuotaExceededError" ||
      error.name === "NS_ERROR_DOM_QUOTA_REACHED"
    ) {
      return "quota-exceeded";
    }
  }
  return "unavailable";
}

/**
 * Isolated in-memory key-value storage adapter for testing and Slice 02A verification.
 * Never touches window.localStorage.
 */
export class InMemoryStorageAdapter implements KeyValueStorageAdapter {
  private readonly store = new Map<string, string>();
  private readonly mutations: StorageMutationEvent[] = [];

  constructor(initialEntries?: Record<string, string>) {
    if (initialEntries) {
      for (const [key, value] of Object.entries(initialEntries)) {
        this.store.set(key, value);
      }
    }
  }

  getItem(key: string): string | null {
    return this.store.has(key) ? (this.store.get(key) ?? null) : null;
  }

  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
    this.mutations.push({ operation: "setItem", key, succeeded: true });
  }

  removeItem(key: string): void {
    this.store.delete(key);
    this.mutations.push({ operation: "removeItem", key, succeeded: true });
  }

  /** Seeds exact raw bytes directly into backing map without recording a client write. */
  seedRaw(key: string, rawValue: string): void {
    this.store.set(key, rawValue);
  }

  /** Reads exact raw string directly from backing map (bypasses any fault layer). */
  getRaw(key: string): string | null {
    return this.store.has(key) ? (this.store.get(key) ?? null) : null;
  }

  /** Returns a deterministic sorted copy of all stored key/value strings. */
  snapshot(): Record<string, string> {
    const entries = Array.from(this.store.entries()).sort(([a], [b]) =>
      a.localeCompare(b),
    );
    const copy: Record<string, string> = {};
    for (const [key, value] of entries) {
      copy[key] = value;
    }
    return copy;
  }

  getWriteCount(): number {
    return this.mutations.length;
  }

  getMutationLog(): readonly StorageMutationEvent[] {
    return this.mutations.slice();
  }

  clearMutationLog(): void {
    this.mutations.length = 0;
  }
}

/**
 * Fault-injectable wrapper over InMemoryStorageAdapter for deterministic
 * unavailable, quota-exceeded, and partial-write recovery tests.
 */
export class FaultInjectableStorageAdapter implements KeyValueStorageAdapter {
  private readonly backing: InMemoryStorageAdapter;
  private rules: Array<{
    readonly rule: StorageFaultRule;
    matchCount: number;
    fired: boolean;
  }> = [];
  private readonly faultLog: StorageMutationEvent[] = [];

  constructor(backing: InMemoryStorageAdapter = new InMemoryStorageAdapter()) {
    this.backing = backing;
  }

  getBacking(): InMemoryStorageAdapter {
    return this.backing;
  }

  addFault(rule: StorageFaultRule): void {
    this.rules.push({ rule, matchCount: 0, fired: false });
  }

  clearFaults(): void {
    this.rules = [];
  }

  snapshot(): Record<string, string> {
    return this.backing.snapshot();
  }

  getRaw(key: string): string | null {
    return this.backing.getRaw(key);
  }

  seedRaw(key: string, rawValue: string): void {
    this.backing.seedRaw(key, rawValue);
  }

  getFaultLog(): readonly StorageMutationEvent[] {
    return this.faultLog.slice();
  }

  private checkFault(operation: StorageOperation, key: string): void {
    for (const entry of this.rules) {
      if (entry.fired && entry.rule.once) {
        continue;
      }
      if (entry.rule.operation !== operation) {
        continue;
      }
      if (entry.rule.key !== undefined && entry.rule.key !== key) {
        continue;
      }
      entry.matchCount += 1;
      if (
        entry.rule.onMatchCall !== undefined &&
        entry.matchCount !== entry.rule.onMatchCall
      ) {
        continue;
      }
      entry.fired = true;
      if (operation === "setItem" || operation === "removeItem") {
        this.faultLog.push({
          operation,
          key,
          succeeded: false,
          faultInjected: entry.rule.fault,
        });
      }
      throw createStorageError(
        entry.rule.fault,
        `Injected ${entry.rule.fault} fault on ${operation}(${key})`,
      );
    }
  }

  getItem(key: string): string | null {
    this.checkFault("getItem", key);
    return this.backing.getItem(key);
  }

  setItem(key: string, value: string): void {
    this.checkFault("setItem", key);
    this.backing.setItem(key, value);
  }

  removeItem(key: string): void {
    this.checkFault("removeItem", key);
    this.backing.removeItem(key);
  }
}
