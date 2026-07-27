import type { MoneyhubConfig } from "./config.js";
import {
  newApiError,
  newDecodeError,
  newNetworkError,
  newValidationError,
  MoneyhubError,
} from "./errors.js";

/** HTTP methods used across the Moneyhub API. */
export type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

/** Describes a single HTTP call to issue via {@link HttpClient.request}. */
export interface MoneyhubRequest {
  method: HttpMethod;
  /**
   * Scheme+host+optional path-prefix to call against - typically
   * `config.apiUrl` or `config.identityUrl`. `path` is appended to it.
   */
  baseUrl: string;
  path: string;

  /** Bearer access token to send as an Authorization header. Omit for no-auth calls. */
  token?: string;

  /** Appended to the request URL as `?k=v&...`. */
  query?: URLSearchParams | Record<string, string | number | boolean | undefined>;

  /**
   * JSON-encoded and sent as the request body with
   * `Content-Type: application/json`. Mutually exclusive with `formBody`.
   */
  jsonBody?: unknown;

  /**
   * URL-encoded and sent as the request body with
   * `Content-Type: application/x-www-form-urlencoded`. Mutually
   * exclusive with `jsonBody`.
   */
  formBody?: URLSearchParams;

  /** If set, sent as HTTP Basic auth (used for client_secret_basic token requests). */
  basicAuth?: { user: string; pass: string };

  /** Overrides `config.maxRetries` for this call. */
  maxRetries?: number;

  /** Aborts the request when triggered, in addition to the configured timeout. */
  signal?: AbortSignal;
}

/** The normalised result of a successful (2xx) call. */
export class MoneyhubResponse {
  constructor(
    public readonly statusCode: number,
    public readonly headers: Headers,
    /** Raw response bytes. Use {@link decodeJson} for JSON bodies. */
    public readonly body: Uint8Array,
  ) {}

  /** Decodes {@link body} as UTF-8 text. */
  text(): string {
    return new TextDecoder().decode(this.body);
  }

  /**
   * Decodes {@link body} as JSON. Returns `undefined` for an empty body.
   * Throws a {@link MoneyhubError} with `reason: "decode_error"` on
   * malformed JSON.
   */
  decodeJson<T = unknown>(): T | undefined {
    if (this.body.byteLength === 0) {
      return undefined;
    }
    try {
      return JSON.parse(this.text()) as T;
    } catch (cause) {
      throw newDecodeError("could not decode response body as JSON", cause);
    }
  }
}

/**
 * Issues HTTP requests against either the Moneyhub data API or identity
 * (OIDC) host, applying bearer auth, retry/backoff, timeouts, and error
 * normalisation uniformly. Used internally by every domain service; not
 * usually constructed directly by SDK consumers.
 */
export class HttpClient {
  constructor(private readonly config: MoneyhubConfig) {}

