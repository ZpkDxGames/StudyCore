import {
  IDB_PREVIEW_DB_NAME,
  IDB_PREVIEW_DB_VERSION,
  IDB_PREVIEW_SNAPSHOT_KEY,
  IDB_PREVIEW_STORE_NAME,
  IDB_PREVIEW_TRANSFER_RECEIPT_KEY,
  type GuidedTransferReceipt,
  type IdbCommitResult,
  type IdbCommitWithReceiptResult,
  type IdbReadResult,
  type IdbReadWithReceiptResult,
  type IdbTransactionMutationDecision,
  type IdbTransactionWithReceiptDecision,
  type IdbWorkspaceDriver,
  type IdbWorkspaceSnapshotRecord,
} from "./types";

function classifyIdbDomError(error: unknown): {
  readonly reason: "quota-exceeded" | "unsupported-version" | "unavailable" | "aborted";
  readonly message: string;
} {
  const name =
    error instanceof Error || (typeof error === "object" && error !== null && "name" in error)
      ? String((error as { name?: unknown }).name)
      : "";

  if (
    name === "QuotaExceededError" ||
    name === "NS_ERROR_DOM_QUOTA_REACHED"
  ) {
    return {
      reason: "quota-exceeded",
      message:
        "Espaço do IndexedDB esgotado. Nenhuma alteração foi gravada e os dados anteriores foram preservados.",
    };
  }
  if (name === "VersionError") {
    return {
      reason: "unsupported-version",
      message:
        "A versão do banco IndexedDB local é superior à suportada por esta prévia. Nenhum dado foi sobrescrito.",
    };
  }
  if (name === "AbortError") {
    return {
      reason: "aborted",
      message:
        "A transação do IndexedDB foi abortada antes do commit; ambos os fluxos e a revisão foram preservados.",
    };
  }
  return {
    reason: "unavailable",
    message:
      "IndexedDB indisponível neste navegador ou bloqueado por política local. Sem fallback oculto para outro armazenamento.",
  };
}

function openBrowserIndexedDb(
  dbName: string,
  version: number,
): Promise<
  | { readonly ok: true; readonly db: IDBDatabase }
  | {
      readonly ok: false;
      readonly reason: "unavailable" | "unsupported-version" | "aborted";
      readonly message: string;
    }
> {
  if (typeof window === "undefined" || typeof window.indexedDB === "undefined") {
    return Promise.resolve({
      ok: false,
      reason: "unavailable",
      message:
        "IndexedDB não está disponível neste navegador. A prévia isolada não recorre a outro armazenamento.",
    });
  }

  return new Promise((resolve) => {
    let request: IDBOpenDBRequest;
    try {
      request = window.indexedDB.open(dbName, version);
    } catch (error) {
      const classified = classifyIdbDomError(error);
      resolve({
        ok: false,
        reason:
          classified.reason === "quota-exceeded"
            ? "unavailable"
            : classified.reason,
        message: classified.message,
      });
      return;
    }

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_PREVIEW_STORE_NAME)) {
        db.createObjectStore(IDB_PREVIEW_STORE_NAME);
      }
    };

    request.onblocked = () => {
      resolve({
        ok: false,
        reason: "unavailable",
        message:
          "A abertura do banco IndexedDB isolado foi bloqueada por outra aba com conexão aberta.",
      });
    };

    request.onerror = () => {
      const classified = classifyIdbDomError(request.error);
      resolve({
        ok: false,
        reason:
          classified.reason === "quota-exceeded"
            ? "unavailable"
            : classified.reason,
        message: classified.message,
      });
    };

    request.onsuccess = () => {
      const db = request.result;
      if (db.version !== version) {
        db.close();
        resolve({
          ok: false,
          reason: "unsupported-version",
          message: `Versão inesperada do IndexedDB (${db.version}). Esperada versão ${version}.`,
        });
        return;
      }
      resolve({ ok: true, db });
    };
  });
}

/**
 * Real browser IndexedDB driver using a single database, single object store,
 * and single readwrite transaction for every commit. Resolves ok:true ONLY
 * inside transaction.oncomplete.
 */
export class BrowserIndexedDbDriver implements IdbWorkspaceDriver {
  readonly kind = "browser-indexeddb" as const;
  private readonly dbName: string;
  private readonly dbVersion: number;

