import { BaseService, decodeListEnvelope, toQuery } from "../core/base-service.js";

/** A single transaction on a connected or manual account. */
export interface Transaction {
  id: string;
  accountId?: string | undefined;
  amount?: number | undefined;
  currency?: string | undefined;
  description?: string | undefined;
  date?: string | undefined;
  category?: string | undefined;
  [key: string]: unknown;
}

/** A single portion of a split transaction. */
export interface TransactionSplit {
  amount: number;
  category: string;
  [key: string]: unknown;
}

/** Filters {@link TransactionsService.list}. */
export interface TransactionListOptions {
  accountId?: string | undefined;
  fromDate?: string | undefined;
  toDate?: string | undefined;
  category?: string | undefined;
  limit?: number | undefined;
  offset?: number | undefined;
}

/**
 * Implements transaction data access: list/get/create/update/delete
 * transactions, category correction, splits, and file attachments.
 *
 * See https://docs.moneyhubenterprise.com/docs/transactions and
 * https://docs.moneyhubenterprise.com/docs/categorising-transactions.
 */
export class TransactionsService extends BaseService {
  /** Lists transactions for the user identified by `token`. */
  async list(token: string, options: TransactionListOptions = {}): Promise<Transaction[]> {
    const response = await this.request({
      method: "GET",
      path: "/transactions",
      token,
      query: toQuery({
        accountId: options.accountId,
        fromDate: options.fromDate,
        toDate: options.toDate,
        category: options.category,
        limit: options.limit && options.limit > 0 ? options.limit : undefined,
        offset: options.offset && options.offset > 0 ? options.offset : undefined,
      }),
    });
    return decodeListEnvelope<Transaction>(response);
  }

  /** Fetches a single transaction by id. */
  async get(token: string, transactionId: string): Promise<Transaction> {
    const response = await this.request({
      method: "GET",
      path: `/transactions/${transactionId}`,
      token,
    });
    return response.decodeJson<Transaction>() as Transaction;
  }

  /**
   * Creates a single manual transaction (for a manual, non-bank-
   * connected account). `attrs` typically includes `accountId`,
   * `amount`, `description`, and `date`.
   */
  async create(token: string, attrs: Record<string, unknown>): Promise<Transaction> {
    const response = await this.request({
      method: "POST",
      path: "/transactions",
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<Transaction>() as Transaction;
  }

  /**
   * Creates multiple manual transactions in a single API call, for
   * batch-importing data into a manual account.
   */
  async createMany(
    token: string,
    transactions: Record<string, unknown>[],
  ): Promise<Transaction[]> {
    const response = await this.request({
      method: "POST",
      path: "/transactions",
      token,
      jsonBody: { transactions },
    });
    return decodeListEnvelope<Transaction>(response);
  }

  /**
   * Updates arbitrary attributes on a transaction. Use
   * {@link updateCategory} for the common case of just correcting the
   * category.
   */
  async update(
    token: string,
    transactionId: string,
    attrs: Record<string, unknown>,
  ): Promise<Transaction> {
    const response = await this.request({
      method: "PATCH",
      path: `/transactions/${transactionId}`,
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<Transaction>() as Transaction;
  }

  /**
   * Corrects a transaction's category, recording the user's override
   * and training future automatic categorisation for similar
   * transactions.
   */
  async updateCategory(
    token: string,
    transactionId: string,
    categoryId: string,
  ): Promise<Transaction> {
    return this.update(token, transactionId, { category: categoryId });
  }

  /** Deletes a manual transaction (one created via {@link create} or {@link createMany}). */
  async delete(token: string, transactionId: string): Promise<void> {
    await this.request({ method: "DELETE", path: `/transactions/${transactionId}`, token });
  }

  /**
   * Splits a transaction into multiple parts, each with its own amount
   * and category — for example splitting a supermarket trip into
   * `"groceries"` and `"household"`.
   *
   * See https://docs.moneyhubenterprise.com/docs/transaction-splits-via-api.
   */
  async split(
    token: string,
    transactionId: string,
    splits: TransactionSplit[],
  ): Promise<Transaction> {
    const response = await this.request({
      method: "POST",
      path: `/transactions/${transactionId}/splits`,
      token,
      jsonBody: { splits },
    });
    return response.decodeJson<Transaction>() as Transaction;
  }

  /** Lists the current splits on a transaction. */
  async listSplits(token: string, transactionId: string): Promise<TransactionSplit[]> {
    const response = await this.request({
      method: "GET",
      path: `/transactions/${transactionId}/splits`,
      token,
    });
    return decodeListEnvelope<TransactionSplit>(response);
  }

  /** Replaces a transaction's splits with a new set. */
  async updateSplits(
    token: string,
    transactionId: string,
    splits: TransactionSplit[],
  ): Promise<Transaction> {
    const response = await this.request({
      method: "PATCH",
      path: `/transactions/${transactionId}/splits`,
      token,
      jsonBody: { splits },
    });
    return response.decodeJson<Transaction>() as Transaction;
  }

  /** Removes all splits from a transaction, merging it back into a single line. */
  async deleteSplits(token: string, transactionId: string): Promise<void> {
    await this.request({
      method: "DELETE",
      path: `/transactions/${transactionId}/splits`,
      token,
    });
  }

  /** Lists file attachments (e.g. receipts) attached to a transaction. */
  async listFiles(token: string, transactionId: string): Promise<Record<string, unknown>[]> {
    const response = await this.request({
      method: "GET",
      path: `/transactions/${transactionId}/files`,
      token,
    });
    return decodeListEnvelope<Record<string, unknown>>(response);
  }
}
