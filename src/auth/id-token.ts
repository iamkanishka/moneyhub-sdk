import { newDecodeError, newJwtError } from "../core/errors.js";
import type { JwksCache } from "./jwks.js";
import { findKey, jwkToPublicKey } from "./jwks.js";

/** The decoded, signature-verified payload of a JWS (an id_token or a JWT-delivered webhook). */
export type VerifiedClaims = Record<string, unknown>;

/** Returns the string value of `key` in `claims`, or `undefined` if absent or not a string. */
export function claimString(claims: VerifiedClaims, key: string): string | undefined {
  const value = claims[key];
  return typeof value === "string" ? value : undefined;
}

interface SubtleCryptoLike {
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
 * Verifies the signature on a compact JWS against the JWKS published at
 * `identityUrl`, using `cache` to avoid refetching the key set on every
 * call. It is the shared primitive behind both id_token verification
 * ({@link verifyIdToken}) and webhook JWT verification.
 *
 * `verifyJws` only checks the cryptographic signature and that the
 * JWK's `kid` is present in the JWKS; it does not check `aud`/`exp` -
 * callers that need those checks (such as {@link verifyIdToken}) perform
 * them afterward.
 */
export async function verifyJws(
  cache: JwksCache,
  identityUrl: string,
  jws: string,
): Promise<VerifiedClaims> {
  const parts = jws.split(".");
  if (parts.length !== 3) {
    throw newJwtError("JWS is not well-formed (expected 3 dot-separated parts)");
  }
  const [headerPart, payloadPart, signaturePart] = parts as [string, string, string];

  const header = decodeJsonSegment<{ kid?: string; alg?: string }>(
    headerPart,
    "could not decode JWS header",
    "could not parse JWS header",
  );
  if (!header.kid) {
    throw newJwtError("JWS header missing kid");
  }

  const set = await cache.fetch(identityUrl);
  const jwk = findKey(set, header.kid);
  const publicKey = await jwkToPublicKey(jwk);

  const signingInput = `${headerPart}.${payloadPart}`;
  const signature = base64UrlDecode(signaturePart, "could not decode JWS signature");

  let valid: boolean;
  try {
    valid = await getSubtle().verify(
      "RSASSA-PKCS1-v1_5",
      publicKey,
      signature,
      new TextEncoder().encode(signingInput),
    );
  } catch (cause) {
    throw newJwtError("JWS signature verification failed", cause);
  }
  if (!valid) {
    throw newJwtError("JWS signature verification failed");
  }

  return decodeJsonSegment<VerifiedClaims>(
    payloadPart,
    "could not decode JWS payload",
    "JWS payload is not valid JSON",
  );
}

/**
 * Verifies the signature on a compact JWS id_token against the JWKS
 * published at `identityUrl`, and additionally checks that `aud`
 * includes `clientId` and that `exp` has not passed.
 */
export async function verifyIdToken(
  cache: JwksCache,
  identityUrl: string,
  clientId: string,
  idToken: string,
): Promise<VerifiedClaims> {
  const claims = await verifyJws(cache, identityUrl, idToken);
  validateAudience(claims, clientId);
  validateExpiry(claims);
  return claims;
}

function validateAudience(claims: VerifiedClaims, clientId: string): void {
  const aud = claims["aud"];

  if (typeof aud === "string" && aud === clientId) return;
  if (Array.isArray(aud) && aud.some((a) => typeof a === "string" && a === clientId)) return;

  throw newJwtError("id_token aud does not include this client_id");
}

function validateExpiry(claims: VerifiedClaims): void {
  const exp = claims["exp"];
  if (typeof exp !== "number") {
    throw newJwtError("id_token missing or invalid exp claim");
  }
  if (exp * 1000 < Date.now()) {
    throw newJwtError("id_token has expired");
  }
}

function decodeJsonSegment<T>(segment: string, decodeMessage: string, parseMessage: string): T {
  const bytes = base64UrlDecode(segment, decodeMessage);
  const text = new TextDecoder().decode(bytes);
  try {
    return JSON.parse(text) as T;
  } catch (cause) {
    throw newDecodeError(parseMessage, cause);
  }
}

function base64UrlDecode(input: string, errorMessage: string): Uint8Array {
  try {
    const padded = input.replace(/-/g, "+").replace(/_/g, "/");
    const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
    const binary =
      typeof atob === "function"
        ? atob(padded + pad)
        : Buffer.from(padded + pad, "base64").toString("binary");
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch (cause) {
    throw newJwtError(errorMessage, cause);
  }
}
