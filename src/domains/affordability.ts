import { newNetworkError, newValidationError } from "../core/errors.js";
import { BaseService } from "../core/base-service.js";

/** An affordability or income-verification report. */
export interface Report {
  id: string;
  status?: string;
  [key: string]: unknown;
}

/** Configures {@link AffordabilityService.await}. */
export interface AwaitOptions {
  /** Caps how many times `get` is polled. Defaults to 30. */
  maxAttempts?: number;
  /** Delay between polls, in milliseconds. Defaults to 2000. */
  intervalMs?: number;
  /** Aborts polling early. */
  signal?: AbortSignal;
}

/**
 * Implements affordability and income verification reports, used in
 * lending and collections workflows.
 *
 * Report generation is asynchronous: {@link create} returns a report in
 * `"pending"` status, which transitions to `"complete"` (or `"failed"`)
 * some time later. Poll with {@link get}, or call {@link await_} to
 * block until it resolves, or subscribe to the
 * `affordabilityReportSuccess` / `affordabilityReportFailure` webhooks
 * instead of polling.
 */
export class AffordabilityService extends BaseService {
  /**
   * Requests generation of an affordability (or income verification)
   * report for the user identified by `token`. `attrs` selects the
   * report type and any configuration (e.g. which accounts/date range to
   * include).
   */
  async create(token: string, attrs: Record<string, unknown> = {}): Promise<Report> {
    const response = await this.request({
      method: "POST",
      path: "/affordability-reports",
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<Report>() as Report;
  }

  /**
   * Fetches a report's current status/contents by id. While `status` is
   * `"pending"`, the report body is not yet fully populated.
   */
  async get(token: string, reportId: string): Promise<Report> {
    const response = await this.request({
      method: "GET",
      path: `/affordability-reports/${reportId}`,
      token,
    });
    return response.decodeJson<Report>() as Report;
  }

  /**
   * Polls {@link get} until the report's status leaves `"pending"`,
   * waiting `options.intervalMs` between attempts, up to
   * `options.maxAttempts`. Returns the final report (whether
   * `"complete"` or `"failed"`), or throws a {@link MoneyhubError} with
   * `reason: "validation_error"` if attempts are exhausted while still
   * pending.
   *
   * Prefer subscribing to the `affordabilityReportSuccess` /
   * `affordabilityReportFailure` webhooks in production - this helper is
   * intended for scripts, tests, and simple synchronous workflows. Named
   * `await_` (with a trailing underscore) since `await` is a reserved
   * word in JavaScript/TypeScript.
   */
  async await_(token: string, reportId: string, options: AwaitOptions = {}): Promise<Report> {
    const maxAttempts = options.maxAttempts && options.maxAttempts > 0 ? options.maxAttempts : 30;
    const intervalMs =
      options.intervalMs && options.intervalMs > 0 ? options.intervalMs : 2000;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const report = await this.get(token, reportId);
      if (report.status !== "pending") {
        return report;
      }

      try {
        await sleep(intervalMs, options.signal);
      } catch (cause) {
        throw newNetworkError(cause);
      }
    }

    throw newValidationError("affordability report still pending after max attempts");
  }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("aborted"));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new Error("aborted"));
      },
      { once: true },
    );
  });
}
