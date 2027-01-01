# Mil-Extension

A modular, dark-themed Adobe After Effects CEP extension built for football edits, motion graphics, typography, and fast workflow editing.

- **Target:** Adobe After Effects 2022–2024 (`AEFT [22.0,99.9]`, `CSXS 11.0`)
- **Platform:** Windows 10/11
- **Design System:** HeroUI / Apple iOS Dark Mode (`#09090b` canvas, `#18181b` rounded cards, `#1c1c1e` widget tiles, `#006FEE` accent, CEP 11–safe HEX/RGBA)

## Quick Install (Windows)

1. Download **`Mil-Extension-v1.1.0.zip`** from the latest GitHub Release (or click **Code → Download ZIP**).
2. **Extract** the ZIP to a folder.
3. Double-click **`Install Mil-Extension.bat`** (no admin rights required — installs to `%APPDATA%\Adobe\CEP\extensions\MilExtension` and enables `PlayerDebugMode` for `CSXS.10–13`).
4. Restart Adobe After Effects.
5. Open **Window → Extensions → Mil-Extension**.

To uninstall later, double-click **`Uninstall Mil-Extension.bat`** (your saved presets, favorites, and curves in `%APPDATA%\MilExtension` are preserved).

## Features

- **Global Search Bar:** Filter and run any tool across all tabs instantly.
- **`Fav` (Favorites Deck):** 2-column category-coded quick-action grid with smooth **drag-and-drop reordering** (live FLIP animations), resizable card, and universal right-click pinning.
- **`Graph` (Curve Editor):** Interactive Flow-style cubic-bezier editor with **auto-zoom out / zoom back in** on handle overshoot, subtle full-bleed background grid, dashed **Speed Graph** overlay, `Out/In %` readout, scroll-wheel zoom, **Read Curve** from selected keyframes, pack manager, and **`.flow` / `.json` import & export**.
- **`Layer`:**
  - **Quick Reverse** modal (bind your own `.ffx` Twixtor/reverse presets — applies and auto-stretches keyframes to the clip, preserving the graph & exact keyframe icons).
  - **CC Repetile** (sets all 4 expand values to `888` and `Tiling` to `Unfold`).
  - **Pre-Comp Each**, **Pre-Comp All**, **Un-Precomp** (preserves stacking order, timing shift, internal parenting, and transform null when needed).
  - **Stretch Keyframes** (1-click graph-preserving clip stretch — safe on `Time Remap` too).
  - **Create** (`Null`, `Adjustment` with AE's default label color, `Solid`, `3D Camera`), **Timeline** (`Align Start/End` to Work Area, `Sequence`), **Easing Presets**, **Time Remap / Freeze / Splits**.
- **`Align`:** 9-point **Comp Align** grid, 9-point **Anchor Point** grid, **Scale to Comp**, **Quick Split**, **Align to Markers**, and **Trim**.
- **`Proj`:** **Render Frame** (PNG), **Scene Edit Detect**, **Organize Files**, separate **Unused Comps** & **Unused Media** cleanup, **Project Transfer** (`Copy/Paste Items` via `transfer.aep`), and **Favourite Visuals** (1-click media import at CTI).
- **`FX`:** **Copy/Paste All or Selected FX** (native AE clipboard), **Remove FX**, **Fix Lag & Purge Cache**, **Expressions**, **Batch Rename** (with live preview), **`.ffx` Presets**, and **Expression Snippets**.
- **`More`:** **Comp Settings**, **Duplicate**, **Reset Anchor / Transform**, **Typography** (`Split Text`, `Title Presets`, `Quick Text Animator`, `Align & Justify`), **Discord Rich Presence** (live project/comp/elapsed timer over Windows IPC — see below), **Purge Cache**, and **Quit AE**.

## Optional: Discord Rich Presence

1. Go to `https://discord.com/developers/applications` → **New Application** → name it **`After Effects`**.
2. Copy the **Application ID**.
3. Open **Mil-Extension → More → Discord RPC**, paste the Application ID, optionally add Large/Small image URLs or asset keys + hover texts, and check **Show editing activity on Discord**.

## Documentation

- [Feature Guide](docs/features.md)
- [Troubleshooting & Known Limitations](docs/troubleshooting.md)

## Development

To link directly from your local repo without copying files:
```powershell
powershell -ExecutionPolicy Bypass -File ".\tools\dev-link.ps1" -Action link
```
Click the **Reload Host** button in the top-right header to reload ExtendScript modules after editing `host/`.
