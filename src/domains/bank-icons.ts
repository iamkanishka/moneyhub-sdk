import { BaseService } from "../core/base-service.js";
import type { MoneyhubResponse } from "../core/http-client.js";

/**
 * Implements fetching a bank/institution's icon image by its bank
 * reference, for use in bank-chooser UIs alongside
 * {@link "../domains/connections.js".ConnectionsService}'s `available*`
 * methods.
 */
export class BankIconsService extends BaseService {
  /**
   * Fetches the icon for a given bank reference, using a
   * client_credentials token (the same kind used for
   * `ConnectionsService.available`). Returns the raw {@link
   * MoneyhubResponse}, so callers can access `response.body` (raw
   * bytes), `response.headers` (notably `Content-Type`), and write the
   * bytes to a file or stream them back to a client.
   */
  async get(token: string, bankRef: string): Promise<MoneyhubResponse> {
    return this.request({ method: "GET", path: `/bank-icons/${bankRef}`, token });
  }
}
