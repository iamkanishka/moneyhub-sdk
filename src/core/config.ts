import { newConfigError } from "./errors.js";
import type { KeyLike } from "../auth/jwt.js";

/** Selects which set of default base URLs a {@link MoneyhubConfig} points at. */
export type Environment = "production" | "sandbox";

export const Environment = {
  /** Points at Moneyhub's live identity and data API hosts. */
  Production: "production",
  /**
   * Points at Moneyhub's test environment, used during development
   * against mock banks. Moneyhub provisions sandbox hosts per client;
   * override `identityUrl`/`apiUrl` explicitly if yours differ from the
   * defaults.
   */
  Sandbox: "sandbox",
} as const satisfies Record<string, Environment>;

/** Selects how the client authenticates itself to Moneyhub's token endpoint. */
export type TokenEndpointAuthMethod = "private_key_jwt" | "client_secret_basic";

export const TokenEndpointAuthMethod = {
  /**
   * Signs a short-lived JWT assertion with the client's own private key
   * (RFC 7523). Required in production.
   */
  PrivateKeyJWT: "private_key_jwt",
  /**
   * Sends the client_id/client_secret via HTTP Basic auth. Permitted in
   * sandbox/early development only.
   */
  ClientSecretBasic: "client_secret_basic",
} as const satisfies Record<string, TokenEndpointAuthMethod>;

const DEFAULT_IDENTITY_URL = "https://identity.moneyhub.co.uk";
const DEFAULT_API_URL = "https://api.moneyhub.co.uk/v3.0";
const DEFAULT_TIMEOUT_MS = 60_000;
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_MAX_RETRY_AFTER_MS = 30_000;

/**
 * A subset of the Fetch API this SDK depends on. Satisfied by the global
 * `fetch` in Node 18+, browsers, Deno, Bun, and Cloudflare Workers, or by
 * any spec-compliant polyfill/wrapper (e.g. for request/response logging
 * in tests).
 */
export type FetchLike = typeof fetch;

/**
 * Carries everything needed to talk to the Moneyhub Open Finance API:
 * which environment to target, the OAuth2 client identity, and the key
 * material used to authenticate that client.
 *
 * Construct one with {@link createConfig}, then pass it to every domain
 * service's constructor (or to {@link MoneyhubClient}).
 */
export interface MoneyhubConfig {
  readonly environment: Environment;

  readonly identityUrl: string;
  readonly apiUrl: string;

  readonly clientId: string;
  readonly clientSecret?: string | undefined;

  /**
   * Required when `authMethod` is `"private_key_jwt"` (the default): the
   * client's own RSA private key, as registered with Moneyhub when the
   * client/software certificate was created. Accepts a Web Crypto
   * `CryptoKey`, a Node `KeyObject`, or PKCS#8 PEM text - see
   * {@link KeyLike}.
   */
  readonly privateKey?: KeyLike | undefined;
  readonly keyId?: string | undefined;

  readonly redirectUri?: string | undefined;

  readonly authMethod: TokenEndpointAuthMethod;

  /**
   * The fetch implementation used for every request. Defaults to the
   * global `fetch`. Override to inject logging, custom dispatchers
   * (undici `Agent`/proxy), or a mock for tests.
   */
  readonly fetch: FetchLike;

  /** Per-request timeout. Defaults to 60s. */
  readonly timeoutMs: number;

  /**
   * Bounds how many times a request is retried on 429/5xx responses or
   * transient network errors. Defaults to 2.
   */
  readonly maxRetries: number;

  /**
   * Caps how long a single Retry-After driven sleep may last, bounding
   * worst-case latency from a single call. Defaults to 30s.
   */
  readonly maxRetryAfterMs: number;
}

/** Options accepted by {@link createConfig}. */
export interface MoneyhubConfigOptions {
  identityUrl?: string;
  apiUrl?: string;
  clientSecret?: string;
  privateKey?: KeyLike;
  keyId?: string;
  authMethod?: TokenEndpointAuthMethod;
  redirectUri?: string;
  fetch?: FetchLike;
  timeoutMs?: number;
  maxRetries?: number;
  maxRetryAfterMs?: number;
}

/**
 * Builds a {@link MoneyhubConfig} for `clientId` in the given
 * environment. Throws a {@link MoneyhubError} (`reason: "config_error"`)
 * if the resulting configuration is invalid - for example if
 * `authMethod` is `"private_key_jwt"` (the default) and no `privateKey`
 * was supplied.
 *
 * ```ts
 * const config = createConfig("my-client-id", "production", {
 *   privateKey: await importPrivateKeyPem(pem),
 *   keyId: "key-1",
 *   redirectUri: "https://myapp.example.com/callback",
 * });
 * ```
 */
export function createConfig(
  clientId: string,
  environment: Environment,
  options: MoneyhubConfigOptions = {},
): MoneyhubConfig {
  if (!clientId) {
    throw newConfigError("clientId must not be empty");
  }

  if (environment !== "production" && environment !== "sandbox") {
    throw newConfigError(
      `invalid environment "${String(environment)}", expected "production" or "sandbox"`,
    );
  }

  const authMethod = options.authMethod ?? "private_key_jwt";

  const config: MoneyhubConfig = {
    environment,
    identityUrl: options.identityUrl ?? DEFAULT_IDENTITY_URL,
    apiUrl: options.apiUrl ?? DEFAULT_API_URL,
    clientId,
    clientSecret: options.clientSecret,
    privateKey: options.privateKey,
    keyId: options.keyId,
    redirectUri: options.redirectUri,
    authMethod,
    fetch: options.fetch ?? globalThis.fetch,
    timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    maxRetries: options.maxRetries ?? DEFAULT_MAX_RETRIES,
    maxRetryAfterMs: options.maxRetryAfterMs ?? DEFAULT_MAX_RETRY_AFTER_MS,
  };

  validateConfig(config);
  return config;
}

function validateConfig(config: MoneyhubConfig): void {
  switch (config.authMethod) {
    case "private_key_jwt":
      if (!config.privateKey) {
        throw newConfigError(
          'authMethod "private_key_jwt" requires a privateKey (pass privateKey in options)',
        );
      }
      if (!config.keyId) {
        throw newConfigError(
          'authMethod "private_key_jwt" requires a keyId (pass keyId in options)',
        );
      }
      break;
    case "client_secret_basic":
      if (!config.clientSecret) {
        throw newConfigError(
          'authMethod "client_secret_basic" requires a clientSecret (pass clientSecret in options)',
        );
      }
      break;
    default:
      throw newConfigError(`invalid authMethod "${String(config.authMethod)}"`);
  }

  if (typeof config.fetch !== "function") {
    throw newConfigError("fetch must be a function (the global fetch or a compatible polyfill)");
  }
}
