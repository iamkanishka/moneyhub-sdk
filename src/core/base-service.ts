import type { MoneyhubConfig } from "./config.js";
import { HttpClient, type MoneyhubRequest, type MoneyhubResponse } from "./http-client.js";

/**
 * Base class for every domain service. Wraps {@link HttpClient} with the
 * `config.apiUrl` base, so domain services only need to specify the
 * path, method, and body.
 *
 * Not part of the public API surface directly - each domain module
 * exposes its own `XyzService` extending this with typed methods.
 */
export abstract class BaseService {
  protected readonly httpClient: HttpClient;

  constructor(protected readonly config: MoneyhubConfig) {
    this.httpClient = new HttpClient(config);
  }

  protected request(
    req: Omit<MoneyhubRequest, "baseUrl"> & { baseUrl?: string },
  ): Promise<MoneyhubResponse> {
    return this.httpClient.request({ baseUrl: this.config.apiUrl, ...req });
  }
}

/** Decodes a `{ data: T[] }` envelope, the shape used by every list endpoint. */
export function decodeListEnvelope<T>(response: MoneyhubResponse): T[] {
  const decoded = response.decodeJson<{ data?: T[] }>();
  return decoded?.data ?? [];
}

/** Builds a `URLSearchParams` from a plain object, skipping `undefined` values. */
export function toQuery(
  params: Record<string, string | number | boolean | undefined>,
): URLSearchParams {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      query.set(key, String(value));
    }
  }
  return query;
}
