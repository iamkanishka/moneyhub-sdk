import { BaseService } from "../core/base-service.js";

/** A submitted (or pending) rental payment record. */
export interface RentalRecord {
  id: string;
  status?: string | undefined;
  [key: string]: unknown;
}

/**
 * Implements rental payment record submission — reporting a tenant's
 * verified rent payment history (typically derived from detected regular
 * transactions via {@link "../domains/regular-transactions.js".RegularTransactionsService})
 * to a credit reference agency such as Experian, to help build their
 * credit file.
 *
 * Submitting a rental record requires separate user consent beyond the
 * AIS connection; see
 * https://docs.moneyhubenterprise.com/docs/rental-recognition for the
 * two-consent flow.
 */
export class RentalRecordsService extends BaseService {
  /**
   * Creates a rental record. `attrs` typically includes tenancy details
   * (landlord/letting agent, address, monthly rent amount) and references
   * the verified regular transaction series for the rent payments.
   */
  async create(token: string, attrs: Record<string, unknown>): Promise<RentalRecord> {
    const response = await this.request({
      method: "POST",
      path: "/rental-records",
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<RentalRecord>() as RentalRecord;
  }

  /** Fetches a rental record's current status by id. */
  async get(token: string, rentalRecordId: string): Promise<RentalRecord> {
    const response = await this.request({
      method: "GET",
      path: `/rental-records/${rentalRecordId}`,
      token,
    });
    return response.decodeJson<RentalRecord>() as RentalRecord;
  }
}
