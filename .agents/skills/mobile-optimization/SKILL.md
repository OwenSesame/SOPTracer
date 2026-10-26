---
name: mobile-optimization
description: "Definitive mobile optimization guideline for SOPTracer. Covers responsive breakpoints, touch targets, viewport fixes, per-page audit checklists, and exact CSS/JSX remediation patterns for Login, Dashboard, AlumniProfile, and Register pages. Follow this skill verbatim when optimizing for mobile."
---

# SOPTracer Mobile Optimization Guide

This document is the **single source of truth** for optimizing SOPTracer's React/Vite frontend for mobile viewports. Any agent performing mobile work on this project MUST read this document first and follow it exactly. Do not improvise or deviate from these patterns.

---

## 1. Architecture Context

| Layer | Stack | Port | Notes |
|-------|-------|------|-------|
| Frontend | React 18 + Vite + Bootstrap 5.3 | `5173` | Vanilla CSS (`index.css`, `App.css`), inline JSX styles |
| Backend | Node.js / Express / MongoDB | `5000` | Proxied API calls |
| Analytics | Python / FastAPI | `8000` | ML microservice |

### CSS File Map

| File | Purpose | Editable? |
|------|---------|-----------|
| `frontend/src/index.css` | Global design system, glassmorphism, cards, forms, animations | ✅ Primary |
| `frontend/src/App.css` | Vite scaffold residuals, minor layout overrides | ✅ Secondary |
| `frontend/index.html` | Viewport meta, CDN links (Bootstrap, Icons, Inter font) | ✅ Rarely |
| JSX inline `style={{}}` | Per-component overrides | ✅ Per-page |

### Page Map (All pages live in `frontend/src/pages/`)

| File | Route | Description | Mobile Priority |
|------|-------|-------------|-----------------|
| `Login.jsx` | `/` | Public landing page: hero, announcements carousel, program catalog, login form | 🔴 CRITICAL |
| `Dashboard.jsx` | `/dashboard` | Admin panel: charts, tables, program CRUD, alumni management | 🟡 HIGH |
| `AlumniProfile.jsx` | `/alumni/:id` | Alumni detail: hirability engine, resume builder, profile editor | 🟡 HIGH |
| `Register.jsx` | `/register` | Multi-step registration form | 🟢 MEDIUM |
| `NotFound.jsx` | `*` | 404 page | 🟢 LOW |

---

## 2. Design Principles (Non-Negotiable)

### 2.1 Mobile-First Breakpoint System

SOPTracer uses Bootstrap 5.3 breakpoints. All custom CSS MUST use this scale:

```css
/* Mobile-first: base styles target phones (< 576px) */

/* Small phones (landscape) */
@media (min-width: 576px) { /* sm */ }

/* Tablets */
@media (min-width: 768px) { /* md */ }

/* Small laptops */
@media (min-width: 992px) { /* lg */ }

/* Desktops */
@media (min-width: 1200px) { /* xl */ }

/* Large desktops */
@media (min-width: 1400px) { /* xxl */ }
```

> **RULE**: Write base CSS for mobile (320px–575px). Layer up with `min-width` queries. NEVER use `max-width` except for edge-case overrides.

### 2.2 Critical Mobile Viewport Rules

| Rule | Specification | Why |
|------|---------------|-----|
| Viewport meta | Already set: `width=device-width, initial-scale=1.0` in `index.html` ✅ | Prevents zoom/scale issues |
| Minimum touch target | `44px × 44px` on all interactive elements | Apple HIG / WCAG 2.5.5 |
| Minimum body font | `16px` (prevents iOS auto-zoom on input focus) | UX + Accessibility |
| No horizontal scroll | `overflow-x: hidden` on body/wrapper if needed, but FIX the root cause | Critical mobile UX |
| Content padding | Minimum `16px` (1rem) side padding on all content | Prevents edge-clipping |
| Fixed elements | Must not overlap interactive content; use `padding-top` or `margin-top` offsets | Prevents hidden content |

### 2.3 Glassmorphism on Mobile

SOPTracer uses dark glassmorphism on the landing page. On mobile:

