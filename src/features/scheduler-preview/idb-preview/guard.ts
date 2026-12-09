export const IDB_PREVIEW_ENV_FLAG = "NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW" as const;
export const IDB_PREVIEW_PORT_ENV_FLAG =
  "NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT" as const;

const ALLOWED_LOOPBACK_HOSTS = new Set([
  "127.0.0.1",
  "localhost",
  "::1",
  "[::1]",
]);

export interface PreviewOriginInput {
  readonly envEnabled: boolean;
  readonly expectedPort?: string | null;
  readonly protocol: string | null;
  readonly hostname: string | null;
  readonly port: string | null;
  readonly origin?: string | null;
}

export type PreviewGuardResult =
  | {
      readonly allowed: true;
      readonly originLabel: string;
    }
  | {
      readonly allowed: false;
      readonly reason:
        | "build-flag-disabled"
        | "non-loopback-origin"
        | "invalid-protocol"
        | "port-mismatch"
        | "release-origin-not-allowed";
      readonly title: string;
      readonly message: string;
    };

/**
 * Hard fail-closed guard ensuring the persistent IndexedDB preview can ONLY
 * activate in an explicit local loopback preview run, never in default builds
 * or remote/production deployments.
 */
export function evaluateIdbPreviewGuard(
  input: PreviewOriginInput,
): PreviewGuardResult {
  if (!input.envEnabled) {
    return {
      allowed: false,
      reason: "build-flag-disabled",
      title: "Prévia persistente desativada nesta build",
      message:
        "Esta prévia isolada com IndexedDB só pode ser ativada em execução local explícita com NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1 em uma origem loopback dedicada. Nenhum dado foi lido ou gravado.",
    };
  }

  const protocol = (input.protocol ?? "").toLowerCase();
  if (protocol !== "http:" && protocol !== "https:") {
    return {
      allowed: false,
      reason: "invalid-protocol",
      title: "Protocolo não permitido para a prévia isolada",
      message:
        "A prévia persistente exige execução local via HTTP/HTTPS em endereço loopback (127.0.0.1, localhost ou [::1]). Nenhum banco foi aberto.",
    };
  }

  const normalizedHost = (input.hostname ?? "").trim().toLowerCase();
  if (!ALLOWED_LOOPBACK_HOSTS.has(normalizedHost)) {
    return {
      allowed: false,
      reason: "non-loopback-origin",
      title: "Origem bloqueada (somente loopback local)",
      message: `A prévia persistente não pode rodar no host "${input.hostname ?? "desconhecido"}". Abra apenas em uma origem loopback local dedicada (ex.: http://127.0.0.1:3050/scheduler-preview/local).`,
    };
  }

  const expectedPort = (input.expectedPort ?? "").trim();
  const actualPort = (input.port ?? "").trim();
  if (expectedPort.length > 0 && actualPort !== expectedPort) {
    return {
      allowed: false,
      reason: "port-mismatch",
      title: "Porta de isolamento diferente da configurada",
      message: `Esta execução local foi restrita à porta dedicada ${expectedPort}, mas foi aberta na porta ${actualPort || "(padrão)"}. Use a origem dedicada para manter o IndexedDB separado do app atual.`,
    };
  }

  const originLabel =
    input.origin && input.origin !== "null"
      ? input.origin
      : `${protocol}//${normalizedHost}${actualPort ? `:${actualPort}` : ""}`;

  return {
    allowed: true,
    originLabel,
  };
}

export type RuntimePreviewGuardState =
  | {
      readonly status: "checking";
      readonly allowed: false;
      readonly title: string;
      readonly message: string;
    }
  | (PreviewGuardResult & { readonly status: "resolved" });

const CHECKING_ORIGIN_STATE: Extract<
  RuntimePreviewGuardState,
  { readonly status: "checking" }
> = {
  status: "checking",
  allowed: false,
  title: "Verificando origem local...",
  message:
    "A prévia persistente valida a origem loopback no navegador antes de abrir o IndexedDB.",
};

let cachedServerGuardKey: string | null = null;
let cachedServerGuardState: RuntimePreviewGuardState | null = null;

let cachedClientGuardKey: string | null = null;
let cachedClientGuardState: RuntimePreviewGuardState | null = null;

