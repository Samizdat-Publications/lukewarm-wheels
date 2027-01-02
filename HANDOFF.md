# HANDOFF - live project state

_Last updated: 2027-01-02 by Claude (the new logo). Update this block whenever you stop._

## The new logo 2027-01-02 (read this first)

Stewart had Antigravity draw a new logo (`44a0bd3`): orange track that loops round the name, with the silver car in the
loop. He asked for it to be checked and put everywhere. The hot water bottle is gone, and so are its `tools/logo/build.py`
and `letters.py`: running them would have put it back (git history has them).

- **Where the logo lives:** `tools/logo/assets/` (see its README). `tools/logo/trace.py` turns a picture into flat paths,
  `tools/logo/install.py --variant loop|woven-3a` writes it into the six places that carry it. `loop` is in use; `woven-3a`
  only if he asks. The first vector files had wavy edges, grey specks and a car without wheels, so all three were traced again
  from Antigravity's own pictures: 144 KB for the logo instead of 718.
- **The title screen** (`73-title`): the new logo is taller, and in a window under about 650 px high the set cards covered
  Play. `.badge` and `.head` now take the height that is free. If the logo's shape changes again, look at 1280x600, 1024x560,
  a 375x667 phone and a phone on its side (667x375) before anything else. The shelf's empty top also lay over the
  lower edge of Play at 1366x768 and swallowed presses; `.shelf` now lets them through to what is under it.