- **`backdrop-filter: blur()`** is GPU-expensive. Keep blur values ≤ `10px` on mobile.
- **Reduce layered transparency**. Simplify `rgba()` backgrounds on stacked cards.
- **Test on real devices.** Chrome DevTools emulation does NOT accurately simulate `backdrop-filter` performance.

### 2.4 Typography Scale (Mobile)

```css
/* Mobile base (already partially implemented via clamp()) */
h1 { font-size: clamp(1.75rem, 5vw, 4rem); }   /* Landing hero */
h2 { font-size: clamp(1.5rem, 4vw, 3rem); }     /* Section titles */
h3 { font-size: clamp(1.25rem, 3vw, 2rem); }    /* Card headers */
body { font-size: 1rem; line-height: 1.6; }      /* 16px base */
```

> **RULE**: The current `index.css` uses `clamp(2.5rem, 5vw, 4rem)` for h1. On a 375px screen, `5vw = 18.75px` which is too small for a hero. Adjust the clamp minimum to `1.75rem` (28px).

---

## 3. Per-Page Audit & Remediation

### 3.1 Login.jsx (Landing Page) — 🔴 CRITICAL

This is the public-facing page. Most users will see this on phones first.

#### Known Issues

| # | Issue | Root Cause | Fix |
|---|-------|-----------|-----|
| 1 | Hero section overflows horizontally | Fixed-width leadership images + absolute positioning | Use `max-width: 100%` and responsive flex/grid |
| 2 | Category pills overflow without scroll indicator | `overflow-x-auto` with no visual cue | Add scroll shadow/gradient fade on edges |
| 3 | Program cards display in rigid grid | Bootstrap `col-lg-4 col-md-6` is fine, but inner content has fixed heights | Ensure `poster-banner-wrap` height adapts: `height: auto; aspect-ratio: 16/9` |
| 4 | Login form modal may be clipped | Modal body padding too tight on small screens | Ensure `.modal-dialog` uses `margin: 0.5rem` on mobile |
| 5 | Announcement carousel arrows too small | Default Bootstrap carousel controls | Increase touch target to 44px minimum |
| 6 | Search input too narrow on mobile | Container padding compresses it | Full-width on mobile: `width: 100%` |
| 7 | Program detail modal images overflow | Fixed dimensions in inline styles | Use `max-width: 100%; height: auto;` |
| 8 | Gooey tab (minimized panel) overlaps content | `position: fixed` with hardcoded right offset | Hide or reposition on mobile: `display: none` below `md` or convert to bottom sheet |

#### CSS Remediation Pattern

```css
/* --- LOGIN / LANDING PAGE MOBILE FIXES --- */
@media (max-width: 767.98px) {
  /* Hero Section */
  .landing-hero {
    padding: 2rem 1rem !important;
    text-align: center;
  }
  .landing-hero h1 {
    font-size: 1.75rem !important;
  }
  .landing-hero .lead {
    font-size: 0.95rem !important;
  }

  /* Category Pills - horizontal scroll with fade */
  .category-pills-wrap {
    position: relative;
    -webkit-overflow-scrolling: touch;
  }
  .category-pills-wrap::after {
    content: '';
    position: absolute;
    right: 0;
    top: 0;
    bottom: 0;
    width: 40px;
    background: linear-gradient(to right, transparent, rgba(15,23,42,0.8));
    pointer-events: none;
  }
  .category-pill {
    font-size: 0.8rem !important;
    padding: 0.45rem 1rem !important;
  }

  /* Program Cards */
  .program-card-v2 {
    margin-bottom: 1rem;
  }
  .program-card-v2 .poster-banner-wrap {
    height: auto !important;
    aspect-ratio: 16 / 9;
  }

  /* Program Detail Modal */
  .modal-dialog {
    margin: 0.5rem !important;
    max-width: calc(100vw - 1rem) !important;
  }
  .modal-body img {
    max-width: 100% !important;
    height: auto !important;
  }

  /* Gooey Tab - hide on mobile */
  .gooey-tab {
    display: none !important;
  }

  /* Carousel Controls - larger touch targets */
  .carousel-control-prev,
  .carousel-control-next {
    width: 44px;
    min-height: 44px;
  }
}
```

#### JSX Patterns to Watch

