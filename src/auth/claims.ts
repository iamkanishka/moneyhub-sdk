/** A single entry under `id_token` in the `claims` parameter. */
export interface ClaimEntry {
  essential: boolean;
  value?: unknown;
  values?: unknown;
}

/** Selects which category taxonomy transactions are classified with. */
export type CategoryType = "personal" | "business";

export const CategoryType = {
  Personal: "personal",
  Business: "business",
} as const satisfies Record<string, CategoryType>;

/**
 * Builds the OIDC `claims` request parameter Moneyhub uses to drive
 * connection behaviour: registering/targeting a user (`sub`),
 * refreshing a connection (`mh:con_id`), selecting a category taxonomy
 * (`mh:cat_type`), and authorising payments (`mh:payment`,
 * `mh:recurring_payment`, `mh:standing_order`).
 *
 * Every claim lives under `id_token` in the resulting JSON. Build one
 * with `new MoneyhubClaims()`, chain `put*` calls, then call
 * `toJSON()`/`toString()` to get the value to embed in an authorisation
 * request.
 *
 * ```ts
 * const claims = new MoneyhubClaims().putSub("");
 * const json = claims.toString();
 * ```
 */
export class MoneyhubClaims {
  private readonly idToken = new Map<string, ClaimEntry>();

  /**
   * Sets the `sub` claim, identifying which Moneyhub user this
   * connection or action belongs to.
   *
   * Called with `userId === ""` (or omitted), this marks the claim
   * essential without a fixed value, letting Moneyhub assign a new user
   * and report their id in the returned id_token (used when registering
   * a brand-new user). Called with a non-empty `userId`, it pins the
   * connection/action to that specific, already-registered user.
   */
  putSub(userId = ""): this {
    const entry: ClaimEntry = { essential: true };
    if (userId !== "") {
      entry.value = userId;
    }
    this.idToken.set("sub", entry);
    return this;
  }

  /**
   * Sets the `mh:con_id` claim to target a specific existing connection
   * - used to refresh/re-sync a connection or to request
   * re-authentication (re-consent) for it.
   */
  putConnectionId(connectionId: string): this {
    this.idToken.set("mh:con_id", { essential: true, value: connectionId });
    return this;
  }

  /**
   * Sets the `mh:cat_type` claim, controlling whether returned
   * transactions are categorised using the personal or business category
   * set.
   */
  putCategoryType(type: CategoryType): this {
    this.idToken.set("mh:cat_type", { essential: true, value: type });
    return this;
  }

  /**
   * Sets the `mh:payment` claim with the given payment request payload,
   * driving a single immediate payment authorisation.
   */
  putPayment(payment: Record<string, unknown>): this {
    this.idToken.set("mh:payment", { essential: true, value: payment });
    return this;
  }

  /**
   * Sets the `mh:recurring_payment` claim, driving a Variable Recurring
   * Payment (VRP) consent authorisation.
   */
  putRecurringPayment(recurringPayment: Record<string, unknown>): this {
    this.idToken.set("mh:recurring_payment", { essential: true, value: recurringPayment });
    return this;
  }

  /**
   * Sets the `mh:standing_order` claim, driving a standing order
   * creation authorisation.
   */
  putStandingOrder(standingOrder: Record<string, unknown>): this {
    this.idToken.set("mh:standing_order", { essential: true, value: standingOrder });
    return this;
  }

  /** Sets an arbitrary claim (`mh:*` or otherwise) under `id_token`. */
  put(claimName: string, entry: ClaimEntry): this {
    this.idToken.set(claimName, entry);
    return this;
  }

  /**
   * Serialises the claims builder to the JSON shape expected by the
   * `claims` authorisation parameter: `{"id_token": {...}}`.
   */
  toJSON(): { id_token: Record<string, ClaimEntry> } {
    return { id_token: Object.fromEntries(this.idToken) };
  }

  /** Serialises the claims builder to a JSON string. */
  toString(): string {
    return JSON.stringify(this.toJSON());
  }
}