- **Pictures with the logo in them:** four set cards (`62-thumbs`, shot by `tools/thumbs.mjs` with its
  `open` camera, the game's own opening view), the clips, stills and GIFs, the shelf film, the social card and the newest progress frame.
- **Takes:** the heat is seed 2 and the jump seed 9 (`seed` in `film.mjs`), found by running sixteen seeds without drawing and
  watching `HW.cam.jump`. The drawing has its own dice in `film.mjs` now: before, drawing fewer frames changed which camera
  the Director picked, so a small preview lied about the real take. All takes but the jump were made before that fix: made
  again, the crashes fall at the same moment but the Director may cut differently between them, so look before keeping the cuts.

- **Going live (not done yet on 2027-01-02):** merge https://github.com/Samizdat-Publications/lukewarm-wheels/pull/5, then
  `git pull` and `npm run deploy` in `C:\Users\stewa\lukewarm-wheels-v2`, and `git pull` in `ClaudeProjects\Hot Wheels Sim`.
  The hub's half is https://github.com/Samizdat-Publications/samizdat-site/pull/2: merge, `npm run publish:live`, and then the
  branch `claude/clips-waiting` there can go. His private claude.ai copy already has the new logo.

## v2 release 2027-01-01

Stewart: "Fix the cars visuals as best you can, then publish live everywhere including github".

**Where it is live:** everywhere. GitHub `main` is v2, Stewart made the v2.0.0 release, and his deploy put v2
on lukewarm-wheels.pages.dev (checked in a browser: landing page, all eleven clips and the sim, no errors). His private
claude.ai copy is v2. To deploy again he uses his fresh clone `C:\Users\stewa\lukewarm-wheels-v2`: `git pull`, `npm run deploy`.
His older checkout, `ClaudeProjects\Hot Wheels Sim`, is the one the hub's tools read. It is on v2 since 2027-01-01, with two one-line
local edits kept (`docs/agent-reports/T18a.md`, `legacy/PLAN-v1.md`). After a new release, pull it before the hub rebuilds
films or clips, or the hub gets the old ones.

**The hub** (samizdatpublications.com, repo `samizdat-site`): live with v2 since 2027-01-01 (D-087), published from his PC
with `npm run publish:live`; every page was compared with the tested build. Its film is `showcase/film.mp4`, named by `media` in `showcase.json` with its first frame as the
poster: `npm run film` (`showcar`, `showcrash`, `showkitchen`), then `node tools/media.mjs showcase`. `"status": "v1"` in
`showcase.json` is right: the hub knows only `v1`, `in-development` and `prototype`, and `version` carries the 2.0.0.

**Filming is repeatable now:** `film.mjs` fixes the clock and the dice, and runs no frame before the film asks
for it, so a seed (`--seed N`) gives the same race every time (checked at two sizes on the software renderer).

- **Car paint** (`53c-car-paint`): silver and candy colours sit on near-mirror metal (metalness 0.85,
  roughness 0.34); the clear coat and the glass mirror the room's window through `HW.probe.WINDOW`
  (`sashSeen`, on a normal without the orange peel, or its edges fray; calmer at shallow angles, or a roof
  burns out); `calmed()` widens the gloss of a skin that turns within a pixel (that was the white speckle).
  The brightness boost for pale walls is capped: uncapped, everything facing the window glowed.
- **Director** (`56-camera`): planted cameras pan with the car (`o.pan`), the dolly is rigid, empty shots end
  after 0.4 s. Before, a third to two thirds of its time showed no car.
  `readable` also asks `sight()`, so a car hidden behind a loop does not count; by that stricter count 18 to 29 %
  of the time is empty, most of it the moment before a car comes through or a set where nothing moves.
- **The rug cost most of every close picture**: its 14 pile layers were drawn before everything solid, so
  wool hidden behind the hub was lit 14 times and painted over. Now they come last (same picture, pixel for
  pixel), and each layer has a reach (`uReach`): all 14 within 24 cm, 7 to 46, 4 to 80. A low view over the rug
  went from 4.3 s to 1.0 s on the software GPU, the crash camera from 4.1 to about 1. To find the next one:
  hide the scene's children one at a time and time `render(0)` with a `readPixels` after it.
- **Footage**: filmed in the cloud on a software GPU, 1280x720, 30 pictures a second from the 60 Hz game.
  On a machine with a GPU `npm run film` gives 1600x900 at 60; then `npm run media`, `npm run deploy`.
  Director clips differ from take to take, so look at the raw footage and set the cut list in `media.mjs` again.
- **Deploying needs a Cloudflare login** (`npx wrangler login` on Stewart's PC holds it). A cloud session
  has none, and a token saved as a network secret cannot work: wrangler signs its uploads with a second,
  temporary key in the same header, which the proxy would overwrite.

## Closing round 2027-01-01

Stewart: "play it and test it ... see if anything shows up as a bug or if the physics engine can be
improved for how the actual cars move ... a very polished final version as this will probably be where
we close the project out". Released as v2, see above.

**How cars move**
- **`45b-draw-pose` (drawing only).** The sim moves in steps; the eye sees frames. Each car is shown
  between two steps, one 1/480 s late, so motion is even at any refresh rate and in slow motion. Where the
  model changes a pose outright (landing, hover, set down) the difference fades out in a few hundredths.
  It writes the drawn pose into `car.pos/quat` after `sim.update` and takes it out before the next: code
  that runs inside a step sees physics, code that runs in a frame sees what is drawn. It also yaws a car
  toward its drift in the lane (0.08 s of damping; at 0.02 it twitched off the walls).
- **Crashes throw cars.** `carLift` (`10-config`, used in `45-sim` `crash`, maths in `42-collide` `lift`): the
  nose gets under the other car. Flips after a hit 21 to 38 %, five cars, ten seeds; nothing stuck. Overdrive
  (5.5 cells, three cars) now crashes about half as often as it did.
- Rapier's `lengthUnit` is 2.5: it caps speed at 400 units a second, so 1 meant 400 cm/s. The two tolerances
  next to it must be rescaled with it, or Drop & Jump lands 82 % instead of 95 %.
- A car meets an end block with its NOSE, so its centre stops half a car short. Anything that must be
  reached near the end of an open track has to stand back (finish gates do: 6 cm, `33-track-build`).
- No headway for 4 s on an open track: the hand comes. Landings bounce a little (`landRest`).
- Wheels use the game clock (slow motion, pause). Replay keeps 120 poses a second, as drawn.
- Left alone on purpose: loose cars on their wheels brake too hard (216 cm/s^2; Rapier averages the
  friction). Fixing it changes how every crash settles.

**Play**
- **Nerve pays** (`48-heat` `T.nerve`): banking is worth x1.3 at TOASTY, x1.8 HOT, x2.4, x3. Before, banking at
  once beat waiting. Drop & Jump with five cars is still a bank-fast set. Medals re-measured.
- **Race Day** is worth betting on: every run differs a little (`runSpread`), odds come from drag and results.

**Look and interface**: motion blur while riding (`50e-shutter`), the window mirrored in track and hub, a dark
contact line under things, chase view low behind the car, a director that leaves a shot without a car in it,
a still title, a clearer showroom, a closer Kitchen opening. Panels grow with the screen (`--ui-z` in
`index.html`: 1.25 from 1700x900, 1.6 from 2300x1200) and touch targets are finger-sized.

**Bugs found by playing**: close buttons on help, settings, trophies and the drawer could not be pressed;
the burnt pot card never showed (a `//` comment had swallowed the code after it on one long line); tower
heads came up through sloping lanes; far track edges lit up in dots.

**The robots** (`tools/playtest/`, run them before any release): `play.mjs <set> <secs> <seed> [mobile]` presses
random keys and buttons (`ROAM=1` adds title and builder); `flow.mjs <set> <soak secs> <seed>` plays every mode
to its end and soaks; `heats.mjs <set> <cars> <heats>` scores whole heats at each banking level (`AT=1,2,3`);
`balance.mjs <set> <cars> <secs> <seeds...>` counts crashes, flips and stuck cars. The last two take
`ROOT=<other checkout>` to compare two versions. Never judge a change on one seed: scores range tenfold.

**Critic, fresh, nine stills: photorealism 6.8, art direction 8** (6.5 and 7 before). Still open: orange track is close to one colour in wide views, flat kitchen cabinets with a
near-black plinth, big banners cover the action for a second, crisp cut ends on a far track pile in Loop & Leap.

## Golden hour rebuild 2026-12-31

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
| `50-render-core` `50e-shutter` | own pass chain (contact AO, depth of field, motion blur, bloom, grade), painted-room environment, the window as a function in the light shader (`HW.render.gobo`) |
| `51` `51b` `51c` | oak floor and shell-pile rug, rooms, floor toys (`HW.propKit`; 51c needs 51b first) |
| `52` `54` `58` | translucent track, hub, props and furniture |
| `53` `55` | cars (flake, clearcoat, cabins), toy helicopters that fetch crashed cars, ribbons, contact shadows |
| `56-camera` | all cameras; writes `C.focusDist` (cm) and `C.aperture` every frame for the lens; `C.kick()` |
| `57-fx`, `57a-fx-look` | one pooled particle batch, crash light, confetti, replay; `57a` holds its shaders, the smoke picture and the height map that sparks and flakes bounce on |
| `63-music` + `63b-music-assets` | the soundtrack engine and its generated stems |
| `70` `71` `73` + `index.html` | HUD, Race Day panel, title rail with blister cards and first-run coach |

**Bus events added:** `nearMiss {a,b,pos,gap,points}`, `heat {level,prev}`, `heatAdd {points,label,
kind,pos,car}`, `heatBank {points,level,nerve,total,best}`, `heatBust {lost,level}`, `runStart`, `runTick`,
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

**Added in the second half of that session** (everything below is on the branch, nothing is deployed):

- **Reflections (`50d-probe`).** The cars mirror a photographed bright loft (`HW.scans.room()`). Floors,
  table, track and hub used to as well, which made shaded boards look foggy and track floors pink. Now
  the finished room is photographed once at boot into a 256 px cube map, and those materials look their
  gloss up in it (`HW.probe.use(shader)` in `onBeforeCompile`), corrected for where each point stands.
  The same call keeps the cool edge light off faces that look up. Soft light still comes from the loft.
- **Plastic.** `52b-track-plastic` (track: moulding, wear, light through thin edges, one colour bleed)
  and `52c-solid-plastic` (hub, towers, spare parts). Ribs under the track are shaded flat once they
  are thinner than a pixel, or they break into dashes.
- **Cars** (`53*`, `55`): rebuilt bodies and paint. The shadow under a car is bent to the floor
  (`bend` attribute, from `trackDynamics.seat`); a flat one ended in a straight cut inside loops.
- **Room** (`51b` to `51j`): kitchen and living room rebuilt from one kit (`51d`) with shared
  photographed surfaces (`51e`). `51g` hides the plain boards `58-render-props` makes for the table and
  chair, by child order: 58 should offer a proper hook.
- **Crash** (`57-fx`, `57a-fx-look`): soft lit dust, thin sparks that cool, paint chips, a short flash.
- **Lens**: foreground blur is a veil over what is behind it. Long sets are shot at a smaller opening.
- **Cameras**: chase keeps the car low and the road ahead clear; Race Day keeps the gate clear of its
  panel; an upright phone looks further down on the set.
- **Track Builder**: closing a run could fold the track to a 0.2 cm bend (three of the six featured
  tracks). `33-track-build` `trimmed()` now cuts a straight to length instead, custom sets only.
- **Pausing** goes through `HW.main.hold(who, on)`: each panel lets go of its own hold only.
- **Interface**: a bust says what was lost, once; NOT BANKED is always on screen; BANK says why it is off.
- Set cards are new pictures (`62-thumbs`). (The logo of that day, a hot water bottle on wheels, was replaced on 2027-01-02.)

**Last stretch of the same day**
- **Lens**: near blur gathers what hangs in front and what lies behind in two piles; in one pile a blurred
  edge over a blurred background showed a line (after). It also fades in with its own size.
- **Shadows** take 13 taps held still. Nine taps turned per pixel wove a cloth pattern into paint and track.
- **Soft light has a side**: `HW.probe.use` dims it on faces turned from the window. Rooms pass
  `glossOnly`, since their shade is baked. Every `inRoom` surface but the posters now uses the probe: the
  loft photo is endlessly far off, so its window edge ran straight across the kitchen (after).
- **`52d-rug-contact`**: wool tufts round the hub and every foot, dyed from the rug (`HW.world.rugPixels`).
- **Rug**: stripe edges wander with the tufts, fringe varies, dust fades rather than shrink to a pixel (after).
- **Showroom** renders through the game's lens: `R.render(dt, { scene, camera, focusDist, aperture })`.
- **Opening views**: a set can own one (`view.open` in `35-sets`: Race Day, Drop & Jump). A camera leaning
  after the followed car was tried and dropped: it cut the loop and near track out of the Kitchen.
- **Interface**: points stickers climb off the crossing; a burn takes down a cheer or trophy that had just
  gone up; larger multiplier (after). FIRE is the loud button when loaded. Dry crash and miss banners.
- In a still, a button can be caught mid fade: `look.mjs` freezes the game, not CSS transitions.

**Drawing cost, all passes, 1600x900, 2 s in** (calls / triangles): Criss Cross 233 / 563k, Kitchen
286 / 866k, Drop & Jump 132 / 405k, Loop & Leap 224 / 565k, Race Day 318 / 760k. At the start of that
session Criss Cross was 230 / 478k and Kitchen 369 / 857k.

### Where the look stands (critic scores, honest)

Fresh critics each round, 14 stills, no hint of what had changed. **The 9.5 Stewart asked for was not
reached.**

| round | photorealism | art direction |
|---|---|---|
| first sprint | 6.8 (toy photographer) | 7.2 (art director), 7.4 (interface) |
| 2, commit `929f87d` | 5.8 | 7 |
| 3 | 5.5 | 7 |
| 4 | 6 | 7 |
| 5, commit `6c835e1` | **6.5** | **7** |

The first sprint's scores came from other critics on other pictures, so do not compare them with the
rest. Everything in "Last stretch" marked (after) was done after round 5 and has not been scored.
Round 5 by picture, photorealism: crash 7.5; title, Criss Cross, onboard 7; chase, loops, showroom,
phone, floor close-up 6.5; kitchen, kitchen chase, Drop & Jump, Race Day 6; hub close-up 5.5. By area,
art direction: title 8; composition, interface, crash 7; showroom, phone 6.5.

**Faults still open, worst first**
1. Cars are small in the wide views (Kitchen most of all) and none is large on the title.
2. Orange track is nearly one flat colour in full sun. It wants a window sheen that slides along a curve.
3. Chase view: blank wall in loops, the pot panel over the road ahead, little sense of speed.
4. The crash still is tidy: cars upright, the hub post in the way, few sparks.
5. Showroom: murky backdrop, flat flank, plain wheel menu, second blurb reads like a catalogue.
6. Contact is weak under the showroom tyre and the kitchen's cardboard tunnel.
7. Car glass is a matte film with no clear reflection. Sparks are all alike.
   (3 and 5 were worked on and 4 and half of 9 settled in the closing round.)
8. Tower lattice turns to noise far away; the kitchen plinth is nearly black.
9. The motor panel changes sides between sets. All four Race Day cars pay 200.

**Leave alone** (praised every round): logo, hanging set cards, heat gauge and its burnt state, the low
sun with window bars, robot, duck, set box, hub plastic up close, background blur, the dry writing.

### Not checked, so do not assume
- **Frame rate on a real GPU.** This was all built on a software renderer, so it has never been
  measured. Triangles are more than twice v1's and the pass chain is longer. Measure on the laptop and on a phone
  first; the quality setting has the lower tiers, and `50c-govern` steps down by itself.
- **Nobody has listened to the music or the announcer.** Timing, key and level were checked by
  numbers (every stem within 0.1 ms of the drums). Listen for the brass at its loop point.
- Nobody has played it by hand: heat pay, medal targets and overdrive were tuned on bots (robots have
  pressed every button, but a robot cannot say whether it is fun).
- Safari, Firefox, real touch, reduced motion, photo mode's saved picture.

### Medal targets
`49-heat-run.js` `TARGETS` come from 90 s bot runs with 2 to 5 cars. If `48-heat.js` pays differently,
measure again (load 00 to 48 in Node, run the sim, bank at a threshold, take the best of each seed).

### Resume plan
1. Play it on real hardware for ten minutes, with sound. Fix what annoys before anything else.
2. Work the fault list above, one file owner per fault, then score again with fresh critics.
3. (Done for v2: footage.) `npm run deploy` from the PC.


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
node tools/regress.mjs                  -> bit-exact fingerprints of 14 scenarios (~15 s); `save [names]` re-baselines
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
| `40-power` `41-cars` `42-collide` `43-freebody` `44-stunts` `45-sim` `45b-draw-pose` | power train, on-track dynamics, SAT, Rapier, launcher + hazards, sim loop, the pose a car is drawn at |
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
