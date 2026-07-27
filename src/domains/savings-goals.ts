import { BaseService, decodeListEnvelope } from "../core/base-service.js";

/** A savings goal and its current progress. */
export interface SavingsGoal {
  id: string;
  name?: string | undefined;
  targetAmount?: number | undefined;
  accountIds?: string[] | undefined;
  progressAmount?: number | undefined;
  progressPercentage?: number | undefined;
  [key: string]: unknown;
}

/**
 * Implements savings goals: user-defined targets tracked against the
 * combined balance of one or more accounts, surfacing progress as both
 * an amount and a percentage.
 *
 * See https://docs.moneyhubenterprise.com/docs/savings-goals.
 */
export class SavingsGoalsService extends BaseService {
  /**
   * Creates a savings goal. `attrs` typically includes `name`,
   * `targetAmount`, and `accountIds` (the accounts whose combined
   * balance counts toward the goal).
   */
  async create(token: string, attrs: Record<string, unknown>): Promise<SavingsGoal> {
    const response = await this.request({
      method: "POST",
      path: "/savings-goals",
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<SavingsGoal>() as SavingsGoal;
  }

  /** Lists savings goals for the user identified by `token`. */
  async list(token: string): Promise<SavingsGoal[]> {
    const response = await this.request({ method: "GET", path: "/savings-goals", token });
    return decodeListEnvelope<SavingsGoal>(response);
  }

  /** Fetches a single savings goal, including its current progress. */
  async get(token: string, goalId: string): Promise<SavingsGoal> {
    const response = await this.request({
      method: "GET",
      path: `/savings-goals/${goalId}`,
      token,
    });
    return response.decodeJson<SavingsGoal>() as SavingsGoal;
  }

  /** Updates a savings goal's attributes (e.g. target amount, name, accounts). */
  async update(
    token: string,
    goalId: string,
    attrs: Record<string, unknown>,
  ): Promise<SavingsGoal> {
    const response = await this.request({
      method: "PATCH",
      path: `/savings-goals/${goalId}`,
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<SavingsGoal>() as SavingsGoal;
  }

  /** Deletes a savings goal. */
  async delete(token: string, goalId: string): Promise<void> {
    await this.request({ method: "DELETE", path: `/savings-goals/${goalId}`, token });
  }
}
