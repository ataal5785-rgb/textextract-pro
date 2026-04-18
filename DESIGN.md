# Design Brief

## Direction

Precision Workflow — Professional, focused text extraction and image editing interface that prioritizes clarity and task completion.

## Tone

Clean, editorial, minimal. Every element serves function; no decoration. Contextual color shifts signal different task zones and actions.

## Differentiation

Contextual accent colors: upload zone uses warm gold/amber (signals action), editor uses cool blue (precision focus), export uses success green (completion). Each tool has visual weight.

## Color Palette

| Token      | OKLCH           | Role                          |
| ---------- | --------------- | ----------------------------- |
| background | 0.98 0.008 230  | Cool off-white, primary space |
| foreground | 0.18 0.015 230  | Deep charcoal, text           |
| card       | 1.0 0.004 230   | Pure white, elevated surfaces |
| primary    | 0.42 0.14 240   | Deep ocean blue, trust/focus  |
| accent     | 0.65 0.15 85    | Warm amber, action highlight  |
| muted      | 0.94 0.01 230   | Light grey, secondary UI      |

## Typography

- Display: Space Grotesk — geometric, precise headings and file names
- Body: Satoshi — clean, neutral UI labels and body text
- Mono: JetBrains Mono — extracted text display, code-like context
- Scale: hero `text-4xl md:text-5xl font-bold`, h2 `text-2xl font-semibold`, label `text-sm font-medium`, body `text-base`

## Elevation & Depth

Subtle lift with minimal shadows; layers defined by background color and borders. Card surfaces have `border-border` and `shadow-sm`, never dark shadows. Structural hierarchy through surface color, not depth effects.

## Structural Zones

| Zone   | Background          | Border          | Notes                                      |
| ------ | ------------------- | --------------- | ------------------------------------------ |
| Header | bg-card border-b    | border-border   | Logo, title, minimal nav                   |
| Upload | bg-accent/5         | border-accent   | Drag-drop zone, warm accent highlight      |
| Editor | bg-background       | border-border   | Tool controls above, canvas/text below     |
| Result | bg-card             | border-border   | Extracted text, correction interface       |
| Export | bg-secondary        | border-border   | Multi-format options, success state        |

## Spacing & Rhythm

Generous section gaps (2rem between major zones), tight micro-spacing (0.5rem) for button groups. Breathing room around cards and forms. Alternating light/muted backgrounds for readability.

## Component Patterns

- Buttons: `.export-button` (primary ocean blue), `.tool-button` (secondary grey), hover shifts L +0.05
- Cards: `.editor-card` with subtle border and shadow-sm, no rounded corners on image canvases
- Badges: `.upload-zone` with dashed accent border, drag-over state lifts opacity
- Icons: Paired with text labels, accent color on active states

## Motion

- Entrance: Fade-in 200ms on page load, staggered zone reveal
- Hover: `.transition-smooth` (0.3s cubic-bezier) on all interactive elements
- Decorative: None; motion reserved for feedback only

## Constraints

- No decoration or gradients outside specific use cases (upload zone accent highlight only)
- Minimal shadows; rely on borders and color contrast instead
- Icon + text pairing for all buttons and actions
- Extracted text always in mono font for clarity
- Dark mode uses cool undertones (230° hue stable across light/dark)

## Signature Detail

Warm accent color isolated to the upload/action zone contextualizes task flow and creates a visual waypoint for users entering their workflow without adding visual noise to the editor interface.

