---
name: unslop
description: Review and rewrite UI or visual design that looks generic or machine-made. Use after building or when the user says a design feels templated, bland, "AI-looking", or asks to unslop it.
---

# Unslop

Goal: find the defaults in a design and replace each with a choice made for this specific product and audience. Never remove polish; remove sameness.

## Procedure

1. State in one line what the product is, who uses it, and its primary job.
2. Audit the existing UI against the checklist below. List each hit with file and line.
3. For every hit, propose a replacement rooted in the subject (its materials, vocabulary, tools, real data), not in another stock style.
4. Apply the changes, then re-audit. Stop when remaining items are deliberate.

## Audit checklist

Color
- Purple/indigo-to-blue gradients, gradient text, gradient washes behind sections.
- Warm cream background with terracotta accent, or near-black with one neon accent, used because they are fashionable and not because the brief asks.
- Pure #000/#fff or tinted near-black (#0B0B0B, #111) used by reflex. Greys with no hue relationship to the palette.
- More than one accent color competing for attention.

Type
- Inter, Roboto, system-ui or Space Grotesk chosen by default. Pick faces for personality and test them at real sizes.
- One word in a headline set in italic, bold or accent color.
- ALL-CAPS tracked-out eyebrow labels above every heading; monospace for every small label.
- No real type scale: sizes and weights drift from section to section.

Layout and components
- Everything is an identical rounded card with the same radius and soft grey shadow.
- Centered hero, three feature cards, stats row, testimonial strip, final CTA.
- Icon in a tinted circle above every heading. Emoji as icons.
- Numbered markers (01 / 02 / 03) on content that is not a sequence.
- Glassmorphism, blurred blobs, grid or noise backgrounds as decoration.

Motion
- Fade-and-slide-up on every section, hover lift on every card, pulsing glows.
- Keep one orchestrated moment, and motion that answers a user action. Respect prefers-reduced-motion.

Copy
- "Unlock", "seamless", "supercharge", "elevate", "revolutionize", "all-in-one".
- Meta strings joined by middle dots, "WORD — fragment" labels, "→" on every link and button.
- Invented testimonials, round-number stats, lorem ipsum, "John Doe".
- Buttons named "Submit" or "Get started" where a specific verb fits ("Save changes", "Export CSV").

## Replacement rules

- Replace, don't delete: every removed default needs a subject-specific substitute or a deliberate absence.
- Spend boldness in one place. One memorable element; everything around it quiet.
- Use real content and realistic data shapes (names, units, dates, edge cases like long strings and empty states).
- Keep the quality floor: contrast, visible keyboard focus, responsive behavior, reduced motion.

## Output

Report: the one-line product statement, the hit list (before), what changed and why (after), and any default you kept on purpose.
