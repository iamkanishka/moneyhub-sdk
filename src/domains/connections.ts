import { BaseService, decodeListEnvelope } from "../core/base-service.js";

/** One instance of a user linking a single financial institution. */
export interface Connection {
  id: string;
  provider?: string;
  status?: string;
  [key: string]: unknown;
}

/**
 * Implements connection lifecycle management: listing a user's bank
 * connections, checking sync status, triggering immediate sync, removing
 * connections, and querying the available connection catalog (optionally
 * filtered by connection type).
 *
 * To *create* a connection, drive the user through
 * {@link "../auth/auth-service.js".AuthService} with AIS scopes - there
 * is no direct "create connection" API call, since establishing a
 * connection requires user interaction with their bank.
 */
export class ConnectionsService extends BaseService {
  /** Lists all connections for the user identified by `token`. */
  async list(token: string): Promise<Connection[]> {
    const response = await this.request({ method: "GET", path: "/connections", token });
    return decodeListEnvelope<Connection>(response);
  }

  /** Fetches a single connection by id. */
  async get(token: string, connectionId: string): Promise<Connection> {
    const response = await this.request({
      method: "GET",
      path: `/connections/${connectionId}`,
      token,
    });
    return response.decodeJson<Connection>() as Connection;
  }

  /** Fetches the sync status of a connection - useful for polling after initiating an asynchronous connection or a refresh. */
  async status(token: string, connectionId: string): Promise<Record<string, unknown>> {
    const response = await this.request({
      method: "GET",
      path: `/connections/${connectionId}/status`,
      token,
    });
    return response.decodeJson<Record<string, unknown>>() as Record<string, unknown>;
  }

  /** Removes a connection and its associated accounts/transactions. */
  async delete(token: string, connectionId: string): Promise<void> {
    await this.request({ method: "DELETE", path: `/connections/${connectionId}`, token });
  }

  /**
   * Triggers an immediate sync of an existing connection, refreshing its
   * accounts/transactions outside of Moneyhub's normal background
   * schedule. Requires `accounts:read` plus either `accounts:write` or
   * `accounts:write:all`.
   */
  async sync(token: string, connectionId: string): Promise<Record<string, unknown>> {
    const response = await this.request({
      method: "POST",
      path: `/sync/${connectionId}`,
      token,
    });
    return response.decodeJson<Record<string, unknown>>() as Record<string, unknown>;
  }

  /**
   * Lists connections available to be made (the full bank/institution
   * catalog), without requiring a user token - this is a
   * client-credentials-only endpoint.
   *
   * See https://docs.moneyhubenterprise.com/docs/available-connections.
   */
  async available(token: string): Promise<Record<string, unknown>[]> {
    return this.listAvailable(token, "/oidc/well-known/all-connections");
  }

  /** Lists only API-based (live, non-screen-scraping) connections. */
  async availableApi(token: string): Promise<Record<string, unknown>[]> {
    return this.listAvailable(token, "/oidc/well-known/api-connections");
  }

  /** Lists only legacy (screen-scraping) connections. */
  async availableLegacy(token: string): Promise<Record<string, unknown>[]> {
    return this.listAvailable(token, "/oidc/well-known/legacy-connections");
  }

  /** Lists only connections that support payment initiation (PIS). */
  async availablePayments(token: string): Promise<Record<string, unknown>[]> {
    return this.listAvailable(token, "/oidc/well-known/payments-connections");
  }

  /** Lists only test/mock connections, for use in sandbox development. */
  async availableTest(token: string): Promise<Record<string, unknown>[]> {
    return this.listAvailable(token, "/oidc/well-known/test-connections");
  }

  private async listAvailable(token: string, path: string): Promise<Record<string, unknown>[]> {
    const response = await this.request({ method: "GET", path, token });
    return decodeListEnvelope<Record<string, unknown>>(response);
  }
}
