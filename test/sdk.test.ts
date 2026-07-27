import { describe, it, expect, vi } from "vitest";

import {
  MoneyhubError,
  isMoneyhubError,
  isApiError,
  isRateLimitedError,
  isNetworkError,
  newApiError,
  newConfigError,
  newNetworkError,
} from "../src/core/errors.js";
import { createConfig } from "../src/core/config.js";
import { HttpClient } from "../src/core/http-client.js";
import { MoneyhubClaims, CategoryType } from "../src/auth/claims.js";
import { joinScopes, aisScopes, paymentScopes, Scopes } from "../src/auth/scopes.js";
import { WebhooksService } from "../src/domains/webhooks.js";

// ─── MoneyhubError ─────────────────────────────────────────────────────────

describe("MoneyhubError", () => {
  it("preserves reason, message, status, code, retryAfter", () => {
    const err = newApiError(429, { error: "RATE_LIMITED" }, new Headers({ "Retry-After": "5" }));
    expect(err).toBeInstanceOf(MoneyhubError);
    expect(err.reason).toBe("rate_limited");
    expect(err.status).toBe(429);
    expect(err.code).toBe("RATE_LIMITED");
    expect(err.retryAfter).toBe(5);
  });

  it("marks api_error 500 as retryable", () => {
    const err = newApiError(503, {}, undefined);
    expect(err.isRetryable).toBe(true);
  });

  it("marks api_error 400 as non-retryable", () => {
    const err = newApiError(400, {}, undefined);
    expect(err.isRetryable).toBe(false);
  });

  it("marks network_error as retryable", () => {
    const err = newNetworkError(new Error("ECONNRESET"));
    expect(err.isRetryable).toBe(true);
  });

  it("marks config_error as non-retryable", () => {
    const err = newConfigError("bad config");
    expect(err.isRetryable).toBe(false);
  });

  it("formats message including cause", () => {
    const err = newNetworkError(new Error("ECONNREFUSED"));
    expect(err.message).toContain("ECONNREFUSED");
  });

  it("captures stack trace", () => {
    const err = newConfigError("test");
    expect(err.stack).toBeDefined();
    expect(err.stack).toContain("MoneyhubError");
  });

  it("toJSON returns plain object", () => {
    const err = newApiError(422, { error: "INVALID" }, undefined);
    const json = err.toJSON();
    expect(json.reason).toBe("api_error");
    expect(json.status).toBe(422);
    expect(json.code).toBe("INVALID");
    expect(json.name).toBe("MoneyhubError");
  });

  describe("type guards", () => {
    it("isMoneyhubError returns true for MoneyhubError", () => {
      expect(isMoneyhubError(newConfigError("x"))).toBe(true);
    });

    it("isMoneyhubError returns false for plain Error", () => {
      expect(isMoneyhubError(new Error("x"))).toBe(false);
    });

    it("isApiError narrows correctly", () => {
      expect(isApiError(newApiError(500, {}, undefined))).toBe(true);
      expect(isApiError(newApiError(429, {}, undefined))).toBe(false);
    });

    it("isRateLimitedError narrows correctly", () => {
      expect(isRateLimitedError(newApiError(429, {}, undefined))).toBe(true);
      expect(isRateLimitedError(newApiError(500, {}, undefined))).toBe(false);
    });

    it("isNetworkError narrows correctly", () => {
      expect(isNetworkError(newNetworkError(new Error()))).toBe(true);
      expect(isNetworkError(newConfigError("x"))).toBe(false);
    });
  });
});

// ─── createConfig ──────────────────────────────────────────────────────────

