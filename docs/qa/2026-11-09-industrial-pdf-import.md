# Industrial ficha PDF import

- Open file accepts complete PDF documents and existing JSON fichas.
- PDF.js renders every page, in order, without nesting a second industrial sheet template. Original page proportions, including landscape, are retained. Internal PDF fields remain flattened; reference/title for Biblioteca are editable.
- Limits: 100 MiB source, 40 pages, 2400px longest preview edge, PNG compression up to 4 MiB per page, 90 million encoded characters total. Import commits the document atomically after every page succeeds. Cancellation/error retains the previous ficha.
- PDF document backups use version 5 so older desktop/site readers reject them instead of silently dropping all pages. Ordinary editable industrial fichas continue to use version 4 and their original desktop interchange.
- Each document page uses the existing authenticated image upload, asset validation and optimistic save/re-read/Biblioteca confirmation pipeline. No database migration, auth changes or production test record writes.

## Verification

- Full build and application test suite: 342 tests passed before final exporter normalization; final full suite repeated during packaging.
- Storage integration: real SQLite with simulated R2, bounded chunk uploads, server metadata/asset checks and reopen/list verification; tests cover all PDF pages, preview, missing assets and unauthorized writes.
- Browser: a 3-page PDF imported successfully, with a 2400x1697 landscape second page. Exported complete PDF, downloaded JSON backup and reopened all 3 pages.
- Browser: corrupt, password-protected and 41-page PDFs show explicit errors and retain the previously imported 3-page document.
- Browser: canceling a 40-page conversion retains the previous document. PDF backup version 5 confirmed after independently forcing exporter normalization.
- TypeScript: new/changed feature files have no diagnostics. Repository-wide tsc still reports pre-existing missing Cloudflare D1/R2/Fetcher binding declarations, cloudflare:workers module types, runtime-env ProcessEnv compatibility, BufferSource in app/api/fichas, and unrelated implicit-any diagnostics in prompts/download-preview.
