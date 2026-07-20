import { describe, it, expect } from "vitest";
import { QueryBuilder, withRelation } from "../src";

describe("withRelation", () => {
  it("create / new produce withRelation instances", () => {
    expect(withRelation.create("owner")).toBeInstanceOf(withRelation);
    expect(withRelation.new("owner")).toBeInstanceOf(withRelation);
    expect(QueryBuilder.withRelation("owner")).toBeInstanceOf(withRelation);
  });

  it("serialises name only when it has no other state", () => {
    expect(withRelation.create("owner").toQueryObject()).toEqual({ name: "owner" });
  });

  it("serialises select, filter and sort", () => {
    const rel = withRelation
      .create("owner")
      .select(["id", "fullName"])
      .where("status", "=", "Active")
      .sort({ createdAt: "asc" });

    expect(rel.toQueryObject()).toEqual({
      name: "owner",
      select: ["id", "full_name"],
      filter: { and: [{ field: "status", op: "=", value: "Active" }] },
      sort: { created_at: "asc" },
    });
  });

  it("serialises an aggregate", () => {
    const rel = withRelation.create("deals").aggregate("count");
    expect(rel.toQueryObject()).toEqual({ name: "deals", aggregate: "count" });
  });

  it("serialises nested relations recursively", () => {
    const rel = QueryBuilder.withRelation("listable").addInclude(
      QueryBuilder.withRelation("owner").select(["id"])
    );

    expect(rel.toQueryObject()).toEqual({
      name: "listable",
      include: [{ name: "owner", select: ["id"] }],
    });
  });

  it("works as part of a QueryBuilder include chain", () => {
    const q = new QueryBuilder().addInclude([
      QueryBuilder.withRelation("portal_profiles")
        .addInclude(QueryBuilder.withRelation("portal"))
        .addInclude(QueryBuilder.withRelation("plugin_config")),
    ]);

    const include = JSON.parse(q.toParams().include);
    expect(include).toEqual([
      {
        name: "portal_profiles",
        include: [{ name: "portal" }, { name: "plugin_config" }],
      },
    ]);
  });

  it("serialises limit set via .limit()", () => {
    expect(withRelation.create("images").limit(1).toQueryObject()).toEqual({
      name: "images",
      limit: 1,
    });
  });

  it("serialises page and limit set via .paginate()", () => {
    expect(withRelation.create("images").paginate(2, 5).toQueryObject()).toEqual({
      name: "images",
      page: 2,
      limit: 5,
    });
  });

  it("emits nested limit/page through a QueryBuilder include chain", () => {
    const q = new QueryBuilder().addInclude(
      QueryBuilder.withRelation("images").limit(1)
    );

    const include = JSON.parse(q.toParams().include);
    expect(include).toEqual([{ name: "images", limit: 1 }]);
  });

  it("clone is independent of the original", () => {
    const rel = withRelation.create("owner").select(["id"]);
    const copy = rel.clone();
    expect(copy.getQuery().name).toBe("owner");
    expect(copy).not.toBe(rel);
  });
});
