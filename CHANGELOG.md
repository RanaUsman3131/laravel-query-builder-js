# Changelog

All notable changes to this project are documented here. This project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0]

### Added

- `withRelation.limit(n)` — set a `limit` on a nested relation.

### Fixed

- Nested relation `limit` / `page` (via `.limit()` or `.paginate()`) are now
  serialised inside the `include` object instead of being dropped.
- Top-level `aggregate` is now serialised correctly in `toParams()` (previously
  it stringified the entire query and was gated on the wrong field).

## [1.0.1]

- First published release to npm.

## [1.0.0]

### Added

- Initial public release.
- `QueryBuilder` — fluent builder for `select` / `filter` / `sort` / `include` / pagination.
- `withRelation` — nested, eager-loaded relations (Laravel-style `with`).
- `BaseQueryBuilder` — shared fluent core.
- `toParams()` and `toQueryParams()` serialisers.
- Full TypeScript types; ESM + CJS builds.
