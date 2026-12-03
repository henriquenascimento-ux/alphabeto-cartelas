# Industrial image import implementation plan

**Goal:** Import PSD, PSB and TIFF files above 100 MB directly into industrial sheets as compact PNG previews.

**Architecture:** Browser worker reads Photoshop composites and TIFF strips/tiles using file slices, skipping original layers. Reduce professional formats to 10% in each dimension, cap the longest edge at 3200 pixels, then reduce further if needed to keep PNG under 4 MiB. Only the resulting preview enters existing sheet storage.

**Constraints:** Preserve current upload, paste, drop, rapport and save behavior. Show conversion stages and original/result sizes. Keep the previous image on failure. No original-file upload and no server conversion service.

- [x] Add range-reading fixture tests for large Photoshop layers, raw/RLE/ZIP, 16-bit CMYK, classic/BigTIFF, orientation and malformed inputs.
- [x] Implement bounded Photoshop composite and TIFF strip/tile decoding with explicit unsupported-layout errors.
- [x] Run conversion in a worker, integrate progress and compact PNG output into the existing importer.
- [ ] Run decoder tests, existing suite/build, and browser checks; publish the same Site with its existing audience.

Limitations to verify: Photoshop composite must be present; unsupported TIFF planar/codec layouts must fail explicitly; embedded print ICC transforms are not a Photoshop color-managed export; device memory still limits individual compressed strips.
