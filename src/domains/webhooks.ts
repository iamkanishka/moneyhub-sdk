import { newDecodeError } from "../core/errors.js";
import { JwksCache } from "../auth/jwks.js";
import { verifyJws } from "../auth/id-token.js";

/**
 * A parsed, verified Moneyhub webhook event. Both plain-JSON and signed
 * JWT deliveries are normalised into this shape.
 */
export interface WebhookEvent {
  /**
   * The event identifier, typically one of the known event ids:
   * `newTransactions`, `paymentCompleted`, `affordabilityReportSuccess`,
   * `balanceThreshold`, etc. See the Moneyhub documentation for the
   * complete list.
   */
  id?: string | undefined;

  /** The Moneyhub `userId` associated with this event. */
  userId?: string | undefined;

  /** The connection id associated with this event, where applicable. */
  connectionId?: string | undefined;

  /**
   * The event-specific payload fields (e.g. `transactionIds` for
   * `newTransactions`). When the delivery used a nested `payload` key,
   * this is its value; otherwise it contains every field from the
   * delivery except `id` / `userId` / `connectionId`.
   */
  payload: Record<string, unknown>;

  /**
   * The complete decoded event (all fields from the JWT payload or JSON
   * body), for access to any field not otherwise modelled above.
   */
  raw: Record<string, unknown>;
}

/**
 * Parses and verifies incoming Moneyhub webhook deliveries.
 *
 * Moneyhub can deliver webhooks as plain JSON or as a compact JWS
 * (a Security Event Token-style payload) — which one arrives depends on
 * how the webhook endpoint was configured. {@link parse} detects which
 * shape was sent, verifies the signature when present, and returns a
 * {@link WebhookEvent}.
 *
 * Moneyhub's delivery has a 5-second response timeout and makes at most
 * one retry; your endpoint must acknowledge quickly (return `200`
 * immediately and do slow processing afterwards) or events will be
 * dropped.
 *
 * ```ts
 * // Express example
 * app.post("/webhook", express.raw({ type: "*" }), async (req, res) => {
 *   res.sendStatus(200);                         // ack immediately
 *   const event = await verifier.parse(req.body);
 *   await processEvent(event);
 * });
 * ```
 *
 * ## Known event ids
 *
 * **Financial data:** `newTransactions`, `updatedTransactions`,
 * `deletedTransactions`, `restoredTransactions`, `deletedAccount`,
 * `syncCompleted`, `postConnectionEnrichmentCompleted`
 *
 * **Payments:** `paymentCompleted`, `paymentPending`, `paymentError`
 *
 * **Decisioning:** `affordabilityReportSuccess`,
 * `affordabilityReportFailure`
 *
 * **Nudges:** `addFirstConnection`, `balanceThreshold`,
 * `reauthReminder`, `refreshReminder`
 */
export class WebhooksService {
  private readonly jwksCache: JwksCache;

  constructor(
    private readonly identityUrl: string,
    fetchImpl: typeof fetch,
    jwksCache?: JwksCache,
  ) {
    this.jwksCache = jwksCache ?? new JwksCache(fetchImpl);
  }

  /**
   * Parses and verifies a raw webhook request body (`Buffer`,
   * `Uint8Array`, or string — whatever your HTTP framework gives you).
   *
   * - If `rawBody` looks like a compact JWS (three dot-separated
   *   segments) it is verified against Moneyhub's published JWKS exactly
   *   like an `id_token`. Throws a {@link MoneyhubError} with
   *   `reason: "jwt_error"` on verification failure.
   * - If `rawBody` is plain JSON it is parsed without signature
   *   verification. Apply transport-layer verification (TLS +
   *   a shared-secret header) for plain-JSON endpoints.
   */
  async parse(rawBody: string | Uint8Array | ArrayBuffer): Promise<WebhookEvent> {
    const body = normaliseBody(rawBody).trim();

    if (isJwtShaped(body)) {
      return this.parseJwt(body);
    }
    return parseJson(body);
  }

  private async parseJwt(jwt: string): Promise<WebhookEvent> {
    const claims = await verifyJws(this.jwksCache, this.identityUrl, jwt);
    return eventFromMap(claims);
  }
}

function normaliseBody(raw: string | Uint8Array | ArrayBuffer): string {
  if (typeof raw === "string") return raw;
  return new TextDecoder().decode(raw);
}

function isJwtShaped(body: string): boolean {
  return body.split(".").length === 3;
}

function parseJson(body: string): WebhookEvent {
  let decoded: unknown;
  try {
    decoded = JSON.parse(body);
  } catch (cause) {
    throw newDecodeError("webhook body is not valid JSON", cause);
  }

  if (typeof decoded !== "object" || decoded === null || Array.isArray(decoded)) {
    throw newDecodeError("webhook body must be a JSON object");
  }

  const raw = decoded as Record<string, unknown>;
  if (!("id" in raw)) {
    throw newDecodeError('webhook JSON missing required "id" field');
  }

  return eventFromMap(raw);
}

function eventFromMap(raw: Record<string, unknown>): WebhookEvent {
  const event: WebhookEvent = { raw, payload: {} };

  if (typeof raw["id"] === "string") event.id = raw["id"];
  if (typeof raw["userId"] === "string") event.userId = raw["userId"];
  if (typeof raw["connectionId"] === "string") event.connectionId = raw["connectionId"];

  if (
    typeof raw["payload"] === "object" &&
    raw["payload"] !== null &&
    !Array.isArray(raw["payload"])
  ) {
    event.payload = raw["payload"] as Record<string, unknown>;
  } else {
    const payload: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(raw)) {
      if (k !== "id" && k !== "userId" && k !== "connectionId") {
        payload[k] = v;
      }
    }
    event.payload = payload;
  }

  return event;
}
