---
name: "Folio Research Studio"
description: "An editorial, paper-first design system for scholarly writing, citation inspection, and originality review."
---

## Overview

Folio is a dedicated research document editor built for academic writers, graduate researchers, and principal investigators. The visual direction follows an **editorial minimalism** approach: quiet, low-contrast chrome recedes around a crisp white manuscript page, while scholarly typography and subtle archival green accents guide attention to cited passages and source verification.

## Colors

The palette pairs warm archival paper neutrals with a deep forest-green primary (`#01372D`) for active scholarly controls and a muted terracotta tertiary (`#4C241D`) reserved strictly for similarity alerts and copyright-detection cues.

- **Primary:** Deep archival green for active citation links, primary actions, and selected outline items.
- **Secondary:** Muted sage-slate for secondary toolbar controls, metadata labels, and inactive tabs.
- **Tertiary:** Warm oxblood/terracotta used exclusively for similarity warnings and paraphrase-needed indicators.
- **Surfaces:** Warm off-white (`#F9FAF7` and `#F3F4F1`) for application chrome, framing a pure `#FFFFFF` manuscript sheet.

```yaml
colors:
  light:
    primary: "#01372D"
    on-primary: "#FFFFFF"
    primary-container: "#1F4E43"
    on-primary-container: "#8EBEB0"
    secondary: "#50625C"
    on-secondary: "#FFFFFF"
    secondary-container: "#E3F1EC"
    on-secondary-container: "#1E332C"
    tertiary: "#4C241D"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#FFEDEA"
    on-tertiary-container: "#4C241D"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FFFFFF"
    on-background: "#1A1C1B"
    surface: "#FFFFFF"
    surface-dim: "#F0F2F1"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#FAFBFA"
    surface-container: "#F4F6F5"
    surface-container-high: "#EDF1EF"
    surface-container-highest: "#E5EAE8"
    on-surface: "#1A1C1B"
    surface-variant: "#E3EBE7"
    on-surface-variant: "#404945"
    outline: "#6E7773"
    outline-variant: "#E2E8E5"
    inverse-surface: "#2E3130"
    inverse-on-surface: "#F0F1EF"
    inverse-primary: "#A0D0C2"
  dark:
    primary: "#A0D0C2"
    on-primary: "#02382D"
    primary-container: "#1F4E43"
    on-primary-container: "#8EBEB0"
    secondary: "#B8CBC4"
    on-secondary: "#23342F"
    secondary-container: "#3E4F4A"
    on-secondary-container: "#D3E7DF"
    tertiary: "#F7B7AC"
    on-tertiary: "#4D251E"
    tertiary-container: "#673A32"
    on-tertiary-container: "#FFDAD4"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#111413"
    on-background: "#E2E3E0"
    surface: "#111413"
    surface-dim: "#111413"
    surface-bright: "#373A38"
    surface-container-lowest: "#0C0F0E"
    surface-container-low: "#1A1C1B"
    surface-container: "#1E201F"
    surface-container-high: "#282A29"
    surface-container-highest: "#333534"
    on-surface: "#E2E3E0"
    surface-variant: "#404945"
    on-surface-variant: "#C0C8C4"
    outline: "#8A938F"
    outline-variant: "#404945"
    inverse-surface: "#E2E3E0"
    inverse-on-surface: "#2E3130"
    inverse-primary: "#39675B"
```

## Typography

Folio uses **Lato** consistently across every surface—from manuscript prose and section headings to the Word-style toolbar, document outline, citation inspector, and tabular figures (DOIs, page ranges, and similarity percentages)—creating a unified, calm sans-serif reading and editing experience.

```yaml
typography:
  display-lg:
    fontFamily: "Lato"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Lato"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Lato"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Lato"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.2px
  headline-sm:
    fontFamily: "Lato"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Lato"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  title-sm:
    fontFamily: "Lato"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  prose-lg:
    fontFamily: "Lato"
    fontSize: 17px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  body-md:
    fontFamily: "Lato"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Lato"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 19px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Lato"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Lato"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Lato"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-sm:
    fontFamily: "Lato"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

The desktop workspace uses a **three-pane editorial shell** beneath a compact, Word-inspired top ribbon toolbar: a 240px left heading-navigation rail, a centered fluid-scroll manuscript canvas (`max-w-[740px]` paper sheet), and a 360px right citation inspector sidebar. Spacing follows a strict 4px/8px grid.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 32px
```

## Elevation & Depth

Hierarchy relies on **tonal surface layering and hairline 1px `outline-variant` dividers** rather than heavy drop shadows. Only the central manuscript sheet and floating contextual menus (such as the citation style dropdown or "More settings" paraphrase popover) carry a subtle, diffused ambient shadow.

## Shapes

Controls and surfaces follow a systemized, concentric corner-radius scale on the 4px/8px grid (`8px` for compact chips, badges, and icon buttons; `12px` for standard buttons, inputs, selects, and tabs; `16px` for cards, tables, menus, and the manuscript sheet; `24px` for outer prompt shells and large containers; and `full` for pills and circular actions) to keep the interface warm, approachable, and cohesive without ad-hoc rounding.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 16px
  lg: 24px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are crisp and immediate (`100ms` for toolbar hover and citation selection, `200ms` for expanding the source-passage excerpt or paraphrase settings panel). Nothing animates purely for decoration.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 140ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

Copy is scholarly, concise, and matter-of-fact. Sentence case is used across all toolbar controls, outline headings, and inspector labels. Actions name concrete outcomes (`Apply paraphrase`, `Insert citation`, `View cited passage`) rather than generic confirmations. Empty states explain how to link a passage to a paper in one line.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Select** → `@components/select.html` — `select-native`, `select-custom`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
