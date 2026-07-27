import { BaseService } from "../core/base-service.js";

/**
 * Implements reseller check: validates a reseller/partner relationship
 * as part of certain onboarding flows. This is an uncommon, client-
 * specific endpoint — contact Moneyhub support if you need to use it.
 */
export class ResellerCheckService extends BaseService {
  /**
   * Performs a reseller check. `attrs` carries whatever identifying
   * information the check requires (typically reseller identifiers
   * specific to your integration agreement with Moneyhub).
   */
  async check(token: string, attrs: Record<string, unknown>): Promise<Record<string, unknown>> {
    const response = await this.request({
      method: "POST",
      path: "/reseller-check",
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<Record<string, unknown>>() as Record<string, unknown>;
  }
}
