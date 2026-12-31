# HANDOFF - live project state

_Last updated: 2026-12-31 by Claude (the "golden hour" rebuild, see the next block). Update this
block whenever you stop._

## Golden hour rebuild 2026-12-31 (read this first)

Stewart: "think through how to visually improve this game using critics to 9.5+/10 ... look at the
whole game as you would now ... make it look better, play more compelling ... make this yours", plus
"consider ElevenLabs for a layered soundtrack". A 35 minute sprint with about 30 parallel builders and critics,
to be **resumed after the quota reset**. Branch `claude/zen-wozniak-f8jk3c`, draft PR
https://github.com/Samizdat-Publications/lukewarm-wheels/pull/1. **Not deployed**: the live site is
still v1.

**The idea: "Lukewarm" is the mechanic.** Near misses, clean laps, landed jumps and more cars build
an unbanked pot from LUKEWARM to BOILING; a hard crash burns it; B banks it. Everything else hangs
off that heat level: score multiplier, music layers, embers, the look of the gauge.

**The look:** a living-room floor in 1999 at golden hour, shot like a macro car commercial. The HUD is
the printed card of a toy blister pack (cream die-cut card, navy keyline, red halftone, yellow
stickers). No dark glass panels.

| new or rewritten | owns |
|---|---|
| `48-heat` + `77-heat-ui` | the heat pot (pure logic, only listens to the sim) and its oven-dial gauge |
| `49-heat-run` + `78-run-ui` | the 90 second timed run, medals per set, results card |
| `79-overdrive` | hold SHIFT: raises `config.cells` for a moment; the motor heats and trips |
| `50-render-core` | own pass chain (contact AO, depth of field, bloom, grade), painted-room environment, the window as a function in the light shader (`HW.render.gobo`) |
| `51` `51b` `51c` | oak floor and shell-pile rug, rooms, floor toys (`HW.propKit`; 51c needs 51b first) |
| `52` `54` `58` | translucent track, hub, props and furniture |
| `53` `55` | cars (flake, clearcoat, cabins), toy helicopters that fetch crashed cars, ribbons, contact shadows |
| `56-camera` | all cameras; writes `C.focusDist` (cm) and `C.aperture` every frame for the lens; `C.kick()` |
| `57-fx`, `57a-fx-look` | one pooled particle batch, crash light, confetti, replay; `57a` holds its shaders, the smoke picture and the height map that sparks and flakes bounce on |
| `63-music` + `63b-music-assets` | the soundtrack engine and its generated stems |
| `70` `71` `73` + `index.html` | HUD, Race Day panel, title rail with blister cards and first-run coach |

**Bus events added:** `nearMiss {a,b,pos,gap,points}`, `heat {level,prev}`, `heatAdd {points,label,
kind,pos,car}`, `heatBank {points,level,total,best}`, `heatBust {lost,level}`, `runStart`, `runTick`,
`runEnd {score,medal,best,isBest}`.

**See it without a browser or a server:** `node tools/look.mjs out.png --hash s.loopLeap --secs 4 --ui`
(also `--title`, `--mobile`, `--shots "name:px,py,pz:tx,ty,tz;..."`, `--eval`). It freezes rAF, steps
the sim by hand, prints page errors and exits 2 if there were any. In a cloud container set
`LOOK_VENDOR` to a folder where `npm i three@0.185.1 @dimforge/rapier3d-compat@0.20.0` was run, and
copy `rapier.mjs` from there to `tools/vendor/` for the regression (`fetch-rapier.mjs` fails there).

**The soundtrack:** six stems from ElevenLabs Music (lounge, bass, drums, guitar, brass, perc: one E
minor vamp, 120 BPM, 8 bars) and four stings. `python3 tools/sfx/stems.py <folder of takes>` finds
tempo, beat phase and key, aligns every stem to the drums, cuts and packs `63b-music-assets.js`.
The engine starts all stems on one clock tick and only opens gains, so layers cannot drift.

