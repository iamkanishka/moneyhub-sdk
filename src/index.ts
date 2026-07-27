// ─── Client & config ───────────────────────────────────────────────────────
export { MoneyhubClient } from "./client.js";
export {
  createConfig,
  Environment,
  TokenEndpointAuthMethod,
  type MoneyhubConfig,
  type MoneyhubConfigOptions,
  type FetchLike,
} from "./core/config.js";

// ─── Errors ────────────────────────────────────────────────────────────────
export {
  MoneyhubError,
  isMoneyhubError,
  isApiError,
  isNetworkError,
  isRateLimitedError,
  isValidationError,
  isJwtError,
  type ErrorReason,
  type MoneyhubErrorOptions,
} from "./core/errors.js";

// ─── Auth ──────────────────────────────────────────────────────────────────
export {
  AuthService,
  type TokenSet,
  type ParResult,
  type AuthorisationUrlOptions,
} from "./auth/auth-service.js";
export { MoneyhubClaims, CategoryType, type ClaimEntry } from "./auth/claims.js";
export {
  Scopes,
  joinScopes,
  aisScopes,
  aisOfflineScopes,
  paymentScopes,
  type Scope,
} from "./auth/scopes.js";
export {
  importPrivateKeyPem,
  signClientAssertion,
  signRequestObject,
  type KeyLike,
} from "./auth/jwt.js";
export { JwksCache, findKey, jwkToPublicKey, type Jwk, type JwkSet } from "./auth/jwks.js";
export { verifyIdToken, verifyJws, claimString, type VerifiedClaims } from "./auth/id-token.js";

// ─── Domain services ───────────────────────────────────────────────────────
export {
  AccountsService,
  type Account,
  type Balance,
  type AccountListOptions,
  type BalancesOptions,
} from "./domains/accounts.js";
export {
  AffordabilityService,
  type Report as AffordabilityReport,
  type AwaitOptions,
} from "./domains/affordability.js";
export { AuthRequestsService, type AuthRequest } from "./domains/auth-requests.js";
export { BankIconsService } from "./domains/bank-icons.js";
export { BeneficiariesService, type Beneficiary } from "./domains/beneficiaries.js";
export { CategoriesService, type Category } from "./domains/categories.js";
export { ConnectionsService, type Connection } from "./domains/connections.js";
export { ConsentHistoryService, type ConsentHistoryOptions } from "./domains/consent-history.js";
export {
  CounterpartiesService,
  type Counterparty,
  type CounterpartyListOptions,
} from "./domains/counterparties.js";
export { DiscoveryService } from "./domains/discovery.js";
export {
  GlobalCounterpartiesService,
  type GlobalCounterpartyListOptions,
} from "./domains/global-counterparties.js";
export { HoldingsService, type Holding } from "./domains/holdings.js";
export {
  NotificationThresholdsService,
  type Threshold,
} from "./domains/notification-thresholds.js";
export { PayeesService, type Payee } from "./domains/payees.js";
export { PayFileService, type PayFile } from "./domains/pay-file.js";
export { PayLinksService, type PayLink } from "./domains/pay-links.js";
export { PaymentsService, type Payment, type PaymentListOptions } from "./domains/payments.js";
export { ProjectsService, type Project } from "./domains/projects.js";
export {
  RecurringPaymentsService,
  type VrpConsent,
  type VrpSweep,
} from "./domains/recurring-payments.js";
export {
  RegularTransactionsService,
  type RegularTransactionSeries,
  type RegularTransactionListOptions,
} from "./domains/regular-transactions.js";
export { RentalRecordsService, type RentalRecord } from "./domains/rental-records.js";
export { ResellerCheckService } from "./domains/reseller-check.js";
export { SavingsGoalsService, type SavingsGoal } from "./domains/savings-goals.js";
export { ScimUsersService, type ScimUser } from "./domains/scim-users.js";
export {
  SpendingAnalysisService,
  type SpendingAnalysisOptions,
} from "./domains/spending-analysis.js";
export { SpendingGoalsService, type SpendingGoal } from "./domains/spending-goals.js";
export {
  StandardFinancialStatementsService,
  type SfsReport,
} from "./domains/standard-financial-statements.js";
export { StandingOrdersService, type StandingOrder } from "./domains/standing-orders.js";
export { StatementsService, type Statement } from "./domains/statements.js";
export { TaxService, type TaxOptions } from "./domains/tax.js";
export {
  TransactionsService,
  type Transaction,
  type TransactionSplit,
  type TransactionListOptions,
} from "./domains/transactions.js";
export { UsersService, type User } from "./domains/users.js";
export { WebhooksService, type WebhookEvent } from "./domains/webhooks.js";

// ─── Internal helpers (for custom/advanced use) ────────────────────────────
export {
  HttpClient,
  MoneyhubResponse,
  type MoneyhubRequest,
  type HttpMethod,
} from "./core/http-client.js";
export { BaseService, decodeListEnvelope, toQuery } from "./core/base-service.js";