describe("createConfig", () => {
  const key = {} as CryptoKey;

  it("builds a valid config for private_key_jwt", () => {
    const cfg = createConfig("client-1", "production", { privateKey: key, keyId: "k1" });
    expect(cfg.clientId).toBe("client-1");
    expect(cfg.environment).toBe("production");
    expect(cfg.authMethod).toBe("private_key_jwt");
    expect(cfg.timeoutMs).toBe(60_000);
    expect(cfg.maxRetries).toBe(2);
  });

  it("builds a valid config for client_secret_basic", () => {
    const cfg = createConfig("client-2", "sandbox", {
      authMethod: "client_secret_basic",
      clientSecret: "secret",
    });
    expect(cfg.authMethod).toBe("client_secret_basic");
    expect(cfg.clientSecret).toBe("secret");
  });

  it("throws config_error for empty clientId", () => {
    expect(() => createConfig("", "production", { privateKey: key, keyId: "k1" })).toThrow(
      MoneyhubError,
    );
  });

  it("throws config_error when private_key_jwt lacks privateKey", () => {
    const err = (() => {
      try {
        createConfig("c", "production");
      } catch (e) {
        return e;
      }
    })() as MoneyhubError;
    expect(err.reason).toBe("config_error");
  });

  it("throws config_error when client_secret_basic lacks clientSecret", () => {
    const err = (() => {
      try {
        createConfig("c", "production", { authMethod: "client_secret_basic" });
      } catch (e) {
        return e;
      }
    })() as MoneyhubError;
    expect(err.reason).toBe("config_error");
  });

  it("accepts custom identityUrl and apiUrl", () => {
    const cfg = createConfig("c", "sandbox", {
      privateKey: key,
      keyId: "k",
      identityUrl: "https://id.example.com",
      apiUrl: "https://api.example.com",
    });
    expect(cfg.identityUrl).toBe("https://id.example.com");
    expect(cfg.apiUrl).toBe("https://api.example.com");
  });
});

// ─── HttpClient ────────────────────────────────────────────────────────────

