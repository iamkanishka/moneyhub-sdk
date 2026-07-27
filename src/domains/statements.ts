import { BaseService, decodeListEnvelope } from "../core/base-service.js";

/** A single account statement period/document. */
export interface Statement {
  id: string;
  date?: string | undefined;
  [key: string]: unknown;
}

/**
 * Implements access to account statements — periodic statement
 * documents/metadata for a connected account, where the provider
 * exposes them.
 *
 * Reading statements requires `accounts:read` plus either
 * `statements_basic:read` or `statements_detail:read`, depending on the
 * level of detail needed.
 *
 * See https://docs.moneyhubenterprise.com/docs/statements.
 */
export class StatementsService extends BaseService {
  /** Lists statements available for an account. */
  async list(token: string, accountId: string): Promise<Statement[]> {
    const response = await this.request({
      method: "GET",
      path: `/accounts/${accountId}/statements`,
      token,
    });
    return decodeListEnvelope<Statement>(response);
  }
}
