import { BaseService, decodeListEnvelope, toQuery } from "../core/base-service.js";

/** A detected recurring transaction series (subscription, salary, rent, etc.). */
export interface RegularTransactionSeries {
  id: string;
  accountId?: string | undefined;
  description?: string | undefined;
  frequency?: string | undefined;
  [key: string]: unknown;
}

/** Filters {@link RegularTransactionsService.list}. */
export interface RegularTransactionListOptions {
  accountId?: string | undefined;
}

/**
 * Implements regular transaction series detection: recurring payments
 * (subscriptions, rent, salary) automatically identified from a user's
 * transaction history.
 *
 * See https://docs.moneyhubenterprise.com/docs/regular-transaction-series
 * and https://docs.moneyhubenterprise.com/docs/regular-transaction-webhooks.
 */
export class RegularTransactionsService extends BaseService {
  /** Lists detected regular transaction series for the user identified by `token`. */
  async list(
    token: string,
    options: RegularTransactionListOptions = {},
  ): Promise<RegularTransactionSeries[]> {
    const response = await this.request({
      method: "GET",
      path: "/regular-transactions",
      token,
      query: toQuery({ accountId: options.accountId }),
    });
    return decodeListEnvelope<RegularTransactionSeries>(response);
  }

  /** Fetches a single detected series by id. */
  async get(token: string, seriesId: string): Promise<RegularTransactionSeries> {
    const response = await this.request({
      method: "GET",
      path: `/regular-transactions/${seriesId}`,
      token,
    });
    return response.decodeJson<RegularTransactionSeries>() as RegularTransactionSeries;
  }
}
