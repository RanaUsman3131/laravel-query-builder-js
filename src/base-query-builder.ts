import {
  get,
  has,
  isEmpty,
  mergeWith,
  pullAt,
  set,
  isFunction,
  split,
  merge,
  snakeCase,
} from "lodash";
import { withRelation } from "./include-query-builder";

/**
 * All comparison / relationship operators understood by the backend.
 */
export type Op =
  | "%"
  | "has"
  | ">"
  | "<"
  | "="
  | "!="
  | "<>"
  | ">="
  | "<="
  | "null"
  | "not_null"
  | "LIKE"
  | "like"
  | "BETWEEN"
  | "IN"
  | "in"
  | "has|="
  | "has|<"
  | "has|>"
  | "any"
  | "any|like"
  | "ANY"
  | "doesntHave"
  | "_like_";

export interface QueryFilter {
  field: string | string[];
  op: Op;
  value?: string | number | boolean;
}

export interface QuerySort {
  [key: string]: "asc" | "desc";
}

export interface QueryInclude {
  name: string;
  aggregate?: string;
  select?: string[];
  filter?: QueryFilterGroup;
  sort?: QuerySort;
  include?: withRelation[];
  limit?: number | null;
  page?: number | null;
}

export type QueryFilterGroup = {
  and?: QueryFilter[];
  or?: QueryFilter[];
};

export interface Query {
  name?: string;
  select?: string[];
  aggregate?: string;
  filter?: QueryFilter | QueryFilterGroup;
  sort?: QuerySort;
  include?: (QueryInclude | withRelation)[];
  page?: number | null;
  limit?: number | null;
}

/**
 * A callback that receives a nested builder to compose grouped
 * (parenthesised) `and` / `or` conditions.
 */
export type NestedBuilderFn = (builder: BaseQueryBuilder<Query>) => void;

/**
 * The fluent core shared by {@link QueryBuilder} and {@link withRelation}.
 * Holds the select / filter / sort / include state and exposes the
 * chainable methods used to mutate it.
 */
export class BaseQueryBuilder<T extends Query> {
  protected query: T = {
    name: "",
    select: [],
    filter: {},
    sort: {},
    include: [],
    page: null,
    limit: null,
  } as T;

  constructor(name: string = "") {
    this.query.name = name;
  }

  select(fields: string | string[]): this {
    if (typeof fields === "string") {
      return this.select(split(fields, ","));
    }
    this.query.select = fields.map((str) => snakeCase(str));
    return this;
  }

  resetSelect(): this {
    this.query.select = [];
    return this;
  }

  addSelect(fields: string[] | string): this {
    if (typeof fields === "string") {
      this.addSelect(split(fields, ","));
    }
    if (Array.isArray(fields)) {
      this.query.select!.push(...fields);
    }
    return this;
  }

  clearClauses(condition: "and" | "or", field: string | string[], op?: Op): this {
    let index = -1;
    if (typeof field === "string") {
      index = get(this.query, `filter.${condition}`, []).findIndex(
        (f: QueryFilter | QueryFilterGroup) => {
          if (!op) {
            return get(f, "field") === field;
          }

          return get(f, "field") === field && get(f, "op") === op;
        }
      );
    }

    if (Array.isArray(field)) {
      index = get(this.query, `filter.${condition}`, []).findIndex(
        (item: QueryFilter) =>
          Array.isArray(item.field) &&
          item.field.length === field.length &&
          item.field.every((_field, i) => _field == field[i])
      );
    }

    if (index !== -1) {
      pullAt(this.query.filter![condition], index);
      if (isEmpty(this.query.filter![condition])) delete this.query.filter![condition];
    }

    return this;
  }

  clearOrWhere(field: string | string[] | Function, op?: Op): this {
    if (isFunction(field) && typeof field === "function") {
      // Handling function-based filters
      const nestedBuilder = new BaseQueryBuilder<T>(this.query.name);
      field(nestedBuilder);
      const nestedFilter: any = nestedBuilder.getQuery().filter;
      this.removeFunctionBaseWhereClauses(this.query.filter, nestedFilter);
    } else this.clearClauses("or", field as string | string[], op);
    return this;
  }

