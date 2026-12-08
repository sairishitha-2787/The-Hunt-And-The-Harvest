# App quality checks

Every measurement quoted in the README's "Quality checks" section, with how it was taken. "Not retained" means the number cannot be reproduced from anything kept in this repo; the method column says why.

Browser measurements ran against `app/` served locally with the site's Content-Security-Policy, in Playwright 1.57.0 browser builds on Windows 11. "Phone" is 390×844 with touch emulation (Chromium, `isMobile`, `hasTouch`); "mouse" viewports have no touch emulation, so `(pointer: fine)` matches.

## Tests

| Measurement | Value | Method | Tool | Viewport | Date |
|---|---|---|---|---|---|
| JavaScript tests | 119 passed, 0 failed | `node --test "app/**/*.test.js"` | Node 22.16.0 | n/a | 2026-12-07 |
| Python tests | 93 passed, 0 failed | `pytest` | pytest 9.1.1, Python 3.11.9 | n/a | 2026-12-07 |

## Contrast

The token pairs below are also checked on every push by `app/contrast.test.js` (text pairs at least 4.5:1, WCAG AA; borders at least 3:1).

| Measurement | Value | Method | Tool | Viewport | Date |
|---|---|---|---|---|---|
| Lowest text contrast, country and methods pages, on rendered pixels | not retained | Measured earlier on the rendered pixels behind each piece of text; the script and its output were not kept, so the 6.36:1 quoted in an earlier README draft cannot be reproduced from the repo | n/a | n/a | n/a |
| Hero title (120px) contrast behind its letters, on rendered pixels | not retained | As above; the 9.1:1 quoted in an earlier README draft cannot be reproduced from the repo | n/a | n/a | n/a |
| `--text` #EAF6FF on `--bg` #03080C | 18.32:1 | WCAG 2.x relative-luminance formula on the token values in `app/style.css` lines 5–11 (colour values only, not rendered pixels; ignores background art) | Python | n/a | 2026-12-07 |
| `--muted` #9FB7C4 on `--bg` | 9.62:1 | As above | Python | n/a | 2026-12-07 |
| `--accent` #7FB4FF on `--bg` | 9.46:1 | As above | Python | n/a | 2026-12-07 |
| `--line` #6F8CC0 on `--bg` (borders, not text) | 5.93:1 | As above | Python | n/a | 2026-12-07 |
| `--btn-text` #03080C on `--btn-bg` #F2F6FF | 18.59:1 | As above | Python | n/a | 2026-12-07 |

## Text size, keyboard and targets

| Measurement | Value | Method | Tool | Viewport | Date |
|---|---|---|---|---|---|
| Smallest text, routes `#/`, `#/countries`, `#/methods`, `#/tool` | 14px on every route at every viewport | Smallest computed `font-size` among visible elements that hold their own text, after load; `#/tool` measured on its first screen only | Playwright, Chromium | 390×844 phone, 800×1000 mouse, 1536×864 mouse | 2026-12-07 |
| Landing dots chart: Tab stops | 1 | Counted dots with `tabIndex` ≥ 0 (1 of 32), and pressed Tab through the chart: one press lands in it, the next leaves it | Playwright, Chromium | 390×844 phone, 800×1000 mouse, 1536×864 mouse | 2026-12-07 |
| Landing dot target size, phone and touch | 32×24px (all 32 dots) | `getBoundingClientRect()` of each `.cdot`; set by `.cdots { --hit-w: 32px; --row-h: 24px }` (`app/style.css` 641–643) and `.cdot` (660–673) | Playwright, Chromium | 390×844 phone | 2026-12-07 |
| Landing dot target size, mouse below 900px | 32×24px | As above | Playwright, Chromium | 800×1000 mouse | 2026-12-07 |
| Landing dot target size, mouse at 900px and wider | 26×24px | As above; `@media (min-width: 900px) and (pointer: fine) { .cdots { --hit-w: 26px; } }` (`app/style.css` 886) | Playwright, Chromium | 1536×864 mouse | 2026-12-07 |
| Methods page, citation links inside sentences | 17px tall (3 links: `definitions.md` ×2, `results/sample_flow.csv`) | `getBoundingClientRect()` height of each `a` inside a `p` on `#/methods`; a fourth link, in its own `.methods-more` paragraph rather than a sentence, is 20px | Playwright, Chromium | 390×900, 1536×900 | 2026-12-07 |

## Browsers

| Measurement | Value | Method | Tool | Viewport | Date |
|---|---|---|---|---|---|
| Cross-browser landing checks | not retained | One failure was found, the star's beam split in WebKit at phone width with motion on, fixed in commit `b6e4b5d`. Scripted scroll, layout, keyboard and console checks against the live site, with and without reduced motion. The report was written to a temporary folder outside the repo and is not kept here, so the pass count cannot be reproduced from the repo | Playwright: Firefox, WebKit | 1536×864, 390×844 (WebKit with the iPhone 13 profile) | 2026-12-02 |

