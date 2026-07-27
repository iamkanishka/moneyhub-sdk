import { BaseService, decodeListEnvelope } from "../core/base-service.js";

/** A standing order created via Payment Initiation (PIS). */
export interface StandingOrder {
  id: string;
  status?: string | undefined;
  [key: string]: unknown;
}

/**
 * Implements standing order creation and management via Payment
 * Initiation (PIS).
 *
 * Setup mirrors single payments: drive the user through
 * {@link "../auth/auth-service.js".AuthService} with a
 * `mh:standing_order` claim (via
 * {@link "../auth/claims.js".MoneyhubClaims.putStandingOrder}) and the
 * `standing_order` scope, specifying frequency, start date, and
 * optionally an end date or number of payments.
 *
 * See https://docs.moneyhubenterprise.com/docs/standing-orders.
 */
export class StandingOrdersService extends BaseService {
  /** Fetches a standing order's current status by id. */
  async get(token: string, standingOrderId: string): Promise<StandingOrder> {
    const response = await this.request({
      method: "GET",
      path: `/standing-orders/${standingOrderId}`,
      token,
    });
    return response.decodeJson<StandingOrder>() as StandingOrder;
  }

  /** Lists standing orders for the user identified by `token`. */
  async list(token: string): Promise<StandingOrder[]> {
    const response = await this.request({ method: "GET", path: "/standing-orders", token });
    return decodeListEnvelope<StandingOrder>(response);
  }

  /**
   * Cancels a standing order. This sends a cancellation instruction to
   * the bank; actual cancellation may take a bank-processing delay.
   */
  async cancel(token: string, standingOrderId: string): Promise<void> {
    await this.request({ method: "DELETE", path: `/standing-orders/${standingOrderId}`, token });
  }
}
