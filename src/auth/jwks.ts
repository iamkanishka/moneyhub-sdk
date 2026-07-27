import type { FetchLike } from "../core/config.js";
import { newApiError, newDecodeError, newJwtError, newNetworkError } from "../core/errors.js";

/**
 * A single JSON Web Key as published in Moneyhub's JWKS
 * (`identityUrl + "/oidc/certs"`). Only the fields needed to reconstruct
 * an RSA public key and match a `kid` are modelled; unknown fields are
 * preserved via `raw` for forward compatibility.
 */
export interface Jwk {
  kid: string;
  kty: string;
  use?: string | undefined;
  alg?: string | undefined;
  n: string;
  e: string;
  /** The complete decoded JWK, including any fields not modelled above. */
  raw: Record<string, unknown>;
}

/** A set of JWKs as returned by the OIDC certs endpoint. */
export interface JwkSet {
  keys: Jwk[];
}

interface SubtleCryptoLike {
  importKey(
    format: "jwk",
    keyData: JsonWebKey,
    algorithm: RsaHashedImportParams,
    extractable: boolean,
    keyUsages: KeyUsage[],
  ): Promise<CryptoKey>;
  verify(
    algorithm: AlgorithmIdentifier,
    key: CryptoKey,
    signature: ArrayBuffer | Uint8Array,
    data: ArrayBuffer | Uint8Array,
  ): Promise<boolean>;
}

function getSubtle(): SubtleCryptoLike {
  const subtle = (globalThis.crypto as Crypto | undefined)?.subtle;
  if (!subtle) {
    throw newJwtError("Web Crypto SubtleCrypto API is not available in this runtime");
  }
  return subtle as unknown as SubtleCryptoLike;
}

/**
 * Reconstructs the RSA public `CryptoKey` represented by `jwk`. Throws a
 * {@link MoneyhubError} (`reason: "jwt_error"`) if `kty` is not `"RSA"`.
 */
export async function jwkToPublicKey(jwk: Jwk): Promise<CryptoKey> {
  if (jwk.kty !== "RSA") {
    throw newJwtError(`unsupported JWK key type: ${jwk.kty}`);
  }

  try {
    return await getSubtle().importKey(
      "jwk",
      { kty: "RSA", n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      true,
      ["verify"],
    );
  } catch (cause) {
    throw newJwtError("could not import JWK as a public key", cause);
  }
}

/** Finds the JWK matching `kid` within `set`. */
export function findKey(set: JwkSet, kid: string): Jwk {
  const key = set.keys.find((k) => k.kid === kid);
  if (!key) {
    throw newJwtError(`no JWKS key found for kid ${kid}`);
  }
  return key;
}

interface CacheEntry {
  set: JwkSet;
  expiresAt: number;
}

const DEFAULT_TTL_MS = 60 * 60 * 1000;

/**
 * Fetches and caches Moneyhub's published JSON Web Key Set.
 *
 * Fetched key sets are cached in-process per `identityUrl` for `ttlMs`
 * (defaulting to 1 hour) to avoid a network round trip on every
 * verification. Safe for concurrent use; concurrent `fetch` calls for an
 * expired/missing entry will each issue their own network request (no
 * request coalescing), matching moneyhub-go's behaviour.
 */
export class JwksCache {
  private readonly entries = new Map<string, CacheEntry>();

  constructor(
    private readonly fetchImpl: FetchLike,
    private readonly ttlMs: number = DEFAULT_TTL_MS,
  ) {
    if (this.ttlMs <= 0) {
      this.ttlMs = DEFAULT_TTL_MS;
    }
  }

  /** Returns the {@link JwkSet} for `identityUrl`, using the cache when fresh. */
  async fetch(identityUrl: string): Promise<JwkSet> {
    const entry = this.entries.get(identityUrl);
    if (entry && Date.now() < entry.expiresAt) {
      return entry.set;
    }
    return this.refresh(identityUrl);
  }

  /** Forces a re-fetch of the JWKS for `identityUrl`, updating the cache. */
  async refresh(identityUrl: string): Promise<JwkSet> {
    let response: Response;
    try {
      response = await this.fetchImpl(`${identityUrl}/oidc/certs`, {
        method: "GET",
        headers: { Accept: "application/json" },
      });
    } catch (cause) {
      throw newNetworkError(cause);
    }

    if (!response.ok) {
      throw newApiError(response.status, undefined, response.headers);
    }

    let parsed: unknown;
    try {
      parsed = await response.json();
    } catch (cause) {
      throw newDecodeError("could not decode JWKS response", cause);
    }

    const set = normalizeJwkSet(parsed);
    this.entries.set(identityUrl, { set, expiresAt: Date.now() + this.ttlMs });
    return set;
  }
}

function normalizeJwkSet(parsed: unknown): JwkSet {
  if (typeof parsed !== "object" || parsed === null || !("keys" in parsed)) {
    throw newDecodeError("JWKS response is missing a keys array");
  }

  const rawKeys = (parsed as Record<string, unknown>)["keys"];
  if (!Array.isArray(rawKeys)) {
    throw newDecodeError("JWKS response keys field is not an array");
  }

  const keys: Jwk[] = rawKeys.map((raw) => {
    if (typeof raw !== "object" || raw === null) {
      throw newDecodeError("JWKS entry is not an object");
    }
    const record = raw as Record<string, unknown>;
    return {
      kid: typeof record.kid === "string" ? record.kid : "",
      kty: typeof record.kty === "string" ? record.kty : "",
      use: typeof record.use === "string" ? record.use : undefined,
      alg: typeof record.alg === "string" ? record.alg : undefined,
      n: typeof record.n === "string" ? record.n : "",
      e: typeof record.e === "string" ? record.e : "",
      raw: record,
    };
  });

  return { keys };
}