describe("HttpClient", () => {
  function makeFetch(
    responses: Array<{ status: number; body?: unknown; headers?: Record<string, string> }>,
  ) {
    let call = 0;
    const fn = vi.fn(async () => {
      const res = responses[call % responses.length];
      call++;
      const bodyStr = JSON.stringify(res?.body ?? "");
      return new Response(bodyStr, {
        status: res?.status ?? 200,
        headers: { "Content-Type": "application/json", ...res?.headers },
      });
    });
    return fn as typeof fn & typeof fetch;
  }

  function makeConfig(fetchImpl: typeof fetch) {
    return createConfig("client-1", "sandbox", {
      authMethod: "client_secret_basic",
      clientSecret: "secret",
      fetch: fetchImpl,
      maxRetries: 2,
      maxRetryAfterMs: 500,
    });
  }

  it("returns decoded response for 200", async () => {
    const fetcher = makeFetch([{ status: 200, body: { data: [{ id: "a1" }] } }]);
    const client = new HttpClient(makeConfig(fetcher));
    const res = await client.request({
      method: "GET",
      baseUrl: "https://api.example.com",
      path: "/accounts",
    });
    expect(res.statusCode).toBe(200);
    expect(res.decodeJson()).toEqual({ data: [{ id: "a1" }] });
  });

  it("throws api_error for 400", async () => {
    const fetcher = makeFetch([{ status: 400, body: { error: "INVALID_REQUEST" } }]);
    const client = new HttpClient(makeConfig(fetcher));
    await expect(
      client.request({ method: "GET", baseUrl: "https://api.example.com", path: "/bad" }),
    ).rejects.toMatchObject({ reason: "api_error", status: 400, code: "INVALID_REQUEST" });
  });

  it("retries on 503 and succeeds on third attempt", async () => {
    const fetcher = makeFetch([
      { status: 503, body: { error: "UNAVAILABLE" } },
      { status: 503, body: { error: "UNAVAILABLE" } },
      { status: 200, body: { ok: true } },
    ]);
    const client = new HttpClient(makeConfig(fetcher));
    const res = await client.request({
      method: "GET",
      baseUrl: "https://api.example.com",
      path: "/flaky",
    });
    expect(res.statusCode).toBe(200);
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it("throws after exhausting retries on persistent 503", async () => {
    const fetcher = makeFetch([{ status: 503 }, { status: 503 }, { status: 503 }]);
    const client = new HttpClient(makeConfig(fetcher));
    await expect(
      client.request({ method: "GET", baseUrl: "https://api.example.com", path: "/broken" }),
    ).rejects.toMatchObject({ reason: "api_error", status: 503 });
    expect(fetcher).toHaveBeenCalledTimes(3); // 1 initial + 2 retries
  });

  it("does not retry on 400", async () => {
    const fetcher = makeFetch([{ status: 400 }, { status: 200 }]);
    const client = new HttpClient(makeConfig(fetcher));
    await expect(
      client.request({ method: "GET", baseUrl: "https://api.example.com", path: "/nope" }),
    ).rejects.toMatchObject({ reason: "api_error" });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("sends Bearer token header", async () => {
    const fetcher = makeFetch([{ status: 200, body: {} }]);
    const client = new HttpClient(makeConfig(fetcher));
    await client.request({
      method: "GET",
      baseUrl: "https://api.example.com",
      path: "/accounts",
      token: "tok-abc",
    });
    const [, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Headers).get("Authorization")).toBe("Bearer tok-abc");
  });

  it("appends query params to URL", async () => {
    const fetcher = makeFetch([{ status: 200, body: {} }]);
    const client = new HttpClient(makeConfig(fetcher));
    await client.request({
      method: "GET",
      baseUrl: "https://api.example.com",
      path: "/transactions",
      query: { fromDate: "2024-01-01", limit: 50 },
    });
    const [url] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("fromDate=2024-01-01");
    expect(url).toContain("limit=50");
  });

  it("sends JSON body with Content-Type header", async () => {
    const fetcher = makeFetch([{ status: 201, body: { id: "tx-1" } }]);
    const client = new HttpClient(makeConfig(fetcher));
    await client.request({
      method: "POST",
      baseUrl: "https://api.example.com",
      path: "/transactions",
      jsonBody: { amount: 100, description: "Test" },
    });
    const [, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Headers).get("Content-Type")).toBe("application/json");
    expect(init.body).toContain('"amount":100');
  });

  it("throws rate_limited on 429 with Retry-After header", async () => {
    const fetcher = makeFetch([
      { status: 429, body: { error: "RATE_LIMITED" }, headers: { "Retry-After": "3" } },
      { status: 429, body: { error: "RATE_LIMITED" }, headers: { "Retry-After": "3" } },
      { status: 429, body: { error: "RATE_LIMITED" }, headers: { "Retry-After": "3" } },
    ]);
    const client = new HttpClient(makeConfig(fetcher));
    await expect(
      client.request({ method: "GET", baseUrl: "https://api.example.com", path: "/x" }),
    ).rejects.toMatchObject({ reason: "rate_limited", retryAfter: 3 });
  });
});

// ─── MoneyhubClaims ────────────────────────────────────────────────────────

describe("MoneyhubClaims", () => {
  it("putSub with empty string sets essential=true, no value", () => {
    const claims = new MoneyhubClaims().putSub("");
    const { id_token } = claims.toJSON();
    expect(id_token["sub"]?.essential).toBe(true);
    expect(id_token["sub"]?.value).toBeUndefined();
  });

  it("putSub with userId sets value", () => {
    const claims = new MoneyhubClaims().putSub("user-123");
    const { id_token } = claims.toJSON();
    expect(id_token["sub"]?.value).toBe("user-123");
  });

  it("putCategoryType sets mh:cat_type", () => {
    const claims = new MoneyhubClaims().putCategoryType(CategoryType.Business);
    const { id_token } = claims.toJSON();
    expect(id_token["mh:cat_type"]?.value).toBe("business");
  });

  it("putPayment sets mh:payment with payload", () => {
    const payload = { amount: 5000, reference: "INV-1" };
    const claims = new MoneyhubClaims().putPayment(payload);
    const { id_token } = claims.toJSON();
    expect(id_token["mh:payment"]?.value).toEqual(payload);
  });

  it("toString() produces valid JSON", () => {
    const json = new MoneyhubClaims().putSub("u1").toString();
    const parsed = JSON.parse(json) as { id_token: unknown };
    expect(parsed.id_token).toBeDefined();
  });

  it("chaining works", () => {
    const claims = new MoneyhubClaims()
      .putSub("u1")
      .putCategoryType("personal")
      .putConnectionId("conn-1");
    const { id_token } = claims.toJSON();
    expect(Object.keys(id_token)).toHaveLength(3);
  });
});

// ─── Scopes ────────────────────────────────────────────────────────────────

describe("scopes", () => {
  it("joinScopes deduplicates", () => {
    const s = joinScopes("openid", "accounts:read", "openid");
    expect(s.split(" ").filter((x) => x === "openid")).toHaveLength(1);
  });

  it("aisScopes returns expected scopes", () => {
    expect(aisScopes()).toBe("openid accounts:read transactions:read");
  });

  it("paymentScopes returns expected scopes", () => {
    expect(paymentScopes()).toBe("openid payment payee:create");
  });

  it("Scopes constants have expected values", () => {
    expect(Scopes.OpenId).toBe("openid");
    expect(Scopes.Payment).toBe("payment");
    expect(Scopes.OfflineAccess).toBe("offline_access");
  });
});

// ─── WebhooksService ───────────────────────────────────────────────────────

describe("WebhooksService", () => {
  const identityUrl = "https://identity.moneyhub.co.uk";
  const noop = vi.fn() as unknown as typeof fetch;

  function makeVerifier() {
    return new WebhooksService(identityUrl, noop);
  }

  it("parses plain JSON webhooks", async () => {
    const body = JSON.stringify({
      id: "newTransactions",
      userId: "user-1",
      connectionId: "conn-1",
      payload: { transactionIds: ["tx-a", "tx-b"] },
    });
    const verifier = makeVerifier();
    const event = await verifier.parse(body);
    expect(event.id).toBe("newTransactions");
    expect(event.userId).toBe("user-1");
    expect(event.connectionId).toBe("conn-1");
    expect((event.payload as { transactionIds: string[] }).transactionIds).toEqual([
      "tx-a",
      "tx-b",
    ]);
  });

  it("parses plain JSON from Buffer/Uint8Array", async () => {
    const body = new TextEncoder().encode(JSON.stringify({ id: "paymentCompleted", userId: "u2" }));
    const verifier = makeVerifier();
    const event = await verifier.parse(body);
    expect(event.id).toBe("paymentCompleted");
  });

  it("throws decode_error for invalid JSON", async () => {
    const verifier = makeVerifier();
    await expect(verifier.parse("not-json-at-all")).rejects.toMatchObject({
      reason: "decode_error",
    });
  });

  it("throws decode_error for JSON missing id", async () => {
    const verifier = makeVerifier();
    await expect(verifier.parse(JSON.stringify({ userId: "u1" }))).rejects.toMatchObject({
      reason: "decode_error",
    });
  });

  it("builds payload from flat JSON when no payload key present", async () => {
    const body = JSON.stringify({ id: "syncCompleted", userId: "u1", accountId: "acc-1" });
    const verifier = makeVerifier();
    const event = await verifier.parse(body);
    expect((event.payload as { accountId: string }).accountId).toBe("acc-1");
  });

  it("exposes raw for unknown fields", async () => {
    const body = JSON.stringify({ id: "unknown", userId: "u", customField: 42 });
    const verifier = makeVerifier();
    const event = await verifier.parse(body);
    expect((event.raw as { customField: number }).customField).toBe(42);
  });
});