  constructor(
    dbName: string = IDB_PREVIEW_DB_NAME,
    dbVersion: number = IDB_PREVIEW_DB_VERSION,
  ) {
    this.dbName = dbName;
    this.dbVersion = dbVersion;
  }

  async readSnapshot(): Promise<IdbReadResult> {
    const opened = await openBrowserIndexedDb(this.dbName, this.dbVersion);
    if (!opened.ok) {
      return {
        ok: false,
        reason: opened.reason,
        errors: [opened.message],
      };
    }

    const db = opened.db;
    return new Promise<IdbReadResult>((resolve) => {
      let settled = false;
      const finish = (result: IdbReadResult) => {
        if (!settled) {
          settled = true;
          db.close();
          resolve(result);
        }
      };

      let tx: IDBTransaction;
      try {
        tx = db.transaction([IDB_PREVIEW_STORE_NAME], "readonly");
      } catch (error) {
        const classified = classifyIdbDomError(error);
        finish({
          ok: false,
          reason:
            classified.reason === "quota-exceeded"
              ? "unavailable"
              : classified.reason,
          errors: [classified.message],
        });
        return;
      }

      const store = tx.objectStore(IDB_PREVIEW_STORE_NAME);
      const getReq = store.get(IDB_PREVIEW_SNAPSHOT_KEY);
      let loadedValue: unknown = undefined;

      getReq.onsuccess = () => {
        loadedValue = getReq.result;
      };

      getReq.onerror = () => {
        const classified = classifyIdbDomError(getReq.error);
        finish({
          ok: false,
          reason:
            classified.reason === "quota-exceeded"
              ? "unavailable"
              : classified.reason,
          errors: [classified.message],
        });
      };

      tx.oncomplete = () => {
        finish({
          ok: true,
          record:
            loadedValue === undefined
              ? null
              : (loadedValue as IdbWorkspaceSnapshotRecord),
        });
      };

      tx.onabort = () => {
        const classified = classifyIdbDomError(tx.error);
        finish({
          ok: false,
          reason:
            classified.reason === "quota-exceeded"
              ? "aborted"
              : classified.reason,
          errors: [classified.message],
        });
      };

      tx.onerror = () => {
        const classified = classifyIdbDomError(tx.error);
        finish({
          ok: false,
          reason:
            classified.reason === "quota-exceeded"
              ? "unavailable"
              : classified.reason,
          errors: [classified.message],
        });
      };
    });
  }

  async runReadWriteTransaction(
    transform: (current: unknown) => IdbTransactionMutationDecision,
  ): Promise<IdbCommitResult> {
    const opened = await openBrowserIndexedDb(this.dbName, this.dbVersion);
    if (!opened.ok) {
      return {
        ok: false,
        reason: opened.reason,
        errors: [opened.message],
      };
    }

    const db = opened.db;
    return new Promise<IdbCommitResult>((resolve) => {
      let settled = false;
      const finish = (result: IdbCommitResult) => {
        if (!settled) {
          settled = true;
          db.close();
          resolve(result);
        }
      };

      let tx: IDBTransaction;
      try {
        tx = db.transaction([IDB_PREVIEW_STORE_NAME], "readwrite");
      } catch (error) {
        const classified = classifyIdbDomError(error);
        finish({
          ok: false,
          reason: classified.reason,
          errors: [classified.message],
        });
        return;
      }

      const store = tx.objectStore(IDB_PREVIEW_STORE_NAME);
      const getReq = store.get(IDB_PREVIEW_SNAPSHOT_KEY);

      let pendingCommitRecord: IdbWorkspaceSnapshotRecord | null = null;
      let explicitAbortResult: Extract<IdbCommitResult, { ok: false }> | null =
        null;

      getReq.onsuccess = () => {
        const current = getReq.result === undefined ? null : getReq.result;
        const decision = transform(current);

        if (decision.action === "abort") {
          explicitAbortResult = {
            ok: false,
            reason: decision.reason,
            ...(decision.actualRevision !== undefined
              ? { actualRevision: decision.actualRevision }
              : {}),
            ...(decision.referenceIssues !== undefined
              ? { referenceIssues: decision.referenceIssues }
              : {}),
            errors: decision.errors,
          };
          try {
            tx.abort();
          } catch {
            finish(explicitAbortResult);
          }
          return;
        }

        pendingCommitRecord = decision.nextRecord;
        try {
          store.put(decision.nextRecord, IDB_PREVIEW_SNAPSHOT_KEY);
        } catch (error) {
          const classified = classifyIdbDomError(error);
          explicitAbortResult = {
            ok: false,
            reason: classified.reason,
            errors: [classified.message],
          };
          try {
            tx.abort();
          } catch {
            finish(explicitAbortResult);
          }
        }
      };

      getReq.onerror = () => {
        const classified = classifyIdbDomError(getReq.error);
        finish({
          ok: false,
          reason: classified.reason,
          errors: [classified.message],
        });
      };

      // Return saved/restored ONLY when the IndexedDB transaction actually commits.
      tx.oncomplete = () => {
        if (pendingCommitRecord) {
          finish({ ok: true, record: pendingCommitRecord });
        } else {
          finish({
            ok: false,
            reason: "aborted",
            errors: ["Transação concluída sem registro pendente."],
          });
        }
      };

      tx.onabort = () => {
        if (explicitAbortResult) {
          finish(explicitAbortResult);
          return;
        }
        const classified = classifyIdbDomError(tx.error);
        finish({
          ok: false,
          reason: classified.reason,
          errors: [classified.message],
        });
      };

      tx.onerror = () => {
        if (explicitAbortResult) {
          finish(explicitAbortResult);
          return;
        }
        const classified = classifyIdbDomError(tx.error);
        finish({
          ok: false,
          reason: classified.reason,
          errors: [classified.message],
        });
      };
    });
  }

