import { newJwtError } from "../core/errors.js";

/**
 * Accepts either a pre-parsed Node `KeyObject` / Web Crypto `CryptoKey`,
 * or raw PEM text (PKCS#1 or PKCS#8), so callers can pass whatever form
 * is convenient for their runtime. Use {@link importPrivateKeyPem} to
 * convert PEM to a `CryptoKey` once at startup if you'd rather pay the
 * import cost a single time.
 */
export type KeyLike = CryptoKey | NodeKeyObjectLike | string;

/**
 * Structural type for Node's `crypto.KeyObject`, avoided as a hard
 * dependency so this package has no Node-only types in its public API
 * surface for browser/edge consumers.
 */
export interface NodeKeyObjectLike {
  readonly type: "private" | "public" | "secret";
  export(options: { type: "pkcs1" | "pkcs8"; format: "pem" }): string | Buffer;
}

interface SubtleCryptoLike {
  importKey(
    format: "pkcs8",
    keyData: ArrayBuffer | Uint8Array,
    algorithm: RsaHashedImportParams,
    extractable: boolean,
    keyUsages: KeyUsage[],
  ): Promise<CryptoKey>;
  sign(
    algorithm: AlgorithmIdentifier,
    key: CryptoKey,
    data: ArrayBuffer | Uint8Array,
  ): Promise<ArrayBuffer>;
}

function getSubtle(): SubtleCryptoLike {
  const subtle = (globalThis.crypto as Crypto | undefined)?.subtle;
  if (!subtle) {
    throw newJwtError(
      "Web Crypto SubtleCrypto API is not available in this runtime; " +
        "Node 18+, browsers, Deno, Bun, and Cloudflare Workers are supported",
    );
  }
  return subtle as unknown as SubtleCryptoLike;
}

/**
 * Parses a PEM-encoded RSA private key (PKCS#8; convert PKCS#1 with
 * `openssl pkcs8 -topk8 -nocrypt` if needed) into a Web Crypto
 * `CryptoKey` suitable for {@link KeyLike}.
 *
 * Doing this once at startup (rather than passing PEM text on every
 * call) avoids re-parsing the key on every signing operation.
 */
export async function importPrivateKeyPem(pem: string): Promise<CryptoKey> {
  const der = pemToDer(pem);
  try {
    return await getSubtle().importKey(
      "pkcs8",
      der,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["sign"],
    );
  } catch (cause) {
    throw newJwtError("could not import private key (expected PKCS#8 PEM)", cause);
  }
}

function pemToDer(pem: string): Uint8Array {
  const base64 = pem
    .replace(/-----BEGIN [^-]+-----/, "")
    .replace(/-----END [^-]+-----/, "")
    .replace(/\s+/g, "");

  if (!base64) {
    throw newJwtError("could not decode PEM block");
  }

  const binary =
    typeof atob === "function" ? atob(base64) : Buffer.from(base64, "base64").toString("binary");
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function resolveCryptoKey(key: KeyLike): Promise<CryptoKey> {
  if (typeof key === "string") {
    return importPrivateKeyPem(key);
  }
  if (isNodeKeyObject(key)) {
    const pem = key.export({ type: "pkcs8", format: "pem" });
    return importPrivateKeyPem(typeof pem === "string" ? pem : pem.toString("utf-8"));
  }
  return key;
}

function isNodeKeyObject(key: KeyLike): key is NodeKeyObjectLike {
  return (
    typeof key === "object" &&
    key !== null &&
    "type" in key &&
    "export" in key &&
    typeof key.export === "function"
  );
}

/**
 * Signs `claims` as a compact JWS using RS256, embedding `kid` in the
 * header. This is the sole signing primitive used for both
 * private_key_jwt client assertions and signed request objects.
 */
async function signRS256(
  key: KeyLike,
  kid: string,
  claims: Record<string, unknown>,
): Promise<string> {
  const header = { alg: "RS256", kid, typ: "JWT" };

  const headerJson = JSON.stringify(header);
  const claimsJson = JSON.stringify(claims);

  const signingInput = `${base64UrlEncode(headerJson)}.${base64UrlEncode(claimsJson)}`;

  const cryptoKey = await resolveCryptoKey(key);

  let signature: ArrayBuffer;
  try {
    signature = await getSubtle().sign(
      "RSASSA-PKCS1-v1_5",
      cryptoKey,
      new TextEncoder().encode(signingInput),
    );
  } catch (cause) {
    throw newJwtError("could not sign JWT", cause);
  }

  return `${signingInput}.${base64UrlEncodeBytes(new Uint8Array(signature))}`;
}

function base64UrlEncode(input: string): string {
  return base64UrlEncodeBytes(new TextEncoder().encode(input));
}

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  const base64 = typeof btoa === "function" ? btoa(binary) : Buffer.from(bytes).toString("base64");
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function generateJti(): string {
  const buf = new Uint8Array(16);
  globalThis.crypto.getRandomValues(buf);
  return base64UrlEncodeBytes(buf);
}

/**
 * Signs a private_key_jwt client assertion for the token endpoint, per
 * RFC 7523 / OIDC: the assertion asserts the client's own identity to
 * itself as audience.
 */
export async function signClientAssertion(
  key: KeyLike,
  kid: string,
  clientId: string,
  tokenEndpoint: string,
): Promise<string> {
  const jti = generateJti();
  const now = Math.floor(Date.now() / 1000);

  const claims = {
    iss: clientId,
    sub: clientId,
    aud: tokenEndpoint,
    jti,
    iat: now,
    exp: now + 60,
  };

  return signRS256(key, kid, claims);
}

/**
 * Signs an arbitrary claims map as a compact JWS, used for signed
 * request objects (the `request` parameter sent to `/oidc/auth`,
 * `/oidc/request`, and payment/payee creation endpoints that require a
 * signed request body).
 */
export async function signRequestObject(
  key: KeyLike,
  kid: string,
  claims: Record<string, unknown>,
): Promise<string> {
  return signRS256(key, kid, claims);
}
