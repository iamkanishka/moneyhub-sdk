import { BaseService, decodeListEnvelope } from "../core/base-service.js";

/** A balance notification threshold on an account. */
export interface Threshold {
  id: string;
  amount?: number;
  direction?: string;
  [key: string]: unknown;
}

/**
 * Implements balance notification thresholds on an account: configure a
 * balance level which, when crossed, triggers the `balanceThreshold`
 * webhook (see {@link "../domains/webhooks.js".WebhooksService}). Used
 * for low-balance alerts and patterns like "Smart Saver" VRP sweeping.
 */
export class NotificationThresholdsService extends BaseService {
  /** Lists notification thresholds configured for an account. */
  async list(token: string, accountId: string): Promise<Threshold[]> {
    const response = await this.request({
      method: "GET",
      path: `/accounts/${accountId}/notification-thresholds`,
      token,
    });
    return decodeListEnvelope<Threshold>(response);
  }

  /** Adds a notification threshold to an account. `attrs` typically includes the threshold `amount` and `direction` (e.g. below/above). */
  async create(
    token: string,
    accountId: string,
    attrs: Record<string, unknown>,
  ): Promise<Threshold> {
    const response = await this.request({
      method: "POST",
      path: `/accounts/${accountId}/notification-thresholds`,
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<Threshold>() as Threshold;
  }

  /** Updates a notification threshold's attributes. */
  async update(
    token: string,
    accountId: string,
    thresholdId: string,
    attrs: Record<string, unknown>,
  ): Promise<Threshold> {
    const response = await this.request({
      method: "PATCH",
      path: `/accounts/${accountId}/notification-thresholds/${thresholdId}`,
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<Threshold>() as Threshold;
  }

  /** Deletes a notification threshold. */
  async delete(token: string, accountId: string, thresholdId: string): Promise<void> {
    await this.request({
      method: "DELETE",
      path: `/accounts/${accountId}/notification-thresholds/${thresholdId}`,
      token,
    });
  }
}
