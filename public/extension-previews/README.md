# Extension covers

These are browser previews of the indexes extracted from the four downloads
published in ALPHABETO on 8 October 2026. `source-packages.json` records package
names and SHA-256 checksums. The combined installer contains the same Fichas
1.3.0 and Identificador 1.1.1 interface resources as the standalone installers.

The HTML omits the Adobe-only `CSInterface` loader and the CEP-only CSP. The
original panel, catalog, layout, color analysis and HPGL parser code are kept.
`browser.js` supplies temporary in-memory drafts and the CommonJS exports
expected by the Photoshop PSD reader. `browser-files.js` connects HPGL file
selection and the example to the shipped parser and renderer using browser
file APIs; document import still requires the installed Adobe extension.

All covers use sandboxed iframes. Uploaded indexes use the additional server
sandbox policy in `app/api/downloads/preview/[id]/[...path]/route.ts` and never
replace the installer bytes. New and replacement covers are saved in shared
storage by the existing authenticated Downloads editor.
