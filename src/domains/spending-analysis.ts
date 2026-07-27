import { BaseService, toQuery } from "../core/base-service.js";
import { newValidationError } from "../core/errors.js";
import type { CategoryType } from "../auth/claims.js";

export type { CategoryType } from "../auth/claims.js";

/** Options for {@link SpendingAnalysisService.get}. `fromDate` and `toDate` are required. */
export interface SpendingAnalysisOptions {
  /** Required. ISO 8601 date (`YYYY-MM-DD`). */
  fromDate: string;
  /** Required. ISO 8601 date (`YYYY-MM-DD`). */
  toDate: string;
  accountId?: string | undefined;
  categoryType?: CategoryType | undefined;
}

/**
 * Implements aggregated spending and income statistics over arbitrary
 * date ranges, grouped by category — useful for "this month vs last
 * month" comparisons without manually summing transactions client-side.
 *
 * See https://docs.moneyhubenterprise.com/docs/spending-analysis.
 */
export class SpendingAnalysisService extends BaseService {
  /**
   * Fetches aggregated spending/income statistics for the given date
   * range. Both `options.fromDate` and `options.toDate` are required.
   */
  async get(token: string, options: SpendingAnalysisOptions): Promise<Record<string, unknown>> {
    if (!options.fromDate || !options.toDate) {
      throw newValidationError(
        "SpendingAnalysisOptions.fromDate and SpendingAnalysisOptions.toDate are required",
      );
    }

    const response = await this.request({
      method: "GET",
      path: "/spending-analysis",
      token,
      query: toQuery({
        fromDate: options.fromDate,
        toDate: options.toDate,
        accountId: options.accountId,
        categoryType: options.categoryType,
      }),
    });
    return response.decodeJson<Record<string, unknown>>() as Record<string, unknown>;
  }
}