**The announcer (`64-voice` + `64b`):** a formal broadcaster reading very small news ("Hot.
Allegedly."). ElevenLabs speech, voice "Daniel, Steady Broadcaster", cut by `tools/sfx/voice.py`. One
line at a time with a priority and a rest after it; he ducks the music and follows the sound toggle.
`HW.voice.setEnabled(false)` switches him off. **`65-cues`:** the timed heat's clockwork (beats, ticks,
bell) and the overdrive's cut-out, synthesised.

### Photoreal round (same day, second session)

Stewart: "Try to make it as photorealistic as possible and smooth out any bugs etc." Not deployed.

- **The track was drawn inside out since v1.** Every face was wound backwards, so from above you saw
  the underside, 2 mm too low and lit as if it faced the floor. That was why cars seemed to hover and
  poke through banked walls. To check a mesh, compare each triangle's own direction with its
  normals; every other mesh in all five sets passed. Do this for any new hand-built mesh.
- **Cars stand on both axles** (`HW.trackDynamics.seat`, drawing only; a tenth value per car in replay
  snapshots). The sim still rides one point.
- **Photographed materials** (`HW.scans`, `50a-*`, sources and licences in `docs/SCANS.md`): oak,
  carpet pile and a real room to reflect. The page is about 1.9 MB heavier. Boot waits for them.
- **Lens and light** (`50-render-core`): the contact pass also carries colour from neighbours
  (`aoPass.uniforms.bounce`), the near blur is gentler, opening cameras are lower and closer.
- **Sparks** (`57-fx`, `57a-fx-look`) are thin wires of light and write depth in a second mesh (`DEPTH_ONLY`),
  because the lens blurs by depth and took them for the wall behind them. They leave none when a surface is
  close behind, or the occlusion pass shades them black.
- **Dust** is soft because it reads LAST frame's depth (the resolved copy, so no feedback loop). Cars that
  moved since are passed in as capsules, or their old outline shows in the smoke. No depth texture on low:
  there it fades by height above the ground instead.
- **`50c-govern`** keeps the frame rate: resolution first (1, 0.86, 0.74, 0.62), then quality, and back
  up when there is room. A display capped at 30 or a slow processor gets full resolution back. It never
  saves anything; only the player's own choice in Settings is stored. Tested on simulated machines and
  once live on the software renderer, never on a real GPU.
- **HUD**: `#dock` holds the bottom panels. `--dock`, `--heat-y` and `--heat-b` say how much room is
  taken. `#ui` gets `live` during a heat and `done` on results. `U.tray()` folds a menu away,
  `U.sheet()` opens a large panel (one at a time). Panels cover 20 to 31 % of a phone, from 47 to 76 %.
- **Set 1's text no longer names the maker or the original set.** The real car names (Porsche 959, Ford
  GT-90) are still shown.

### Where the look stands (critic scores, honest)

Three critics looked at stills only, never at the game moving, and scored 1 to 10. The target is 9.5.

| critic | before | round 1 | round 2 |
|---|---|---|---|
| art director | 4.0 (mean of six) | 6.5 | **7.2** (lighting 7.4, materials 6.9, composition 6.8, environment 7.7, cars 6.4, cohesion 8.1) |
| toy photographer | 3.0 | 6.5 | **6.8** (scale 7, depth of field 6.5, grounding 6.5, plastic and paint 6.5, wear 5.5, background 7.5) |
| ui and feel | not scored; a game designer gave 3.7 | 6.6 | **7.4** (hierarchy 7.2, legibility 7, charm 8.6, effects 6.4, clarity 6.9, title screen 8.4) |

**What the last round still faults, worst first (start here):**

