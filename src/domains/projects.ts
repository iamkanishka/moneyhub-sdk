import { BaseService, decodeListEnvelope } from "../core/base-service.js";

/** A user-defined grouping construct, similar in spirit to a manual account. */
export interface Project {
  id: string;
  name?: string | undefined;
  [key: string]: unknown;
}

/**
 * Implements project management: create, read, update, and delete
 * user-defined groupings that can be used to organise accounts and
 * transactions.
 *
 * Projects created via {@link create} can be deleted directly. Projects
 * originating from a bank connection can only be removed by removing the
 * connection via
 * {@link "../domains/connections.js".ConnectionsService.delete}.
 */
export class ProjectsService extends BaseService {
  /** Lists projects for the user identified by `token`. */
  async list(token: string): Promise<Project[]> {
    const response = await this.request({ method: "GET", path: "/projects", token });
    return decodeListEnvelope<Project>(response);
  }

  /** Fetches a single project by id. */
  async get(token: string, projectId: string): Promise<Project> {
    const response = await this.request({
      method: "GET",
      path: `/projects/${projectId}`,
      token,
    });
    return response.decodeJson<Project>() as Project;
  }

  /** Creates a project for the user identified by `token`. */
  async create(token: string, attrs: Record<string, unknown>): Promise<Project> {
    const response = await this.request({
      method: "POST",
      path: "/projects",
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<Project>() as Project;
  }

  /** Updates a project's attributes. */
  async update(token: string, projectId: string, attrs: Record<string, unknown>): Promise<Project> {
    const response = await this.request({
      method: "PATCH",
      path: `/projects/${projectId}`,
      token,
      jsonBody: attrs,
    });
    return response.decodeJson<Project>() as Project;
  }

  /**
   * Deletes a project. Only works for projects created via {@link create}
   * — projects originating from a bank connection must be removed via
   * {@link "../domains/connections.js".ConnectionsService.delete}.
   */
  async delete(token: string, projectId: string): Promise<void> {
    await this.request({ method: "DELETE", path: `/projects/${projectId}`, token });
  }
}
