import { BaseService, decodeListEnvelope } from "../core/base-service.js";

/** A Variable Recurring Payment (VRP) consent. */
export interface VrpConsent {
  id: string;
  status?: string | undefined;
  [key: string]: unknown;
}

/** The result of triggering a single sweep against a VRP consent. */
export interface VrpSweep {
  id: string;
  status?: string | undefined;
  [key: string]: unknown;
}

/**
 * Implements Variable Recurring Payments (VRP): set up a recurring
 * payment consent once (via the auth flow with a `mh:recurring_payment`
 * claim using {@link "../auth/claims.js".MoneyhubClaims.putRecurringPayment}),
 * then trigger individual payments ("sweeps") against it without further
 * user interaction, up to the consented limits.
 *
 * A common pattern is to combine this with
 * {@link "../domains/notification-thresholds.js".NotificationThresholdsService}:
 * when an account balance crosses a configured threshold, trigger a
 * sweep of the surplus into a savings account ("Smart Saver").
 *
 * See https://docs.moneyhubenterprise.com/docs/variable-recurring-payments.
 */
export class RecurringPaymentsService extends BaseService {
  /** Lists recurring payment consents created by this API client. */
  async list(token: string): Promise<VrpConsent[]> {
    const response = await this.request({ method: "GET", path: "/recurring-payments", token });
    return decodeListEnvelope<VrpConsent>(response);
  }

  /** Fetches a recurring payment consent's current status by id. */
  async get(token: string, consentId: string): Promise<VrpConsent> {
    const response = await this.request({
      method: "GET",
      path: `/recurring-payments/${consentId}`,
      token,
    });
    return response.decodeJson<VrpConsent>() as VrpConsent;
  }

  /**
   * Triggers a single sweep payment against an established VRP consent.
   * `attrs` carries the sweep's `amount` and `reference`, which must
   * stay within the consent's configured limits or the bank will reject
   * it. Requires the `recurring-payment:create` scope.
   */
  async sweep(token: string, consentId: string, attrs: Record<string, unknown>): Promise<VrpSweep> {
    const response = await this.request({
      method: "POST",
      path: `/recurring-payments/${consentId}/pay`,
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<VrpSweep>() as VrpSweep;
  }

  /**
   * Checks whether sufficient funds are currently available for a sweep
   * without actually creating a payment ("funds confirmation"). Requires
   * the `recurring-payment:funds_confirmation` scope.
   */
  async confirmFunds(
    token: string,
    consentId: string,
    attrs: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const response = await this.request({
      method: "POST",
      path: `/recurring-payments/${consentId}/funds-confirmation`,
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<Record<string, unknown>>() as Record<string, unknown>;
  }

  /** Revokes a recurring payment consent, preventing further sweeps. */
  async revoke(token: string, consentId: string): Promise<void> {
    await this.request({ method: "DELETE", path: `/recurring-payments/${consentId}`, token });
  }
}
