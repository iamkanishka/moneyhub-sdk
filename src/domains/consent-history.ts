import { BaseService, decodeListEnvelope, toQuery } from "../core/base-service.js";

/** Filters {@link ConsentHistoryService.list}. */
export interface ConsentHistoryOptions {
  fromDate?: string;
  toDate?: string;
}

/**
 * Implements access to the historical record of consent grants/
 * revocations across a user's connections and payment authorisations -
 * useful for compliance and audit trails.
 */
export class ConsentHistoryService extends BaseService {
  /** Lists consent history events for the user identified by `token`. */
  async list(
    token: string,
    options: ConsentHistoryOptions = {},
  ): Promise<Record<string, unknown>[]> {
    const response = await this.request({
      method: "GET",
      path: "/consent-history",
      token,
      query: toQuery({ fromDate: options.fromDate, toDate: options.toDate }),
    });
    return decodeListEnvelope<Record<string, unknown>>(response);
  }
}
