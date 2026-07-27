import { BaseService, decodeListEnvelope } from "../core/base-service.js";

/**
 * A bulk/batch payment submission containing many individual payment
 * instructions. Like a single payment, a pay file is submitted via the
 * auth flow (`mh:payment` claim) and Moneyhub executes each instruction
 * asynchronously.
 */
export interface PayFile {
  id: string;
  status?: string | undefined;
  [key: string]: unknown;
}

/**
 * Implements Pay Files: bulk/batch payment submission — initiate many
 * payments from a single account in one authorisation, instead of one
 * authorisation per payment. Useful for payroll, supplier runs, or
 * refund batches.
 *
 * Creating a pay file is driven through the auth package (the file
 * contents are submitted alongside the consent request); this service
 * exposes only the read path (status polling and listing).
 *
 * See https://docs.moneyhubenterprise.com/docs/pay-files.
 */
export class PayFileService extends BaseService {
  /** Fetches a pay file's current status by id. */
  async get(token: string, payFileId: string): Promise<PayFile> {
    const response = await this.request({ method: "GET", path: `/pay-file/${payFileId}`, token });
    return response.decodeJson<PayFile>() as PayFile;
  }

  /** Lists pay files for the user identified by `token`. */
  async list(token: string): Promise<PayFile[]> {
    const response = await this.request({ method: "GET", path: "/pay-file", token });
    return decodeListEnvelope<PayFile>(response);
  }

  /**
   * Lists the individual payment entries within a pay file, with their
   * current statuses.
   */
  async listPayments(token: string, payFileId: string): Promise<Record<string, unknown>[]> {
    const response = await this.request({
      method: "GET",
      path: `/pay-file/${payFileId}/payments`,
      token,
    });
    return decodeListEnvelope<Record<string, unknown>>(response);
  }
}
