# Home Scene Animation Implementation Plan

> **For agentic workers:** Native execution with one bounded parallel asset-preparation task; final independent review. Track steps with checkboxes.

**Goal:** Animate real fan blades and original cloud layers in the home scene.
**Architecture:** Static original source PNG, sky-masked cloud sprites, separately masked fan layers, one native scene coordinate plane. CSS animations; ResizeObserver updates only cover geometry. UI remains above decoration.
**Tech Stack:** React, TypeScript, CSS transforms/masks. Pillow/numpy/scipy are offline asset tools only.
**Spec:** docs/superpowers/specs/2026-11-02-home-scene-design.md

## Global Constraints

- Original four PNGs unchanged; no generated/redrawn artwork, no audio or video backgrounds.
- Fans: fixed frame/grille/hub, 10-second linear infinite rotor only.
- Clouds: independent 80–160-second paths, right to left, never reverse horizontally; wrap fully outside view.
- Cloud RGB/alpha come directly from the source sprite sheet; masks only isolate original pieces.
- Scene-only changes; preserve home layout, menus, carousel, rocket behavior, other routes and audience.

## Review Focus

- Fan center remains anchored through rotation and cover scaling.
- Sky mask prevents clouds over cables, trees, roofs and walls at every phase.
- Original alpha is not multiplied by another soft alpha mask.
- Mobile uses the exact existing 28.4% crop instead of viewport-fixed offsets.
- Resize/reduced-motion/unmount leave no observers or active unnecessary animation.

### Task 1 — Asset preparation and geometry

Files: source originals in public/assets/home-scene/source; offline preparation script and masks/sprite manifest; ui/src/utils/homeScene.ts; tests/home-scene.test.mjs.

- [x] Preserve source byte hashes; derive cloud-isolation and sky-occlusion masks; integrate bounded fan-layer work.
- [x] Write geometry/wrap/provenance tests and observe failure before implementing scene utility.
- [x] Implement getHomeSceneLayout(width,height,mobile), getCloudPath(layout,width), source-coordinate fan placements.
- [x] Verify original pixel identity, occlusion sample points, and focused tests.

### Task 2 — Scene integration

Files: ui/src/components/HomeScene.tsx, home-scene.css, ui/src/App.tsx, existing home-background.css, package.json tests.

- [x] Render background-aligned decorative native plane only on home. Mount masks/fan layers and original cloud sprite backgrounds.
- [x] CSS animates only rotor and cloud transforms. Respect reduced motion.
- [x] Browser QA: desktop/mobile alignment, cloud occlusion, fixed fan structure and existing controls/rocket/carousel.
- [ ] Run focused/full checks and build; final review; package exact source and publish existing public Site.

## Progress

- Opened published v171, clean checkout. Latest explicit scope preserves the existing carousel while adding scene animation.

- Asset checks passed: four original source hashes exact; eight binary cloud-isolation masks; protected skyline samples; both fan layers preserve native RGB, ICC and exact hub/rim pixels.
- Focused tests: 6/6 RED→GREEN, including native cover geometry, offscreen wrapping, affine rotor centering, original source bytes, observer cleanup and ICC retention. New TypeScript diagnostics: 0.
- Browser QA passed for desktop and 360×700 mobile: fan structures stay fixed while rotors change, 10s linear infinite periods, independent 88–160s cloud motion, native crop alignment, menu top/bottom, carousel controls, rocket mouse-follow with its route running, no scene on the identifier route.
- Independent final review found no actionable issues. Fan decomposition remains an approximation because source material layers were flattened; no generated/recolored imagery was used.

- Final validation: npm test — build successful, 250/250 tests passed. Offline scene asset verification passed. Originals and derived fan ICC profiles preserved.