When modifying `Login.jsx`, watch for these inline style antipatterns:

```jsx
// ❌ BAD: Fixed pixel widths that break mobile
style={{ width: '400px', height: '300px' }}

// ✅ GOOD: Responsive with max-width
style={{ maxWidth: '100%', height: 'auto' }}

// ❌ BAD: Fixed positioning without mobile offset
style={{ position: 'fixed', right: '20px' }}

// ✅ GOOD: Conditional mobile adjustment
style={{ position: window.innerWidth < 768 ? 'relative' : 'fixed' }}
// OR better: use CSS class + media query
```

---

### 3.2 Dashboard.jsx (Admin Panel) — 🟡 HIGH

#### Known Issues

| # | Issue | Root Cause | Fix |
|---|-------|-----------|-----|
| 1 | Chart containers overflow on mobile | Fixed `height` in Chart.js config + rigid `col-lg-*` grid | Set chart container to `aspect-ratio: 16/10` or responsive height |
| 2 | Data tables are not scrollable | Wide tables with many columns | Wrap in `div` with `overflow-x: auto` |
| 3 | Dashboard tabs stack awkwardly | Tab labels too long for phone width | Truncate with ellipsis OR convert to dropdown on mobile |
| 4 | Metric cards don't stack | `col-lg-3` without `col-6` or `col-12` fallback | Add `col-6 col-md-3` |
| 5 | Filter selects in header are cramped | Side-by-side selects on one row | Stack vertically on mobile: `flex-direction: column` |
| 6 | CRUD modals have small touch targets | Modal buttons and form inputs use default Bootstrap sizing | Increase padding, ensure 44px touch targets |
| 7 | Program image upload preview overflows | Fixed dimensions in upload preview | `max-width: 100%` on all preview images |

#### CSS Remediation Pattern

```css
/* --- DASHBOARD MOBILE FIXES --- */
@media (max-width: 767.98px) {
  /* Metric Cards */
  .metric-card {
    margin-bottom: 0.75rem;
  }
  .metric-value {
    font-size: 1.5rem !important;
  }

  /* Charts */
  .chart-container {
    height: auto !important;
    min-height: 200px;
    aspect-ratio: 16 / 10;
  }

  /* Tables */
  .table-responsive-wrapper {
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
  }
  .table-card {
    border-radius: 12px;
    overflow: hidden;
  }
  .table th, .table td {
    white-space: nowrap;
    padding: 0.5rem 0.75rem !important;
    font-size: 0.85rem !important;
  }

  /* Dashboard Tabs */
  .dashboard-tabs .nav-link {
    padding: 0.75rem 0.75rem !important;
    font-size: 0.85rem !important;
  }

  /* Filter Row */
  .filter-row {
    flex-direction: column !important;
    gap: 0.5rem;
  }
  .filter-select {
    width: 100% !important;
  }
}
```

#### Chart.js Responsive Config

Always set `maintainAspectRatio: true` and `responsive: true` in all Chart.js instances:

```javascript
// ✅ CORRECT Chart.js config for mobile
const chartOptions = {
  responsive: true,
  maintainAspectRatio: true,
  aspectRatio: window.innerWidth < 768 ? 1.2 : 2,
  plugins: {
    legend: {
      position: window.innerWidth < 768 ? 'bottom' : 'top',
      labels: {
        font: { size: window.innerWidth < 768 ? 10 : 12 },
        boxWidth: window.innerWidth < 768 ? 12 : 20
      }
    }
  },
  scales: {
    x: {
      ticks: {
        font: { size: window.innerWidth < 768 ? 9 : 11 },
        maxRotation: window.innerWidth < 768 ? 45 : 0
      }
    }
  }
};
```

---

### 3.3 AlumniProfile.jsx (Profile & Resume) — 🟡 HIGH

#### Known Issues

