---
name: desktop-app-design
description: Design guidance for desktop (PC) apps built with Electron, Tauri, Qt, GTK or similar. Use when designing or building window chrome, layouts, density, keyboard flows and system integration for a desktop application, as opposed to a website.
---

# Desktop App Design

A desktop app is a tool people keep open for hours. Design for speed, density, keyboard and the host OS, not for a landing page. Combine with `frontend-design` for visual identity and `unslop` for the final audit.

## Before designing

State the app's job, the user's expert level, and target platforms (Linux, Windows, macOS). Decide how much to follow the platform and how much to express a brand; most tools should feel native in behavior and distinctive in identity.

## Window and chrome

- Choose native title bar or a custom one deliberately. A custom title bar must keep drag region, double-click to maximize, window controls in the platform's position, and snap/tile behavior.
- Set a sensible minimum window size (commonly 800x520) and test at it. Remember window size, position and last-open state.
- Support multiple windows or tabs only if the workflow needs them.
- Provide a menu bar or command palette. Every action reachable by mouse is reachable by keyboard.

## Layout

- Use panes: sidebar, list/canvas, inspector. Make panes resizable, collapsible and persistent.
- Reflow by window width in breakpoints (about 640, 960, 1280). Collapse the sidebar to icons before hiding content.
- Dense by default: 28-32px rows, 13-14px body text, 4px spacing base. Offer a comfortable density option when users ask.
- Keep primary actions in a toolbar at a fixed position. Avoid full-page navigation; keep context visible.
- Status bar for background work, connection state and selection counts.

## Input

- Keyboard first: documented shortcuts, Tab order that matches visual order, visible focus ring on every control, arrow-key navigation in lists, Enter/Escape for confirm/cancel in dialogs.
- Use Ctrl on Linux and Windows, Cmd on macOS. Never override OS-reserved shortcuts.
- Context menus on right click for items. Drag and drop for files, with a visible drop target.
- Hover is a bonus, not a requirement: every hover affordance needs a keyboard and focus equivalent.

## Platform behavior

- Follow system light/dark and accent color (prefers-color-scheme); support high contrast and reduced motion.
- Respect system font and text scaling; test at 125% and 150% display scaling and on HiDPI.
- Use native file dialogs, notifications, tray/menu bar and clipboard where they exist.
- Open instantly: show the window shell first, load data after. Autosave; undo/redo for destructive edits.
- Work offline by default and say clearly when a feature needs the network.

## Visual system

- Define tokens first: colors (surface layers, border, text levels, accent, danger/warn/success), type scale, spacing, radius, elevation. Surfaces separate by tone and 1px borders more than by large shadows.
- One typeface family, optionally a second for code or numbers (tabular figures for data).
- Icons from one set at consistent sizes (16 and 20px), with text labels where meaning is not obvious.
- State coverage for every component: default, hover, focus, active, selected, disabled, loading, error, empty.

## Copy

- Menu and button labels are verbs in sentence case. Dialogs name the object ("Delete 3 files?") and buttons repeat the action ("Delete", "Cancel").
- Errors say what happened and how to fix it. Empty states say what to do next.

## Checklist before shipping

- Usable at minimum window size and fullscreen, at 100/125/150% scaling.
- Everything reachable by keyboard; focus always visible.
- Light, dark and high-contrast themes checked.
- No layout jump while loading; long text, many items and zero items handled.
- Window state and settings persist across restarts.