  async readWorkspaceWithReceipt(): Promise<IdbReadWithReceiptResult> {
    const opened = await openBrowserIndexedDb(this.dbName, this.dbVersion);
    if (!opened.ok) {
      return {
        ok: false,
        reason: opened.reason,
        errors: [opened.message],
      };
    }

    const db = opened.db;
    return new Promise<IdbReadWithReceiptResult>((resolve) => {
      let settled = false;
      const finish = (result: IdbReadWithReceiptResult) => {
        if (!settled) {
          settled = true;
          db.close();
          resolve(result);
        }
      };

      let tx: IDBTransaction;
      try {
        tx = db.transaction([IDB_PREVIEW_STORE_NAME], "readonly");
      } catch (error) {
        const classified = classifyIdbDomError(error);
        finish({
          ok: false,
          reason:
            classified.reason === "quota-exceeded"
              ? "unavailable"
              : classified.reason,
          errors: [classified.message],
        });
        return;
      }

      const store = tx.objectStore(IDB_PREVIEW_STORE_NAME);
      const getSnapReq = store.get(IDB_PREVIEW_SNAPSHOT_KEY);
      const getReceiptReq = store.get(IDB_PREVIEW_TRANSFER_RECEIPT_KEY);
      let loadedSnap: unknown = undefined;
      let loadedReceipt: unknown = undefined;

      getSnapReq.onsuccess = () => {
        loadedSnap = getSnapReq.result;
      };
      getReceiptReq.onsuccess = () => {
        loadedReceipt = getReceiptReq.result;
      };

      const handleReqError = (reqError: DOMException | null) => {
        const classified = classifyIdbDomError(reqError);
        finish({
          ok: false,
          reason:
            classified.reason === "quota-exceeded"
              ? "unavailable"
              : classified.reason,
          errors: [classified.message],
        });
      };

      getSnapReq.onerror = () => handleReqError(getSnapReq.error);
      getReceiptReq.onerror = () => handleReqError(getReceiptReq.error);

      tx.oncomplete = () => {
        finish({
          ok: true,
          record:
            loadedSnap === undefined
              ? null
              : (loadedSnap as IdbWorkspaceSnapshotRecord),
          receipt:
            loadedReceipt === undefined
              ? null
              : (loadedReceipt as GuidedTransferReceipt),
        });
      };

      tx.onabort = () => {
        const classified = classifyIdbDomError(tx.error);
        finish({
          ok: false,
          reason:
            classified.reason === "quota-exceeded"
              ? "aborted"
              : classified.reason,
          errors: [classified.message],
        });
      };

      tx.onerror = () => {
        const classified = classifyIdbDomError(tx.error);
        finish({
          ok: false,
          reason:
            classified.reason === "quota-exceeded"
              ? "unavailable"
              : classified.reason,
          errors: [classified.message],
        });
      };
    });
  }