| # | Issue | Root Cause | Fix |
|---|-------|-----------|-----|
| 1 | Profile sidebar and main content don't stack | `col-lg-4` / `col-lg-8` without `col-12` fallback | Add `col-12` base class |
| 2 | Hirability slider notch marks overflow | Fixed positioning of notch marks | Use `%` positioning instead of `px` |
| 3 | Resume builder paper preview too wide | Fixed `width: 8.5in` or similar | `max-width: 100%; width: 100%;` on mobile |
| 4 | Action buttons (Edit, Print, Download) too small | Inline styles with small padding | Minimum 44px height, full-width on mobile |
| 5 | Glassmorphic cards' padding too generous | Desktop-optimized padding | Reduce to `1rem` on mobile |
| 6 | Toggle switches (TESDA, Employment) hard to tap | Default Bootstrap switch size | Scale up: `transform: scale(1.2)` on mobile |

#### CSS Remediation Pattern

```css
/* --- ALUMNI PROFILE MOBILE FIXES --- */
@media (max-width: 767.98px) {
  /* Profile Layout */
  .alumni-sidebar, .alumni-main {
    width: 100% !important;
    flex: 0 0 100% !important;
    max-width: 100% !important;
  }

  /* Resume Preview */
  .resume-printable-area {
    width: 100% !important;
    max-width: 100% !important;
    min-height: auto !important;
    padding: 1rem !important;
    font-size: 0.85rem;
  }

  /* Action Buttons */
  .alumni-actions .btn {
    width: 100%;
    min-height: 44px;
    margin-bottom: 0.5rem;
  }

  /* Cards */
  .glass-card {
    padding: 1rem !important;
  }

  /* Hirability Section */
  .form-range {
    height: 2.5rem;
  }
  .form-range::-webkit-slider-thumb {
    width: 28px;
    height: 28px;
  }
}
```

---

### 3.4 Register.jsx (Registration Form) — 🟢 MEDIUM

#### Known Issues

| # | Issue | Fix |
|---|-------|-----|
| 1 | Registration wrapper has generous margin | Reduce `margin: 4rem auto` to `1rem auto` on mobile |
| 2 | Nav pills (step indicators) overflow | Make scrollable or convert to progress bar |
| 3 | Form inputs too small for touch | Already 16px+ but verify padding meets 44px height |

#### CSS Remediation Pattern

```css
/* --- REGISTRATION MOBILE FIXES --- */
@media (max-width: 767.98px) {
  .registration-wrapper {
    margin: 1rem auto !important;
    padding: 0 1rem;
  }
  .nav-pills {
    overflow-x: auto;
    flex-wrap: nowrap !important;
    -webkit-overflow-scrolling: touch;
  }
  .nav-pills .nav-link {
    white-space: nowrap;
    padding: 0.5rem 1rem !important;
    font-size: 0.85rem !important;
  }
}
```

---

## 4. Global CSS Mobile Additions (index.css)

These rules MUST be appended to `frontend/src/index.css`:

```css
/* ============================================
   MOBILE RESPONSIVE SYSTEM
   Appended per mobile-optimization SKILL.md
   ============================================ */

/* --- GLOBAL MOBILE BASE (< 768px) --- */
@media (max-width: 767.98px) {

  /* Fix h1 clamp minimum for mobile hero readability */
  h1 { font-size: clamp(1.75rem, 6vw, 4rem) !important; }
  h2 { font-size: clamp(1.35rem, 5vw, 3rem) !important; }

  /* Cards: tighter padding, less border-radius */
  .card, .glass-card, .true-glass {
    border-radius: 12px !important;
    padding: 1rem !important;
  }

  /* Metric Cards: smaller values */
  .metric-value {
    font-size: 1.5rem !important;
  }

  /* Buttons: full-width stacking */
  .btn-primary, .btn-success {
    width: 100%;
    min-height: 44px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  /* Forms: ensure no zoom on iOS */
  .form-control, .form-select, input, textarea, select {
    font-size: 16px !important;
  }

  /* Tables: horizontal scroll */
  .table-responsive, .table-card {
    overflow-x: auto !important;
    -webkit-overflow-scrolling: touch;
  }

  /* Modals: edge-to-edge with small margin */
  .modal-dialog {
    margin: 0.5rem !important;
    max-width: calc(100% - 1rem) !important;
  }

  /* Registration wrapper */
  .registration-wrapper {
    margin: 1.5rem auto !important;
    padding: 0 1rem;
  }

  /* Gooey Tab: hide on mobile */
  .gooey-tab {
    display: none !important;
  }

  /* Scrollbar: thinner on mobile */
  ::-webkit-scrollbar {
    width: 4px;
  }

  /* Category Pills */
  .category-pill {
    font-size: 0.8rem !important;
    padding: 0.4rem 0.9rem !important;
  }

  /* Program Cards */
  .program-card-v2 .poster-banner-wrap {
    height: auto !important;
    aspect-ratio: 16 / 9;
  }
}

/* --- SMALL PHONES (< 375px) — iPhone SE, etc. --- */
@media (max-width: 374.98px) {
  h1 { font-size: 1.5rem !important; }
  h2 { font-size: 1.25rem !important; }

  .card, .glass-card {
    padding: 0.75rem !important;
  }
  .metric-value {
    font-size: 1.25rem !important;
  }
  .category-pill {
    font-size: 0.75rem !important;
    padding: 0.35rem 0.75rem !important;
  }
}

/* --- TABLET ADJUSTMENTS (768px – 991px) --- */
@media (min-width: 768px) and (max-width: 991.98px) {
  .modal-dialog {
    max-width: 90% !important;
  }
  .registration-wrapper {
    margin: 2rem auto !important;
  }
}
```

