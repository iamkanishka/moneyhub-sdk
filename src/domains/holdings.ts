import { BaseService, decodeListEnvelope } from "../core/base-service.js";

/** A single investment holding within an account. */
export interface Holding {
  id: string;
  isin?: string;
  name?: string;
  [key: string]: unknown;
}

/**
 * Implements investment account holdings access, with ISIN code matching
 * against a reference database to enrich each holding with identified
 * security details.
 *
 * See https://docs.moneyhubenterprise.com/docs/isin-code-matching.
 */
export class HoldingsService extends BaseService {
  /** Lists raw holdings for an investment account, as reported by the provider. */
  async list(token: string, accountId: string): Promise<Holding[]> {
    const response = await this.request({
      method: "GET",
      path: `/accounts/${accountId}/holdings`,
      token,
    });
    return decodeListEnvelope<Holding>(response);
  }

  /**
   * Lists holdings for an investment account enriched with matched ISIN
   * codes and identified security metadata, where a match was found.
   */
  async listWithMatches(token: string, accountId: string): Promise<Record<string, unknown>[]> {
    const response = await this.request({
      method: "GET",
      path: `/accounts/${accountId}/holdings-with-matches`,
      token,
    });
    return decodeListEnvelope<Record<string, unknown>>(response);
  }

  /** Fetches a single holding (with matched ISIN data) by id. */
  async get(token: string, accountId: string, holdingId: string): Promise<Record<string, unknown>> {
    const response = await this.request({
      method: "GET",
      path: `/accounts/${accountId}/holdings/${holdingId}`,
      token,
    });
    return response.decodeJson<Record<string, unknown>>() as Record<string, unknown>;
  }
}