  removeFunctionBaseWhereClauses(baseFilter: any, nestedFilter: any): void {
    const areFiltersEqual = (filter1: any, filter2: any): boolean => {
      if (filter1.field !== filter2.field || filter1.op !== filter2.op) {
        return false;
      }

      if (filter1.value && filter2.value) {
        if (Array.isArray(filter1.value) && Array.isArray(filter2.value)) {
          if (filter1.value.length !== filter2.value.length) {
            return false;
          }
          for (let i = 0; i < filter1.value.length; i++) {
            if (!areFiltersEqual(filter1.value[i], filter2.value[i])) {
              return false;
            }
          }
        } else if (JSON.stringify(filter1.value) !== JSON.stringify(filter2.value)) {
          return false;
        }
      }

      return true;
    };

    const iterateAndRemove = (filters: any[], filterToRemove: any): any[] => {
      return filters.filter((filter) => {
        if (areFiltersEqual(filter, filterToRemove)) {
          return false;
        }

        if (filter.and) {
          filter.and = iterateAndRemove(filter.and, filterToRemove);
        }
        if (filter.or) {
          filter.or = iterateAndRemove(filter.or, filterToRemove);
        }

        return true;
      });
    };

    if (baseFilter.and) {
      baseFilter.and = iterateAndRemove(baseFilter.and, nestedFilter);
      if (isEmpty(baseFilter.and)) delete baseFilter.and;
    }
    if (baseFilter.or) {
      baseFilter.or = iterateAndRemove(baseFilter.or, nestedFilter);
      if (isEmpty(baseFilter.or)) delete baseFilter.or;
    }
  }

  clearWhere(field: string | string[] | Function, op?: Op): this {
    if (isFunction(field) && typeof field === "function") {
      // Handling function-based filters
      const nestedBuilder = new BaseQueryBuilder<T>(this.query.name);
      field(nestedBuilder);
      const nestedFilter: any = nestedBuilder.getQuery().filter;
      this.removeFunctionBaseWhereClauses(this.query.filter, nestedFilter);
    } else {
      this.clearClauses("and", field as string | string[], op);
    }
    return this;
  }

  addFilter(condition: "and" | "or", filter: QueryFilter | QueryFilterGroup): this {
    const _filter = filter as QueryFilter;
    if (get(_filter, "field") && get(_filter, "op")) {
      this.clearClauses(condition, _filter.field, _filter.op);
    }

    if (!has(this.query.filter, condition)) {
      set(this.query.filter as object, condition, []);
    }

    (this.query.filter as any)[condition].push(filter);
    return this;
  }

  filter(filter: QueryFilterGroup): this {
    this.query.filter = filter;
    return this;
  }

  resetFilter(): this {
    this.query.filter = {};
    return this;
  }

  whereNotNull(field: string): this {
    return this.where(field, "not_null");
  }

  whereNull(field: string): this {
    return this.where(field, "null");
  }

  where(
    field: string | Function | string[],
    op?: Op,
    value?: string | number | boolean | Function | string[]
  ): this {
    if (
      isFunction(value) &&
      typeof value === "function" &&
      !isFunction(field) &&
      typeof field != "function"
    ) {
      const nestedBuilder = new BaseQueryBuilder<T>(this.query.name);
      value(nestedBuilder);
      const nestedFilter: any = nestedBuilder.getQuery().filter;
      return this.addFilter("and", { field, op, value: nestedFilter } as any);
    }

    // if Field is function
    if (isFunction(field) && typeof field === "function") {
      // Handling function-based filters
      const nestedBuilder = new BaseQueryBuilder<T>(this.query.name);
      field(nestedBuilder);
      const nestedFilter: any = nestedBuilder.getQuery().filter;
      return this.addFilter("and", nestedFilter);
    }

    if (
      (typeof field === "string" || Array.isArray(field)) &&
      op !== undefined &&
      value !== undefined
    ) {
      const _value = value as string;
      return this.addFilter("and", { field, op, value: _value });
    }

    if (typeof field === "string" && op !== undefined && value === undefined) {
      return this.addFilter("and", { field, op });
    }

    return this;
  }

