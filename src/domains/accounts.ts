import { BaseService, decodeListEnvelope, toQuery } from "../core/base-service.js";

/**
 * A single financial product connected via open banking, screen-scraping,
 * or entered manually (current account, savings, card, loan, mortgage,
 * investment, pension, or property).
 *
 * Moneyhub's account payload is large and varies by account type; the
 * most commonly used fields are modelled explicitly below. Every field
 * returned by the API is also available via index access (e.g.
 * `account["someUnmodelledField"]`) since this interface allows
 * additional properties.
 */
export interface Account {
  id: string;
  connectionId?: string;
  accountType?: string;
  provider?: string;
  displayName?: string;
  currency?: string;
  currentBalance?: number;
  [key: string]: unknown;
}

/** A historical balance snapshot for an account. */
export interface Balance {
  date?: string;
  amount?: number;
  currency?: string;
  type?: string;
  [key: string]: unknown;
}

/** Filters {@link AccountsService.list}. */
export interface AccountListOptions {
  connectionId?: string;
  accountType?: string;
}

/** Filters {@link AccountsService.balances}. */
export interface BalancesOptions {
  fromDate?: string;
  toDate?: string;
}

/**
 * Implements account data access: list/get/create/update/delete
 * accounts, manual account balances, AIS-reported standing orders, and
 * account sync status.
 *
 * See https://docs.moneyhubenterprise.com/docs/accounts and
 * https://docs.moneyhubenterprise.com/docs/bank-connection-response for
 * the full field reference. Reading account identifiers (sort code,
 * account number, IBAN, PAN) requires the `accounts_details:read` scope
 * in addition to `accounts:read`.
 */
export class AccountsService extends BaseService {
  /** Lists accounts for the user identified by `token`. */
  async list(token: string, options: AccountListOptions = {}): Promise<Account[]> {
    const response = await this.request({
      method: "GET",
      path: "/accounts",
      token,
      query: toQuery({ connectionId: options.connectionId, accountType: options.accountType }),
    });
    return decodeListEnvelope<Account>(response);
  }

  /** Fetches a single account by id. */
  async get(token: string, accountId: string): Promise<Account> {
    const response = await this.request({ method: "GET", path: `/accounts/${accountId}`, token });
    return response.decodeJson<Account>() as Account;
  }

  /**
   * Creates a manual account (one not backed by a live bank connection)
   * - for example a `properties:residential` valuation entry or an
   * off-platform cash account. `attrs` is the account payload.
   */
  async create(token: string, attrs: Record<string, unknown>): Promise<Account> {
    const response = await this.request({
      method: "POST",
      path: "/accounts",
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<Account>() as Account;
  }

  /** Updates a manual account's attributes. */
  async update(token: string, accountId: string, attrs: Record<string, unknown>): Promise<Account> {
    const response = await this.request({
      method: "PATCH",
      path: `/accounts/${accountId}`,
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<Account>() as Account;
  }

  /** Deletes an account. */
  async delete(token: string, accountId: string): Promise<void> {
    await this.request({ method: "DELETE", path: `/accounts/${accountId}`, token });
  }

  /**
   * Lists historical balance snapshots for an account.
   *
   * See https://docs.moneyhubenterprise.com/docs/historical-balances.
   */
  async balances(
    token: string,
    accountId: string,
    options: BalancesOptions = {},
  ): Promise<Balance[]> {
    const response = await this.request({
      method: "GET",
      path: `/accounts/${accountId}/balances`,
      token,
      query: toQuery({ fromDate: options.fromDate, toDate: options.toDate }),
    });
    return decodeListEnvelope<Balance>(response);
  }

  /**
   * Adds a new balance entry for a manual account (one created via
   * {@link create}). Not applicable to accounts backed by a live bank
   * connection, whose balances are populated automatically by sync.
   */
  async addBalance(
    token: string,
    accountId: string,
    attrs: Record<string, unknown>,
  ): Promise<Balance> {
    const response = await this.request({
      method: "POST",
      path: `/accounts/${accountId}/balances`,
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<Balance>() as Balance;
  }

  /**
   * Lists the standing orders the bank itself reports for an account
   * (AIS read), as distinct from standing orders *created* via
   * {@link "../domains/standing-orders.js".StandingOrdersService} (PIS
   * write). Requires `accounts:read` plus either `standing_orders:read`
   * or `standing_orders_detail:read`.
   */
  async standingOrders(token: string, accountId: string): Promise<Record<string, unknown>[]> {
    const response = await this.request({
      method: "GET",
      path: `/accounts/${accountId}/standing-orders`,
      token,
    });
    return decodeListEnvelope<Record<string, unknown>>(response);
  }

  /** Retrieves sync status/metadata for every account belonging to the user identified by `token`. */
  async syncs(token: string): Promise<Record<string, unknown>[]> {
    const response = await this.request({ method: "GET", path: "/accounts/syncs", token });
    return decodeListEnvelope<Record<string, unknown>>(response);
  }
}
