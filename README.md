# Corner · Boxing Coach (PWA)

Plain HTML/CSS/JS. No build step, no accounts, no paid APIs. Voice = your device's built-in speech, bells = synthesized Web Audio, data = stored on the device.

## Open it on your iPhone

### Option A: free, from your computer on home Wi‑Fi (quick test)
1. Unzip `corner-boxing.zip` on your computer.
2. In a terminal, inside the unzipped folder, run ONE of:
   - `python3 -m http.server 8080`
   - `npx http-server -p 8080`
3. Find your computer's local IP (Mac: System Settings → Wi‑Fi → Details; Windows: `ipconfig`), e.g. `192.168.1.20`.
4. On the iPhone (same Wi‑Fi), open Safari at `http://192.168.1.20:8080`.
5. Tap Share → **Add to Home Screen**.

Note: iPhones only enable offline caching on **https** sites, so in this mode the app needs your computer running. Everything else (voice, bells, timer, history) works.

### Option B: full offline install (needs free https hosting — your approval first)
Upload the folder to a free static host such as GitHub Pages, Netlify Drop or Cloudflare Pages. Open the https link in Safari → Share → Add to Home Screen. After the first open it works with no connection.
Keep the link private if you don't want others using it (your workout data never leaves your phone either way).

## iPhone tips
- Turn the ringer switch ON (or Silent Mode off) and raise the volume: the bells use the media channel, the voice follows system volume.
- Screen stays awake during workouts on iOS 16.4+ when launched from the Home Screen. If not, set Settings → Display & Brightness → Auto-Lock → Never while training.
- The Home Screen app keeps its own history, separate from Safari. Use Settings → Export to back up.

## Weekly plan (Home tab)
Mon to Fri, 35–40 min each, built for weekday evenings after work. Tap a day to load it, then Start. Combos and exercises are generated fresh each time; your Experience level from the Train tab is kept.
- Mon: Footwork + Conditioning (moderate)
- Tue: Heavy bag + Strength (high)
- Wed: Defense + Core (moderate)
- Thu: Mobility + Recovery (guided stretch, or Sore Feet Recovery)
- Fri: Shadow combos + Bag finisher (high)
Finished days get a check mark for the current week. Sat and Sun are off or make-up days.

## Guided stretch routines (Home tab)
Fixed routines with timed holds, spoken cues, "switch sides" calls and a heads-up before each next stretch.
- Fighter Mobility, about 18 min: neck, shoulders, spine, hips, legs, breathing.
- Sore Feet Recovery, about 11 min: ankle circles, ankle alphabet, toe curls, arch roll (tennis ball or frozen bottle), plantar stretch, calf and shin stretches, legs up the wall.

## Visual coach (3D boxer)
- During workouts a 3D boxer demonstrates every combination, defence move, footwork call and exercise, timed with the voice. Faster intensities and higher levels play faster demonstrations.
- Turn it on or off any time: Settings → Visual coach, or the speaker button during a workout ("Sound & coach").
- Choose orthodox or southpaw in Settings or in the Technique tab.
- **Technique tab**: pick any punch, defence, footwork move, combination or exercise. Replay it, slow it to 0.25×, loop it, switch camera angle, or drag to rotate.
- Everything runs on the phone with WebGL. No video files, no internet and no API costs.

## Credits and licences
- 3D engine: three.js r170, MIT licence (js/vendor/three.module.min.js).
- Body model: built from the MakeHuman / MPFB2 base mesh, targets and game-engine rig, released CC0 (public domain). Gloves, shoes, poses and all animations were made for Corner.
- Everything else in Corner is original code.

## Files
index.html · css/app.css · js/ (app, plan, generator, engine, audio, storage, data, boxer, moves, coach, technique, vendor/three) · models/ (boxer.json + boxer.bin.txt) · sw.js (offline) · manifest.webmanifest · icons/
