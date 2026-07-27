import { BaseService, decodeListEnvelope } from "../core/base-service.js";

/** An auth request created via this API. */
export interface AuthRequest {
  id: string;
  url?: string;
  status?: string;
  [key: string]: unknown;
}

/**
 * Implements the Auth Requests API: an alternative to building
 * authorisation URLs and Pushed Authorisation Requests by hand (see
 * {@link "../auth/auth-service.js".AuthService}) - send the desired
 * scope/claims to this endpoint with a client_credentials token, and
 * Moneyhub returns a ready-to-use authorisation URL.
 *
 * This trades a little flexibility (not every OIDC parameter can be
 * customised) for convenience, and is useful when constructing the PAR
 * request body or signing request objects by hand isn't wanted.
 */
export class AuthRequestsService extends BaseService {
  /**
   * Creates an auth request, returning an {@link AuthRequest} whose
   * `url` is a hosted authorisation URL to redirect the user's browser
   * to. `attrs` carries `scope` and (optionally) `claims` - the same
   * semantics as `AuthService.pushAuthorisationRequest`, just expressed
   * as a plain request body rather than builder options.
   */
  async create(token: string, attrs: Record<string, unknown>): Promise<AuthRequest> {
    const response = await this.request({
      method: "POST",
      path: "/auth-requests",
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<AuthRequest>() as AuthRequest;
  }

  /** Lists all auth requests created by this API client. */
  async list(token: string): Promise<AuthRequest[]> {
    const response = await this.request({ method: "GET", path: "/auth-requests", token });
    return decodeListEnvelope<AuthRequest>(response);
  }

  /** Fetches an auth request's current status by id. */
  async get(token: string, authRequestId: string): Promise<AuthRequest> {
    const response = await this.request({
      method: "GET",
      path: `/auth-requests/${authRequestId}`,
      token,
    });
    return response.decodeJson<AuthRequest>() as AuthRequest;
  }

  /** Updates an auth request. Requires both `auth_requests:read` and `auth_requests:write` scopes. */
  async update(
    token: string,
    authRequestId: string,
    attrs: Record<string, unknown>,
  ): Promise<AuthRequest> {
    const response = await this.request({
      method: "PATCH",
      path: `/auth-requests/${authRequestId}`,
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<AuthRequest>() as AuthRequest;
  }
}
