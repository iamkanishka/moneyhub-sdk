import { BaseService, decodeListEnvelope } from "../core/base-service.js";
import type { CategoryType } from "../auth/claims.js";

export type { CategoryType } from "../auth/claims.js";

/** A single category in the taxonomy. */
export interface Category {
  id: string;
  name?: string;
  categoryGroup?: string;
  [key: string]: unknown;
}

/**
 * Implements the Moneyhub category and category-group taxonomy used to
 * classify transactions, plus business/personal categorisation-as-a-
 * service for data not connected through Moneyhub.
 *
 * See https://docs.moneyhubenterprise.com/docs/categories-and-category-groups
 * and https://docs.moneyhubenterprise.com/docs/categorisation-as-a-service.
 */
export class CategoriesService extends BaseService {
  /** Lists all categories. `categoryType` selects personal (default when omitted) or business taxonomy. */
  async list(token: string, categoryType: CategoryType = "personal"): Promise<Category[]> {
    const response = await this.request({
      method: "GET",
      path: "/categories",
      token,
      query: new URLSearchParams({ type: categoryType }),
    });
    return decodeListEnvelope<Category>(response);
  }

  /** Fetches a single category by id. */
  async get(token: string, categoryId: string): Promise<Category> {
    const response = await this.request({
      method: "GET",
      path: `/categories/${categoryId}`,
      token,
    });
    return response.decodeJson<Category>() as Category;
  }

  /**
   * Creates a custom category, in addition to Moneyhub's built-in
   * taxonomy. `attrs` typically includes `name` and the parent
   * `categoryGroup`.
   */
  async create(token: string, attrs: Record<string, unknown>): Promise<Category> {
    const response = await this.request({
      method: "POST",
      path: "/categories",
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<Category>() as Category;
  }

  /** Lists all category groups (the parent grouping for individual categories). */
  async listGroups(token: string): Promise<Record<string, unknown>[]> {
    const response = await this.request({ method: "GET", path: "/category-groups", token });
    return decodeListEnvelope<Record<string, unknown>>(response);
  }

  /**
   * Categorises arbitrary transaction descriptions without requiring a
   * live bank connection ("categorisation as a service"). `transactions`
   * is a list of objects with at least a `description` key (and ideally
   * `amount` for better accuracy).
   */
  async categorise(
    token: string,
    transactions: Record<string, unknown>[],
  ): Promise<Record<string, unknown>[]> {
    const response = await this.request({
      method: "POST",
      path: "/categorisation",
      token,
      jsonBody: { transactions },
    });
    return decodeListEnvelope<Record<string, unknown>>(response);
  }
}