## Reduced motion

Run with Playwright's `reducedMotion: "reduce"`, then repeated with `"no-preference"` as a control, to show the check detects motion when it is there.

| Measurement | Value | Method | Tool | Viewport | Date |
|---|---|---|---|---|---|
| Landing `#/`: running animations while scrolling, reduced motion | 0 at every position | `document.getAnimations().length` at 0%, 10%, … 100% of the page's scroll range | Playwright 1.57.0, Chromium | 1536×864, 390×844 | 2026-12-08 |
| Landing `#/`: elements whose styles change with scroll, reduced motion | none | Computed `transform`, `translate`, `scale`, `rotate`, `opacity`, `clip-path`, `filter` and `perspective` of every element compared across the 11 scroll positions; elements with a non-zero `transition-duration` counted too (none; pseudo-elements not checked) | Playwright 1.57.0, Chromium | 1536×864, 390×844 | 2026-12-08 |
| Landing `#/`, control with motion on | 44 (desktop) and 41 (phone) scroll- and view-timeline animations; the hero track, verdict bars, funnel bars, dot lanes and (desktop) art bands change with scroll | As the two rows above | Playwright 1.57.0, Chromium | 1536×864, 390×844 | 2026-12-08 |
| Country drum on `#/countries`, reduced motion | Tilt off: `.drum` perspective `none`, `.drum-list` transform-style `flat`, every `.drum-row` transform `none`, scroll-behavior `auto`; 0 animations | Computed styles at the start, after 3× ArrowDown, and after a 180px mouse wheel over the list; the selection moved each time | Playwright 1.57.0, Chromium | 1536×864, 390×844 | 2026-12-08 |
| Country drum, control with motion on | Tilt on: perspective 600px, transform-style `preserve-3d`, rows at up to 8 different rotations | As above | Playwright 1.57.0, Chromium | 1536×864, 390×844 | 2026-12-08 |

## Layout shift

Cumulative layout shift summed from `layout-shift` entries without recent input, from first load until 1.5 s after the data arrived. Only Chromium reports these entries, so only Chromium values are listed. Data delays were made by a local server that holds `data/*.json` back for 5 s.

| Measurement | Value | Method | Tool | Viewport | Date |
|---|---|---|---|---|---|
| Normal load, reader at the top | 0 | No delay; motion on and reduced | Playwright, Chromium | 1536×864, 390×844 | 2026-12-07 |
| Data delayed 5 s, reader at the top | 0 | Motion on and reduced | Playwright, Chromium | 1536×864, 390×844 | 2026-12-07 |
| Data delayed 5 s, reader at "What we found" | 0 | Scrolled to `.story-found` right after the first draw; motion on and reduced | Playwright, Chromium | 1536×864, 390×844 | 2026-12-07 |
| Data delayed 5 s, reader at the dots chart, desktop | 0.0402 | Scrolled to `.story-dots` right after the first draw; the shift comes from `.story-cta` moving when the chart fills in; same with reduced motion | Playwright, Chromium | 1536×864 | 2026-12-07 |
| Data delayed 5 s, reader at the dots chart, phone | 0.1839 | As above; `.story-cta` and `.closing-strip` move | Playwright, Chromium | 390×844 | 2026-12-07 |

## File sizes

KB here means 1,024 bytes. Gzipped sizes are what the live site sends (`curl` with `Accept-Encoding: gzip`, compressed bytes received), which matches `gzip.compress(level=9)` to within 14 bytes.

| Measurement | Value | Method | Tool | Viewport | Date |
|---|---|---|---|---|---|
| Three data files (`app/data/country_tasks.json`, `say_do.json`, `sample_flow.json`), raw | 42,681 B (41.7 KB) | File sizes on disk | Python | n/a | 2026-12-07 |
| Same three files, gzipped | 6,036 B (5.9 KB) | Sum of compressed bytes served by the live site | curl | n/a | 2026-12-07 |
| Phone background: JPEG → WebP | 466,701 B → 327,530 B (456 → 320 KB), 29.8% smaller | `assets-src/static4-p.jpg` and `app/img/static4-p.webp` on disk | Python | n/a | 2026-12-07 |
| Desktop background: JPEG → WebP | 982,827 B → 689,168 B (960 → 673 KB), 29.9% smaller | `assets-src/static4-w.jpg` and `app/img/static4-w.webp` on disk | Python | n/a | 2026-12-07 |
| 32 flags (`app/flags/*.svg`), raw | 131,828 B (128.7 KB) | File sizes on disk; the folder's LICENSE file excluded | Python | n/a | 2026-12-07 |
| 32 flags, gzipped | 38,121 B (37.2 KB) | Sum of compressed bytes served by the live site, one request per flag | curl | n/a | 2026-12-07 |
