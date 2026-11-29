# Wavefield implementation notes

## Design

An original, quiet free-surface study: three perspective sheets of fine contour lines, sparse cross-grid lines, amber highlights on selected crests and fifteen small drifting tracers. Long swell and an oblique cross-wave form broad folds without short ripples. Geometry is illustrative rather than a numerical fluid simulation. The supplied reference informed the visual direction; its implementation was not copied.

Light mode uses low-opacity steel/navy lines on the existing cool white paper. Dark mode uses luminous steel/cyan. A localized theme-token radial scrim softly protects the left reading column; the sides and lower half retain full field contrast, without a viewport-wide veil. Existing cards, navigation, chat and tuft banners retain their own surfaces and stacking rules.

## Files and integration

- `assets/js/wavefield.js`: dependency-free WebGL renderer with Canvas 2D fallback.
- `assets/css/wavefield.css`: fixed decorative layers, scrim and scoped section overrides.
- All 17 root HTML files that load `motion.js` now also load the new CSS and deferred JS, adjacent to the motion assets, with `?v=1`.
- No page text changed. No subfolder pages or verification page changed. No commits made.

The script prepends an aria-hidden canvas and scrim to the body. Both ignore pointer events. Successful initialization adds `wavefield-active` to the body, makes its background transparent and creates an isolated stacking context. Canvas (-2) and scrim (-1) stay above the html background and below page content without changing navigation/chat z-indices. No transforms are added to body, so fixed UI keeps its viewport positioning.

Existing CSS files are unchanged. The new stylesheet makes the listed full-width inner-page sections transparent and the home research band 15% background colour. Card backgrounds and tuft-field backgrounds are preserved. The field is hidden for print. If neither graphics context is available, the decorative nodes are removed and the original page styling remains intact.

## Tuning parameters

The constants are intentionally readable in `project()`, `draw()` and `resize()`:

- Three layers, horizon offsets of 0.24 / 0.42 / 0.60 viewport height.
- Pinhole depth scale `3.8 / (z + 3.8)`; contour domain spans 52 world units horizontally and 19 in depth.
- Wave amplitudes 0.96 / 0.28; angular speeds 0.11 / 0.14 radians per second (roughly 57 / 45 second periods). Horizontal frequencies 0.18 / −0.09 create large folds; projected elevation scales by 0.34 / 0.315 / 0.29 of the capped viewport height. Alternating diagonal slopes give the sheets distinct orientations.
- Desktop WebGL: 68 contours per layer, 96 segments per contour. Below 700px: 38 contours, 64 segments.
- Canvas 2D: 42 contours and 48 segments, reduced to 24 contours on small screens.
- Eleven faint cross-grid lines per layer; five tracers per layer on slow closed trajectories.
- Nominal foreground line alpha 0.36 light / 0.48 dark, attenuated with depth and layer and modulated from 68% in troughs to 100% at crests. The scrim attenuates only the reading column (48% at its center, 28% at its middle stop, fading to transparent).
- Selected rows highlight only elevations above 0.98 on every 23rd contour. No random animation or blinking.
- DPR capped at 2. Animation paints at most 30 fps; WebGL uploads one reused typed buffer and issues one line draw call per painted frame.
- Scroll position is gently smoothed and changes phase slightly by layer. Time advances without any scrolling.

## Theme, motion and recovery

A MutationObserver watches only the root `data-theme` attribute. A colour-scheme media-query listener handles system changes when no explicit theme is set; explicit light/dark takes priority. Scrim colours follow the existing `--bg` token automatically.

Reduced motion renders a static composition with no requestAnimationFrame loop. Live preference changes cancel/restart the loop. Theme and resize changes can redraw that static composition; scrolling cannot. Hidden tabs cancel the loop, and the clock resets when resumed, preventing a large jump. Page hide/show also stops/resumes rendering for page-cache navigation.

WebGL initialization/shader failure switches to a fresh Canvas 2D element, using the same wave model at lower density. Context loss also switches to 2D. If both contexts fail, enhancement exits cleanly. No external libraries or assets are required.

## Verification and remaining visual audit

Passed:

- `node --check assets/js/wavefield.js` and `git diff --check`.
- Automated comparison against HEAD: each of the 17 page changes consists only of the two asset includes, each occurring once.
- Node VM lifecycle checks with simulated WebGL and Canvas 2D contexts: finite geometry within buffer bounds, DPR cap, autonomous frame updates, hidden-tab cancellation/resume, live reduced-motion cancellation, no scroll redraw under reduced motion, explicit theme redraw, mobile resize and WebGL context-loss fallback.
- Simulated absence of both contexts exits without starting animation.

Browser preview was attempted using local Playwright/Chromium, but this sandbox denies socket operations: the local HTTP server could not bind and Chromium exited at startup. Therefore screenshots, actual GPU rendering, visual stacking/clickability, console checks in a real browser, and the target ~3 ms/frame have **not** been verified. The VM checks validate logic, not browser rendering or GPU performance.

Recommended final browser audit: home and an inner page in both themes at desktop/mobile widths; theme toggle and system theme; scroll to research/footer; hero tufts and Ask Azan interaction; reduced motion; hidden-tab resume; disabled WebGL and context loss. Measure frame cost on a representative laptop/phone before claiming the performance target.

## Revision — stronger sweeping sheets

Completed the interrupted revision in both files. Compared with the original screenshot implementation, the desktop sheet density rises from 36 to 68 contours, the two remaining waves have larger amplitude and longer wavelengths, and opposing diagonal slopes emphasize perspective. Stronger steel/navy and cyan strokes plus crest-weighted opacity target roughly 2–3× the former visual presence; sparse amber crest accents and tracers remain. The localized, lighter scrim and 15% research-band paper expose contours along the sides, lower half and between cards. Cards, tuft banners, stacking, DPR and frame-rate caps remain intact. The preallocated vertex buffer now holds 270,000 floats (maximum use: 250,848).

Revision verification: JavaScript syntax, whitespace checks and VM lifecycle checks passed for WebGL, 2D and unavailable-context paths, including finite geometry/buffer bounds, DPR cap, theme changes, mobile resize, autonomous motion, hidden-tab pause, reduced motion and context-loss fallback. Real Chromium preview was attempted again but failed at launch with `setsockopt: Operation not permitted`. Visual contrast, browser rendering and actual frame cost therefore still require the external browser audit; the 2–3× presence is a design target, not a measured screenshot comparison. No commits made.
