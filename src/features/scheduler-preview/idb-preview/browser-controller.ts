import { DEFAULT_LEGACY_ENVELOPE_VALIDATOR } from "../persistence/legacy-validator-bridge";
import {
  buildSyntheticFullV5FixtureJson,
  IdbPreviewController,
} from "./controller";
import { BrowserIndexedDbDriver } from "./driver";

export function createBrowserIdbPreviewController(): IdbPreviewController {
  return new IdbPreviewController(
    new BrowserIndexedDbDriver(),
    DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
  );
}

export function buildDefaultSyntheticFullV5FixtureJson(
  referenceDate?: string,
  exportedAt?: string,
) {
  return buildSyntheticFullV5FixtureJson(
    DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    referenceDate,
    exportedAt,
  );
}
