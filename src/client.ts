import type { MoneyhubConfig } from "./core/config.js";
import { AuthService } from "./auth/auth-service.js";
import type { JwksCache } from "./auth/jwks.js";
import { AccountsService } from "./domains/accounts.js";
import { AffordabilityService } from "./domains/affordability.js";
import { AuthRequestsService } from "./domains/auth-requests.js";
import { BankIconsService } from "./domains/bank-icons.js";
import { BeneficiariesService } from "./domains/beneficiaries.js";
import { CategoriesService } from "./domains/categories.js";
import { ConnectionsService } from "./domains/connections.js";
import { ConsentHistoryService } from "./domains/consent-history.js";
import { CounterpartiesService } from "./domains/counterparties.js";
import { DiscoveryService } from "./domains/discovery.js";
import { GlobalCounterpartiesService } from "./domains/global-counterparties.js";
import { HoldingsService } from "./domains/holdings.js";
import { NotificationThresholdsService } from "./domains/notification-thresholds.js";
import { PayeesService } from "./domains/payees.js";
import { PayFileService } from "./domains/pay-file.js";
import { PayLinksService } from "./domains/pay-links.js";
import { PaymentsService } from "./domains/payments.js";
import { ProjectsService } from "./domains/projects.js";
import { RecurringPaymentsService } from "./domains/recurring-payments.js";
import { RegularTransactionsService } from "./domains/regular-transactions.js";
import { RentalRecordsService } from "./domains/rental-records.js";
import { ResellerCheckService } from "./domains/reseller-check.js";
import { SavingsGoalsService } from "./domains/savings-goals.js";
import { ScimUsersService } from "./domains/scim-users.js";
import { SpendingAnalysisService } from "./domains/spending-analysis.js";
import { SpendingGoalsService } from "./domains/spending-goals.js";
import { StandardFinancialStatementsService } from "./domains/standard-financial-statements.js";
import { StandingOrdersService } from "./domains/standing-orders.js";
import { StatementsService } from "./domains/statements.js";
import { TaxService } from "./domains/tax.js";
import { TransactionsService } from "./domains/transactions.js";
import { UsersService } from "./domains/users.js";
import { WebhooksService } from "./domains/webhooks.js";

/**
 * The single entry point for moneyhub-sdk: instantiates and exposes all
 * domain services, sharing a single {@link JwksCache} between the auth
 * service and the webhook verifier to avoid redundant JWKS fetches.
 *
 * ```ts
 * import { MoneyhubClient, createConfig } from "moneyhub-sdk";
 *
 * const config = createConfig("my-client-id", "production", {
 *   privateKey: myKey,
 *   keyId: "my-key-id",
 *   redirectUri: "https://myapp.example.com/callback",
 * });
 *
 * const moneyhub = new MoneyhubClient(config);
 *
 * // AIS: list a user's accounts
 * const token = await moneyhub.auth.tokenForUser(userId, "accounts:read");
 * const accounts = await moneyhub.accounts.list(token.accessToken);
 *
 * // PIS: initiate a payment
 * const { url } = await moneyhub.auth.pushAuthorisationRequest({
 *   scope: "openid payment payee:create",
 *   claims: new MoneyhubClaims().putPayment(paymentPayload),
 * });
 * redirect(url);
 *
 * // Webhook verification
 * const event = await moneyhub.webhooks.parse(req.body);
 * ```
 */
export class MoneyhubClient {
  /** OpenID Connect flows: tokens, PAR, id_token verification. */
  public readonly auth: AuthService;

  /** Account data access. */
  public readonly accounts: AccountsService;

  /** Affordability and income verification reports. */
  public readonly affordability: AffordabilityService;

  /** Auth Requests API (hosted authorisation URL generation). */
  public readonly authRequests: AuthRequestsService;

  /** Bank/institution icon images. */
  public readonly bankIcons: BankIconsService;

  /** Beneficiaries (payees detected from transaction history). */
  public readonly beneficiaries: BeneficiariesService;

  /** Category taxonomy and categorisation-as-a-service. */
  public readonly categories: CategoriesService;

  /** Bank connection lifecycle management. */
  public readonly connections: ConnectionsService;

  /** Consent history (compliance audit trail). */
  public readonly consentHistory: ConsentHistoryService;

  /** Counterparties (merchants/payees behind transactions). */
  public readonly counterparties: CounterpartiesService;

