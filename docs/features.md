# Mil-Extension Feature Guide

## Header Scoreboard & Log
- **Left:** `Selected / Total` layer count (with selected keyframe count when keys are selected).
- **Center (Gold `#D4AF37`):** Active composition resolution.
- **Right:** Frame rate and total duration.
- **Reload Host button:** Re-evaluates `host/bootstrap.jsx` without restarting After Effects (handy during development).
- **Footer Status Bar:** Shows latest result (white = success, red = error). Click to expand the timestamped activity log.

---

## 1. TIME

### Keyframe Stretch (Graph-Preserving)
Scales keyframe timing without changing the shape of your Speed Graph or Value Graph:
- **Math:** For stretch factor `k = targetDuration / sourceDuration`, each key moves to `t' = t0 + (t - t0) * k`, temporal `influence` (%) stays identical, and temporal `speed` is divided by `k` across every dimension.
- **Target Modes:** Clip / Layer In-Out, Work Area, Full Composition, Custom Duration (sec or frames), or Scale Factor (%).
- **Anchor Time:** Used for Custom Duration and Scale Factor (`Start`, `Center`, `CTI`, `End`).
- **Scope:** `Selected Keys (auto)` uses selected keyframes when 2+ are selected on a property; otherwise falls back to selected properties or animated properties on selected layers.
- **Timing Sync:** `Group Span (sync)` preserves exact timing offsets across multiple properties (e.g., Scale + Blur + Exposure applied from one preset). For `Clip / Layer In-Out`, grouping is performed per layer so each layer's preset matches its own clip span.
- **Snap to whole frames:** Off by default so floating-point times preserve exact segment ratios. Turn on only if you require integer frames.

### Easing Presets
Apply `Smooth`, `Snap Out`, `Whip In`, `Heavy`, `Linear`, `Hold`, or custom In/Out influence sliders to selected keyframes.

### Remap, Freeze & Cuts
- **Enable Remap:** Enables Time Remapping on selected AV layers.
- **Freeze (Hold):** Adds a Hold keyframe at CTI and clears subsequent keys.
- **Freeze (Split):** Duplicates the layer at CTI and freezes the trailing segment.
- **Split at CTI / Markers:** Splits selected layers cleanly in a single undo group (marker split asks for confirmation).

### Beat Markers
Places comp or selected-layer markers across the Work Area by **BPM** or **Every N Frames** (safety cap: 500 markers).

---

## 2. LAYERS
- **Anchor Point Grid:** 9-point repositioning using `sourceRectAtTime` with Position compensation for scale and Z-rotation. Skips keyframed/separated Position or Anchor with a warning.
- **Quick Create:** Null, Adjustment Layer, Camera, or Solid (hex color input), matched to the selected layer's span (or comp duration) and placed above it.
- **Smart Precompose:** Individual or Group mode, optional duration trim to layer span, and Move All Attributes toggle (automatically enforced for multi-layer precomp with a warning).
- **Sequence & Stagger:** Sequences 2+ selected layers with optional frame gap/overlap in Selection, Top-to-Bottom, or Bottom-to-Top order.
- **Trim & Fit:** Trim to Work Area, Full Comp, CTI In/Out; Fit Width, Fit Height, or Fill Frame (Cover).

---

## 3. TYPE
- **Split Text:** Splits selected text layers by Characters, Words, or Lines (cap: 80 segments) while keeping styling; optionally disables the original layer.
- **Title Presets:** Scoreboard Header, Lower-Third, and Minute Tag (uses `Barlow Condensed` when available, with installed Windows fallbacks).
- **Quick Text Animator:** Fade Rise, Track In, or Blur In with stretchable Range Selector keyframes.
- **Align & Justify:** Comp X / Y / XY centering and Left / Center / Right paragraph justification.

---

## 4. FX
- **Expressions:** Cross-engine safe `Loop`, `PingPong`, `Offset`, `Bounce`, `Spin`, `Wiggle`, and `Clear`.
- **Reset Transforms:** Resets Position, Scale, Rotation, Opacity, or All. Protects animated keyframes unless *Remove existing keyframes* is checked and confirmed.
- **Batch Rename:** Find/Replace, Prefix, Suffix, Override Base Name, and numbered sequence (`_01`, `_02`...) with **Preview** before applying.
- **Project Cleanup:** Non-destructive `Organize Bins` (`01_Comps`, `02_Precomps`, `03_Footage`, `04_Audio`, `05_Solids`) and confirmation-gated `Delete Unused`.

---

## 5. PRESETS
- Stores `.ffx` favorites and custom expression snippets in `%APPDATA%\MilExtension\favorites.json` using native ExtendScript file APIs (no external Node packages required).
- **Add `.ffx` / Import Folder:** Imports preset references (folder scan capped at depth 3 / 200 files).
- **Auto-stretch applied keyframes to clip:** Optionally chains directly into Module 1's graph-preserving keyframe stretch after applying an `.ffx` preset.
- **Expression Snippets:** Save, reuse, and delete custom snippets.
