import type { MoneyhubConfig } from "../core/config.js";
import { newValidationError } from "../core/errors.js";
import { HttpClient } from "../core/http-client.js";
import type { MoneyhubClaims } from "./claims.js";
import { MoneyhubClaims as MoneyhubClaimsImpl } from "./claims.js";
import { verifyIdToken, type VerifiedClaims } from "./id-token.js";
import { JwksCache } from "./jwks.js";
import { signClientAssertion } from "./jwt.js";

/** The result of any token-issuing call (code exchange, client_credentials, or refresh_token). */
export interface TokenSet {
  accessToken: string;
  idToken?: string | undefined;
  refreshToken?: string | undefined;
  tokenType: string;
  expiresIn?: number | undefined;
  scope?: string | undefined;
}

interface RawTokenResponse {
  access_token: string;
  id_token?: string;
  refresh_token?: string;
  token_type: string;
  expires_in?: number;
  scope?: string;
}

/** The result of a successful Pushed Authorisation Request. */
export interface ParResult {
  requestUri: string;
  expiresIn: number;
  /** A ready-to-use authorisation URL embedding `requestUri`. */
  url: string;
}

/** Configures {@link AuthService.buildAuthorisationUrl} and {@link AuthService.pushAuthorisationRequest}. */
export interface AuthorisationUrlOptions {
  /** Required: a space-delimited scope string, e.g. from `aisScopes()` or `joinScopes(...)`. */
  scope: string;

  /** Embedded as the `claims` parameter, if provided. */
  claims?: MoneyhubClaims;

  /** An opaque value round-tripped back on redirect. A random value is generated if omitted. */
  state?: string;

  /** Overrides `config.redirectUri` for this request, if provided. */
  redirectUri?: string;

  /** Defaults to `"code"` if omitted. */
  responseType?: string;
}

/**
 * Implements Moneyhub's OpenID Connect authentication flows: Pushed
 * Authorisation Requests, authorisation URL building, authorisation code
 * exchange, client_credentials tokens for ongoing per-user access,
 * refresh tokens, private_key_jwt client assertions, and id_token /
 * webhook JWT verification against Moneyhub's published JWKS.
 */
export class AuthService {
  private readonly client: HttpClient;
  private readonly jwksCacheInstance: JwksCache;

  constructor(private readonly config: MoneyhubConfig) {
    this.client = new HttpClient(config);
    this.jwksCacheInstance = new JwksCache(config.fetch);
  }

  /**
   * Sends a Pushed Authorisation Request (PAR) to `/oidc/request` and
   * returns the `request_uri` to embed in the authorisation URL,
   * alongside a ready-to-use full URL.
   *
   * PAR keeps sensitive parameters (notably `claims`, which can be large
   * and contain payment payloads) off of the browser's URL bar entirely:
   * only an opaque `request_uri` reference is exposed client-side.
   */
  async pushAuthorisationRequest(options: AuthorisationUrlOptions): Promise<ParResult> {
    const params = this.buildAuthParams(options);

    const req = await this.buildClientAuthenticatedRequest(
      params,
      `${this.config.identityUrl}/oidc/request`,
      "/oidc/request",
    );

    const response = await this.client.request(req);
    const decoded = response.decodeJson<{ request_uri: string; expires_in: number }>();
    if (!decoded) {
      throw newValidationError("PAR response body was empty");
    }

    return {
      requestUri: decoded.request_uri,
      expiresIn: decoded.expires_in,
      url: this.buildAuthorisationUrlFromRequestUri(decoded.request_uri),
    };
  }

  /** Builds a `/oidc/auth` URL backed by a PAR `request_uri` (as returned by {@link pushAuthorisationRequest}). */
  buildAuthorisationUrlFromRequestUri(requestUri: string): string {
    const q = new URLSearchParams();
    q.set("client_id", this.config.clientId);
    q.set("request_uri", requestUri);
    return `${this.config.identityUrl}/oidc/auth?${q.toString()}`;
  }

  /**
   * Builds a `/oidc/auth` authorisation URL with parameters inline (no
   * PAR). Prefer {@link pushAuthorisationRequest} when the claims payload
   * is large or sensitive.
   */
  buildAuthorisationUrl(options: AuthorisationUrlOptions): string {
    const params = this.buildAuthParams(options);
    return `${this.config.identityUrl}/oidc/auth?${params.toString()}`;
  }

  /**
   * Exchanges an authorisation code (returned to `redirectUri`) for
   * tokens at `/oidc/token`, using the `authorization_code` grant.
   */
  async exchangeCode(code: string, redirectUri?: string): Promise<TokenSet> {
    const resolvedRedirectUri = redirectUri ?? this.config.redirectUri ?? "";

    const params = new URLSearchParams();
    params.set("grant_type", "authorization_code");
    params.set("code", code);
    params.set("redirect_uri", resolvedRedirectUri);

    return this.requestToken(params);
  }