  /**
   * Issues `req`, retrying 429/5xx responses and transient network
   * errors with backoff, and throws a normalised {@link MoneyhubError}
   * (never a bare fetch error) on failure.
   */
  async request(req: MoneyhubRequest): Promise<MoneyhubResponse> {
    const maxRetries = req.maxRetries ?? this.config.maxRetries;

    let lastError: unknown;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await this.doOnce(req);
      } catch (err) {
        lastError = err;

        const retryable = err instanceof MoneyhubError && err.isRetryable;
        if (!retryable || attempt === maxRetries) {
          throw err;
        }

        await this.sleepForRetry(err, attempt, req.signal);
      }
    }

    // Unreachable in practice (the loop always returns or throws), but
    // keeps the return type sound for the compiler.
    throw lastError;
  }

  private async doOnce(req: MoneyhubRequest): Promise<MoneyhubResponse> {
    const { url, init } = this.buildRequest(req);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs);
    const onExternalAbort = (): void => controller.abort();
    req.signal?.addEventListener("abort", onExternalAbort, { once: true });

    let httpResponse: Response;
    try {
      httpResponse = await this.config.fetch(url, { ...init, signal: controller.signal });
    } catch (cause) {
      throw newNetworkError(cause);
    } finally {
      clearTimeout(timeout);
      req.signal?.removeEventListener("abort", onExternalAbort);
    }

    let bodyBytes: Uint8Array;
    try {
      bodyBytes = new Uint8Array(await httpResponse.arrayBuffer());
    } catch (cause) {
      throw newNetworkError(cause);
    }

    if (httpResponse.status >= 200 && httpResponse.status < 300) {
      return new MoneyhubResponse(httpResponse.status, httpResponse.headers, bodyBytes);
    }

    const decodedBody = decodeErrorBody(bodyBytes);
    throw newApiError(httpResponse.status, decodedBody, httpResponse.headers);
  }

  private buildRequest(req: MoneyhubRequest): { url: string; init: RequestInit } {
    if (req.jsonBody !== undefined && req.formBody !== undefined) {
      throw newValidationError("jsonBody and formBody are mutually exclusive");
    }

    const url = buildUrl(req.baseUrl, req.path, req.query);

    const headers = new Headers({ Accept: "application/json" });
    let body: BodyInit | null = null;

    if (req.jsonBody !== undefined) {
      try {
        body = JSON.stringify(req.jsonBody);
      } catch (cause) {
        throw newValidationError(
          `could not encode request body as JSON: ${(cause as Error).message}`,
        );
      }
      headers.set("Content-Type", "application/json");
    } else if (req.formBody !== undefined) {
      body = req.formBody.toString();
      headers.set("Content-Type", "application/x-www-form-urlencoded");
    }

    if (req.token) {
      headers.set("Authorization", `Bearer ${req.token}`);
    }
    if (req.basicAuth) {
      const encoded = base64Encode(`${req.basicAuth.user}:${req.basicAuth.pass}`);
      headers.set("Authorization", `Basic ${encoded}`);
    }

    return {
      url,
      init: {
        method: req.method,
        headers,
        body,
      },
    };
  }

  private async sleepForRetry(err: unknown, attempt: number, signal?: AbortSignal): Promise<void> {
    const delayMs = this.backoffDelayMs(err, attempt);

    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, delayMs);
      const onAbort = (): void => {
        clearTimeout(timer);
        resolve();
      };
      signal?.addEventListener("abort", onAbort, { once: true });
    });
  }

  private backoffDelayMs(err: unknown, attempt: number): number {
    if (err instanceof MoneyhubError && err.reason === "rate_limited" && err.retryAfter) {
      const ms = err.retryAfter * 1000;
      return Math.min(ms, this.config.maxRetryAfterMs);
    }

    // Exponential backoff with jitter for 5xx / network errors.
    const base = 2 ** attempt * 200;
    const jitter = Math.random() * 100;
    return Math.min(base + jitter, this.config.maxRetryAfterMs);
  }
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: URLSearchParams | Record<string, string | number | boolean | undefined> | undefined,
): string {
  let url = baseUrl.replace(/\/+$/, "") + path;

  const params = toSearchParams(query);
  if (params && [...params.keys()].length > 0) {
    url += `?${params.toString()}`;
  }

  return url;
}

function toSearchParams(
  query: URLSearchParams | Record<string, string | number | boolean | undefined> | undefined,
): URLSearchParams | undefined {
  if (query === undefined) return undefined;
  if (query instanceof URLSearchParams) return query;

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) {
      params.set(key, String(value));
    }
  }
  return params;
}

function decodeErrorBody(raw: Uint8Array): unknown {
  if (raw.byteLength === 0) return undefined;
  try {
    return JSON.parse(new TextDecoder().decode(raw));
  } catch {
    return new TextDecoder().decode(raw);
  }
}

function base64Encode(input: string): string {
  if (typeof btoa === "function") {
    // Browsers, Deno, Bun, Cloudflare Workers.
    return btoa(input);
  }
  // Node.js.
  return Buffer.from(input, "utf-8").toString("base64");
}
