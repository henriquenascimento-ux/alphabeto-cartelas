# Cadastro Inteligente de Aviamentos

Goal: integrate and publish a manual, one-record-at-a-time module in ALPHABETO appgprj_6a8ce88bb9e0819184ba6af66cc7e59e, preserving existing data, menus, URL and audience.

Spec: package/alphabeto_aviamentos_work/PROMPT_PARA_WORK.md (user-referenced specifications). User's explicit manual-only rule takes precedence.

Architecture: extend the current Vinext application; reuse DB, BUCKET, server edit-session checks and shared application navigation. Add bounded schema-only migrations, unique nonempty internal codes, server-validated original image uploads and paginated normalized search.

Tasks:
- [x] Restore the exact current source through the Sites workflow, retain current version 115 / commit 52ad102ffc4fed6dd406b00d75c04ca6f9cb634f as restoration reference, inspect current authentication, UI and migrations.
- [x] Write failing integration/validation tests for manual CRUD, literal codes, duplicate prevention, shared reads, category creation, cover photos, upload validation and authorization.
- [x] Add the aviamento schema and server module/routes; validate input and ownership of photo IDs, use atomic database writes and safe object cleanup.
- [x] Add Aviamentos navigation and internal route with search, category counts/filter, sorting, pagination, responsive cards, detail gallery, individual form, save-and-next, category creation, individual edits and confirmed deletion. Preserve current light/dark themes.
- [x] Run appropriate tests, type checks and build; inspect desktop/mobile browser behavior if preview infrastructure works.
- [ ] Package exact pushed source with Sites helper, save and deploy in original project and existing audience.
- [ ] Verify deployed manual writes/photos/readback across requests, then delete temporary Cadarço/Elástico/Botão records. Confirm no real records/photos were prepopulated.

Review focus: concurrent duplicate codes and updates; photo upload failure/cleanup; removal of another record's photo IDs; accent-insensitive search and leading zeros; expired edit session without loss of form input.

Environment investigation: initial offline Git checkout belongs to the offline execution account. Enabling networking selects the online execution account, so an exact checkout-scoped safe.directory setting is required. Windows Schannel returned SEC_E_NO_CREDENTIALS; testing Git's supported OpenSSL backend with certificate verification enabled. Credentials remain only in memory/stdin.