1. [8, toy photographer] The nearest and largest subject is out of focus: the hub front wall, foam wheels and green car are all mushy while the box art and duck behind are nearly as sharp. No plane in the frame is crisp, so it reads as a missed focus pull. *Where:* cc-close.png, green car at right and the whole red hub front. *Fix:* Lock focus to the nearest car or booster wheel in close views, and stop down until the car's full length is sharp, letting only the box and room fall off.
2. [8, ui and feel] The phone interface buries the game. Score, heat button, three overlapping score popups and a translucent trophy toast all pile on the track, so the toy is a thin strip and the popup text collides with the toast text. *Where:* phone.png, centre band from the score panel down to the PUSH battery. *Fix:* Reserve the middle 45 percent of the screen for the track: fold battery, motor and booster into one slim row, shrink START A HEAT to a chip beside the menu, show one popup at a time (merge the rest into a running total), and dock an opaque toast under the score panel.
3. [8, art director] The interface buries the game on phone: score pop-ups stack on each other, the trophy toast covers them and the hub, and panels fill most of the screen, so the track is a small strip and no car can be made out. *Where:* phone.png, centre (the +134, +114, +173 tags under the 'Paint Not Included' toast) and the lower half. *Fix:* Show one score pop-up at a time, dock the toast directly under the score panel, collapse the motor, battery and heat cards into one slim row, and frame the track to fill the freed middle band.
4. [7.5, art director] The opening views do not show the product. Cars are specks or absent, the empty rug or bare floor takes the largest area, and the frames read as level overviews, not a macro car commercial. *Where:* drop.png (dark rug across the lower centre), kitchen.png (bare floor, left and centre), leap.png (one green sliver behind the tower). *Fix:* Open each set low and close with a longer lens, a hero car large in the foreground third on the track, and the rest of the set receding out of focus; pull back to the overview afterwards.
5. [7, toy photographer] The opening views are lit and framed like a room, not a macro set: a high, wide camera with almost everything sharp, cars a few pixels long or not findable, and large empty areas of rug or floor. *Where:* kitchen.png whole frame; leap.png and drop.png foreground rug; race.png. *Fix:* Drop the opening camera to near track height, move in until a car fills at least a tenth of the frame width in the foreground, and add foreground and far blur.
6. [7, toy photographer] Orange track is a nearly flat, saturated fill with little specular shape, no translucency at the thin edges and little visible wear. It looks like painted card rather than moulded polypropylene. *Where:* chase.png, the track under and above the car; also kitchen.png and race.png lanes. *Fix:* Add a broad soft window reflection with roughness variation, warm light transmission at the side rails, and fine lengthwise wheel scuffs on the running surface.
7. [7, ui and feel] Too many panels compete at the same weight. About ten cream boxes ring the frame, and orange marks START A HEAT, ADD CAR, the booster switch and the selected car, the same orange as the track, so no single next action wins. *Where:* hud.png, all four edges; the START A HEAT card also covers the logo on the box art. *Fix:* Keep solid orange for one primary action per state (START A HEAT when idle, BANK during a heat), make ADD CAR and the switch cream or navy, and collapse the car list and motor panel to slim tabs until hovered.
8. [7, art director] The hub close-up has no sharp subject. The green car, wheels and front hub wall are all blurred while the duck and box behind compete for attention, and a large blank red wall fills the foreground. *Where:* cc-close.png, green car at right and the red wall at lower centre. *Fix:* Lock focus to the nearest car or front booster wheel, narrow the blur falloff so the whole car stays crisp, and raise or shift the camera so the hub wall takes under a fifth of the frame.
9. [6.8, art director] The car does not hold up at hero size: faceted body silhouette, flat black window with no glass depth, broad smeared highlights in place of crisp reflections, and hard jagged edges. It sits against a flat, untextured orange track. *Where:* chase.png, green car, its rear edge and canopy, and the track surface around it. *Fix:* Smooth the body normals and bevel the edges, give the paint a clearcoat with a sharp window-shaped reflection, add tinted glass over a visible interior, and put fine scratches and roughness variation on the track.
10. [6, toy photographer] The hero car does not hold up at close range: faceted body highlights, a flat black opaque window, thin drawn-on panel lines and jagged edges along the silhouette. It has no chips or paint edge wear. *Where:* chase.png, green car rear deck, canopy and left edge. *Fix:* Smooth the body normals, give the glass a tinted reflective material with an interior behind it, use a clearcoat with fine flake, and chip the paint to bare metal on fender edges.
11. [6, toy photographer] Interface cards cover the action: score pops stack on each other and the translucent trophy toast lies over them, making the text unreadable and hiding the track. The track itself fills only a small band of the screen. *Where:* phone.png, centre, +134, +114, +173 and the Paint Not Included toast. *Fix:* Show one score pop at a time on phones, make the toast opaque and dock it under the top score panel, and frame the track larger in the clear area.
12. [6, ui and feel] Effects are thin and detached from their cause. Sparks are sparse identical orange slivers floating over empty carpet, smoke is a faint grey smudge, and the near-miss moment is only a small grey-white label. *Where:* cc-wide.png lower left; title.png left of the hub; hud.png spark tick behind the yellow car and the +113 tag. *Fix:* Emit sparks from the contact point with a hot white core, varied length and a brief light on the track, and give the score popup an opaque printed starburst in yellow or red that scales with the points.
13. [6, ui and feel] The close hub view has no clear focal subject. The nearest third is blurred red plastic, the green car is soft and half hidden by a wall, and the background box art is as sharp as anything else. *Where:* cc-close.png, foreground hub walls and the green car at right. *Fix:* Lock focus to the nearest car or wheel in the hub, narrow the foreground blur, and raise the camera slightly so the lane wall no longer cuts the car.
14. [6, ui and feel] Opening views do not show the action. Cars are specks or missing, and large areas of dark rug or bare floor fill the frame, so the player cannot tell where cars start or what the stunt is. *Where:* leap.png (one green sliver behind a tower), drop.png (empty centre rug), kitchen.png (cars unreadable), race.png (no cars visible on the gate). *Fix:* Open each set closer and lower on its signature moment (loop, gap, spiral, start gate) with at least one car large and lit in the near third, then pull back to the wide view.
15. [6, art director] Golden hour is uneven. The kitchen has a real sun patch, but the rug sets sit in a flat navy mid-tone with muddy shadow bars, and there is little warm rim light on track or cars. *Where:* drop.png and race.png, rug centre; cc-wide.png, foreground rug. *Fix:* Aim the key light so a warm pool lands on the hub or launch ramp in each set, add a low back rim light on track edges and cars, and lift the rug's lit value so sun and shade separate clearly.
16. [5.5, art director] Large background surfaces look unfinished next to the props: plain brown wall, sofa cushions like smooth moulded plastic, blank cabinet fronts, and a window view of overlapping flat discs. *Where:* chase.png upper right wall; leap.png and drop.png sofa and left cabinet; kitchen.png window at top left. *Fix:* Add leather grain, seams and creases to the sofa, wood grain and edge wear to the cabinet, wallpaper or a light gradient to the bare wall, and replace the window discs with a soft blurred garden image.
17. [5, toy photographer] Contact is weak: track supports and props sit on the rug and floor with only a faint dark line, the rug pile does not press down, and the thin signal pole ends on the boards with almost no contact shadow. *Where:* drop.png tower bases on the rug; race.png pole foot at bottom centre; leap.png red launcher at lower left. *Fix:* Add tight, dark contact occlusion under every base and a small rug pile displacement or darkening around each footprint.
18. [5, ui and feel] Small type and thumbnails fall below comfortable reading size. Car names truncate, car art is tiny, and icon-only camera buttons do not explain themselves. *Where:* hud.png and race.png right column (Chevy Sto..., 5 rows) and top-right icon strip; phone.png title truncated to Criss Cross Cala.... *Fix:* Use short authored names instead of ellipses, enlarge car art to fill each row and drop the separate status dot, set a 13 px minimum, and label camera icons on hover and first use.