---

## 5. Testing Checklist

Before any mobile PR is merged, verify ALL of these:

### Device Targets

| Device | Width | Priority | Test Method |
|--------|-------|----------|-------------|
| iPhone SE | 375px | 🔴 Must pass | Chrome DevTools |
| iPhone 14/15 | 390px | 🔴 Must pass | Chrome DevTools |
| iPhone 14 Pro Max | 430px | 🟡 Should pass | Chrome DevTools |
| Samsung Galaxy S21 | 360px | 🔴 Must pass | Chrome DevTools |
| iPad Mini | 768px | 🟡 Should pass | Chrome DevTools |
| iPad Air | 820px | 🟢 Nice to have | Chrome DevTools |

### Functional Tests

- [ ] **No horizontal scroll** on any page at 375px
- [ ] **All text readable** — no text smaller than 14px
- [ ] **All buttons tappable** — minimum 44×44px touch target
- [ ] **Forms don't trigger iOS zoom** — all inputs ≥ 16px font-size
- [ ] **Images don't overflow** — all images have `max-width: 100%`
- [ ] **Modals accessible** — can scroll modal content, close button reachable
- [ ] **Charts render** — Chart.js canvases resize without clipping
- [ ] **Tables scrollable** — horizontal scroll available with no clipping
- [ ] **Navigation works** — all nav links/tabs accessible and tappable
- [ ] **Carousels swipeable** — touch gestures work on announcement/image carousels
- [ ] **Fixed elements don't block** — no floating elements hiding main content
- [ ] **Performance OK** — page loads in < 3s on throttled 3G (DevTools)

### Visual Tests

- [ ] **Glassmorphism renders** — backdrop-filter visible (may fallback gracefully)
- [ ] **Animations smooth** — 60fps on scroll, no jank
- [ ] **Dark sections readable** — contrast ratio ≥ 4.5:1 on all text
- [ ] **Cards stack properly** — single column on phone, 2-col on tablet
- [ ] **Consistent spacing** — no cramped or overflowing sections
- [ ] **Print still works** — `@media print` not broken by mobile overrides

---

## 6. Implementation Workflow

When Gemini (or any agent) is tasked with mobile optimization, follow this exact sequence:

### Phase 1: Global CSS Foundation
1. Read this SKILL.md completely
2. Append the Section 4 CSS block to `frontend/src/index.css`
3. Verify no existing rules are broken by running `npm run dev`

### Phase 2: Per-Page Fixes (Priority Order)
1. **Login.jsx** — Apply Section 3.1 fixes (hero, pills, cards, modals, gooey tab)
2. **Dashboard.jsx** — Apply Section 3.2 fixes (charts, tables, tabs, metrics)
3. **AlumniProfile.jsx** — Apply Section 3.3 fixes (layout stacking, resume, sliders)
4. **Register.jsx** — Apply Section 3.4 fixes (wrapper, nav pills)

