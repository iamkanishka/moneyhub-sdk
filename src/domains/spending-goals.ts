import { BaseService, decodeListEnvelope } from "../core/base-service.js";

/** A spending or income goal and its current progress. */
export interface SpendingGoal {
  id: string;
  category?: string | undefined;
  targetAmount?: number | undefined;
  period?: string | undefined;
  [key: string]: unknown;
}

/**
 * Implements spending and income goals: budgeting targets scoped to a
 * category and date range (for example, "spend less than £500/month on
 * groceries").
 *
 * See https://docs.moneyhubenterprise.com/docs/spending-goals.
 */
export class SpendingGoalsService extends BaseService {
  /**
   * Creates a spending/income goal. `attrs` typically includes
   * `category`, `targetAmount`, and `period` (e.g. `"monthly"`).
   */
  async create(token: string, attrs: Record<string, unknown>): Promise<SpendingGoal> {
    const response = await this.request({
      method: "POST",
      path: "/spending-goals",
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<SpendingGoal>() as SpendingGoal;
  }

  /** Lists spending/income goals for the user identified by `token`. */
  async list(token: string): Promise<SpendingGoal[]> {
    const response = await this.request({ method: "GET", path: "/spending-goals", token });
    return decodeListEnvelope<SpendingGoal>(response);
  }

  /** Fetches a single spending/income goal, including current progress. */
  async get(token: string, goalId: string): Promise<SpendingGoal> {
    const response = await this.request({
      method: "GET",
      path: `/spending-goals/${goalId}`,
      token,
    });
    return response.decodeJson<SpendingGoal>() as SpendingGoal;
  }

  /** Deletes a spending/income goal. */
  async delete(token: string, goalId: string): Promise<void> {
    await this.request({ method: "DELETE", path: `/spending-goals/${goalId}`, token });
  }
}
