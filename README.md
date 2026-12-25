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

## Jordi preset (Home tab)
**Start workout** builds a new 60-minute workout and starts it. Same structure every time, new combos and exercises each time.
1. Mobility, 5 min
2. Warm-up, 5 × 1 min: cardio, calisthenics, strength, footwork, light shadowboxing
3. 11 shadowboxing rounds (3:00, one combo per round) with a 1:00 active rest after each, and a 1:00 water break every 4 rounds. Light at first, then moderate, then high.
4. Cooldown, 5 min

Switches on the card: 60/75/90 minutes, go easy on my left arm. **More options** has level, stance, round and rest length, and water breaks. The blocks always add up to the time picked.
During a workout: pause, skip, swap (a new combo or a similar exercise). The left arm switch is also in the speaker menu, and changes the rest of the workout.

## Build your own (v2.3)
- **Quick setup** (first open, four short screens, Skip on each): goal, time and level, writing hand, areas to go easy on. It makes one workout and puts it on Home. Run it again from Settings.
- **Workouts tab**: your workouts, ready-made ones (Jordi, Beginner 20, Fat burn, Boxing skills, Quiet 25, No equipment strength, Core 15), quick formats, and **Build a workout**. The older builder is at the bottom, under "Mix by category".
- **Builder**: add, reorder, remove and time the blocks (`BLOCK_KINDS` in `js/data.js`). Rounds, rest type, water breaks, intensity, combos, quiet and small space are under **More options**, all with defaults. A saved workout is `{name, blocks: [{k, min}], config}`.
- **Tell me what you want to do**: talk or type, e.g. "30 minutes, no jumping". Rules in `js/ask.js`, no AI service and no cost. Speech to text is the browser's own and may use the internet.
- **My exercises and combos**: your own moves with a note and a link, plus "always include" and "never show".
- **Go easy on**: left or right arm, shoulder, wrist, back, knee, ankle. It applies to every workout until switched off.

## Five extras (v2.2)
- **Rate each workout, 0 to 10**: 0 to 4 makes the next one a bit harder, 5 to 7 keeps it, 8 to 10 makes it a bit easier. Five steps in total, also in Settings → Difficulty. A workout you end early never makes the next one harder.
- **Weekly goal**: days trained this week against your goal (5 by default), and goal weeks in a row. Any days count.
- **Learn to box**: 8 voice-led lessons, 4 to 8 minutes, from stance to full rounds. Lessons live in `js/course.js`.
- **Quick formats**: Tabata, EMOM and AMRAP, 15, 20 or 30 minutes. They are entries in `STRUCTURED_PRESETS` with a `format` block.
- **Quiet mode**: exercises tagged `loud` are left out and ones tagged `quiet` step in.

### Adding things later
All in `js/data.js`, no other code needed: exercises go in `EXERCISES` with tags, equipment in `GEAR` (hidden until its id is in `ALLOWED_GEAR`, which is empty: the whole app is no-equipment for now), areas to go easy on in `EASY_AREAS`, combos in `COMBO_LIBRARY`, and new presets (an ordered list of blocks) in `STRUCTURED_PRESETS`. `js/structure.js` fills them in.

## Weekly plan (Home tab)
Mon to Fri, 35–40 min each, built for weekday evenings after work. Tap a day to load it, then Start. Combos and exercises are generated fresh each time; your Experience level from the older builder is kept.
- Mon: Footwork + Conditioning (moderate)
- Tue: Shadowboxing + Strength (high)
- Wed: Defense + Core (moderate)
- Thu: Mobility + Recovery (guided stretch, or Sore Feet Recovery)
- Fri: Shadow combos + Conditioning finisher (high)
Finished days get a check mark for the current week. Sat and Sun are off or make-up days.

## Guided stretch routines (Home tab)
Fixed routines with timed holds, spoken cues, "switch sides" calls and a heads-up before each next stretch.
- Fighter Mobility, about 18 min: neck, shoulders, spine, hips, legs, breathing.
- Sore Feet Recovery, about 11 min: ankle circles, ankle alphabet, toe curls, arch massage, plantar stretch, calf and shin stretches, legs up the wall.

## Combo modes (Workouts tab → Mix by category → Shadowboxing combos)
- **Mix it up**: a new combo on every call (the original behaviour).
- **Same combo**: each shadowboxing round drills one combo for the whole round, a different one each round.
- **My combos**: type your own list, e.g. `1-2-3, 1-1-2, 1-2 slip 2`. Each round drills the next one. Use 1-6, add `b` for body (`2b`), plus slip, roll, duck, block, parry, catch, pull.

## Combo clips
- **Your own clips (recommended)**: Technique tab → pick a move or combo → **Add my clip**. Record it or pick a video from your camera roll, drag Start/End to keep just the combo, Save. It's stored on this phone, plays muted on a loop with a plain video player (no ads, works offline), and shows during training whenever that combo is called.
- **Chained moves**: add clips for the single moves (jab, cross, hooks, uppercuts, slip, roll) and any combo plays them back to back on a loop, e.g. 1-2-3 = jab clip, cross clip, hook clip. Your exact combo clip still wins if you added one.
- **YouTube backup**: short YouTube clips fill in combos you haven't added yet. They need internet and YouTube may show ads. Turn them off in Settings → Pro videos → "Use YouTube clips as backup".
- **Add from YouTube**: paste a YouTube link for a move or combo, play it, tap Start here / End here around the move. Only that part loops, and it chains like your own clips (e.g. the AI 1-2 then a YouTube hook = 1-2-3). YouTube may show an ad when it first loads. TikTok links work too (whole clip).
- Updates: the app now checks for a new version every time it opens and reloads itself (never during a workout).

## Files
index.html · css/app.css · js/ (app, plan, structure, workouts, ask, course, generator, engine, audio, storage, data, technique, videos) · sw.js (offline) · manifest.webmanifest · icons/
