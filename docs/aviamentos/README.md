# Cadastro Inteligente de Aviamentos

Route: /aviamentos. Integrated into the existing sidebar; all prior menus remain.

- Records: existing DB (D1), table aviamentos. The indexed nonempty internal code remains TEXT, with a partial UNIQUE index. Reference values may repeat. Pagination returns 24 records and one cover URL per card; only opening a ficha fetches its gallery metadata.
- Categories: 12 built-in options plus manually created rows in aviamento_categorias. No seed records or reference-photo imports.
- Photos: original JPG/PNG/WEBP in the existing BUCKET (R2), up to eight per ficha, five MB each. Metadata is a bounded JSON array in the same item row to make record/cover/photo changes atomic. Photo IDs are checked against that record. Objects are served through the site's file route and current site audience; no public bucket URLs. Existing audience preserved.
- Writes: existing same-origin edit-session authentication. Expired sessions can be renewed above the open form without losing its input. Creation/edit audit identifies the signed-in user when available, otherwise Edição autorizada.
- Concurrency: a version on each ficha prevents stale updates/deletes; the database unique index handles competing creates. New photos are cleaned on failed saves; removing photos only touches that ficha's object keys.
- Migration 0004 is schema-only and additive. Existing migrations, records and buckets are preserved. Production migrations are applied by Sites publication.
- Tests: nine SQLite/storage cases cover literal codes, repeated references, duplicates, accents, categories, original photo bytes/cover/ownership, failure cleanup, concurrency and pagination. Additional project and browser checks are recorded at handoff.

Windows development uses a platform dispatcher; Linux continues through its original scripts. A narrow userInfo fallback handles automation accounts without a Windows profile entry, for local development tools only.

Restoration reference: version 115, commit 52ad102ffc4fed6dd406b00d75c04ca6f9cb634f.

Validation before publication: generated additive migration checked; production build passed; full test selection 221 passed, 0 failed, 1 pre-existing Ghostscript skip; desktop/mobile 390×844, light/dark, edit gate and navigation history checked locally. The standalone TypeScript check reports existing Cloudflare declaration/type issues outside this module; the production build and runtime tests pass.