  /**
   * Fetches a client_credentials token scoped to a specific Moneyhub
   * user (via the `sub` claim) for ongoing data access. Pass
   * `userId === ""` (or omit it) to fetch an unscoped application-level
   * token (e.g. for catalog/discovery endpoints).
   */
  async tokenForUser(userId = "", scope = ""): Promise<TokenSet> {
    const params = new URLSearchParams();
    params.set("grant_type", "client_credentials");
    if (scope) {
      params.set("scope", scope);
    }

    if (userId) {
      const claims = new MoneyhubClaimsImpl().putSub(userId);
      params.set("claims", claims.toString());
    }

    return this.requestToken(params);
  }

  /**
   * Exchanges a refresh_token for a fresh {@link TokenSet}, using the
   * refresh_token grant. Requires the original authorisation to have
   * included `offline_access`.
   */
  async refreshToken(refreshToken: string): Promise<TokenSet> {
    const params = new URLSearchParams();
    params.set("grant_type", "refresh_token");
    params.set("refresh_token", refreshToken);

    return this.requestToken(params);
  }

  /**
   * Exposes this service's JWKS cache, so other domain services (notably
   * webhooks) can verify JWS payloads against the same cached key set
   * without a second fetch.
   */
  get jwksCache(): JwksCache {
    return this.jwksCacheInstance;
  }

  /** Verifies `idToken`'s signature against this service's JWKS cache and checks `aud`/`exp`. */
  async verifyIdToken(idToken: string): Promise<VerifiedClaims> {
    return verifyIdToken(
      this.jwksCacheInstance,
      this.config.identityUrl,
      this.config.clientId,
      idToken,
    );
  }

  private buildAuthParams(options: AuthorisationUrlOptions): URLSearchParams {
    if (!options.scope) {
      throw newValidationError("AuthorisationUrlOptions.scope is required");
    }

    const state = options.state ?? generateState();
    const redirectUri = options.redirectUri ?? this.config.redirectUri ?? "";
    const responseType = options.responseType ?? "code";

    const params = new URLSearchParams();
    params.set("client_id", this.config.clientId);
    params.set("response_type", responseType);
    params.set("redirect_uri", redirectUri);
    params.set("scope", options.scope);
    params.set("state", state);

    if (options.claims) {
      params.set("claims", options.claims.toString());
    }

    return params;
  }

  /**
   * Builds a request for a POST to `path` against the identity host,
   * applying whichever client authentication method
   * `config.authMethod` selects:
   *
   * - `private_key_jwt`: signs a `client_assertion` and adds it (plus
   *   `client_assertion_type`) to the form body.
   * - `client_secret_basic`: leaves the form body as-is and sets HTTP
   *   Basic auth on the request.
   *
   * `tokenEndpoint` is the full URL used as the `aud` claim when signing
   * a client assertion (PAR and the token endpoint use different URLs,
   * so callers pass the one that applies).
   */
  private async buildClientAuthenticatedRequest(
    params: URLSearchParams,
    tokenEndpoint: string,
    path: string,
  ): Promise<Parameters<HttpClient["request"]>[0]> {
    const base = {
      method: "POST" as const,
      baseUrl: this.config.identityUrl,
      path,
    };

    if (this.config.authMethod === "private_key_jwt") {
      if (!this.config.privateKey || !this.config.keyId) {
        throw newValidationError(
          'authMethod "private_key_jwt" requires privateKey and keyId in config',
        );
      }

      const assertion = await signClientAssertion(
        this.config.privateKey,
        this.config.keyId,
        this.config.clientId,
        tokenEndpoint,
      );

      const body = new URLSearchParams(params);
      body.set("client_id", this.config.clientId);
      body.set("client_assertion_type", "urn:ietf:params:oauth:client-assertion-type:jwt-bearer");
      body.set("client_assertion", assertion);

      return { ...base, formBody: body };
    }

    // client_secret_basic
    return {
      ...base,
      formBody: params,
      basicAuth: { user: this.config.clientId, pass: this.config.clientSecret ?? "" },
    };
  }

  private async requestToken(params: URLSearchParams): Promise<TokenSet> {
    const req = await this.buildClientAuthenticatedRequest(
      params,
      `${this.config.identityUrl}/oidc/token`,
      "/oidc/token",
    );

    const response = await this.client.request(req);
    const raw = response.decodeJson<RawTokenResponse>();
    if (!raw) {
      throw newValidationError("token response body was empty");
    }

    return {
      accessToken: raw.access_token,
      idToken: raw.id_token,
      refreshToken: raw.refresh_token,
      tokenType: raw.token_type,
      expiresIn: raw.expires_in,
      scope: raw.scope,
    };
  }
}

function generateState(): string {
  const buf = new Uint8Array(16);
  globalThis.crypto.getRandomValues(buf);
  let binary = "";
  for (const byte of buf) {
    binary += String.fromCharCode(byte);
  }
  const base64 = typeof btoa === "function" ? btoa(binary) : Buffer.from(buf).toString("base64");
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