/**
 * Deterministic SSR and initial-hydration snapshot.
 * Never reads window.location so server markup and the first client hydration
 * render always match identically (eliminating React #418).
 * - When build flag is disabled: fails closed immediately ("build-flag-disabled").
 * - When build flag is enabled: renders a neutral checking state until post-commit
 *   client snapshot verifies the loopback origin and dedicated port.
 */
export function getServerRuntimeIdbPreviewGuardSnapshot(): RuntimePreviewGuardState {
  const envEnabled = process.env.NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW === "1";
  const expectedPort =
    process.env.NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT ?? null;
  const cacheKey = `${envEnabled ? "1" : "0"}|${expectedPort ?? ""}`;

  if (cachedServerGuardKey === cacheKey && cachedServerGuardState !== null) {
    return cachedServerGuardState;
  }

  const nextState: RuntimePreviewGuardState = envEnabled
    ? CHECKING_ORIGIN_STATE
    : {
        status: "resolved",
        ...evaluateIdbPreviewGuard({
          envEnabled: false,
          expectedPort,
          protocol: null,
          hostname: null,
          port: null,
        }),
      };

  cachedServerGuardKey = cacheKey;
  cachedServerGuardState = nextState;
  return nextState;
}

/**
 * Post-hydration client snapshot for useSyncExternalStore.
 * Evaluates build flag + window.location deterministically and returns a
 * referentially stable object for identical origin inputs.
 */
export function getClientRuntimeIdbPreviewGuardSnapshot(): RuntimePreviewGuardState {
  if (typeof window === "undefined") {
    return getServerRuntimeIdbPreviewGuardSnapshot();
  }

  const envEnabled = process.env.NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW === "1";
  const expectedPort =
    process.env.NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT ?? null;
  const protocol = window.location.protocol;
  const hostname = window.location.hostname;
  const port = window.location.port;
  const origin = window.location.origin;

  const cacheKey = `${envEnabled ? "1" : "0"}|${expectedPort ?? ""}|${protocol}|${hostname}|${port}|${origin}`;
  if (cachedClientGuardKey === cacheKey && cachedClientGuardState !== null) {
    return cachedClientGuardState;
  }

  const nextState: RuntimePreviewGuardState = {
    status: "resolved",
    ...evaluateIdbPreviewGuard({
      envEnabled,
      expectedPort,
      protocol,
      hostname,
      port,
      origin,
    }),
  };

  cachedClientGuardKey = cacheKey;
  cachedClientGuardState = nextState;
  return nextState;
}

/**
 * No-op subscription for useSyncExternalStore: window.location origin does not
 * change without a document navigation, while React automatically transitions
 * from getServerSnapshot (SSR + hydration) to getSnapshot after hydration commit.
 */
export function subscribeRuntimeIdbPreviewGuard(): () => void {
  return () => {};
}

/**
 * Evaluates the guard using Next.js public build-time env vars and browser location.
 */
export function evaluateRuntimeIdbPreviewGuard(): PreviewGuardResult {
  const envEnabled = process.env.NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW === "1";
  const expectedPort =
    process.env.NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT ?? null;

  if (typeof window === "undefined") {
    if (!envEnabled) {
      return evaluateIdbPreviewGuard({
        envEnabled: false,
        expectedPort,
        protocol: null,
        hostname: null,
        port: null,
      });
    }
    return {
      allowed: false,
      reason: "non-loopback-origin",
      title: CHECKING_ORIGIN_STATE.title,
      message: CHECKING_ORIGIN_STATE.message,
    };
  }

  return evaluateIdbPreviewGuard({
    envEnabled,
    expectedPort,
    protocol: window.location.protocol,
    hostname: window.location.hostname,
    port: window.location.port,
    origin: window.location.origin,
  });
}

export const RELEASE_CANDIDATE_ROOT_ENV_FLAG =
  "NEXT_PUBLIC_STUDYCORE_5_0_RELEASE_CANDIDATE" as const;
export const LEGACY_EXPLICIT_ENTRY_HREF = "/legado" as const;
export const ROOT_DETACHED_HTML_ATTR = "data-sc5-root-detached" as const;

