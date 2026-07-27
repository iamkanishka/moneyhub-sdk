# moneyhub-sdk Changelog

## 1.0.0 — 2026-07-01

### 🎉 Initial release

**Core infrastructure**

- `MoneyhubClient` — single-entry-point facade instantiating all domain services
- `createConfig` — validated configuration factory for `production` / `sandbox` environments, `private_key_jwt` and `client_secret_basic` auth methods
- `HttpClient` — fetch-based transport with exponential back-off retry (configurable `maxRetries`), per-request timeout, `AbortSignal` propagation, and structured `MoneyhubError` normalisation
- `MoneyhubError` — discriminated error type (`reason` + `status` + `code` + `retryAfter` + `isRetryable`), plus `isMoneyhubError` / `isApiError` / `isRateLimitedError` / `isNetworkError` / `isValidationError` / `isJwtError` type guards

**Auth (`AuthService`)**

- Pushed Authorisation Requests (PAR) via `/oidc/request`
- Authorisation URL building (inline params or PAR `request_uri`)
- Authorisation code exchange (`authorization_code` grant)
- Client Credentials tokens scoped to a specific user (`client_credentials` grant)
- Refresh Token grant
- `private_key_jwt` client assertion signing (RS256) — cross-runtime via Web Crypto SubtleCrypto
- `id_token` verification against Moneyhub's published JWKS with `aud`/`exp` validation
- `MoneyhubClaims` builder for the OIDC `claims` request parameter
- Scope helpers: `Scopes`, `joinScopes`, `aisScopes`, `aisOfflineScopes`, `paymentScopes`
- `JwksCache` — in-process JWKS caching with configurable TTL, shared between auth and webhooks

**Domain services (35 total)**

`AccountsService` · `AffordabilityService` · `AuthRequestsService` · `BankIconsService` · `BeneficiariesService` · `CategoriesService` · `ConnectionsService` · `ConsentHistoryService` · `CounterpartiesService` · `DiscoveryService` · `GlobalCounterpartiesService` · `HoldingsService` · `NotificationThresholdsService` · `PayeesService` · `PayFileService` · `PayLinksService` · `PaymentsService` · `ProjectsService` · `RecurringPaymentsService` · `RegularTransactionsService` · `RentalRecordsService` · `ResellerCheckService` · `SavingsGoalsService` · `ScimUsersService` · `SpendingAnalysisService` · `SpendingGoalsService` · `StandardFinancialStatementsService` · `StandingOrdersService` · `StatementsService` · `TaxService` · `TransactionsService` · `UsersService` · `WebhooksService`

**Webhook verification**

- `WebhooksService.parse` — auto-detects plain JSON vs. compact JWS, verifies JWT deliveries against JWKS, normalises both into `WebhookEvent`
