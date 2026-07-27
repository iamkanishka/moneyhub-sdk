import { BaseService, decodeListEnvelope, toQuery } from "../core/base-service.js";

/** Filters {@link GlobalCounterpartiesService.list}. */
export interface GlobalCounterpartyListOptions {
  /** A free-text search term (e.g. a merchant name). */
  query?: string;
  limit?: number;
}

/**
 * Implements access to Moneyhub's shared, user-independent reference
 * database of known merchants/businesses, as distinct from
 * {@link "../domains/counterparties.js".CounterpartiesService}
 * (counterparties seen in a specific user's transaction history).
 */
export class GlobalCounterpartiesService extends BaseService {
  /** Searches the global counterparty database. */
  async list(
    token: string,
    options: GlobalCounterpartyListOptions = {},
  ): Promise<Record<string, unknown>[]> {
    const response = await this.request({
      method: "GET",
      path: "/global-counterparties",
      token,
      query: toQuery({
        query: options.query,
        limit: options.limit && options.limit > 0 ? options.limit : undefined,
      }),
    });
    return decodeListEnvelope<Record<string, unknown>>(response);
  }
}