  async runReadWriteTransactionWithReceipt(
    transform: (
      currentSnapshot: unknown,
      currentReceipt: unknown,
    ) => IdbTransactionWithReceiptDecision,
  ): Promise<IdbCommitWithReceiptResult> {
    const opened = await openBrowserIndexedDb(this.dbName, this.dbVersion);
    if (!opened.ok) {
      return {
        ok: false,
        reason: opened.reason,
        errors: [opened.message],
      };
    }

    const db = opened.db;
    return new Promise<IdbCommitWithReceiptResult>((resolve) => {
      let settled = false;
      const finish = (result: IdbCommitWithReceiptResult) => {
        if (!settled) {
          settled = true;
          db.close();
          resolve(result);
        }
      };

      let tx: IDBTransaction;
      try {
        tx = db.transaction([IDB_PREVIEW_STORE_NAME], "readwrite");
      } catch (error) {
        const classified = classifyIdbDomError(error);
        finish({
          ok: false,
          reason: classified.reason,
          errors: [classified.message],
        });
        return;
      }

      const store = tx.objectStore(IDB_PREVIEW_STORE_NAME);
      const getSnapReq = store.get(IDB_PREVIEW_SNAPSHOT_KEY);

      let pendingCommitRecord: IdbWorkspaceSnapshotRecord | null = null;
      let pendingCommitReceipt: GuidedTransferReceipt | null = null;
      let explicitAbortResult: Extract<
        IdbCommitWithReceiptResult,
        { ok: false }
      > | null = null;

      getSnapReq.onsuccess = () => {
        const currentSnap =
          getSnapReq.result === undefined ? null : getSnapReq.result;
        const getReceiptReq = store.get(IDB_PREVIEW_TRANSFER_RECEIPT_KEY);

        getReceiptReq.onsuccess = () => {
          const currentReceipt =
            getReceiptReq.result === undefined ? null : getReceiptReq.result;
          const decision = transform(currentSnap, currentReceipt);

          if (decision.action === "abort") {
            explicitAbortResult = {
              ok: false,
              reason: decision.reason,
              ...(decision.actualRevision !== undefined
                ? { actualRevision: decision.actualRevision }
                : {}),
              ...(decision.referenceIssues !== undefined
                ? { referenceIssues: decision.referenceIssues }
                : {}),
              errors: decision.errors,
            };
            try {
              tx.abort();
            } catch {
              finish(explicitAbortResult);
            }
            return;
          }

          pendingCommitRecord = decision.nextRecord;
          if (decision.receiptAction === "put" && decision.nextReceipt) {
            pendingCommitReceipt = decision.nextReceipt;
          } else if (decision.receiptAction === "delete") {
            pendingCommitReceipt = null;
          } else {
            pendingCommitReceipt =
              currentReceipt === null
                ? null
                : (currentReceipt as GuidedTransferReceipt);
          }

          try {
            store.put(decision.nextRecord, IDB_PREVIEW_SNAPSHOT_KEY);
            if (decision.receiptAction === "put" && decision.nextReceipt) {
              store.put(decision.nextReceipt, IDB_PREVIEW_TRANSFER_RECEIPT_KEY);
            } else if (decision.receiptAction === "delete") {
              store.delete(IDB_PREVIEW_TRANSFER_RECEIPT_KEY);
            }
          } catch (error) {
            const classified = classifyIdbDomError(error);
            explicitAbortResult = {
              ok: false,
              reason: classified.reason,
              errors: [classified.message],
            };
            try {
              tx.abort();
            } catch {
              finish(explicitAbortResult);
            }
          }
        };

        getReceiptReq.onerror = () => {
          const classified = classifyIdbDomError(getReceiptReq.error);
          finish({
            ok: false,
            reason: classified.reason,
            errors: [classified.message],
          });
        };
      };

      getSnapReq.onerror = () => {
        const classified = classifyIdbDomError(getSnapReq.error);
        finish({
          ok: false,
          reason: classified.reason,
          errors: [classified.message],
        });
      };

      tx.oncomplete = () => {
        if (pendingCommitRecord) {
          finish({
            ok: true,
            record: pendingCommitRecord,
            receipt: pendingCommitReceipt,
          });
        } else {
          finish({
            ok: false,
            reason: "aborted",
            errors: ["Transação concluída sem registro pendente."],
          });
        }
      };

      tx.onabort = () => {
        if (explicitAbortResult) {
          finish(explicitAbortResult);
          return;
        }
        const classified = classifyIdbDomError(tx.error);
        finish({
          ok: false,
          reason: classified.reason,
          errors: [classified.message],
        });
      };

      tx.onerror = () => {
        if (explicitAbortResult) {
          finish(explicitAbortResult);
          return;
        }
        const classified = classifyIdbDomError(tx.error);
        finish({
          ok: false,
          reason: classified.reason,
          errors: [classified.message],
        });
      };
    });
  }
}