**Fixed since that score, not scored again:** on a phone, one score popup at a time, and the trophy toast
hangs under the gauge. Still open there: panels fill the lower half of the screen.

Round 2 judged one set of stills after the fixes; the critics were new and were not told the earlier
scores. `cc-close.png` was a camera placed by `tools/look.mjs`, which sets the focus itself, so its
missed focus is the tool's fault, not the game's.

### Not checked, so do not assume
- **Frame rate on a real GPU.** This was all built on a software renderer. On Criss Cross the scene
  went from 308 to 362 draw calls and from 202k to 514k triangles, with a longer pass chain. Measure on the
  laptop and on a phone first; `config.quality` still has the lower tiers.
- **Nobody has listened to the music or the announcer.** Timing, key and level were checked by
  numbers (every stem within 0.1 ms of the drums). Listen for the brass at its loop point.
- Nobody has played it by hand: heat pay, medal targets and overdrive were tuned on bots.
- Safari, Firefox, real touch, reduced motion, photo mode's saved picture.

### Medal targets
`49-heat-run.js` `TARGETS` come from 90 s bot runs with 2 to 5 cars. If `48-heat.js` pays differently,
measure again (load 00 to 48 in Node, run the sim, bank at a threshold, take the best of each seed).

### Stewart decides before a deploy
RESOLVED: the flame-tailed title badge is gone. The logo is now a hot water bottle, a little tired,
driving as a racing car, with the name on its belly (`src/50b-logo.js`, drawn by `tools/logo/build.py`;
no font is used). It is on the title, the set cards, the loading card, the hub lid, the set's box, the
tab icon and the landing page. The landing page's clips and stills still show the old lid sticker until
the footage is filmed again (resume plan, step 3).

