# Changelog

All notable changes to this project are documented here. This project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
