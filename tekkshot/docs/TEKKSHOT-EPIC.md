# TEKKSHOT — Movement-city epic 001

## Goal and non-negotiables

Create a substantial single-player FPS movement playground with an industrial cyberpunk city. A new player should be able to move with the pace and freedom of an expert GoldSrc KZ/bhop player without demanding that player's hundreds of hours of timing precision. Preserve expert depth rather than replacing physical movement with rail-following, animation teleportation or speed meters that are unconnected to the actual simulated velocity. The world is dense, mostly horizontal at city scale, with memorable short elevation and route decisions. Free roam, structured progression, fast arcade crowds, dangerous individual fictional opponents, stealth and combo systems coexist.

Decisions from the owner: industrial art direction; Jet Set Radio × Far Cry × Skate 3 gameplay structure; mobility unlimited by default; both combat archetypes, stealth and combos; browser/WebGPU primary with a rudimentary genuine CPU renderer fallback (retain donor WebGL). The existing Websurf source is a technical donor, not the intended finished gameplay. The work is explicitly a multi-wake ambitious epic with a playable prototype deliverable, not a quota of demos or research-only docs.

Baseline identity: [Websurf exact 122bf49d5dab8577b4aa04b04a944472b9c63673](https://github.com/techrote/websurf/tree/122bf49d5dab8577b4aa04b04a944472b9c63673). Keep the classic reference application selectable and its existing data/evidence meaning accurate. Preserve provenance/licenses, renderer independence of simulation, replay identities, tests and editable workshop.

## A — Foundation and donor boundaries

- Run/check the exact donor reference with its fixed 66/100 Hz simulation, projected air acceleration, swept contact and moving geometry. Retain its physics and replay regression contracts, WebGPU/WebGL presentation and existing course tools.
- Introduce a clearly separate Tekkshot runtime entry, state schema and profile identity. Existing Websurf reference entry and saved replays must remain interpretable; do not rename storage keys blindly or silently reinterpret archived input.
- Adopt the modular components actually used in stage work: `physics.mjs`, `simulation.mjs`, `collision.mjs`, `movement-profile.mjs`, `scene-compiler.mjs`, `render-world.mjs`, settings/input/replay/run-system and workshop modules. Read actual source before extending; avoid rewriting donor systems wholesale.
- Establish fast host checks and focused browser smoke; historical campaign qualification can be invoked when relevant. One stable source-deterministic game state with presentation consumers, no renderer-sourced collisions.
- Demonstrate ordinary launch, build and one runtime input-to-state witness. Retain a classic movement reference profile for matched tests.

**Gate:** runnable and traceable source baseline, separate game identity, donor checks intact or precisely documented with real reasons, initial targeted application smoke. No new mechanic counted from a name or docs.

**Checkpoint 00:19:** distinct Tekkshot yard/identity and actual browser keyboard/WebGL witness; seed host CI green and focused regression green. Stage A largely evidenced, native WebGPU, full portable launcher and Tekkshot replay remain open. Stage B ground SR40/50, actual curved first-launch reward, auto-bhop and early input buffer delivered; remaining air/go-to-move systems continue below. See the WIP journal for exact measurements and limitations.

## B — The Tekkshot movement renaissance

Build incremental state-machine extensions with physical velocity, contact and input edges. Default unlimited mobility, but potentially optional restrictions via distinct saved movement profiles. Units should remain coherent with donor physical state, and tune from observable motion. No hard-coded numeric guesses presented as established tuning.

### 1. Ground drive and prelaunch

- Independent orthogonal forward and side components; normal sprint forward. Classic Doom inspiration: SR40 forward:side = 50:40, resultant relative command norm sqrt(1+0.8²) ≈ 1.28; SR50 50:50, norm sqrt(2) ≈ 1.41. These are component-command ratios, not guaranteed realized speeds.
- Do not normalize diagonal inputs to the same norm in these profiles. Cap each commanded component and apply actual acceleration and contact behavior; use explicit comfortable configurable SR50 modifier and configurable heading-lock option, rather than awkward historic input choreography.
- Prestrafe is actual curved approach acceleration. Reward acquired speed and launch alignment with a configurable bounded first-jump horizontal/vertical boost derived from realized motion, not a time-spent charge meter. New start, stop, direction and floor conditions measurable; no gratuitous repeated impulse each frame.
- Ground braking is deliberate and predictable; allow clean standstill for precision-based gameplay. Track and expose forward/side speed, prelaunch heading, speed delta and event reason.

### 2. Air movement and landing

- Build on the donor projected wish acceleration, preserving existing classic behavior in its own profile. Offer wide permissive smooth angle and timing windows, including broadly correct mouse/strafe direction, but precise alternations and deliberate turns still gain more.
- Hold-to-auto-bhop on accepted ground contact, buffered jump and coyote window; configurable manual timing and feedback. Friction is retained for intentional braking and ordinary grounded motion, not a speed-erasing ground tick between successful chained hops.
- Surface clipping/manifold logic, corner transitions and contact iteration must remain bounded. Edge/slope transitions, narrow passages and changing bank require no unphysical tunneling or teleportation.
- Crouch-hop and sustained wallslide should enable fluid wall-guided turns and tangent velocity retention. No need to exploit fixed cardinal directions or demand speedrunner mouse timing. Wall movement is an explicit physical action with contact and input, never auto-route steering.

### 3. Directional slides, bullet jumps and aerial options

- Ctrl tap/hold with directional movement initiates a ground slide in that direction, small impulse on fresh eligible activation, reduced friction and clear slide release. Momentum is not reset when sliding or leaving a slope. Use a clear rearm rule; holding Ctrl must not add a launch every tick.
- Ctrl+Jump bullet jump redirects current 3D velocity toward mouse aim vector while preserving incoming speed or raising it to a configurable minimum; configurable redirection blend. Unit-vector and cancellation edge cases explicit. A strong SR50/prestrafe approach naturally launches faster than from standstill. Upward, downward, horizontal and curved transitions should be possible without camera lock. One fresh jump event; no double-counting a single input as grounded and airborne impulse.
- Glide: hold deploy fictional drag wing, slow descent and retain horizontal velocity, release immediately for fast drop. Ground arrival/retraction cleanly transition to slide/bhop.
- Rocket/multijump: explicit directional impulse or held burn (selectable/configurable) for steering, gaps and leap extension. Unlimited by default. Bound per-tick impulse and activation rates rather than adding compulsory fuel; optional resource profiles give alternate challenge modes. Inventory or progression must never silently nerf base mobility. Avoid repeat-per-frame input bugs and numerical instability.
- Rapid disjoint actions must combine consistently, with intentional priority when keys overlap. No fixed scripted path, animation lock, or invisible steering correction.

**Gate:** real player control and observable device-independent simulation in a lab; matched 66/100Hz replay identities, forgiving input perturbations maintain meaningful momentum, expert traces can gain more; old classic profile preserved. Positive and negative comparisons for each force/contact mechanism; meaningful actual speeds and landings. Do not infer fun from assertions alone.

## C — Movement laboratory and evaluation

Create a compact lively laboratory authored from actual geometry: flat sprint/prestrafe arc, different ramp releases, multi-gap chain, wallslide turn, low-ceiling slide/hop, bullet-jump vector challenge, glider/drop objective and configurable rocket route. Add ordinary/expert variants without mandatory precise sequence. Show actual velocity vector, speed, projected acceleration, friction/impulses, contact normals, activation/rearm events, air/ground state, optional timing window and useful input history; keep a toggleable clean play HUD.

Provide parameter profiles: classic donor, Tekkshot default, tighter expert, unlimited vs optional fuel or stricter timing. Controls remappable, accessible defaults, mouse sensitivity and pause/restart, no required multi-key contortions. Export/import versioned settings; replay keys include simulation profile while display options remain independent. Numerical tests cover varied delays, heading perturbations, repeated/held buttons, focus loss, invalid state recovery, collision seam and high-speed sweeping. Physical play and real browser renderer checks remain distinct from automated witnesses. Use an actual repeatable benchmark circuit with alternate entry angles, not route replay as the only test.

**Gate:** useful selectable lab plus normal playable input, settings roundtrip, representative actual movement chain with multiple approaches, evidence distinguishing novice-like permissiveness vs expert benefit.

## D — City district first

Hand-author one complete seamless industrial district with street-level and modest roof/overpass freedom. Strong silhouette, dense alleys, loading bays, service tunnels, drainage canals, vents, transit infrastructure, industrial machinery, market/residential edges and distinct landmarks; physically readable geometry, believable scale and meaningful local choices. Architecture itself forms possible lines: curved run-ups, low ledges, banked streets, sloped roofs, convex transitions, narrow openings, walls, ducts and gentle elevation contrasts. No floating surf ribbons unless deliberately an optional practice area.

Author multiple routes organically: broad easy fast line, sharper momentum route, alternate quieter passage, changing ground levels, recovery area rather than constant respawn. Intuitive navigation remains possible on foot. Include safe landing spaces and readability at speed. Connect via actual passages, not teleport disguised as travel. Keep geometry/collider identities editable; determine where moving props matter physically vs decorative. Stream/chunk by actual distance/visibility without affecting authoritative physics or route validity. Build meaningful atmosphere/material palette from the donor WebGPU experience, metallic texture, hard directional lighting, grime and practical fixtures. Do not rely on cliché pink/blue fog across every room.

**Gate:** one coherent playable district—not a set of disconnected test rooms—traversed in multiple ordinary play approaches, actual measurable momentum and collision behavior, local views at speed and from exploration with understandable spatial context.

## E — Fictional arcade combat, stealth and combos

All weapons and foes are intentionally fictional arcade game rules, not simulations of real firearms. Use protogame event models: state, cooldown, targeting readiness, hit feedback, damage, status effects, reload states, local ammo economy. Avoid reproducing real hardware design or real-world training. Exact user-defined roster:

| Name | Primary | Alternate |
|---|---|---|
| AWPnoscope | Decent accuracy only when actually still, measured from authoritative velocity; moving is substantially less accurate. | Magazine dump at 240 in-game shots/minute (4 per simulated second). |
| Trishot | First single-barrel-equivalent blast, then double-barrel-equivalent, then reload. | Deliberately absurd four-barrel-equivalent pellet burst even after first shot; longer reload. Explicit arcade state, no realistic physical explanation required. |
| UTMP | Tiny silenced SMG fiction, high rate, large magazine, low damage, applies slowing to fictional foes. | Quarter primary fire rate, twice primary damage, twice slow strength and duration. Slow refreshes or caps rather than multiplying infinitely. |

Exact fictional rates/mag sizes/reload durations/damage/slow parameters beyond user ratios are configurable provisional tuning. Tests verify trigger transitions, release/held fire, alt transitions after first shot, pause, reload, ammo integrity, event spacing at both tick rates, and status effects expiration. Intent: stillness rewarded by AWPnoscope, Trishot powerful flybys, UTMP control while moving. Preserve movement input and camera freedom during reloads; no unrelated animation lock.

Mix readily readable arcade opponents and fewer tougher adversaries with bounded game-state awareness and movement. Stealth is a game-level visibility/alert state with distinct fictional encounter rules, observable cues and optional routes; not real-world evasion instructions. Combo system rewards varied movement, actions and successful in-game hits, with state-derived timing, diminishing repetition and ordinary retry. Do not artificially reward an action merely because a button was held. Keep training dummy and free movement modes separate. Prove progression through varied fictional encounters and no compulsory cover shooter behavior.

**Gate:** all six weapon action modes genuinely operate on arcade game entities, stats/reload/slow and counterexamples verified, combat and stealth can be explored in the district, meaningful combo scoring, responsive controls, clearly distinct weapon incentives.

## F — Product loop and authored progression

Free roam and authored progression share the same city/state, not separate canned levels. Add useful mission templates: timed traversal/circuit (with configurable rules), delivery/collection route, route scouting, move-plus-encounter challenge, optional risky shortcuts, district challenge sets and escalating fictional opposition. Optional goals do not block exploration. Immediate retry/checkpoint, map and waypoint hints which can be disabled, loadout selection, configurable difficulty/mobility, transparent failure feedback and local progress. Author route challenges around varied geometry, not precision gates that require one expert trick. Replay/ghost comparisons for clean sprint attempts; progression, practice and assist identities separated. Introduce territorial/landmark milestones and unlocks without requiring mandatory grinding or a backend.

**Gate:** substantial start-to-finish playable loop, meaningful independent options, state persistence and coherent challenge/retry, plus optional free roam. Progression does not override movement profile or force hard timing.

## G — Authoring, city expansion, rendering

Extend Workshop into useful city authoring of surfaces, colliders, props, entity placements, landmarks and objective paths. Preserve donor editor, explicit scene/movement identity, validators, undo and save/reopen. Add interconnected districts only after D is visually and mechanically coherent; hand-authored topology first, optional procedural kit experiments only if they improve actual map quality.

WebGPU primary: use donor's detached candidate-canvas lifecycle, resource cache, one coherent native frame submission and actual depth. Maintain the existing WebGL fallback on fresh canvas, with same scene and authoritative simulation. Add selectable genuine software CPU rasterizer: simple clipped projected triangles, depth buffer, flat-shading or low-resolution simple textures, bounded CPU budget, presentation by Canvas2D or equivalent pixel surface. No pretending WebGL software-emulation is a newly written software backend; clearly label backend selection and unsupported visual features. All backends share camera, state, collision and input contracts. Render quality controls and valid fallback, no hard crash if WebGPU unavailable. Visuals are in service of speed/clarity; use mesh/material reuse, culling/chunk management, performance evidence at actual view. Never sacrifice gameplay physics just to claim rendering FPS; report tick, render and browser/device cost separately.

**Gate:** editable source scenes/districts and playable route context; real WebGPU, real WebGL, actual CPU depth-occlusion and movement demonstration on software fallback, backend switching/fallback verified. A small software renderer is acceptable (no equal FX requirement).

## H — Qualification, distribution and closure

Build a coherent offline Windows/browser evaluator with exact commit and manifest, portable launcher opens correct local build (avoid existing server collision), ready instructions, controls/profile/backend guide, credits/license notices and no external account/backend required. Browser test Chrome and Firefox/WebGL; WebGPU independently where supported; CPU fallback forced on real browser; honestly separate offscreen automated checks, physical input, and owner experience. Test current changed components, integration and representative flows before readiness; no endless repeated routes. Profile busy district and actual state counts, log device/backend, tick/step/render, freeze under exact commit. Preserve old Websurf donor runtime/reference and replay identity.

Final milestone requires actual coherent product (not seven source demos): one sufficiently complete district, accessible momentum chain, all three weapons, optional combat/stealth/combo and structured missions, authoring, backend fallback and transferable evaluator. Confirm owner review before merge/release. No public binaries, deployment, real firearm detail or third-party copied assets.

## Reference reading

Movement concepts only; do not transplant source or assets from these references unless independently licensed and approved. [KZ-Rush strafe physics](https://kz-rush.ru/en/page/strafe-physics), [longjump](https://kz-rush.ru/en/page/longjump-physics), [bhop](https://kz-rush.ru/en/page/bhop-physics), [slide](https://kz-rush.ru/en/page/slide-physics). Historical [Doom input reference](https://github.com/id-Software/DOOM/blob/master/linuxdoom-1.10/g_game.c) explains separate axis caps; adapt principles, no direct source copy. [Topoviygus visual-reference showcase](https://www.youtube.com/watch?v=JndxScgZn4s) and [KREEDZ records archive](https://www.youtube.com/@KREEDZcomRECORDS) are reference leads, not a claim of personally viewed footage. Read actual Websurf sources and docs before altering movement or renderer contracts.