### Phase 3: Testing
1. Open Chrome DevTools → Toggle Device Toolbar
2. Test at 375px (iPhone SE) first — this is the tightest constraint
3. Test at 768px (iPad Mini) second
4. Test at 1024px to verify desktop is unchanged
5. Run through the Section 5 checklist

### Phase 4: Polish
1. Add scroll-snap behavior to carousels if beneficial
2. Verify touch gesture support on all swipeable elements
3. Ensure `prefers-reduced-motion` still respected
4. Audit `z-index` stacking — mobile modals, toasts, fixed headers must layer correctly

---

## 7. Strict Rules for Agents

> **CAUTION: These rules are ABSOLUTE. Breaking them will cause visual regressions.**

1. **NEVER remove existing desktop styles.** Only ADD mobile overrides inside `@media` blocks.
2. **NEVER use `!important` unless overriding Bootstrap defaults** that already use `!important`.
3. **NEVER set `overflow: hidden` on `body`** — this breaks modals and scroll behavior.
4. **ALWAYS test at 375px** before declaring mobile work complete.
5. **ALWAYS verify print styles** (`Ctrl+P`) after making mobile CSS changes.
6. **NEVER change Chart.js `type` or `data`** — only adjust `options` for responsive behavior.
7. **NEVER inline responsive logic in JSX** when it can be done in CSS. CSS media queries are more performant and maintainable than JS `window.innerWidth` checks.
8. **ALWAYS preserve the existing Glassmorphism aesthetic.** Do not flatten or simplify the visual design for mobile — adapt it responsively.
9. **NEVER break existing JSX structure.** Wrap elements or add classes; don't restructure component trees.
10. **ALWAYS use Bootstrap's grid classes** (`col-12`, `col-sm-6`, `col-md-4`, etc.) over custom CSS grid/flex when possible. The project already uses Bootstrap 5.3.

---

## 8. Quick Reference — Bootstrap Classes for Mobile

These Bootstrap utility classes are already available via CDN and should be used in JSX:

| Class | Effect | Use For |
|-------|--------|---------|
| `d-none d-md-block` | Hide on mobile, show on md+ | Decorative elements |
| `d-block d-md-none` | Show on mobile only | Mobile-specific UI |
| `flex-column flex-md-row` | Stack vertically on mobile | Button groups, filters |
| `text-center text-md-start` | Center on mobile, left-align on md+ | Hero text |
| `p-2 p-md-4` | Tighter padding on mobile | Card content |
| `fs-6 fs-md-4` | Smaller font on mobile | Headings |
| `w-100 w-md-auto` | Full width on mobile | Buttons, inputs |
| `overflow-auto` | Enable scroll | Tables, pill rows |
| `gap-2 gap-md-3` | Tighter gaps on mobile | Flex containers |
| `col-12 col-md-6 col-lg-4` | Full → half → third | Card grids |

---

## 9. Known Third-Party Constraints

| Library | Constraint | Workaround |
|---------|-----------|------------|
| Bootstrap 5.3 (CDN) | Cannot customize Sass variables | Override via `index.css` |
| Chart.js | Canvas requires explicit parent dimensions | Use `responsive: true` + container with `aspect-ratio` |
| Bootstrap Icons (CDN) | Fixed icon sizes via font-size | Override with `font-size` in CSS |
| Bootstrap Modals | Default margin/max-width may clip on small screens | Override `.modal-dialog` in mobile media query |

---

## 10. File Change Summary Template

When submitting mobile optimization changes, use this template in commit messages or PR descriptions:

```
[Mobile] Phase X: <Page Name> Responsive Optimization

Changes:
- [index.css] Added @media (max-width: 767.98px) block for <component>
- [PageName.jsx] Added Bootstrap responsive classes: col-12, d-none d-md-block
- [PageName.jsx] Fixed inline style: width → maxWidth: '100%'

Tested at:
- ✅ 375px (iPhone SE)
- ✅ 390px (iPhone 14)
- ✅ 768px (iPad Mini)
- ✅ 1440px (Desktop — no regression)

Checklist:
- ✅ No horizontal scroll
- ✅ Touch targets ≥ 44px
- ✅ Forms ≥ 16px font
- ✅ Print styles intact
```