export type InMemoryIdbFault =
  | "unavailable"
  | "unsupported-version"
  | "quota-exceeded"
  | "aborted";

/**
 * Deterministic transactional in-memory IndexedDB driver mirroring IndexedDB's
 * serialized single-writer readwrite transaction queue, clone isolation, atomic
 * rollback on abort/quota errors, and VersionError/unavailable fault injection.
 */
export class InMemoryTransactionalIdbDriver implements IdbWorkspaceDriver {
  readonly kind = "in-memory-idb" as const;

  private committedRecord: unknown = null;
  private committedReceipt: unknown = null;
  private txQueue: Promise<void> = Promise.resolve();
  private persistentFault: InMemoryIdbFault | null = null;
  private nextWriteFault: InMemoryIdbFault | null = null;
  private onBeforeCommitHook: (() => void) | null = null;
  private commitCount = 0;
  private abortCount = 0;

  seedRawRecord(raw: unknown): void {
    this.committedRecord = raw === null ? null : structuredClone(raw);
  }

  seedRawReceipt(raw: unknown): void {
    this.committedReceipt = raw === null ? null : structuredClone(raw);
  }

  getCommittedSnapshot(): unknown {
    return this.committedRecord === null
      ? null
      : structuredClone(this.committedRecord);
  }

  getCommittedReceipt(): unknown {
    return this.committedReceipt === null
      ? null
      : structuredClone(this.committedReceipt);
  }

  setPersistentFault(fault: InMemoryIdbFault | null): void {
    this.persistentFault = fault;
  }

  failNextWrite(fault: InMemoryIdbFault): void {
    this.nextWriteFault = fault;
  }

  /**
   * Optional one-shot hook invoked after transform returns "commit" and before
   * the transaction resolves, enabling deterministic tests of cross-storage
   * commit-boundary drift (e.g. a legacy tab writing to localStorage right as
   * the IndexedDB transaction commits).
   */
  setNextCommitBoundaryHook(hook: (() => void) | null): void {
    this.onBeforeCommitHook = hook;
  }

  getStats(): { readonly commits: number; readonly aborts: number } {
    return { commits: this.commitCount, aborts: this.abortCount };
  }

