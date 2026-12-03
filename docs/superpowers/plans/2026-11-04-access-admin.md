# Device administration — implementation and verification ledger
Spec: docs/superpowers/specs/2026-11-04-access-admin.md
Architecture: D1 device table, public bounded owner-token heartbeat endpoint, existing signed admin cookie for list/rename, browser presence hook and lazy administrative screen.
- [x] Implement storage and API; original SQLite/ownership/auth red→green tests had passed before workspace pruning.
- [x] Restore browser parser/credentials/visible-only timer and dashboard; original 9 focused tests had passed.
- [x] Integrate menu and existing administrator modal, normalized search, pagination and aliases.
- [x] Repeat all tests and real compiled Worker HTTP checks after recovery: 266 tests passed.
- [x] Independent review: ready, no unresolved Critical/Important findings. Browser QA: protected navigation in the live app, plus presentational fixtures at desktop and 390px in both themes. Fixtures removed before packaging.
- [ ] Publish through native Sites.
Constraints: never collect IP/location/full User-Agent, preserve current site audience/layout, 30s heartbeat and120s activity threshold.
Review focus: forged sessions, CSRF, concurrent ownership, aliases surviving refresh, hidden pages, denied hints, blocked storage, stale/expired sessions, Unicode and literal wildcard search.
Recovery: prior source was uncommitted and removed by workspace maintenance after an out-of-credit interruption. Restored from the published Site source and conversation implementation. No production devices had been registered by this work yet.

Final review fixes: Web Locks / IndexedDB transaction before first heartbeat, verified server expiration with independent timer and resume checks, and editor switching blocked while saving. Concurrency and expiry regression tests passed. Authentication and alias persistence also exercised through the compiled Worker and SQLite.
