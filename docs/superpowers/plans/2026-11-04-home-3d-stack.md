# Home 3D card stack Implementation Plan
> For agentic workers: use superpowers:executing-plans, inline implementation with final fresh review.
Goal: replace the home horizontal carousel with the requested rotating 3D stack, preserving real data and the rest of the site.
Architecture: a pure pose/spring/layout utility and a DOM Pointer Events/RAF controller; a focused React carousel and reusable original card body; scoped CSS; HomeView keeps its search/scene behavior and supplies existing props.
Tech Stack: existing React/TypeScript/CSS, native requestAnimationFrame. No dependencies.
Spec: docs/superpowers/specs/2026-11-04-home-3d-stack.md
Global Constraints: preserve catalog order/values/open callback, home-only scope, no new pages/backend/assets, fit reduced windows, reduced-motion and hidden-tab handling.
Review Focus: zero/one/two palettes, wrap and rapid reversal, vertical touch scrolling versus horizontal drag, click after drag, catalog changes/unmount, extreme aspect ratios, focused card after navigation, hidden/reduced motion.
- [x] Task 1: tests RED then pure wrap/pose/scale/spring functions and controller (ui/src/utils/homeStack.ts, ui/src/utils/stackInteraction.ts, tests/home-stack.test.mjs). Verify centered upright front, overlap/depth, continuous circular poses, convergent spring, drag/click suppression, cleanup, reduced/hidden behavior.
- [x] Task 2: extract native palette card and implement ui/src/components/HomePaletteStack.tsx plus home-palette-stack.css; integrate only HomeView carousel and remove obsolete home-carousel CSS/animation. Verify real catalog/profile values, opening, keyboard/markers.
- [ ] Task 3: browser QA at phone, landscape, 650/900/1024/1366px windows; verify transforms/envelope, navigation and drag; full npm test; fresh review; native Sites publication.
Native Sites helper owns final commit/push/package. Temporary QA wrapper must be removed before final build.

Progress: 9 focused tests passed, including circular order, real official catalog, spring convergence, pointer drag/click suppression, hidden tab/reduced-motion and cleanup. Initial browser 900×660 shows the requested vertical layered stack and navigation to the next real palette.

Review fixes (RED→GREEN, 12 focused tests): filter descendant lostpointercapture so implicit touch capture transfer does not cancel dragging; keep keyboard focus on a temporary scene anchor during motion then restore it to the new front without stealing arrow focus; fade small catalogs before their modulo seam.

Final verification: npm test → 281/281 pass. Browser QA: 320×568, 390×780, 650×660, 900×660, 1024×600, 1366×768, 650×360. All visible layer envelopes and status fit their frame; no overlap with search. Mouse drag changes palette without opening. Front Enter opens the original detail with the expected real title/colors. DOM focus follows the new front after arrow navigation. Last marker selects Cores Especiais; next returns to Cartela Verão 13/14. Dark card surface, season label and counts verified via computed styles. Hidden/reduced-motion/implicit touch capture tested through controller harness; physical touchscreen automation unavailable. Temporary QA HTML removed before build. Final review findings all fixed with failing regression tests then passing suite; no deferred findings. Native publication is the final step.
