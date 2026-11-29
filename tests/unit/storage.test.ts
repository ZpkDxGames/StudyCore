// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { createDemoEnvelope } from "@/lib/domain";
import {
  exportEnvelopeToJson,
  getBackupFilename,
  loadEnvelopeFromStorage,
  parseAndValidateBackupJson,
  saveEnvelopeToStorage,
} from "@/lib/storage";
import { STUDYCORE_STORAGE_KEY } from "@/types";

describe("storage and backup", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns an empty envelope when storage key does not exist", () => {
    const loaded = loadEnvelopeFromStorage();
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.isEmpty).toBe(true);
      expect(loaded.envelope.subjects).toEqual([]);
      expect(loaded.envelope.schemaVersion).toBe(1);
    }
  });

  it("persists and reloads valid envelope data", () => {
    const demo = createDemoEnvelope("2026-11-29");
    const saved = saveEnvelopeToStorage(demo);
    expect(saved).toEqual({ ok: true });

    const loaded = loadEnvelopeFromStorage();
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.isEmpty).toBe(false);
      expect(loaded.envelope).toEqual(demo);
    }
  });

  it("reports corrupted JSON without overwriting stored payload", () => {
    const corrupted = "{ invalid json";
    window.localStorage.setItem(STUDYCORE_STORAGE_KEY, corrupted);

    const loaded = loadEnvelopeFromStorage();
    expect(loaded.ok).toBe(false);
    if (!loaded.ok) {
      expect(loaded.reason).toBe("corrupted");
      expect(loaded.rawPayload).toBe(corrupted);
    }
    expect(window.localStorage.getItem(STUDYCORE_STORAGE_KEY)).toBe(corrupted);
  });

  it("reports unknown schemaVersion without overwriting stored payload", () => {
    const unknownVersionPayload = JSON.stringify({
      ...createDemoEnvelope("2026-11-29"),
      schemaVersion: 2,
    });
    window.localStorage.setItem(STUDYCORE_STORAGE_KEY, unknownVersionPayload);

    const loaded = loadEnvelopeFromStorage();
    expect(loaded.ok).toBe(false);
    if (!loaded.ok) {
      expect(loaded.reason).toBe("corrupted");
      expect(loaded.rawPayload).toBe(unknownVersionPayload);
    }
    expect(window.localStorage.getItem(STUDYCORE_STORAGE_KEY)).toBe(unknownVersionPayload);
  });

  it("handles SecurityError and QuotaExceededError gracefully", () => {
    const brokenReader = {
      getItem: () => {
        throw new Error("SecurityError");
      },
    };
    const readResult = loadEnvelopeFromStorage(brokenReader);
    expect(readResult.ok).toBe(false);
    if (!readResult.ok) {
      expect(readResult.reason).toBe("unavailable");
    }

    const quotaWriter = {
      setItem: () => {
        const err = new Error("Quota exceeded");
        err.name = "QuotaExceededError";
        throw err;
      },
    };
    const saveResult = saveEnvelopeToStorage(createDemoEnvelope("2026-11-29"), quotaWriter);
    expect(saveResult.ok).toBe(false);
    if (!saveResult.ok) {
      expect(saveResult.reason).toBe("quota-exceeded");
    }
  });

  it("exports and validates backup JSON and rejects oversized or invalid payloads", () => {
    const demo = createDemoEnvelope("2026-11-29");
    const json = exportEnvelopeToJson(demo);
    expect(getBackupFilename("2026-11-29")).toBe("studycore-backup-2026-11-29.json");

    const validImport = parseAndValidateBackupJson(json);
    expect(validImport.ok).toBe(true);

    const emptyImport = parseAndValidateBackupJson("");
    expect(emptyImport.ok).toBe(false);

    const oversizedImport = parseAndValidateBackupJson(json, 100);
    expect(oversizedImport.ok).toBe(false);

    const invalidJsonImport = parseAndValidateBackupJson("{bad");
    expect(invalidJsonImport.ok).toBe(false);
  });
});