export interface ReleaseCandidateConfigInput {
  readonly candidateFlag: string | null | undefined;
  readonly idbPreviewFlag: string | null | undefined;
  readonly expectedPort: string | null | undefined;
}

export type ReleaseCandidateConfigResult =
  | {
      readonly mode: "default-legacy-root";
      readonly legacyHomeHref: "/";
    }
  | {
      readonly mode: "candidate-root-enabled";
      readonly legacyHomeHref: "/legado";
      readonly expectedPort: string;
    }
  | {
      readonly mode: "invalid-candidate-config";
      readonly legacyHomeHref: "/legado";
      readonly reason:
        | "invalid-candidate-flag"
        | "missing-idb-preview-flag"
        | "missing-or-invalid-dedicated-port";
      readonly title: string;
      readonly message: string;
    };

function isValidDedicatedPort(port: string): boolean {
  if (!/^[1-9]\d{0,4}$/.test(port)) {
    return false;
  }
  const parsed = Number(port);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 65535;
}

/**
 * Strict fail-closed evaluator for the isolated StudyCore 5.0 release candidate
 * root (/). This historical evaluator treats unset or "0" as disabled;
 * getBuildStudyCoreHomeConfig selects the released home for unset. Isolated
 * candidate root activation requires ALL THREE explicit build vars:
 * - NEXT_PUBLIC_STUDYCORE_5_0_RELEASE_CANDIDATE=1
 * - NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1
 * - NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT=<valid numeric port 1..65535>
 *
 * Any partial or malformed candidate configuration fails closed without
 * activating 5.0 or reading/writing any storage, and keeps /legado reachable.
 */
export function evaluateReleaseCandidateConfig(
  input: ReleaseCandidateConfigInput,
): ReleaseCandidateConfigResult {
  const candidateFlag = (input.candidateFlag ?? "").trim();
  if (candidateFlag === "" || candidateFlag === "0") {
    return {
      mode: "default-legacy-root",
      legacyHomeHref: "/",
    };
  }

  if (candidateFlag !== "1") {
    return {
      mode: "invalid-candidate-config",
      legacyHomeHref: LEGACY_EXPLICIT_ENTRY_HREF,
      reason: "invalid-candidate-flag",
      title: "Configuração inválida do candidato isolado 5.0",
      message: `O sinalizador ${RELEASE_CANDIDATE_ROOT_ENV_FLAG} recebeu valor não suportado ("${candidateFlag}"). Use apenas "1" junto com ${IDB_PREVIEW_ENV_FLAG}=1 e ${IDB_PREVIEW_PORT_ENV_FLAG}=<porta dedicada> para revisão local isolada, ou remova a variável para o StudyCore 5.0 padrão.`,
    };
  }

  const idbPreviewFlag = (input.idbPreviewFlag ?? "").trim();
  if (idbPreviewFlag !== "1") {
    return {
      mode: "invalid-candidate-config",
      legacyHomeHref: LEGACY_EXPLICIT_ENTRY_HREF,
      reason: "missing-idb-preview-flag",
      title: "Candidato isolado 5.0 bloqueado (guarda IndexedDB desativada)",
      message: `Para abrir o candidato isolado 5.0 em /, também é obrigatório habilitar ${IDB_PREVIEW_ENV_FLAG}=1 e ${IDB_PREVIEW_PORT_ENV_FLAG}=<porta dedicada>. Nenhum dado foi lido ou gravado.`,
    };
  }

  const expectedPort = (input.expectedPort ?? "").trim();
  if (!isValidDedicatedPort(expectedPort)) {
    return {
      mode: "invalid-candidate-config",
      legacyHomeHref: LEGACY_EXPLICIT_ENTRY_HREF,
      reason: "missing-or-invalid-dedicated-port",
      title: "Candidato isolado 5.0 exige porta loopback dedicada",
      message: `Para evitar ativação pública ou colisão de origem, o candidato isolado 5.0 exige ${IDB_PREVIEW_PORT_ENV_FLAG} com uma porta numérica válida (1–65535, ex.: 3050). Nenhum dado foi lido ou gravado.`,
    };
  }

  return {
    mode: "candidate-root-enabled",
    legacyHomeHref: LEGACY_EXPLICIT_ENTRY_HREF,
    expectedPort,
  };
}

