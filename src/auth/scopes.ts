/** A single OAuth2 scope value as used in Moneyhub's `scope` authorisation parameter. */
export type Scope = string;

/**
 * Known Moneyhub OAuth2 scopes, grouped by purpose. These exist so call
 * sites can reference `Scopes.AccountsRead` instead of repeating
 * `"accounts:read"` everywhere.
 */
export const Scopes = {
  // Bank connection (AIS) scopes.
  OpenId: "openid",
  AccountsRead: "accounts:read",
  AccountsDetailsRead: "accounts_details:read",
  TransactionsRead: "transactions:read",
  OfflineAccess: "offline_access",

  // Payment (PIS) scopes.
  Payment: "payment",
  PayeeCreate: "payee:create",
  RecurringPayment: "recurring_payment",
  StandingOrder: "standing_order",

  // Provider chooser scopes.
  IdApi: "id:api",
  IdTest: "id:test",

  // Identity / widget scopes.
  WidgetAuthentication: "widget_authentication",
} as const satisfies Record<string, Scope>;

/**
 * Joins `scopes` into the space-delimited string expected by the
 * `scope` authorisation parameter, deduplicating while preserving
 * first-appearance order.
 */
export function joinScopes(...scopes: Scope[]): string {
  return [...new Set(scopes)].join(" ");
}

/**
 * The minimal scope set for a one-time or ongoing AIS (account
 * aggregation) connection: `"openid accounts:read transactions:read"`.
 */
export function aisScopes(): string {
  return joinScopes(Scopes.OpenId, Scopes.AccountsRead, Scopes.TransactionsRead);
}

/**
 * {@link aisScopes} plus `offline_access`, for connections that should
 * be refreshable without the user re-authenticating from scratch.
 */
export function aisOfflineScopes(): string {
  return joinScopes(
    Scopes.OpenId,
    Scopes.AccountsRead,
    Scopes.TransactionsRead,
    Scopes.OfflineAccess,
  );
}

/**
 * The minimal scope set to create and execute a single immediate
 * payment: `"openid payment payee:create"`.
 */
export function paymentScopes(): string {
  return joinScopes(Scopes.OpenId, Scopes.Payment, Scopes.PayeeCreate);
}