  whereIn(
    field: string | Function | string[],
    value: string | number | boolean | Function | string[]
  ): this {
    return this.where(field, "in", value);
  }

  orWhere(
    field: string | string[] | Function,
    op?: Op,
    value?: string | number | boolean | Function | string[]
  ): this {
    if (
      isFunction(value) &&
      typeof value === "function" &&
      !isFunction(field) &&
      typeof field != "function"
    ) {
      const nestedBuilder = new BaseQueryBuilder<T>(this.query.name);
      value(nestedBuilder);
      const nestedFilter: any = nestedBuilder.getQuery().filter;
      return this.addFilter("or", { field, op, value: nestedFilter } as any);
    }

    // if Field is function
    if (isFunction(field) && typeof field === "function") {
      // Handling function-based filters
      const nestedBuilder = new BaseQueryBuilder<T>(this.query.name);
      field(nestedBuilder);
      const nestedFilter: any = nestedBuilder.getQuery().filter;
      return this.addFilter("or", nestedFilter);
    }

    if (
      (typeof field === "string" || Array.isArray(field)) &&
      op !== undefined &&
      value !== undefined
    ) {
      const _value = value as string;
      return this.addFilter("or", { field, op, value: _value });
    }

    if (typeof field === "string" && op !== undefined && value === undefined) {
      return this.addFilter("or", { field, op });
    }

    if (Array.isArray(field)) {
      // Iterate over each field and apply orWhere separately
      field.forEach((singleField) => this.orWhere(singleField, op, value));
      return this;
    }

    return this;
  }

  sort(sort: QuerySort): this {
    this.query.sort = sort;
    return this;
  }

  addSort(sort: QuerySort): this {
    this.query.sort = merge({}, this.query.sort, sort);
    return this;
  }

  resetSort(): this {
    this.query.sort = {};
    return this;
  }

  addInclude(include: QueryInclude | withRelation | (QueryInclude | withRelation)[]): this {
    if (!Array.isArray(include)) {
      return this.addInclude([include]);
    }
    this.query.include!.push(...include);
    return this;
  }

  include(include: QueryInclude | withRelation | (QueryInclude | withRelation)[]): this {
    if (!Array.isArray(include)) {
      return this.include([include]);
    }
    this.query.include = include;
    return this;
  }

  resetInclude(): this {
    this.query.include = [];
    return this;
  }

  paginate(page: number = 1, limit: number = 15): this {
    this.fromPage(page);
    this.query.limit = limit;
    return this;
  }

  fromPage(page: number = 1): this {
    this.query.page = page;
    return this;
  }

  resetQuery(): this {
    this.resetSelect();
    this.resetFilter();
    this.resetSort();
    this.resetInclude();
    this.paginate();
    return this;
  }

  addQueryBuilder(queryBuilder: BaseQueryBuilder<T>): this {
    const otherQuery = queryBuilder.getQuery();

    // Merge select fields
    this.query.select = [...new Set([...this.query.select!, ...otherQuery.select!])];

    // Merge filters (merge and/or conditions)
    this.query.filter = mergeWith(this.query.filter, otherQuery.filter, (objValue, srcValue) => {
      if (Array.isArray(objValue)) {
        return objValue.concat(srcValue);
      }
    });

    // Merge sort fields
    this.query.sort = { ...this.query.sort, ...otherQuery.sort };

    // Merge includes
    this.query.include = [...new Set([...this.query.include!, ...otherQuery.include!])];

    return this;
  }

  getQuery(): T {
    return this.query;
  }
}
