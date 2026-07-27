import { BaseService, decodeListEnvelope } from "../core/base-service.js";

/** A Standard Financial Statement (SFS) report and its status. */
export interface SfsReport {
  id: string;
  status?: string | undefined;
  [key: string]: unknown;
}

/**
 * Implements Standard Financial Statement (SFS) reports: a pre-filled
 * financial statement used alongside affordability and income-
 * verification reports in lending and collections workflows.
 *
 * Like {@link "../domains/affordability.js".AffordabilityService},
 * generation is asynchronous: {@link create} returns a report in
 * `"pending"` status that later transitions to `"complete"` or
 * `"failed"`. Poll with {@link get}, or subscribe to the
 * `sfsReportSuccess` / `sfsReportFailure` webhooks.
 *
 * See https://docs.moneyhubenterprise.com/docs/standard-financial-statements.
 */
export class StandardFinancialStatementsService extends BaseService {
  /**
   * Requests generation of an SFS report for the user identified by
   * `token`. `attrs` selects which accounts / date ranges to include.
   */
  async create(token: string, attrs: Record<string, unknown> = {}): Promise<SfsReport> {
    const response = await this.request({
      method: "POST",
      path: "/standard-financial-statements",
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<SfsReport>() as SfsReport;
  }

  /** Lists metadata for all SFS reports for the user identified by `token`. */
  async list(token: string): Promise<SfsReport[]> {
    const response = await this.request({
      method: "GET",
      path: "/standard-financial-statements",
      token,
    });
    return decodeListEnvelope<SfsReport>(response);
  }

  /** Fetches an SFS report's current status and contents by id. */
  async get(token: string, reportId: string): Promise<SfsReport> {
    const response = await this.request({
      method: "GET",
      path: `/standard-financial-statements/${reportId}`,
      token,
    });
    return response.decodeJson<SfsReport>() as SfsReport;
  }
}
