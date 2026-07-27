import { BaseService, decodeListEnvelope } from "../core/base-service.js";

/** A payee detected from a user's transaction/payment history. */
export interface Beneficiary {
  id: string;
  name?: string;
  [key: string]: unknown;
}

/**
 * Implements access to beneficiaries: payees the user has previously
 * sent money to from a connected account, as detected from open banking
 * data (distinct from {@link "../domains/payees.js".PayeesService},
 * which are payees the integrator creates for initiating payments).
 *
 * Reading the postal address and other extended fields requires the
 * optional `beneficiaries_detail:read` scope in addition to
 * `beneficiaries:read`. See
 * https://docs.moneyhubenterprise.com/docs/beneficiaries.
 */
export class BeneficiariesService extends BaseService {
  /** Lists beneficiaries for the user identified by `token`. */
  async list(token: string): Promise<Beneficiary[]> {
    const response = await this.request({ method: "GET", path: "/beneficiaries", token });
    return decodeListEnvelope<Beneficiary>(response);
  }

  /** Fetches a single beneficiary by id. */
  async get(token: string, beneficiaryId: string): Promise<Beneficiary> {
    const response = await this.request({
      method: "GET",
      path: `/beneficiaries/${beneficiaryId}`,
      token,
    });
    return response.decodeJson<Beneficiary>() as Beneficiary;
  }
}
