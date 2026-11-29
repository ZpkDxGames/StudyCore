import type {
  Assessment,
  Assignment,
  Preferences,
  StudySession,
  Subject,
} from "./entities";

export const STUDYCORE_STORAGE_KEY = "studycore:v1" as const;
export const CURRENT_SCHEMA_VERSION = 1 as const;

export interface StudyCoreEnvelope {
  schemaVersion: typeof CURRENT_SCHEMA_VERSION;
  subjects: Subject[];
  assignments: Assignment[];
  assessments: Assessment[];
  studySessions: StudySession[];
  preferences: Preferences;
}

export type StorageHealthStatus =
  | "loading"
  | "ready"
  | "corrupted"
  | "storage-unavailable"
  | "write-error";

export type StorageLoadResult =
  | {
      ok: true;
      envelope: StudyCoreEnvelope;
      isEmpty: boolean;
    }
  | {
      ok: false;
      reason: "corrupted" | "unavailable";
      rawPayload: string | null;
      errors: string[];
    };

export type StorageSaveResult =
  | {
      ok: true;
    }
  | {
      ok: false;
      reason: "quota-exceeded" | "unavailable";
      error: string;
    };

export interface ImportSummary {
  subjectsCount: number;
  assignmentsCount: number;
  assessmentsCount: number;
  studySessionsCount: number;
}

export type ImportValidationResult =
  | {
      ok: true;
      envelope: StudyCoreEnvelope;
      summary: ImportSummary;
    }
  | {
      ok: false;
      errors: string[];
    };
