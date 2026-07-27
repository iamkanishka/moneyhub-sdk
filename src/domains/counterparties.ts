import { BaseService, decodeListEnvelope, toQuery } from "../core/base-service.js";

/** A merchant/payee/payer identified behind one or more transactions. */
export interface Counterparty {
  id: string;
  name?: string;
  [key: string]: unknown;
}

/** Filters {@link CounterpartiesService.list}. */
export interface CounterpartyListOptions {
  limit?: number;
}

/**
 * Implements counterparty data access: the merchant/payee/payer
 * identified behind a transaction, including logos, categories, and an
 * explicit "is this a recognised business" check.
 *
 * See https://docs.moneyhubenterprise.com/docs/counterparties and
 * https://docs.moneyhubenterprise.com/docs/counterparties-check. This
 * wraps the V3 counterparties API (V2 is deprecated by Moneyhub).
 */
export class CounterpartiesService extends BaseService {
  /** Lists known counterparties for the user identified by `token`. */
  async list(token: string, options: CounterpartyListOptions = {}): Promise<Counterparty[]> {
    const response = await this.request({
      method: "GET",
      path: "/counterparties",
      token,
      query: toQuery({ limit: options.limit && options.limit > 0 ? options.limit : undefined }),
    });
    return decodeListEnvelope<Counterparty>(response);
  }

  /** Fetches a single counterparty by id. */
  async get(token: string, counterpartyId: string): Promise<Counterparty> {
    const response = await this.request({
      method: "GET",
      path: `/counterparties/${counterpartyId}`,
      token,
    });
    return response.decodeJson<Counterparty>() as Counterparty;
  }

  /**
   * Checks whether a free-text name/identifier corresponds to a
   * recognised counterparty/business - useful for validating a payee
   * name before creating a payment.
   */
  async check(token: string, name: string): Promise<Record<string, unknown>> {
    const response = await this.request({
      method: "GET",
      path: "/counterparties-check",
      token,
      query: new URLSearchParams({ name }),
    });
    return response.decodeJson<Record<string, unknown>>() as Record<string, unknown>;
  }
}
