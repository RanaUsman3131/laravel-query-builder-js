import { cloneDeep, isEmpty, map } from "lodash";
import { withRelation } from "./include-query-builder";
import { BaseQueryBuilder, Query } from "./base-query-builder";
import snakecaseKeys from "snakecase-keys";

/**
 * The main entry point. A fluent, Laravel-style query builder that
 * serialises `select` / `filter` / `sort` / `include` / pagination state
 * into query params (or a query string) for your API.
 *
 * @example
 * ```ts
 * const query = new QueryBuilder()
 *   .where("state", "=", "Open")
 *   .whereIn("type", ["Buyer", "Tenant"])
 *   .sort({ createdAt: "desc" })
 *   .paginate(1, 25);
 *
 * const params = query.toParams();       // { filter, sort, page, limit }
 * const qs = query.toQueryParams();       // "filter=...&sort=...&page=1&limit=25"
 * ```
 */
export class QueryBuilder extends BaseQueryBuilder<Query> {
  protected query: Query = {
    name: "",
    select: [],
    filter: {},
    sort: {},
    include: [],
    page: null,
    limit: null,
  };

  get limit(): number | null | undefined {
    return this.query.limit;
  }

  set limit(value: number) {
    this.query.limit = value;
  }

  get page(): number | null | undefined {
    return this.query.page;
  }

  set page(value: number) {
    this.query.page = value;
  }

  constructor(name?: string) {
    super(name);
  }

  static create(name?: string): QueryBuilder {
    return new QueryBuilder(name);
  }

  static new(name?: string): QueryBuilder {
    return QueryBuilder.create(name);
  }

  new(name?: string): QueryBuilder {
    return QueryBuilder.create(name);
  }

  static withRelation(name: string): withRelation {
    return withRelation.create(name);
  }

  withRelation(name: string): withRelation {
    return withRelation.create(name);
  }

  getQuery(): Query {
    return this.query;
  }

  clone(): QueryBuilder {
    const clone = new QueryBuilder();
    // Deep copy the query object to prevent shared references
    clone.query = cloneDeep(this.query);
    return clone;
  }

  nextPage(): this {
    this.query.page = (this.query.page || 1) + 1;
    return this;
  }

  previousPage(): this {
    this.query.page = (this.query.page || 2) - 1;
    return this;
  }

  resetPage(): this {
    this.query.page = 1;
    return this;
  }

  /**
   * Serialise into a `Record<string, string>` of query params. Filter,
   * select, sort and include values are JSON-stringified.
   */
  toParams(): Record<string, string> {
    const query: any = {};

    if (!isEmpty(this.query.select)) {
      query.select = JSON.stringify(this.query.select);
    }

    if (!isEmpty(this.query.filter)) {
      query.filter = JSON.stringify(this.query.filter);
    }

    if (!isEmpty(this.query.sort)) {
      query.sort = JSON.stringify(
        snakecaseKeys(this.query.sort as Record<string, any>),
      );
    }

    if (!isEmpty(this.query.aggregate)) {
      query.aggregate = JSON.stringify(this.query.aggregate);
    }

    if (!isEmpty(this.query.include)) {
      const include = map(this.query.include, (_include) => {
        if (_include instanceof withRelation) {
          return _include.toQueryObject();
        }

        return _include;
      });

      query.include = JSON.stringify(include);
    }

    if (this.query.page) {
      query.page = this.query.page;
    }

    if (this.query.limit) {
      query.limit = this.query.limit;
    }

    return query;
  }

  /**
   * Serialise into a URL-encoded query string, e.g.
   * `filter=...&sort=...&page=1&limit=25`.
   */
  toQueryParams(): string {
    const queryParams: string[] = [];
    if (!isEmpty(this.query.select)) {
      queryParams.push(
        `select=${encodeURIComponent(JSON.stringify(this.query.select))}`,
      );
    }

    if (!isEmpty(this.query.filter)) {
      queryParams.push(
        `filter=${encodeURIComponent(JSON.stringify(this.query.filter))}`,
      );
    }

    if (!isEmpty(this.query.sort)) {
      queryParams.push(
        `sort=${encodeURIComponent(JSON.stringify(snakecaseKeys(this.query.sort as Record<string, any>)))}`,
      );
    }

    if (!isEmpty(this.query.include)) {
      const include = map(this.query.include, (_include) => {
        if (_include instanceof withRelation) {
          return _include.toQueryObject();
        }

        return _include;
      });
      queryParams.push(
        `include=${encodeURIComponent(JSON.stringify(include))}`,
      );
    }

    if (this.query.page) {
      queryParams.push(`page=${this.query.page}`);
    }

    if (this.query.limit) {
      queryParams.push(`limit=${this.query.limit}`);
    }

    // Join all parameters with '&'
    return queryParams.join("&");
  }
}
