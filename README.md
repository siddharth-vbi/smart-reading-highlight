# Smart Reading Highlight

A production-ready **Manifest V3** browser extension for Chromium-based browsers (Chrome, Edge, Brave, Opera) that creates a **smart visual reading hierarchy** on any webpage: important words stand out while common grammar and filler words fade, so you can scan and read meaningful information faster.

> The **browser extension** automatically **identifies important concepts** while common grammatical words appear **fainter**, allowing the reader to **scan meaningful information faster**.

Everything runs **100% offline** — no page text is ever sent to a server.

---

## Features

- **Three-tier visual hierarchy** per word (never hides text):
  - **Important** words — full opacity, optional subtle highlight + slightly bolder
  - **Regular** content words — reduced opacity (`0.55` balanced)
  - **Filler / function words** — reduced further (`0.30` balanced)
- **Offline, rule-based NLP** classification: proper nouns, numbers & dates, technical terms, acronyms, repeated topic keywords, and emphasized words are boosted; a curated function-word list is de-emphasized.
- **Live controls** in the popup and full options page:
  - Master enable/disable
  - De-emphasize regular words toggle
  - Filler word opacity slider
  - Important-word emphasis toggle
  - Boldness toggle
  - Highlight color selector (presets + custom)
  - Reading mode intensity (Gentle / Balanced / Strong)
  - Reset settings
- **Settings persist** via `chrome.storage.sync` and update open tabs instantly.
- Works with **static pages, SPAs, infinite scroll, docs, news, Wikipedia, blogs**, and dynamic content via a debounced `MutationObserver`.
- **Preserves links, layout, formatting, and page behavior.** Never touches inputs, textareas, buttons, code/pre blocks, editable elements, navigation widgets, scripts, or styles.
- **Performance-first**: batched processing via `requestIdleCallback`, debounced observer, cached tokens/classifications, `WeakSet`-tracked text nodes (no re-processing), CSS-variable-only live updates (no DOM rebuild), shadow-DOM support.

---

## Project structure

```text
smart-reading-highlight/
├── manifest.json            # Manifest V3 configuration
├── content.js               # Content script: init, observer, live settings
├── content.css              # Word styling (namespaced, CSS variables)
├── popup.html / popup.css / popup.js
├── options.html / options.css / options.js
├── utils/
│   ├── settings.js          # Defaults, sanitizing, storage/runtime shims
│   ├── tokenizer.js         # Unicode-aware word tokenizer
│   ├── wordClassifier.js    # Filler list + importance heuristics
│   └── textProcessor.js     # DOM walking, batching, wrapping, restore
├── icons/                   # 16/32/48/128 PNG icons
└── README.md
```

---

## Installing (load the unpacked extension)

Works in Chrome, Edge, Brave, and Opera (all Chromium).

1. Download or copy the `smart-reading-highlight/` folder somewhere permanent.
2. Open your browser's extension page:
   - **Chrome / Brave / Opera:** `chrome://extensions`
   - **Edge:** `edge://extensions`
3. Enable **Developer mode** (toggle in the top-right / bottom-left).
4. Click **Load unpacked** and select the `smart-reading-highlight` folder.
5. Pin the extension (puzzle icon → pin) and open any article. Settings persist across restarts.

To reload after editing code: click the refresh icon on the extension card, then refresh the page.

---

## How important-word detection works

The pipeline is `tokenize → classify → wrap → style`.

### 1. Tokenization (`utils/tokenizer.js`)

Every text node is split with a Unicode-aware regex. It treats a "word" as letters/numbers with optional internal apostrophes or hyphens (`don't`, `state-of-the-art`, `JavaScript`, `3.5` → tokenized on the digits dot boundary). Whitespace and punctuation are kept as untouched separator nodes, so the original text and spacing are preserved exactly. It also tracks sentence boundaries (`.`, `!`, `?`) so the first word of a sentence is handled separately.

### 2. Classification (`utils/wordClassifier.js`)

Each word is classified as `important`, `normal`, or `filler` using rule priority:

| Rule | Example | Result |
| --- | --- | --- |
| In the function-word set (articles, conjunctions, prepositions, pronouns, auxiliaries, modals, contractions, common discourse adverbs) | `the`, `and`, `of`, `it`, `is`, `don't`, `however` | **filler** |
| Contains a digit (numbers, prices, percentages, versions, years) | `2024`, `85%`, `APIv3` | **important** |
| Month or weekday name | `January`, `Friday` | **important** |
| Contains internal capitals (camelCase / PascalCase) | `JavaScript`, `iPhone`, `useEffect` | **important** |
| All-caps token (acronym) | `HTTP`, `NASA` | **important** |
| Capitalized and **not** sentence-initial (proper noun) | `Ada`, `London` | **important** |
| Inside a heading or strong/emphasis element | `<h2>`, `<strong>`, `<mark>` | **important** |
| Topic keyword: repeated ≥ 4× on the page (filler excluded) | a frequently used domain term | **important** |
| Everything else — the default meaningful bucket | nouns, verbs, adjectives, adverbs | **normal** |

Classification deliberately does **not** rely on word length: `the` (3 chars) is filler while `go` (2 chars) and `ant` (3 chars) stay normal; `Al` (2 chars, capitalized, non-sentence-start) is treated as a proper noun.