### Resume plan
1. Play it on real hardware for ten minutes, with sound. Fix what annoys before anything else.
2. Work the fault list above, one file owner per fault, then score again with fresh critics.
3. `npm run film` + `npm run media` for the landing page (it still shows v1), then `npm run deploy`.


## v1 release 2026-09-26

Stewart (2026-09-25, going to bed): "finish development ... add whatever makes this a proper
v1 with enough content to ship, then ship it", a high-quality README, a landing page with
recordings like his VoidWing / antikythera / oil-dashboard pages, deployed live on Cloudflare,
and a funny parody name instead of Hot Wheels. Full permission for all of it. Done:

- **The name is Lukewarm Wheels** (parody). Set 1 shows as **Criss Cross Calamity**; its blurb
  and the README credit the real 2010 Criss Cross Crash / Mattel V2791 once, nominatively. The
  hub decal says LUKEWARM WHEELS. Keep "Hot Wheels" out of anything a player sees.
- **Live:** https://lukewarm-wheels.pages.dev (landing page) and https://lukewarm-wheels.pages.dev/play/
  (the sim). Cloudflare Pages project `lukewarm-wheels` (classic Pages, created once with
  `--force`; never pass `--force` again). Deploy: `npm run deploy` (= `node tools/site.mjs --deploy`).
- **GitHub:** public repo https://github.com/Samizdat-Publications/lukewarm-wheels (remote
  `origin`, published 2026-09-26 at Stewart's go-ahead). Its history was rewritten with
  git-filter-repo: no Mattel instruction scans (`docs/V2791-*`), no `docs/screenshots/`, no
  `dist/`; those stay on disk here, gitignored. The full unfiltered history is in the PRIVATE
  repo `hot-wheels-criss-cross-crash-sim` (remote `archive`, branches `main` and
  `archive/pre-public`). Never push to `archive` again: its history differs.
