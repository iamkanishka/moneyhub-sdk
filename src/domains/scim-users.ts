import { BaseService, decodeListEnvelope } from "../core/base-service.js";

/**
 * A SCIM user record holding personally identifiable information (name,
 * email, etc.), as distinct from the lightweight
 * {@link "../domains/users.js".User} record. Used primarily for
 * embedded-component (widget) tenant user provisioning.
 */
export interface ScimUser {
  id: string;
  userName?: string | undefined;
  [key: string]: unknown;
}

/**
 * Implements SCIM users: a SCIM-style user identity resource that can
 * hold PII (name, email, etc.), primarily used to provision users for
 * the Moneyhub embedded widget (Money API) tenant model.
 *
 * See https://docs.moneyhubenterprise.com/docs/scim-users.
 */
export class ScimUsersService extends BaseService {
  /** Lists SCIM users for this API client/tenant. */
  async list(token: string): Promise<ScimUser[]> {
    const response = await this.request({ method: "GET", path: "/scim-users", token });
    return decodeListEnvelope<ScimUser>(response);
  }

  /**
   * Creates a SCIM user. `attrs` follows the SCIM user schema (e.g.
   * `userName`, `name`, `emails`).
   */
  async create(token: string, attrs: Record<string, unknown>): Promise<ScimUser> {
    const response = await this.request({
      method: "POST",
      path: "/scim-users",
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<ScimUser>() as ScimUser;
  }

  /** Fetches a single SCIM user by id. */
  async get(token: string, scimUserId: string): Promise<ScimUser> {
    const response = await this.request({
      method: "GET",
      path: `/scim-users/${scimUserId}`,
      token,
    });
    return response.decodeJson<ScimUser>() as ScimUser;
  }

  /** Updates a SCIM user's attributes. */
  async update(
    token: string,
    scimUserId: string,
    attrs: Record<string, unknown>,
  ): Promise<ScimUser> {
    const response = await this.request({
      method: "PATCH",
      path: `/scim-users/${scimUserId}`,
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<ScimUser>() as ScimUser;
  }

  /** Deletes a SCIM user. */
  async delete(token: string, scimUserId: string): Promise<void> {
    await this.request({ method: "DELETE", path: `/scim-users/${scimUserId}`, token });
  }
}
