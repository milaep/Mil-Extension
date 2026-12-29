# Troubleshooting & Known Limitations

## Troubleshooting

### Panel does not appear in `Window → Extensions`
1. Restart After Effects after running `tools/dev-link.ps1 -Action link`.
2. Confirm the junction exists:
   ```powershell
   powershell -ExecutionPolicy Bypass -File ".\tools\dev-link.ps1" -Action status
   ```
3. Verify `PlayerDebugMode` is `"1"` under `HKCU:\Software\Adobe\CSXS.11` (and `CSXS.12` on newer builds).
4. Inspect CEP logs in `%LOCALAPPDATA%\Temp\CEP11-AEFT.log` and `CEPHtmlEngine11-AEFT-*.log`.

### "Host returned non-JSON output" or "Action not available"
- Click the **Reload Host** icon in the top-right header of Mil-Extension, or expand the footer **Log** to see any `bootstrap.jsx` load errors.

### Keyframe Stretch skips a property
- Common causes reported in the Log:
  - Layer is locked.
  - Fewer than 2 keyframes selected/found on the property.
  - Target duration would collapse two keys onto the same timestamp (`< 0.0001s`).
  - Target time collides with an unselected keyframe on the same property.
  - Property value type is `NO_VALUE` or `CUSTOM_VALUE`, or Position has separated dimensions (select `X Position` / `Y Position` directly instead).

### Debugging the Panel UI
While After Effects is running, open `http://localhost:8092` in Chrome/Edge to inspect the CEF panel DOM and console (configured in `.debug`).

---

## Known Limitations

1. **AE 2022–2023 Live Testing:** Only After Effects 2024 (`v24.6.2`) was installed on the development machine. Compatibility with AE 2022–2023 is enforced via ES3 syntax and version guards (e.g., `keyLabel` / `setLabelAtKey` guarded for AE `22.6+`), but should be smoke-tested on a live AE 2022/2023 host if deployed there.
2. **Offline Fonts:** `Barlow` and `JetBrains Mono` load from Google Fonts when online. Offline, Chromium falls back to installed Windows fonts (`Barlow Condensed` is local; `Segoe UI` and `Cascadia Mono`/`Consolas` handle body and mono text).
3. **Auto-Stretch on Presets:** When *Auto-stretch applied keyframes to clip* is enabled in `PRESETS`, it stretches animated keyframes on the target layer to fit the clip's `[inPoint, outPoint]`. If the layer already had unrelated keyframes, disable auto-stretch and use **TIME → Keyframe Stretch** on selected keys only.
4. **Unsigned Extension:** Packaged as an unpacked development extension. Distributing to other machines without `PlayerDebugMode=1` requires signing a `.zxp` using `ZXPSignCmd`.
5. **Anchor Grid on Complex Parenting/3D:** Compensates Position for 2D scale and Z-rotation on un-keyframed layers; 3D X/Y rotation or keyframed Anchor/Position layers are skipped to prevent drifting animations.
6. **Split Text Positioning:** Approximates horizontal spacing via `sourceRectAtTime` and font size; kerning pairs and mixed font sizes on one line may need minor nudging.