- **New in the game:** a title screen (`73-title.js`: opens on a bare link over the running set,
  Esc or the menu button brings it back; a card per set with a live thumbnail from
  `62-thumbs.js`, built by `tools/thumbs.mjs`), six **featured builder tracks**
  (`HW.builderCodec.FEATURED`, also in the builder's Featured menu), **27 trophies**
  (`75-trophies.js`, localStorage `hw.trophies`, toast + chime, cabinet on Y), **photo mode**
  (`76-photo.js`, P: HUD off, Freeze, Save PNG), closed rooms (near walls + ceiling as one-sided
  planes: low cameras used to see black), the builder camera keeps the track framed and the
  builder no longer shows the set's cars, the builder's letter keys no longer trigger game keys.
- **Footage pipeline:** `npm install` (Playwright + ffmpeg-static), then `npm run film [scene..]`
  (`tools/film.mjs`: virtual clock, 60 fps, into `media/raw/`, gitignored), `npm run media`
  (`tools/media.mjs`: site clips + posters, hero reel, README GIFs, stills, og image, progress
  thumbnails; the cut points are at the top of the file). The landing page is `site/`
  (index.html, site.css, site.js); `npm run site` builds `site-dist/` = site + `play/`.
- Physics unchanged all night: `node tools/regress.mjs` identical after every step.

## Where we are

**The engine is a platform with five sets and a builder.** A set is plain data
(`src/35-sets.js`), built by one generic builder into a graph of tracks. Pick one in the HUD's
top-left menu, or with `#s.<id>` in the URL; a builder track rides in `#t.<code>`.

| set (`#s.`) | what it shows |
|---|---|
| `crissCross` | the 2010 V2791, exactly as v2 had it (bit-identical through the Phase 1 refactor) |
| `dropJump` | the smallest proof: drop tower -> kicker -> free flight -> catch ramp -> finish |
| `loopLeap` | spring launcher, double loop, jump + funnel catch, 2-wheel booster, corkscrew, hammer, brake |
| `dragStrip` | "Race Day": 4-lane gravity drag strip, timing gate, why-it-won card, tuner, knockout |
| `kitchenGP` | "Kitchen Table Grand Prix": table, leg spiral, box tunnel, book jump, chair loop, boosted ramp; a challenge |
| `#t.<code>` | Track Builder tracks (Build button): pieces as letters, test-driven headless on every edit |

Stewart asked (2026-09-24) for all five roadmap phases, in order; all five are in. The force
overlay (Forces / O) works on every set. **Published:** https://claude.ai/artifact/2rG33qrywCsbFJwGKFvWqL
(private to Stewart), republished at the end of this session. To republish from another
conversation, pass that URL as `url` (read it first) with `dist/artifact.html`.

**Overnight 2026-09-25** (Stewart: "work overnight on anything remaining or that would polish it,
new features, full control"). Done, each its own commit:
- Jumps are scored (lip to first touch: airtime, distance, height, landed): speedometer line + best
  per set (localStorage `hw.jump.<set>`), BIG AIR / RECORD / WIPEOUT banners, Director jump cam in
  slow motion (one per 7 s), Replay frames the last jump, an air-rush sound, record chimes.
- Track Builder: a moulded splitter `Y` (the lane widens into two halves over 12 cm; a flipper,
  `Sim.guideSplit`, picks the branch as the car enters and steers it across; the branches start
  side by side and the car's lateral place carries over), `M` Merge back (a run joins the start of run 1; hand start only; same 60 cm / 60
  deg rule as closing), `X` hammer and `W` paddle-wheel pieces, launcher pull in the code (`L1`..`L9`).
- Showroom (`V` or the garage button, `74-showroom.js`): a casting on a plinth, its card, session
  stats and the tuner. The sim pauses; `main.step` hands the frame to `HW.showroom.frame`.
- Kitchen room (`51b-render-room.js`, `set.room: 'kitchen'`): walls, window, cabinets, splashback.
- Graphics fixes: shadows fit each set (`HW.render.fitShadows`; before, only +-58 cm round the
  origin cast any), the floor/rug no longer wash white under the rim light, the rug weave is a fine
  tiled normal map (it was a corrugated moire up close), open run ends get a tower, the chair loop
  hangs from the seat, the spiral is clipped to the table leg, better opening views for Kitchen,
  Race Day and Drop & Jump; top view fits any set.
- Free cars only count as "out of the world" outside the set's own bounds (the kitchen reaches
  z = 237 and the old +-160 cm box retrieved cars there instantly).
- Dev helpers on localhost only: `__run(secs)`, `await __shot(name)`, `__look(pos, target)`, and
  `HW.main.step(dt)` is the whole frame.

**The project moved** out of OneDrive on 2026-09-24: it lives at
`C:\Users\stewa\Documents\Claude\Projects\Hot Wheels Sim`, a junction to
`C:\Users\stewa\ClaudeProjects\Hot Wheels Sim`. Never work in the old OneDrive copy.

```
node tools/serve.mjs                    -> http://localhost:8765/   (#s.loopLeap, #t.LSSOSJ.SlSBSFK ...)
node tools/build.mjs                    -> dist/index.html + dist/artifact.html (~535 KB)
node tools/regress.mjs                  -> bit-exact fingerprints of 13 scenarios (~10 s); `save [names]` re-baselines
node tools/simtest.mjs geomset <set>    -> per piece: length, tightest radius, roll, height, plan position; furniture
node tools/simtest.mjs sweep <set> [lo hi step cars]  -> fire every casting from the launcher, classify outcomes
node tools/simtest.mjs auto <set> [secs cars]         -> the set running by itself; event counts, derail causes
node tools/simtest.mjs race [heats] [knockout]        -> Race Day heats + explanations (TUNE='{...}' to tune)
node tools/simtest.mjs code <code> [strength]         -> build a Track Builder code, test-drive all five
node tools/simtest.mjs challenge [set secs dropEvery] -> run a set's challenge
node tools/simtest.mjs runs|lone|fleet|crashlog|phase|geom|solve   (older modes, as before)
```

## The architecture, in one paragraph

A car in the channel is a mass constrained to the track: `s`, `d`, `h` on ITS track
(`car.track`), integrated at 1920 Hz (`41-cars.js`) with gravity, v^2*kappa, a floor and walls
that can only push, rolling resistance, wall scrub, side-slip, air drag, foam nips and brake
pads. A set is a graph of tracks (`33-track-build.js`): each closed or open, and an open end is
data: `stop` (a buffer), `fly` (a lip: the car rides on until its rear axle leaves, then becomes
a Rapier body with the pitch rate of pivoting off the edge), `{to}` (a link/merge) or `{split}`.
Leaving the channel hands the car to Rapier (`43-freebody.js`); a free car that lands upright and
moving in ANY track's lane is recaptured. Props (the V2791 hub, furniture) are built around the
tracks and placed from them. Hazards are huge-mass boxes against channel cars and kinematic
bodies against free cars (`44-stunts.js`). A sim can run on its own event bus (`HW.makeBus`).

## Files (load order = src/manifest.json)

| file | owns |
|---|---|
| `00-core` `10-config` `20-catalog` | namespace, bus, math/quaternions, generic tunables, the five castings |
| `30-track-path` | segments (line, B-spline, quintic Hermite, helix), resampling, closed/open paths, heartline banking, frames |
| `31-track-pieces` | generic pieces: straight, bend, pitch, join, loop, corkscrew, spiral; `fairJoin` |
| `32-v2791` | the Criss Cross hub as a prop + its `hubLane` / `lobe` pieces |
| `33-track-build` | set -> tracks, ends/links, widths, brakes, gates, joints, supports, buffers, view, warnings |
| `34-track-features` | booster (level or sloped), launcher, brake pieces; hazards; loop towers |
| `35-sets` | the five sets (data only) |
| `36-builder-codec` | Track Builder codes <-> sets; `testRun` (a silent headless test drive) |
| `37-furniture` | table, chair, books, cardboard box, mug, placed from the track |
| `40-power` `41-cars` `42-collide` `43-freebody` `44-stunts` `45-sim` | power train, on-track dynamics, SAT, Rapier, launcher + hazards, sim loop |
| `46-race` `47-challenge` | Race Day controller, why-it-won, tuner, knockout; a set's challenge + lap record |
| `50`..`59` | renderer, world (floor, rug) + `51b` room (kitchen), track mesh, car models, V2791 hub, cars, cameras, fx, stunt props + furniture, race hardware + force overlay |
| `60-audio` `61-audio-assets` | sound (stunt events have their own sounds) |
| `70-ui` `71-ui-race` `72-builder` `74-showroom` `90-main` | HUD, set picker, jump line; race/tuner/overlay/challenge panels; the Track Builder; the Showroom; boot and `main.step` |

## Decisions and why (do not re-litigate without new evidence)

- Everything from the v2 list still holds (track-constrained dynamics, quintic lobes, heartline
  bank, 380 motor, deliberate noise, the hand waits for a gap, recapture only moving cars,
  Neutral tone mapping, towers outside loops).
- **Phase 1 had to be bit-identical for Criss Cross, and was.** The regression hashes every
  car's state twice a second on fixed seeds; change the physics on purpose only with a re-saved
  baseline and the reason in the commit. Only one such change so far: the wheel colliders.
- **Free-body wheels are balls of r <= 0.32 inside the body width.** Full-radius balls reached
  past the channel walls, so every hand-off inside the channel started wedged.
- **Jumps ride the lip until the rear axle leaves**, then inherit the pivot's nose-down pitch
  rate. Handing off at the centre made the rear wheels hit the lip corner.
- **Loops/corkscrews/spirals are exact helices** with ease-in/out quintics matching curvature;
  loops bank for 450 cm/s unless a set names a speed, so a loop always inverts at the top.
- **A crest must satisfy v^2 < g R cos(theta)** for the fastest car that reaches it, or cars take
  off (the Kitchen ramp top is R 150 with only two boosters below it for this reason). The fair
  quintic's tightest point is ~2/3 of the nominal radius.
- **The launcher throws car + plunger** (k 5.5e5 dyne/cm, x <= 4 cm, 6 g plunger).
- **Race results are explained from energy ledgers**, not made up: the card names the loss that
  differs most between winner and runner-up and the car property behind it.
- **Builder circuits close only if the run really comes back** (60 cm, 60 deg); fair joins bound
  their handles (an unbounded far join ran to 1e16).
- **Furniture is placed from the track**, so moving pieces never leaves the table floating.
- **Sets choose by `#s.<id>` / `#t.<code>` and reload.** Artifacts only pass a bare `#token`.

## Ideas for next (none started)

- The kitchen book jump is a gentle 0.8 cm hop. A bigger one (lip -2, catch 18 cm further, the
  south run 18 cm shorter) worked but cost the set its zero-crash return loop; tune the merge first.
- Hand model (the hand that carries cars is only a glow ring); car models round two (the showroom
  shows the lofts up close: wheel arches, roof decals); a listening pass on audio.
- The other sets could get rooms too (`set.room`); Race Day would suit a hallway.

## Gotchas (each cost time)

- `npm install` of ffmpeg-static can leave a truncated `ffmpeg.exe` (21 MB, "Exec format error");
  delete it and run `node node_modules/ffmpeg-static/install.js` (the real one is 83 MB).
- `wrangler pages deploy` must get a path without spaces when run through `npx.cmd` with a shell:
  `tools/site.mjs` passes `site-dist` relative to the project.
- A running `python -m http.server` inside `site-dist/` locks it; `tools/site.mjs` cannot rebuild.
- The Playwright MCP browser may only write under the OneDrive project copy's `.playwright-mcp/`
  (it was started there); save screenshots there and copy them over, never work in that copy.
- Film scenes need a car-framing `__look(...)` (localhost only) or orbit autoRotate; the Director
  alone often cuts to blank walls. Playwright's bundled Chromium plays the site's H.264 fine.

- `node tools/regress.mjs save <name>` saves ONE scenario per call (a second name is ignored).
- `__shot('a/b.png')` becomes a dot-file `.._a_b.png` (the server sanitises names); save into
  docs/screenshots and move the file.
- The dev server occasionally resets a connection: a script fails to load and the page shows a
  boot error about `HW.pieces`. Reload.
- A near-black surface hides any shadow (2 % albedo): the showroom plinth had to go satin grey.

- The Browser pane suspends requestAnimationFrame while hidden and its screenshots lag. Step the
  sim by hand and render in-page, then POST the canvas to `/__shot` and Read the PNG
  (`docs/screenshots/`). Region zoom is not supported there.
- The Playwright MCP browser can be locked by another session ("Browser is already in use").
- Shell heredocs through the Bash tool break on an apostrophe even when quoted; write patch
  scripts with the Write tool into the scratchpad and run them.
- A stale `node tools/serve.mjs` from an earlier session may hold port 8765 serving the OLD
  OneDrive copy: check `curl localhost:8765/src/35-sets.js` before trusting it.
- Do not name a local `G` inside `trackDynamics.step`: `G` is gravity there.
- Test drives must use their own bus, or the page's audio and HUD hear them.
- r185 deprecated PCFSoftShadowMap; `window.THREE` exists only after `hw:libs-ready`.
- Keys: `ELEVENLABS_API_KEY` is in Stewart's environment; there is no Gemini key.

## Stewart (standing preferences)

Every command handed to him starts with the `cd` into the project folder. Physics AND graphics
both have to be excellent; he treats this as a game, not a demo. Never write an em dash anywhere.
