import type { MoneyhubConfig } from "../core/config.js";
import { HttpClient } from "../core/http-client.js";

/**
 * Implements OpenID Connect discovery: fetches Moneyhub's published OIDC
 * provider metadata (`/oidc/well-known/openid-configuration`) - endpoint
 * URLs, supported scopes, signing algorithms, and so on.
 *
 * This is a no-auth, no-token endpoint, unlike most of moneyhub-sdk.
 */
export class DiscoveryService {
  private readonly client: HttpClient;

  constructor(private readonly config: MoneyhubConfig) {
    this.client = new HttpClient(config);
  }

  /** Fetches the OIDC discovery document for `config.identityUrl`. */
  async get(): Promise<Record<string, unknown>> {
    const response = await this.client.request({
      method: "GET",
      baseUrl: this.config.identityUrl,
      path: "/oidc/well-known/openid-configuration",
    });
    return response.decodeJson<Record<string, unknown>>() as Record<string, unknown>;
  }
}
