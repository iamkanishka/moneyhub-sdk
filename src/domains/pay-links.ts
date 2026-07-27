import { BaseService, decodeListEnvelope } from "../core/base-service.js";

/**
 * A shareable, hosted single-payment link. Share the `url` with a payer
 * (e.g. in an invoice email); when they visit it, Moneyhub hosts the
 * bank-chooser and payment consent flow entirely.
 */
export interface PayLink {
  id: string;
  url?: string | undefined;
  status?: string | undefined;
  [key: string]: unknown;
}

/**
 * Implements Pay Links: shareable, hosted single-payment links that
 * don't require embedding a widget — useful for invoicing flows where
 * you just need to send a customer a URL.
 *
 * See https://docs.moneyhubenterprise.com/docs/pay-links.
 */
export class PayLinksService extends BaseService {
  /**
   * Creates a pay link. `attrs` typically includes the `amount`,
   * `currency`, `reference`, and the payee (or creditor account) to
   * receive funds. Returns a {@link PayLink} containing a hosted `url`
   * to share with the payer.
   */
  async create(token: string, attrs: Record<string, unknown>): Promise<PayLink> {
    const response = await this.request({
      method: "POST",
      path: "/pay-links",
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<PayLink>() as PayLink;
  }

  /** Lists pay links for the user identified by `token`. */
  async list(token: string): Promise<PayLink[]> {
    const response = await this.request({ method: "GET", path: "/pay-links", token });
    return decodeListEnvelope<PayLink>(response);
  }

  /** Fetches a pay link's current status by id. */
  async get(token: string, payLinkId: string): Promise<PayLink> {
    const response = await this.request({
      method: "GET",
      path: `/pay-links/${payLinkId}`,
      token,
    });
    return response.decodeJson<PayLink>() as PayLink;
  }

  /** Cancels (expires) a pay link before it has been paid. */
  async cancel(token: string, payLinkId: string): Promise<void> {
    await this.request({ method: "DELETE", path: `/pay-links/${payLinkId}`, token });
  }
}
