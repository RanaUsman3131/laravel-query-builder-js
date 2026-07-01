import { describe, it, expect } from "vitest";
import { QueryBuilder, BaseQueryBuilder } from "../src";

describe("BaseQueryBuilder — select", () => {
  it("converts a comma-separated string into snake_cased fields", () => {
    const q = new QueryBuilder().select("firstName,lastName");
    expect(q.getQuery().select).toEqual(["first_name", "last_name"]);
  });

  it("snake_cases an array of fields", () => {
    const q = new QueryBuilder().select(["firstName", "createdAt"]);
    expect(q.getQuery().select).toEqual(["first_name", "created_at"]);
  });

  it("resetSelect empties the select list", () => {
    const q = new QueryBuilder().select(["id", "name"]).resetSelect();
    expect(q.getQuery().select).toEqual([]);
  });

  it("addSelect appends raw fields", () => {
    const q = new QueryBuilder().select(["id"]).addSelect(["extra_field"]);
    expect(q.getQuery().select).toEqual(["id", "extra_field"]);
  });
});

describe("BaseQueryBuilder — where / filters", () => {
  it("builds a simple and clause", () => {
    const q = new QueryBuilder().where("state", "=", "Open");
    expect(q.getQuery().filter).toEqual({
      and: [{ field: "state", op: "=", value: "Open" }],
    });
  });

  it("supports whereIn", () => {
    const q = new QueryBuilder().whereIn("type", ["Buyer", "Tenant"]);
    expect(q.getQuery().filter).toEqual({
      and: [{ field: "type", op: "in", value: ["Buyer", "Tenant"] }],
    });
  });

  it("supports whereNull and whereNotNull without a value", () => {
    const q = new QueryBuilder().whereNull("deleted_at").whereNotNull("email");
    expect(q.getQuery().filter).toEqual({
      and: [
        { field: "deleted_at", op: "null" },
        { field: "email", op: "not_null" },
      ],
    });
  });

  it("supports orWhere", () => {
    const q = new QueryBuilder()
      .where("state", "=", "Open")
      .orWhere("state", "=", "Pending");
    expect(q.getQuery().filter).toEqual({
      and: [{ field: "state", op: "=", value: "Open" }],
      or: [{ field: "state", op: "=", value: "Pending" }],
    });
  });

  it("groups nested conditions passed as a callback", () => {
    const q = new QueryBuilder().where((sub: BaseQueryBuilder<any>) =>
      sub.orWhere("division_id", "=", 5).orWhere("division_id", "null")
    );
    expect(q.getQuery().filter).toEqual({
      and: [
        {
          or: [
            { field: "division_id", op: "=", value: 5 },
            { field: "division_id", op: "null" },
          ],
        },
      ],
    });
  });

  it("replaces an existing clause with the same field + op", () => {
    const q = new QueryBuilder().where("state", "=", "Open").where("state", "=", "Closed");
    expect(q.getQuery().filter).toEqual({
      and: [{ field: "state", op: "=", value: "Closed" }],
    });
  });

  it("clearWhere removes a matching and clause", () => {
    const q = new QueryBuilder()
      .where("currency", "like", "%USD%")
      .where("state", "=", "Open")
      .clearWhere("currency");
    expect(q.getQuery().filter).toEqual({
      and: [{ field: "state", op: "=", value: "Open" }],
    });
  });

  it("clearOrWhere removes a matching or clause", () => {
    const q = new QueryBuilder()
      .orWhere("a", "=", 1)
      .orWhere("b", "=", 2)
      .clearOrWhere("a");
    expect(q.getQuery().filter).toEqual({
      or: [{ field: "b", op: "=", value: 2 }],
    });
  });

  it("filter() replaces the whole filter group", () => {
    const q = new QueryBuilder()
      .where("x", "=", 1)
      .filter({ and: [{ field: "y", op: "=", value: 2 }] });
    expect(q.getQuery().filter).toEqual({ and: [{ field: "y", op: "=", value: 2 }] });
  });

  it("resetFilter clears filters", () => {
    const q = new QueryBuilder().where("x", "=", 1).resetFilter();
    expect(q.getQuery().filter).toEqual({});
  });
});

describe("BaseQueryBuilder — sort", () => {
  it("sets a sort", () => {
    const q = new QueryBuilder().sort({ created_at: "desc" });
    expect(q.getQuery().sort).toEqual({ created_at: "desc" });
  });

  it("addSort merges into the existing sort", () => {
    const q = new QueryBuilder().sort({ a: "asc" }).addSort({ b: "desc" });
    expect(q.getQuery().sort).toEqual({ a: "asc", b: "desc" });
  });

  it("resetSort clears the sort", () => {
    const q = new QueryBuilder().sort({ a: "asc" }).resetSort();
    expect(q.getQuery().sort).toEqual({});
  });
});

describe("BaseQueryBuilder — pagination", () => {
  it("paginate sets page and limit", () => {
    const q = new QueryBuilder().paginate(2, 50);
    expect(q.getQuery().page).toBe(2);
    expect(q.getQuery().limit).toBe(50);
  });

  it("paginate defaults to page 1 limit 15", () => {
    const q = new QueryBuilder().paginate();
    expect(q.getQuery().page).toBe(1);
    expect(q.getQuery().limit).toBe(15);
  });

  it("fromPage sets only the page", () => {
    const q = new QueryBuilder().fromPage(3);
    expect(q.getQuery().page).toBe(3);
  });
});

describe("BaseQueryBuilder — resetQuery", () => {
  it("resets every part of the query", () => {
    const q = new QueryBuilder()
      .select(["id"])
      .where("x", "=", 1)
      .sort({ a: "asc" })
      .addInclude(QueryBuilder.withRelation("owner"));

    q.resetQuery();
    const query = q.getQuery();
    expect(query.select).toEqual([]);
    expect(query.filter).toEqual({});
    expect(query.sort).toEqual({});
    expect(query.include).toEqual([]);
    expect(query.page).toBe(1);
    expect(query.limit).toBe(15);
  });
});

describe("BaseQueryBuilder — addQueryBuilder", () => {
  it("merges select, filter, sort and includes from another builder", () => {
    const a = new QueryBuilder().select(["id"]).where("x", "=", 1).sort({ a: "asc" });
    const b = new QueryBuilder().select(["name"]).where("y", "=", 2).sort({ b: "desc" });

    a.addQueryBuilder(b);
    const query = a.getQuery();

    expect(query.select).toEqual(["id", "name"]);
    expect(query.sort).toEqual({ a: "asc", b: "desc" });
    expect(query.filter).toEqual({
      and: [
        { field: "x", op: "=", value: 1 },
        { field: "y", op: "=", value: 2 },
      ],
    });
  });
});
