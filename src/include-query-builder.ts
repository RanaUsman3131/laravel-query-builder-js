import { isEmpty, map } from "lodash";

import { BaseQueryBuilder, QueryInclude } from "./base-query-builder";
import snakecaseKeys from "snakecase-keys";

/**
 * Builds an eager-loaded relation (Laravel `with`) with its own nested
 * select / filter / sort / include. Instances are added to a parent query
 * via {@link BaseQueryBuilder.addInclude} / {@link BaseQueryBuilder.include}.
 */
export class withRelation extends BaseQueryBuilder<QueryInclude> {
  protected query: QueryInclude = {
    name: "",
    select: [],
    aggregate: "",
    filter: {},
    sort: {},
    include: [],
    limit: null,
    page: null,
  };

  constructor(name?: string) {
    super(name);
    this.query.name = name!;
  }

  static create(name: string): withRelation {
    return new withRelation(name);
  }

  static new(name: string): withRelation {
    return withRelation.create(name);
  }

  aggregate(value: string): this {
    this.query.aggregate = value;
    return this;
  }

  limit(value: number): this {
    this.query.limit = value;
    return this;
  }

  new(name?: string): withRelation {
    return withRelation.create(name!);
  }

  getQuery(): QueryInclude {
    return this.query;
  }

  clone(): withRelation {
    const clone = new withRelation(this.query.name);
    clone.query = { ...this.query };
    return clone;
  }

  /**
   * Serialise this relation (and any nested relations) into the plain
   * object shape the backend expects.
   */
  toQueryObject(): Record<string, any> {
    const query: any = {};

    query.name = this.query.name;
    if (!isEmpty(this.query.select)) {
      query.select = this.query.select;
    }

    if (!isEmpty(this.query.filter)) {
      query.filter = this.query.filter;
    }

    if (!isEmpty(this.query.sort)) {
      query.sort = snakecaseKeys(this.query.sort as Record<string, any>);
    }
    if (!isEmpty(this.query.aggregate)) {
      query.aggregate = this.query.aggregate;
    }

    if (!isEmpty(this.query.include)) {
      query.include = map(this.query.include, (_include) => {
        if (_include instanceof withRelation) {
          return _include.toQueryObject();
        }
        return _include;
      });
    }

    if (this.query.page) {
      query.page = this.query.page;
    }

    if (this.query.limit) {
      query.limit = this.query.limit;
    }

    return query;
  }
}
