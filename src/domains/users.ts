import { BaseService, decodeListEnvelope } from "../core/base-service.js";

/** A Moneyhub user record. */
export interface User {
  id: string;
  [key: string]: unknown;
}

/**
 * Implements Moneyhub user management, for the "ongoing access"
 * integration pattern where the integrator maintains a long-lived
 * mapping between their own user records and a Moneyhub `sub`.
 *
 * In the simplest flow, this service is never called directly:
 * registering a user happens implicitly the first time they complete an
 * AIS connection via {@link "../auth/auth-service.js".AuthService} with
 * an empty `sub` claim, and the integrator reads back the assigned `sub`
 * from the verified `id_token`. This service exists for direct user CRUD
 * when needed (e.g. pre-creating a user record before any connection
 * exists) and for addressing a user's connections directly by `userId`
 * with a client-credentials-level token.
 */
export class UsersService extends BaseService {
  /** Fetches a user's record by their Moneyhub `userId`. */
  async get(token: string, userId: string): Promise<User> {
    const response = await this.request({ method: "GET", path: `/users/${userId}`, token });
    return response.decodeJson<User>() as User;
  }

  /** Deletes a user and all of their associated data. This is irreversible. */
  async delete(token: string, userId: string): Promise<void> {
    await this.request({ method: "DELETE", path: `/users/${userId}`, token });
  }

  /**
   * Lists a specific user's connections. Equivalent to
   * {@link "../domains/connections.js".ConnectionsService.list} with a
   * token scoped to that user, but addressable directly by `userId` with
   * a client-credentials-level token.
   */
  async listConnections(token: string, userId: string): Promise<Record<string, unknown>[]> {
    const response = await this.request({
      method: "GET",
      path: `/users/${userId}/connections`,
      token,
    });
    return decodeListEnvelope<Record<string, unknown>>(response);
  }

  /** Fetches one of a user's connections by id. */
  async getConnection(
    token: string,
    userId: string,
    connectionId: string,
  ): Promise<Record<string, unknown>> {
    const response = await this.request({
      method: "GET",
      path: `/users/${userId}/connections/${connectionId}`,
      token,
    });
    return response.decodeJson<Record<string, unknown>>() as Record<string, unknown>;
  }

  /** Removes one of a user's connections and its associated accounts/transactions. */
  async deleteConnection(token: string, userId: string, connectionId: string): Promise<void> {
    await this.request({
      method: "DELETE",
      path: `/users/${userId}/connections/${connectionId}`,
      token,
    });
  }

  /** Lists sync status/metadata for all of a user's connections. */
  async listSyncs(token: string, userId: string): Promise<Record<string, unknown>[]> {
    const response = await this.request({
      method: "GET",
      path: `/users/${userId}/syncs`,
      token,
    });
    return decodeListEnvelope<Record<string, unknown>>(response);
  }
}
