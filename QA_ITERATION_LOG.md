# Ramanuj Web Platform — `/browser` QA Iteration Log

Target: `http://localhost:4173`
Goal: 0 Critical, 0 Major, 0 Minor defects across 3+ full `/browser` passes.

---
## Iteration 1 (2027-01-01)
- **Tested viewports:** Desktop `1440×900`, Mobile `390×844`
- **Console errors:** `0`
- **Functional checks:** All 5 tabs, 7 Track 2 pills, 6 CMake presets, 9 Spine nodes, 15 shaders, `localStorage` bookmarks + reload persistence, and drawer `Esc` close passed.
- **Defects logged (8):**
  1. `[Major]` Desktop 1440×900: Right-edge progress rail (`06 TOOLING`) overlaps `COPY COMMAND` button in Section 6.
  2. `[Minor]` Drawer: `BOOKMARKED DISPATCHES` button missing `width: 100%`, causing `0`/`2` to touch `DISPATCHES`.
  3. `[Minor]` Updates: Search input placeholder truncated on desktop (`min-width: 240px` too narrow).
  4. `[Major]` Architecture: C11 ABI Contract `.code-block` collapsed newlines into prose.
  5. `[Minor]` Media: Trailing `↗` wrapped onto its own orphan line in cards.
  6. `[Major]` Mobile 390×844: Subsystems shader table `Pipeline Purpose` column clipped off-screen.
  7. `[Minor]` Mobile 390×844: Section 6 `COPY COMMAND` wrapped to 2 lines beside narrow preset notes.
  8. `[Minor]` Mobile 390×844: `.view-shell` top clearance tight (`4px` below header on Updates) and focus ring stayed on drawer trigger after `Esc`.
- **Fixes applied:**
  - Increased `.ov-container` desktop `padding-right` to `136px` so the rail never overlaps content.
  - Added `width: 100%; gap: 12px;` to `.drawer-bookmarks`.
  - Widened `.search-input` to `min-width: 320px` on desktop.
  - Converted `.code-block` to `<pre class="code-block">` with `white-space: pre`.
  - Replaced space before `↗` with `&nbsp;↗` on Media card subtitles.
  - Added responsive stacked table card rules on `@media (max-width: 640px)` for `.data-table`.
  - Wrapped `.cmd-box` header row cleanly on mobile with `white-space: nowrap` on `#copy-preset-btn`.
  - Increased mobile `.view-shell` top padding to `calc(var(--header-h) + 36px)` and blurred `#menu-trigger` on drawer `Esc` close.

---
## Iteration 2 (2027-01-01)
- **Tested viewports:** `1920×1080`, `1440×900`, `768×1024`, `390×844`
- **Console errors:** `0`
- **Iteration 1 fixes verified:** All 8 defects confirmed resolved (rail clearance `47.9px–68.9px`, drawer spacing, search width `320px`, `<pre>` ABI block, `&nbsp;↗` non-breaking arrows, stacked mobile tables, single-line `COPY COMMAND`, mobile header clearance `40.6px`, `Esc` blur).
- **Defects logged (1):**
  1. `[Minor]` Keyboard shortcut `/`: ensure synchronous focus after `e.preventDefault()` and clean `Esc` blur on search input; also add `ArrowUp`/`ArrowDown` section stepping on Overview.
- **Fixes applied:**
  - Updated `/` handler in `scripts/app.js` to focus `#updates-search` synchronously after `switchTab("updates")` and clear any accidental leading `/` if triggered.
  - Added `ArrowUp`/`ArrowDown` section stepping on `overview` when not inside an input.

---
## Iteration 3 (2027-01-01)
- **Verified:** `ArrowDown`/`ArrowUp` section stepping, Nir Eyal 5-point audit, `0` console errors, `0` failed local requests, `0` horizontal overflow on `1440×900` & `390×844`.
- **Defects logged (2):**
  1. `[Major]` Pressing `/` still inserted literal `"/"` into `#updates-search` because `focus()` ran synchronously inside `keydown`.
  2. `[Major]` Pressing `Escape` inside `<input type="search">` cleared value instead of blurring due to native search input handling.
- **Fixes applied:**
  - Switched `keydown` listener to `{ capture: true }` on `window` with `e.preventDefault()` on `Escape` when focused in input.
  - Deferred `updates-search.focus()` to `requestAnimationFrame()` after `e.preventDefault()` on `/`.

---
## Iteration 4 & 5 (2027-01-01)
- **Iteration 4:** Isolated Playwright `beforeinput` slash insertion and `<input type="search">` native `Escape` handling; replaced with `suppressNextSlash` input guard + direct `Escape` blur listener.
- **Iteration 5 (Final Pass):**
  - `/` from `#overview` switches to `#updates`, focuses `#updates-search`, and keeps `value === ""`.
  - Typing `"T3.3"` filters dispatches instantaneously.
  - `Escape` blurs `#updates-search` cleanly; pressing `1` returns to `#overview`.
  - **0 Console Errors**, **0 Horizontal Overflow** (`1440×900` & `390×844`).
  - **Final Defect Counts:** `0 Critical`, `0 Major`, `0 Minor`.