  /** OIDC discovery document. */
  public readonly discovery: DiscoveryService;

  /** Global counterparty reference database. */
  public readonly globalCounterparties: GlobalCounterpartiesService;

  /** Investment account holdings. */
  public readonly holdings: HoldingsService;

  /** Balance notification thresholds. */
  public readonly notificationThresholds: NotificationThresholdsService;

  /** Pay Files (bulk/batch payments). */
  public readonly payFile: PayFileService;

  /** Pay Links (shareable hosted payment links). */
  public readonly payLinks: PayLinksService;

  /** Payees (creditors for payment initiation). */
  public readonly payees: PayeesService;

  /** Single Immediate Payment status and refunds. */
  public readonly payments: PaymentsService;

  /** User-defined groupings. */
  public readonly projects: ProjectsService;

  /** Variable Recurring Payments (VRP). */
  public readonly recurringPayments: RecurringPaymentsService;

  /** Detected recurring transaction series. */
  public readonly regularTransactions: RegularTransactionsService;

  /** Rental payment record submission. */
  public readonly rentalRecords: RentalRecordsService;

  /** Reseller/partner validation. */
  public readonly resellerCheck: ResellerCheckService;

  /** Savings goals. */
  public readonly savingsGoals: SavingsGoalsService;

  /** SCIM user identity records (widget provisioning). */
  public readonly scimUsers: ScimUsersService;

  /** Aggregated spending/income statistics. */
  public readonly spendingAnalysis: SpendingAnalysisService;

  /** Spending/income budget goals. */
  public readonly spendingGoals: SpendingGoalsService;

  /** Standard Financial Statement reports. */
  public readonly standardFinancialStatements: StandardFinancialStatementsService;

  /** Standing order creation and management. */
  public readonly standingOrders: StandingOrdersService;

  /** Account statements. */
  public readonly statements: StatementsService;

  /** SA105 / property income tax data. */
  public readonly tax: TaxService;

  /** Transaction data access, splits, and file attachments. */
  public readonly transactions: TransactionsService;

  /** User CRUD and user-scoped connection management. */
  public readonly users: UsersService;

  /**
   * Webhook parsing and signature verification. Shares the auth
   * service's JWKS cache to avoid redundant key-set fetches.
   */
  public readonly webhooks: WebhooksService;

  constructor(config: MoneyhubConfig) {
    this.auth = new AuthService(config);

    // Share the auth service's JWKS cache with the webhook verifier so
    // both benefit from cached key material.
    const sharedJwksCache: JwksCache = this.auth.jwksCache;

    this.accounts = new AccountsService(config);
    this.affordability = new AffordabilityService(config);
    this.authRequests = new AuthRequestsService(config);
    this.bankIcons = new BankIconsService(config);
    this.beneficiaries = new BeneficiariesService(config);
    this.categories = new CategoriesService(config);
    this.connections = new ConnectionsService(config);
    this.consentHistory = new ConsentHistoryService(config);
    this.counterparties = new CounterpartiesService(config);
    this.discovery = new DiscoveryService(config);
    this.globalCounterparties = new GlobalCounterpartiesService(config);
    this.holdings = new HoldingsService(config);
    this.notificationThresholds = new NotificationThresholdsService(config);
    this.payFile = new PayFileService(config);
    this.payLinks = new PayLinksService(config);
    this.payees = new PayeesService(config);
    this.payments = new PaymentsService(config);
    this.projects = new ProjectsService(config);
    this.recurringPayments = new RecurringPaymentsService(config);
    this.regularTransactions = new RegularTransactionsService(config);
    this.rentalRecords = new RentalRecordsService(config);
    this.resellerCheck = new ResellerCheckService(config);
    this.savingsGoals = new SavingsGoalsService(config);
    this.scimUsers = new ScimUsersService(config);
    this.spendingAnalysis = new SpendingAnalysisService(config);
    this.spendingGoals = new SpendingGoalsService(config);
    this.standardFinancialStatements = new StandardFinancialStatementsService(config);
    this.standingOrders = new StandingOrdersService(config);
    this.statements = new StatementsService(config);
    this.tax = new TaxService(config);
    this.transactions = new TransactionsService(config);
    this.users = new UsersService(config);
    this.webhooks = new WebhooksService(
      config.identityUrl,
      config.fetch,
      sharedJwksCache,
    );
  }
}
