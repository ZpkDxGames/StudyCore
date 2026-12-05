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
        | "port-mismatch";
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
      title: "Verificando origem local...",
      message:
        "A prévia persistente valida a origem loopback no navegador antes de abrir o IndexedDB.",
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
