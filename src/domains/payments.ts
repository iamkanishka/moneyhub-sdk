import { BaseService, decodeListEnvelope, toQuery } from "../core/base-service.js";

/** A Single Immediate Payment (SIP) and its current status. */
export interface Payment {
  id: string;
  status?: string | undefined;
  [key: string]: unknown;
}

/** Filters {@link PaymentsService.list}. */
export interface PaymentListOptions {
  /** Filter by payment status, e.g. `"pending"`, `"completed"`, `"error"`. */
  status?: string | undefined;
}

/**
 * Implements Single Immediate Payment (SIP) status access and refund
 * initiation.
 *
 * Creating a payment is a two-step process: drive the user through
 * {@link "../auth/auth-service.js".AuthService} with a `mh:payment`
 * claim (via {@link "../auth/claims.js".MoneyhubClaims.putPayment}) and
 * the `payment` scope — the user authorises the payment at their bank.
 * After the redirect back, exchange the code via
 * `AuthService.exchangeCode` and read the payment id from the verified
 * id_token's `mh:payment` claim. Then poll this service with
 * {@link status}, or subscribe to the `paymentCompleted` /
 * `paymentPending` / `paymentError` webhooks.
 *
 * See https://docs.moneyhubenterprise.com/docs/payments.
 */
export class PaymentsService extends BaseService {
  /** Fetches a payment's current status by id. */
  async status(token: string, paymentId: string): Promise<Payment> {
    const response = await this.request({ method: "GET", path: `/payments/${paymentId}`, token });
    return response.decodeJson<Payment>() as Payment;
  }

  /** Lists payments for the user identified by `token`. */
  async list(token: string, options: PaymentListOptions = {}): Promise<Payment[]> {
    const response = await this.request({
      method: "GET",
      path: "/payments",
      token,
      query: toQuery({ status: options.status }),
    });
    return decodeListEnvelope<Payment>(response);
  }

  /**
   * Initiates a refund of a completed payment, where supported by the
   * originating bank. `attrs` can carry an optional `reference` and
   * `amount` (defaults to the full original payment amount when omitted).
   */
  async refund(
    token: string,
    paymentId: string,
    attrs: Record<string, unknown> = {},
  ): Promise<Record<string, unknown>> {
    const response = await this.request({
      method: "POST",
      path: `/payments/${paymentId}/refunds`,
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<Record<string, unknown>>() as Record<string, unknown>;
  }
}