export function getBuildReleaseCandidateConfig(): ReleaseCandidateConfigResult {
  return evaluateReleaseCandidateConfig({
    candidateFlag: process.env.NEXT_PUBLIC_STUDYCORE_5_0_RELEASE_CANDIDATE,
    idbPreviewFlag: process.env.NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW,
    expectedPort: process.env.NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT,
  });
}

export type StudyCoreHomeConfig =
  | ReleaseCandidateConfigResult
  | { readonly mode: "production-root"; readonly legacyHomeHref: "/legado" };

export function getBuildStudyCoreHomeConfig(): StudyCoreHomeConfig {
  const candidateFlag = process.env.NEXT_PUBLIC_STUDYCORE_5_0_RELEASE_CANDIDATE?.trim();
  if (!candidateFlag) {
    return { mode: "production-root", legacyHomeHref: LEGACY_EXPLICIT_ENTRY_HREF };
  }
  return getBuildReleaseCandidateConfig();
}

export function getLegacyHomeHref(
  config: StudyCoreHomeConfig = getBuildStudyCoreHomeConfig(),
): "/" | "/legado" {
  return config.legacyHomeHref;
}

export function isRootDetachedForCandidate(
  config: StudyCoreHomeConfig = getBuildStudyCoreHomeConfig(),
): boolean {
  return config.mode !== "default-legacy-root";
}


const RELEASE_HOSTS = new Set([
  "study-core-eight.vercel.app",
  "study-core-zpkdxgames-projects.vercel.app",
  "study-core-git-main-zpkdxgames-projects.vercel.app",
]);

const CHECKING_RELEASE_ORIGIN: RuntimePreviewGuardState = {
  status: "checking",
  allowed: false,
  title: "Preparando seu espaço de estudo",
  message: "Verificando a origem antes de abrir seus dados locais.",
};

const BLOCKED_RELEASE_ORIGIN: PreviewGuardResult & { readonly allowed: false } = {
  allowed: false,
  reason: "release-origin-not-allowed",
  title: "Endereço não habilitado para o StudyCore 5.0",
  message: "Use o endereço oficial do StudyCore ou uma execução local. Nenhum dado foi lido ou gravado.",
};

/**
 * Policy for the released home only. This deliberately does not reuse or widen
 * the build-flag/port guard that protects the isolated review routes.
 */
export function evaluateStudyCoreReleaseOrigin(
  origin: string,
  deploymentHost?: string,
): PreviewGuardResult {
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return BLOCKED_RELEASE_ORIGIN;
  }

  if (url.origin !== origin) {
    return BLOCKED_RELEASE_ORIGIN;
  }

  const isLoopback = ALLOWED_LOOPBACK_HOSTS.has(url.hostname);
  const isReleaseHost =
    RELEASE_HOSTS.has(url.hostname) ||
    (deploymentHost !== undefined && url.hostname === deploymentHost.toLowerCase());
  const isAllowed =
    (isLoopback && (url.protocol === "http:" || url.protocol === "https:")) ||
    (url.protocol === "https:" && url.port === "" && isReleaseHost);

  return isAllowed ? { allowed: true, originLabel: url.origin } : BLOCKED_RELEASE_ORIGIN;
}

export function getServerStudyCoreReleaseGuardSnapshot(): RuntimePreviewGuardState {
  return CHECKING_RELEASE_ORIGIN;
}

let cachedReleaseGuard: { origin: string; state: RuntimePreviewGuardState } | undefined;

export function getClientStudyCoreReleaseGuardSnapshot(): RuntimePreviewGuardState {
  if (typeof window === "undefined") {
    return CHECKING_RELEASE_ORIGIN;
  }

  const origin = window.location.origin;
  if (cachedReleaseGuard?.origin === origin) {
    return cachedReleaseGuard.state;
  }

  const state: RuntimePreviewGuardState = {
    status: "resolved",
    ...evaluateStudyCoreReleaseOrigin(origin, process.env.NEXT_PUBLIC_VERCEL_URL),
  };
  cachedReleaseGuard = { origin, state };
  return state;
}
