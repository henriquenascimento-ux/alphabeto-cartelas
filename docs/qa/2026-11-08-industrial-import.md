# Industrial image import verification

- Full existing test command and production build: 324 tests passed, 0 failed.
- Decoder regression tests after final worker progress changes: 23 passed, 0 failed.
- Browser: PSD and PSB 122.86 MiB (1000 × 1000 composite plus large layer section) imported as 100 × 100 PNG.
- Browser: uncompressed TIFF 103 MiB, 6000 × 6000, imported as 600 × 600 PNG, 9.37 KiB.
- Browser: noisy PNG 16.5 MiB reduced to 982 × 982, 2.67 MiB, below the 4 MiB limit.
- Browser: canceling a ZIP Photoshop conversion left the previously imported 982 × 982 image intact and enabled the controls again.
- Only local preview was used for these disposable imports; no test sheets were saved to the shared production library.
- TypeScript check: no errors in changed files. The repository-wide check still reports existing Cloudflare binding types and unrelated API typing errors.

Supported professional decodes: Photoshop RGB/grayscale/CMYK/multichannel 8/16-bit composites with raw/RLE/ZIP; classic TIFF and BigTIFF with supported interleaved strips/tiles. Unsupported layouts show an explicit error and preserve the old image. No original files are uploaded. Source ICC profiles are not transformed by Photoshop color management; the result is a lightweight ficha preview. Compressed TIFF blocks remain subject to device memory.
