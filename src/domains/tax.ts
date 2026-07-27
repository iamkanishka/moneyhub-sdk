import { BaseService, toQuery } from "../core/base-service.js";

/** Filters {@link TaxService.get}. */
export interface TaxOptions {
  fromDate?: string | undefined;
  toDate?: string | undefined;
}

/**
 * Implements access to SA105-relevant transaction data (the UK Self
 * Assessment questions for property income) for HMRC reporting.
 * Requires the `tax:read` scope.
 *
 * See https://docs.moneyhubenterprise.com/docs/tax-data.
 */
export class TaxService extends BaseService {
  /**
   * Fetches SA105-relevant transaction data for the user identified by
   * `token`, optionally restricted to a tax year or custom date range.
   */
  async get(token: string, options: TaxOptions = {}): Promise<Record<string, unknown>> {
    const response = await this.request({
      method: "GET",
      path: "/tax",
      token,
      query: toQuery({ fromDate: options.fromDate, toDate: options.toDate }),
    });
    return response.decodeJson<Record<string, unknown>>() as Record<string, unknown>;
  }
}