  private enqueue<T>(fn: () => Promise<T> | T): Promise<T> {
    const result = this.txQueue.then(() => fn());
    this.txQueue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  readSnapshot(): Promise<IdbReadResult> {
    return this.enqueue(async () => {
      // Yield microtask to mirror real async IndexedDB scheduling
      await Promise.resolve();

      if (this.persistentFault === "unavailable") {
        return {
          ok: false,
          reason: "unavailable",
          errors: [
            "IndexedDB indisponível (falha injetada). Sem fallback para outro armazenamento.",
          ],
        };
      }
      if (this.persistentFault === "unsupported-version") {
        return {
          ok: false,
          reason: "unsupported-version",
          errors: [
            "Versão do banco IndexedDB superior à suportada (VersionError injetado).",
          ],
        };
      }

      return {
        ok: true,
        record:
          this.committedRecord === null
            ? null
            : (structuredClone(
                this.committedRecord,
              ) as IdbWorkspaceSnapshotRecord),
      };
    });
  }

  readWorkspaceWithReceipt(): Promise<IdbReadWithReceiptResult> {
    return this.enqueue(async () => {
      await Promise.resolve();

      if (this.persistentFault === "unavailable") {
        return {
          ok: false,
          reason: "unavailable",
          errors: [
            "IndexedDB indisponível (falha injetada). Sem fallback para outro armazenamento.",
          ],
        };
      }
      if (this.persistentFault === "unsupported-version") {
        return {
          ok: false,
          reason: "unsupported-version",
          errors: [
            "Versão do banco IndexedDB superior à suportada (VersionError injetado).",
          ],
        };
      }

      return {
        ok: true,
        record:
          this.committedRecord === null
            ? null
            : (structuredClone(
                this.committedRecord,
              ) as IdbWorkspaceSnapshotRecord),
        receipt:
          this.committedReceipt === null
            ? null
            : (structuredClone(this.committedReceipt) as GuidedTransferReceipt),
      };
    });
  }

  runReadWriteTransaction(
    transform: (current: unknown) => IdbTransactionMutationDecision,
  ): Promise<IdbCommitResult> {
    return this.enqueue(async () => {
      await Promise.resolve();

      if (this.persistentFault) {
        this.abortCount += 1;
        return {
          ok: false,
          reason: this.persistentFault,
          errors: [`Falha persistente do IndexedDB (${this.persistentFault}).`],
        };
      }

      const currentClone =
        this.committedRecord === null
          ? null
          : structuredClone(this.committedRecord);

      const decision = transform(currentClone);

      if (decision.action === "abort") {
        this.abortCount += 1;
        return {
          ok: false,
          reason: decision.reason,
          ...(decision.actualRevision !== undefined
            ? { actualRevision: decision.actualRevision }
            : {}),
          ...(decision.referenceIssues !== undefined
            ? { referenceIssues: decision.referenceIssues }
            : {}),
          errors: decision.errors,
        };
      }

      if (this.nextWriteFault) {
        const fault = this.nextWriteFault;
        this.nextWriteFault = null;
        this.abortCount += 1;
        return {
          ok: false,
          reason: fault,
          errors:
            fault === "quota-exceeded"
              ? [
                  "Espaço do IndexedDB esgotado durante a transação; commit abortado e estado anterior preservado.",
                ]
              : [
                  `Transação abortada antes do commit (${fault}); ambos os fluxos e a revisão foram preservados.`,
                ],
        };
      }

      // Atomic commit of the single snapshot record (academic + schedule + monotonic revision)
      this.committedRecord = structuredClone(decision.nextRecord);
      this.commitCount += 1;
      return {
        ok: true,
        record: structuredClone(decision.nextRecord),
      };
    });
  }

  runReadWriteTransactionWithReceipt(
    transform: (
      currentSnapshot: unknown,
      currentReceipt: unknown,
    ) => IdbTransactionWithReceiptDecision,
  ): Promise<IdbCommitWithReceiptResult> {
    return this.enqueue(async () => {
      await Promise.resolve();

      if (this.persistentFault) {
        this.abortCount += 1;
        return {
          ok: false,
          reason: this.persistentFault,
          errors: [`Falha persistente do IndexedDB (${this.persistentFault}).`],
        };
      }

      const currentSnapClone =
        this.committedRecord === null
          ? null
          : structuredClone(this.committedRecord);
      const currentReceiptClone =
        this.committedReceipt === null
          ? null
          : structuredClone(this.committedReceipt);

      const decision = transform(currentSnapClone, currentReceiptClone);

      if (decision.action === "abort") {
        this.abortCount += 1;
        return {
          ok: false,
          reason: decision.reason,
          ...(decision.actualRevision !== undefined
            ? { actualRevision: decision.actualRevision }
            : {}),
          ...(decision.referenceIssues !== undefined
            ? { referenceIssues: decision.referenceIssues }
            : {}),
          errors: decision.errors,
        };
      }

      if (this.nextWriteFault) {
        const fault = this.nextWriteFault;
        this.nextWriteFault = null;
        this.abortCount += 1;
        return {
          ok: false,
          reason: fault,
          errors:
            fault === "quota-exceeded"
              ? [
                  "Espaço do IndexedDB esgotado durante a transação; commit abortado e estado anterior preservado.",
                ]
              : [
                  `Transação abortada antes do commit (${fault}); ambos os fluxos e a revisão foram preservados.`,
                ],
        };
      }

      if (this.onBeforeCommitHook) {
        const hook = this.onBeforeCommitHook;
        this.onBeforeCommitHook = null;
        hook();
      }

      // Atomic commit of snapshot + receipt inside one single transaction
      this.committedRecord = structuredClone(decision.nextRecord);
      if (decision.receiptAction === "put" && decision.nextReceipt) {
        this.committedReceipt = structuredClone(decision.nextReceipt);
      } else if (decision.receiptAction === "delete") {
        this.committedReceipt = null;
      }
      this.commitCount += 1;

      return {
        ok: true,
        record: structuredClone(decision.nextRecord),
        receipt:
          this.committedReceipt === null
            ? null
            : (structuredClone(this.committedReceipt) as GuidedTransferReceipt),
      };
    });
  }
}
