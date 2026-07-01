import { describe, it, expect } from "vitest";
import { QueryBuilder } from "../src";

describe("QueryBuilder — factory helpers", () => {
  it("create / new produce QueryBuilder instances", () => {
    expect(QueryBuilder.create("lead")).toBeInstanceOf(QueryBuilder);
    expect(QueryBuilder.new("lead")).toBeInstanceOf(QueryBuilder);
    expect(new QueryBuilder().new("lead")).toBeInstanceOf(QueryBuilder);
  });

  // Note: on the top-level QueryBuilder the resource name is not persisted
  // (the subclass field initializer re-runs after super()); the name is not
  // part of the serialised output. withRelation, by contrast, does persist it.
  it("does not serialise a resource name into params", () => {
    const params = QueryBuilder.new("profile").where("x", "=", 1).toParams();
    expect(params.name).toBeUndefined();
  });
});

describe("QueryBuilder — page accessors", () => {
  it("get/set page and limit via accessors", () => {
    const q = new QueryBuilder();
    q.page = 4;
    q.limit = 20;
    expect(q.page).toBe(4);
    expect(q.limit).toBe(20);
  });

  it("nextPage increments (starting from 1 when unset)", () => {
    const q = new QueryBuilder();
    expect(q.nextPage().page).toBe(2);
    expect(q.nextPage().page).toBe(3);
  });

  it("previousPage decrements", () => {
    const q = new QueryBuilder().fromPage(5);
    expect(q.previousPage().page).toBe(4);
  });

  it("resetPage returns to page 1", () => {
    const q = new QueryBuilder().fromPage(9).resetPage();
    expect(q.page).toBe(1);
  });
});

describe("QueryBuilder — clone", () => {
  it("produces an independent deep copy", () => {
    const original = new QueryBuilder().where("state", "=", "Open").sort({ a: "asc" });
    const copy = original.clone();

    copy.where("extra", "=", 1);

    expect(original.getQuery().filter).toEqual({
      and: [{ field: "state", op: "=", value: "Open" }],
    });
    expect(copy.getQuery().filter).toEqual({
      and: [
        { field: "state", op: "=", value: "Open" },
        { field: "extra", op: "=", value: 1 },
      ],
    });
  });
});

describe("QueryBuilder — toParams", () => {
  it("serialises filter, sort, page and limit", () => {
    const q = new QueryBuilder()
      .where("state", "=", "Open")
      .sort({ createdAt: "desc" })
      .paginate(2, 25);

    const params = q.toParams();

    expect(JSON.parse(params.filter)).toEqual({
      and: [{ field: "state", op: "=", value: "Open" }],
    });
    // sort keys are snake_cased on serialise
    expect(JSON.parse(params.sort)).toEqual({ created_at: "desc" });
    expect(params.page).toBe(2);
    expect(params.limit).toBe(25);
  });

  it("serialises select", () => {
    const q = new QueryBuilder().select(["id", "firstName"]);
    expect(JSON.parse(q.toParams().select)).toEqual(["id", "first_name"]);
  });

  it("omits empty parts", () => {
    const params = new QueryBuilder().toParams();
    expect(params.filter).toBeUndefined();
    expect(params.select).toBeUndefined();
    expect(params.sort).toBeUndefined();
    expect(params.page).toBeUndefined();
    expect(params.limit).toBeUndefined();
  });

  it("serialises includes built with withRelation", () => {
    const q = new QueryBuilder().addInclude(
      QueryBuilder.withRelation("owner").where("status", "=", "Active")
    );
    const include = JSON.parse(q.toParams().include);
    expect(include).toEqual([
      { name: "owner", filter: { and: [{ field: "status", op: "=", value: "Active" }] } },
    ]);
  });
});

describe("QueryBuilder — toQueryParams", () => {
  it("produces a URL-encoded query string", () => {
    const q = new QueryBuilder().where("state", "=", "Open").paginate(1, 15);
    const qs = q.toQueryParams();

    expect(qs).toContain("page=1");
    expect(qs).toContain("limit=15");

    const filterPart = qs.split("&").find((p) => p.startsWith("filter="))!;
    const decoded = JSON.parse(decodeURIComponent(filterPart.replace("filter=", "")));
    expect(decoded).toEqual({ and: [{ field: "state", op: "=", value: "Open" }] });
  });

  it("returns an empty string for an empty query", () => {
    expect(new QueryBuilder().toQueryParams()).toBe("");
  });
});
