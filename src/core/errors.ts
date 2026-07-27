/**
 * Classifies why a moneyhub-sdk call failed, so callers can branch on the
 * reason without parsing error messages.
 */
export type ErrorReason =
  | "config_error"
  | "network_error"
  | "api_error"
  | "rate_limited"
  | "decode_error"
  | "jwt_error"
  | "validation_error";

export interface MoneyhubErrorOptions {
  reason: ErrorReason;
  message: string;
  status?: number | undefined;
  code?: string | undefined;
  body?: unknown;
  retryAfter?: number | undefined;
  cause?: unknown;
}

/**
 * The structured error type thrown by every moneyhub-sdk function that
 * can fail. Use `instanceof MoneyhubError` (or the `is*Error` helpers) to
 * narrow and branch on `reason`:
 *
 * ```ts
 * try {
 *   await accounts.list(token);
 * } catch (err) {
 *   if (isRateLimitedError(err)) {
 *     await sleep(err.retryAfter ?? 1000);
 *   } else if (isApiError(err)) {
 *     console.error(`Moneyhub API error ${err.status}: ${err.code}`);
 *   }
 *   throw err;
 * }
 * ```
 */
export class MoneyhubError extends Error {
  /** Discriminates which class of failure occurred. */
  public readonly reason: ErrorReason;

  /** HTTP status code, populated for `api_error` and `rate_limited`. */
  public readonly status?: number | undefined;

  /**
   * The Moneyhub-specific error code from the response body when present
   * (e.g. `"INVALID_REQUEST"`), populated for `api_error` and
   * `rate_limited`.
   */
  public readonly code?: string | undefined;

  /** The raw decoded response body, when available. */
  public readonly body?: unknown;

  /**
   * Populated for `rate_limited` when the `Retry-After` header was
   * present on a 429 response, in seconds.
   */
  public readonly retryAfter?: number | undefined;

  constructor(options: MoneyhubErrorOptions) {
    super(formatMessage(options));
    this.name = "MoneyhubError";
    this.reason = options.reason;
    this.status = options.status;
    this.code = options.code;
    this.body = options.body;
    this.retryAfter = options.retryAfter;
    if (options.cause !== undefined) {
      this.cause = options.cause;
    }

    // Preserve a usable stack trace under V8 (Node, Chrome, Bun).
    if (typeof Error.captureStackTrace === "function") {
      Error.captureStackTrace(this, MoneyhubError);
    }
  }

  /** True for transient failures worth retrying without changing input. */
  get isRetryable(): boolean {
    return (
      this.reason === "rate_limited" ||
      this.reason === "network_error" ||
      (this.reason === "api_error" && (this.status ?? 0) >= 500)
    );
  }

  /**
   * JSON-friendly representation, safe to log or send to an error
   * tracker without leaking the full Error/cause object graph.
   */
  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      reason: this.reason,
      message: this.message,
      status: this.status,
      code: this.code,
      retryAfter: this.retryAfter,
    };
  }
}

function formatMessage(options: MoneyhubErrorOptions): string {
  if (options.cause instanceof Error) {
    return `moneyhub: ${options.message}: ${options.cause.message}`;
  }
  return `moneyhub: ${options.message}`;
}

export function newConfigError(message: string): MoneyhubError {
  return new MoneyhubError({ reason: "config_error", message });
}

export function newValidationError(message: string): MoneyhubError {
  return new MoneyhubError({ reason: "validation_error", message });
}

export function newNetworkError(cause: unknown): MoneyhubError {
  return new MoneyhubError({ reason: "network_error", message: "network error", cause });
}

export function newDecodeError(message: string, cause?: unknown): MoneyhubError {
  return new MoneyhubError({ reason: "decode_error", message, cause });
}

export function newJwtError(message: string, cause?: unknown): MoneyhubError {
  return new MoneyhubError({ reason: "jwt_error", message, cause });
}

export function newApiError(
  status: number,
  body: unknown,
  headers: Headers | Record<string, string> | undefined,
): MoneyhubError {
  const code = extractCode(body);
  const reason: ErrorReason = status === 429 ? "rate_limited" : "api_error";
  const message =
    code !== undefined
      ? `Moneyhub API responded with status ${status} (${code})`
      : `Moneyhub API responded with status ${status}`;

  const retryAfter = status === 429 ? extractRetryAfter(headers) : undefined;

  return new MoneyhubError({
    reason,
    status,
    code,
    body,
    message,
    retryAfter,
  });
}

function extractCode(body: unknown): string | undefined {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return undefined;
  }
  const record = body as Record<string, unknown>;
  for (const key of ["error", "code", "error_code"]) {
    const value = record[key];
    if (typeof value === "string") {
      return value;
    }
  }
  return undefined;
}

function extractRetryAfter(
  headers: Headers | Record<string, string> | undefined,
): number | undefined {
  if (!headers) return undefined;

  const raw =
    headers instanceof Headers ? headers.get("Retry-After") : headers["Retry-After"];
  if (!raw) return undefined;

  const seconds = Number.parseInt(raw, 10);
  return Number.isNaN(seconds) ? undefined : seconds;
}

/** Narrows `err` to a {@link MoneyhubError}. */
export function isMoneyhubError(err: unknown): err is MoneyhubError {
  return err instanceof MoneyhubError;
}

/** Narrows `err` to a {@link MoneyhubError} with `reason: "rate_limited"`. */
export function isRateLimitedError(err: unknown): err is MoneyhubError {
  return isMoneyhubError(err) && err.reason === "rate_limited";
}

/** Narrows `err` to a {@link MoneyhubError} with `reason: "api_error"`. */
export function isApiError(err: unknown): err is MoneyhubError {
  return isMoneyhubError(err) && err.reason === "api_error";
}

/** Narrows `err` to a {@link MoneyhubError} with `reason: "network_error"`. */
export function isNetworkError(err: unknown): err is MoneyhubError {
  return isMoneyhubError(err) && err.reason === "network_error";
}

/** Narrows `err` to a {@link MoneyhubError} with `reason: "validation_error"`. */
export function isValidationError(err: unknown): err is MoneyhubError {
  return isMoneyhubError(err) && err.reason === "validation_error";
}

/** Narrows `err` to a {@link MoneyhubError} with `reason: "jwt_error"`. */
export function isJwtError(err: unknown): err is MoneyhubError {
  return isMoneyhubError(err) && err.reason === "jwt_error";
}
