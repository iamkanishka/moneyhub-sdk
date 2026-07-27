import { BaseService, decodeListEnvelope } from "../core/base-service.js";

/**
 * A payee registered for payment initiation. A payee must exist before
 * a Single Immediate Payment (SIP) or standing order can be submitted
 * against it. Creating a payee requires the `payee:create` scope.
 */
export interface Payee {
  id: string;
  name?: string | undefined;
  [key: string]: unknown;
}

/**
 * Implements payee management: create, list, get, and delete payees
 * used as the credit-side of payment initiation requests.
 *
 * Typical flow: create a payee with sort code + account number (or IBAN)
 * via {@link create}, obtain its `id`, then include that id in the
 * `mh:payment` claim of an auth request (via
 * {@link "../auth/auth-service.js".AuthService}).
 *
 * See https://docs.moneyhubenterprise.com/docs/payees.
 */
export class PayeesService extends BaseService {
  /**
   * Creates a payee. `attrs` typically includes `name` and an
   * `accountIdentifications` list (sort code/account number, IBAN, etc).
   */
  async create(token: string, attrs: Record<string, unknown>): Promise<Payee> {
    const response = await this.request({
      method: "POST",
      path: "/payees",
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<Payee>() as Payee;
  }

  /** Lists payees for the user identified by `token`. */
  async list(token: string): Promise<Payee[]> {
    const response = await this.request({ method: "GET", path: "/payees", token });
    return decodeListEnvelope<Payee>(response);
  }

  /** Fetches a single payee by id. */
  async get(token: string, payeeId: string): Promise<Payee> {
    const response = await this.request({ method: "GET", path: `/payees/${payeeId}`, token });
    return response.decodeJson<Payee>() as Payee;
  }

  /** Deletes a payee. */
  async delete(token: string, payeeId: string): Promise<void> {
    await this.request({ method: "DELETE", path: `/payees/${payeeId}`, token });
  }
}