### 3. Keyword detection

A single cheap pre-pass over the page's text nodes builds a lowercase frequency map of non-filler words (`Map`, only content words counted). Words appearing `>= SRH.KEYWORD_MIN_FREQ` (4) times become topic keywords and get boosted to `important`. Frequencies accumulate as new content arrives, so late-loaded SPA text gets keyword credit too.

### 4. Wrapping & styling (`utils/textProcessor.js` + `content.css`)

Only word tokens are wrapped in `<span class="srh-w srh-imp|srh-norm|srh-fill">`; spaces and punctuation remain plain text nodes, and text content is never modified — so selection, copy/paste, links, and screen readers see the original text. Styling comes from namespaced CSS variables on `:root` (`--srh-normal-opacity`, `--srh-filler-opacity`, `--srh-highlight-bg`), which the content script updates with `style.setProperty(...)`. That means slider/color/bold changes apply **without rebuilding the DOM** — only opacity/color variables change.

---

## Performance design

- **Batched processing** — text nodes are processed in small chunks (≈10 ms per `requestIdleCallback` frame), so large pages never block the main thread or cause jank.
- **Debounced `MutationObserver`** (250 ms) with early exits for our own mutations and invisible tabs.
- **No duplicate work** — text nodes are tracked in a `WeakSet`; already-wrapped spans (`srh-w`) are skipped by the walker; empty nodes are remembered. Separator nodes are cheap no-ops.
- **No DOM rebuilding** — live setting changes only touch CSS variables and, for bold/emphasis toggles, `classList.toggle` on existing `<span>`s.
- **Cached analysis** — tokenizer/classifier are shared singletons; filler lookup is a `Set`; the frequency map is reused and appended to.
- **Skipped subtrees** — `script, style, textarea, input, select, button, code, pre, kbd, var, nav, iframe, canvas, svg, [contenteditable], [hidden], [aria-hidden="true"], [data-srh-ignore]`, and interactive `role=` widgets are never traversed for wrapping.
- **No network** — no remote APIs, no beacons, no analytics.

---

## Browser support

- **Chromium (Chrome / Edge / Brave / Opera):** full support via MV3.
- **Firefox:** works today for local testing — `utils/settings.js` already prefers the promise-based `browser.*` API and falls back to `chrome.*`. To package for AMO later, add a `browser_specific_settings` section (with a `gecko.id`) and an optional `gecko_manifest` to `manifest.json`.

---

## Testing checklist

Use these to validate the hierarchy looks right and pages keep working.

**Setup:** load the extension, open each type of page, and check (a) hierarchy renders, (b) links/buttons/forms still work, (c) text is selectable and copy/paste returns original words, (d) toggling settings updates live without a reload.

- [ ] **Static article / blog** — long paragraphs show clear important → normal → filler hierarchy.
- [ ] **Wikipedia** — article prose plus tables and infoboxes; headings stay readable; links still navigate.
- [ ] **News site** — headline, byline, and body; nav links in headers/menus are not visually clobbered.
- [ ] **Documentation page** — code blocks (`<pre>`/`<code>`) are completely untouched; prose is processed.
- [ ] **Single-page app** (e.g., a docs SPA with client-side routing) — new route content is processed after navigation without reload.
- [ ] **Infinite scroll / social feed** — newly inserted posts are processed; scroll performance stays smooth; already-seen content is not re-processed.
- [ ] **Form-heavy page** — inputs, textareas, selects, and buttons are never touched; typing is unaffected.
- [ ] **Tech article with numbers/dates** — `2024`, `85%`, `v3.2` are highlighted as important.
- [ ] **Page with proper nouns** — `Ada Lovelace`, `JavaScript`, `NASA`, `GitHub` are emphasized (including mid-sentence).
- [ ] **Keyword-heavy page** — frequently repeated domain terms are emphasized.
- [ ] **Emphasis markup** — `<strong>`, `<mark>`, headings show important styling; `<em>`/`<i>` are not over-processed.
- [ ] **Dark theme site** — highlight color remains visible on dark backgrounds (choose a swatch accordingly).
- [ ] **Toggle + settings** — disable restores original DOM text instantly; re-enable re-applies; slider/bold/color/intensity apply live; reset returns to defaults.
- [ ] **Very long page** (e.g., a long spec or e-book) — no noticeable scroll/typing lag during the initial pass.
- [ ] **PDF viewer / `chrome://` pages** — extension is inert (not injected), no errors in the popup.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Nothing is de-emphasized on a page | Check the popup master switch and "De-emphasize regular words"; reload the page. |
| Site uses `contenteditable` everywhere | The extension skips editable regions by design. |
| Some text inside `<code>`/`<pre>` untouched | Intended — those are excluded to preserve formatting. |
| Settings lost | `storage.sync` is per-browser profile; they sync across your devices. |
| Shadow-DOM app | Open shadow roots are processed automatically. |
| Highlight color clashes with a site theme | Pick another swatch or a custom color in options. |

---

## Privacy

Smart Reading Highlight performs all analysis locally. It requests only the `storage` permission (to persist your settings) and never transmits page content, browsing history, or personal data anywhere. It contains no trackers, analytics, or network requests.

---

## License

MIT. Use, modify, and distribute freely.
