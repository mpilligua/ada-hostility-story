# DESIGN.md — Bad Blood (Visual Design System)

> **Purpose:** Single source of truth for the visual design, typography, color tokens, data-visualization rules, and editorial voice separation of *Bad Blood* (EPFL CS-401 Applied Data Analysis — Conflicts Between Reddit Communities).
> Every HTML, CSS, SVG, and `<canvas>` change must adhere to this specification.

---

## 1. Visual Concept & Art Direction

**Theme:** *Classic Reddit Data Story* — a calm, single-column editorial long-read wrapped in unmistakable **classic Reddit (`old.reddit.com`) visual structure**, without forum clutter or AI-template clichés.

**Core principles:**
1. **Unmistakably Classic Reddit, effortlessly readable:**
   - The **periwinkle sky header (`#CEE3F8`, `#5F99CF` border)** with **flush white chapter tabs** (`conflict`, `topics`, `rq1`, `rq2`, `rq3`, `explore`, `methods`) gives instant classic-Reddit identity and dead-simple navigation.
   - Below the header, the story stays a **calm, single-column `660px` white reading flow** — no cluttered 2-column forum sidebar, no fake search/karma bars competing with the prose.
2. **Strict Voice Separation (Our Voice vs. Reddit's Voice):**
   - **Author narration & analysis** live in clean single-column Georgia serif prose on crisp white `#FFFFFF`.
   - **Classic Reddit post lists** (rank number, `▲`/`▼` vote-ratio gutter, `[Hostile]`/`[Calm]` flair, classic `#1C4E8C` link-blue post title, `(r/target)` domain tag) are reserved **exclusively for real archival Reddit posts** from the SNAP dataset. **Never** put author explanations or methodology notes inside fake Reddit comments or posts.
3. **Classic Reddit exhibit framing:** Interactive scrollytelling exhibits use a sticky `#EFF7FF` / `#5F99CF` sky header bar with a quiet step indicator above a **fully scroll-driven** stage (scrolling narrative beats on the left, pinned borderless `#F7F9FC` canvas on the right — no `prev`/`next` buttons).

---

## 2. Anti-Patterns ("Never Do" List)

Explicitly banned to prevent **both** dark-SaaS AI defaults **and** "beige editorial AI" clichés:
- **No AI-editorial beige/serif clichés:** No `#F5F2EB` warm cream paper, no `Instrument Serif` / `Bricolage Grotesque`, no two-tone colored hero titles (`Bad <red>Blood</red>`), no uppercase red mono kickers above every heading, no dot-grid boxes.
- **No dark-mode SaaS clichés:** No blue-slate `#0f141e` backgrounds, no frosted glassmorphism (`backdrop-filter: blur(...)`), no glowing neon edges, no 4-column KPI stat-box strips.
- **No inline pill confetti:** Never wrap every `r/subreddit` mention in a rounded colored box. Render inline subreddit names as clean monospace text (`--link`, `--hot-ink`, or `--calm-ink`).
- **No narrator explanations inside fake Reddit comments/posts.**
- **No cluttered 2-column forum sidebar** fighting the reading column.

---

## 3. Color System & Semantic Tokens

All colors live in `:root`. Canvas rendering in `app.js` **must** read these tokens via `getComputedStyle(document.documentElement)`.

```css
:root {
  /* Authentic Classic Reddit Surfaces */
  --bg: #ffffff;                /* Primary reading ground */
  --bg-tint: #f7f9fc;           /* Interactive exhibit & explorer canvas ground */
  --sky: #cee3f8;               /* Classic Reddit top header bar */
  --sky-soft: #eff7ff;          /* Inactive tabs, exhibit header bars, post-list header */
  --sky-border: #5f99cf;        /* Primary classic Reddit steel-blue rule */
  --sky-rule: #c6dcf2;          /* Subtle secondary blue rule */

  /* Ink & Rules */
  --link: #1c4e8c;              /* Classic Reddit link blue (post titles, r/ handles, tabs) */
  --ink: #1a1a1b;               /* Primary charcoal ink */
  --ink-2: #33363a;             /* Body prose */
  --muted: #6e747a;             /* Metadata, taglines, captions */
  --rule: #dce2e8;              /* Neutral 1px hairline */

  /* Classic Reddit Semantic Polarity: High-Contrast Crimson vs Blue */
  --hot: #d92b1e;               /* Conflict arrows, hostile upvote arrow */
  --hot-ink: #b91c1c;           /* Hostile text, active tab, hostile score (AA contrast) */
  --hot-2: #9d174d;             /* Incoming conflict / secondary hostile replies */
  --hot-bg: #fff0ea;            /* Hostile flair fill */
  --hot-border: #f3c1b0;        /* Hostile flair border */

  --calm: #2563eb;              /* Calm canvas edges, calm downvote arrow */
  --calm-ink: #1d4ed8;          /* Calm text & score (AA contrast) */
  --calm-bg: #eef2fe;           /* Calm flair fill */
  --calm-border: #bfccef;       /* Calm flair border */

  --flag: #ca8a04;              /* Threshold lines, selected node ring & keyboard focus */
  --teal: #0f766e;              /* Fast replies (<=30d) & newly formed conflicts */
  --neutral: #94a3b8;           /* Inactive nodes & null baseline */
  --neutral-edge: #c2cdd9;      /* Faint background network edges */

  color-scheme: light;
}
```

---

## 4. Typography

Honest, timeless web-newsroom typography (zero trendy AI font pairings):

```html
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Libre+Franklin:wght@400;500;600;700;800&display=swap">
```

| Role | Font Family | CSS Token | Usage |
| :--- | :--- | :--- | :--- |
| **Headings, UI & Posts** | `Libre Franklin` | `--f-sans` | Hero `h1`, chapter `h2`, tabs, post titles, buttons, stats (`tabular-nums`) |
| **Long-form Prose** | `Georgia` | `--f-serif` | Narrative essay paragraphs, hero lead, exhibit descriptions |
| **Handles & Metadata** | `IBM Plex Mono` | `--f-mono` | `r/subreddit` handles, `(r/domain)` tags, step counters, canvas labels |

- **Hero `h1`:** `clamp(38px, 6vw, 48px)`, `Libre Franklin` `800`, plain `--ink` (no two-tone coloring).
- **Chapter `h2`:** `26px`, `Libre Franklin` `700`.
- **Body prose:** `17.5px` / `1.72` in `Georgia`, measure `max-width: 660px`.
- **Numbers:** Always `font-variant-numeric: tabular-nums` in `Libre Franklin`.

---

## 5. Component Specifications

### Classic Reddit Sky Header (`.r-header`)
- `background: var(--sky)`, `border-bottom: 1px solid var(--sky-border)`.
- Left: minimal `24px` Orangered `r/` circle + `r/BadBlood`.
- Right: flush classic Reddit chapter tabs (`conflict`, `topics`, `rq1`, `rq2`, `rq3`, `explore`, `methods`). Active tab merges seamlessly into the white `#FFFFFF` page (`border-bottom-color: var(--bg)`).

### Real SNAP Post List (`.reddit-list`)
- Used **only** for real archival posts from the SNAP dataset (`max-width: 720px`).
- Header bar in `--sky-soft` with `#C6DCF2` border.
- Each item: rank number (`1`, `2`), `44px` vote-ratio column (`▲ 46% ▼`), `[Hostile]`/`[Calm]` flair, classic `--link` post title + `(r/target)` domain tag, and submission tagline.

### Scrollytelling Exhibit Band (`.exhibit`)
- **Scrolling text on the left, pinned canvas on the right** (classic *NYT* / *The Pudding* pattern paired with auto-playing beat animations).
- Sticky top bar in `--sky-soft` (`border-top: 1px solid var(--sky-border)`) showing the exhibit title on the left and a quiet step counter (`2 / 7`) on the right.
- Two-column grid on `--bg-tint` (`#f7f9fc`):
  - **Left column (`minmax(290px, 410px)`):** Naturally scrolling `.step-block` cards with generous vertical rhythm (`38vh` gap). The card closest to the reading line (`42%` down the viewport) renders at full opacity with a `3px` `--hot` or `--sky-border` left accent; inactive cards gently dim to `0.42` opacity.
  - **Right column (`1fr`, `position: sticky`):** Borderless `<canvas>` whose camera zoom/pan, node layout morphs, and multi-beat scenes **play automatically and smoothly (`~800–950ms`)** the moment each card enters the reading zone.
- **Canvas rules:** `4px` `--bg-tint` halo behind all `r/...` labels; crisp directional `--hot` arrowheads on conflict edges; `--link` active nodes, `--hot` aggressive hubs, `--neutral` background nodes.

---

## 6. Progressive Disclosure (Technical Info) & Motion

### Showing Extra / Technical Info (One Unified System)
Keep the reading column pure, centered, and completely free of margin clutter or ad-hoc toggle buttons. Use **one consistent pattern** for all methodological and technical details:
- **Numbered Superscripts (`[1]`, `[2]`, ...) → Single Slide-Over "Technical Notes" Drawer:**
  - Tiny superscript citations (`[1]`, `[2]`) sit unobtrusively inline in `IBM Plex Mono` (`--link`) wherever a statistical method, prior, or test is referenced.
  - Clicking any `[n]` (or a quiet `notes` link in the top bar) opens **one single right-side Technical Notes drawer** (`width: min(400px, 92vw)`, `#FFFFFF` background, `border-left: 1px solid var(--sky-border)`, `#EFF7FF` header `Technical Notes [×]`) listing all numbered notes in order, automatically scrolling to and briefly highlighting note `[n]`. Dismisses via `×`, `Esc`, or clicking outside.
- **Canvas Inspector Drawer (data inspection only, never prose notes):**
  - Clicking a subreddit node in the Explorer opens a docked `#FFFFFF` side panel (`border-left: 1px solid var(--sky-rule)`, `#EFF7FF` header `r/name`) showing its baseline negativity, conflicts, and real SNAP post titles.

### Motion & Animation Grammar
Motion must **explain data**, never decorate chrome:
- **Canvas camera & layout interpolation (`550ms–650ms cubic-bezier(0.22, 1, 0.36, 1)`):** Nodes glide smoothly between User Embedding Map, Negativity Plot, and zoomed-in feud views.
- **Auto-playing beat animations (`800ms–950ms` cubic ease):** Scrolling selects the next narrative beat; once loaded, camera transitions, node morphs, and scene progressions animate smoothly to completion on their own without requiring continuous scrolling.
- **Inline subreddit ping:** Hovering an inline `r/subreddit` mention sends one crisp expanding ring (`400ms`, fades out — never loops) around that node on the active canvas.
- **Expando & step transitions (`180ms–220ms ease-out`):** Smooth height reveal for `[+]` technical panels and crisp opacity cross-fade for exhibit step copy.
- **Reduced motion:** Under `@media (prefers-reduced-motion: reduce)`, jump canvas states immediately and disable arrow draw-in animations.

---

## 7. Accessibility & Responsive Standards
- **Contrast:** All text (`--ink`, `--ink-2`, `--link`, `--hot-ink`, `--calm-ink`) meets WCAG AA on `--bg` and `--bg-tint`.
- **Focus:** `:focus-visible { outline: 2px solid var(--flag); outline-offset: 2px; }`.
- **Mobile (`< 780px`):** Tabs scroll horizontally cleanly; exhibit grids stack cleanly with controls intact.
