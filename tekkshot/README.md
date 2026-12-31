# TEKKSHOT

**Move first. Shoot on the fly. Own the city.**

Tekkshot is an ambitious offline-first browser movement shooter and industrial-city playground under development. Its core idea is the exhilaration of highly skilled Counter-Strike 1.6 longjump/bhop/KZ movement made more forgiving, combined with deliberate Doom-style diagonal straferunning, directional bullet jumps, a glider and rocket-assisted aerial correction. The city is intended to be a place you traverse with momentum and ingenuity, not a collection of floating training platforms.

Influences: the flow and territory of Jet Set Radio, free-roam and distinct encounters of Far Cry, and improvisation and replayable challenge culture of Skate 3. They inform mechanics and structure, not copied assets, maps, branding or proprietary source.

## Start here

**First playable slice:** exact user-owned [Websurf donor](https://github.com/techrote/websurf/tree/122bf49d5dab8577b4aa04b04a944472b9c63673) plus Tekkshot ground drive and launch calibration. The Tekkshot movement yard has independent SR40/SR50 axes, approach-powered jump, forgiving held bhop/buffer, actual editable collidable geometry and live diagnostics. Directional slide, bullet jump, glide, rockets, city, combat and standalone software renderer remain future stages.

- [Epic and acceptance roadmap](docs/TEKKSHOT-EPIC.md)
- [Scheduled implementation guide](docs/TEKKSHOT-AGENT-GUIDE.md)
- [Development journal](docs/TEKKSHOT-WIP.md)
- [Donor source and baseline](docs/TEKKSHOT-DONOR.md)

Run `npm start` with Node 22+ (or the donor Python server), then open **http://127.0.0.1:4173/tekkshot.html**. This is the distinct Tekkshot yard; `index.html` remains the donor reference. `000PLAY.bat` serves the same files, but its printed landing URL is still the donor. Avoid an occupied port (set PORT to another free port, then open that URL).

Click **Enter yard** for mouse capture, or **Keyboard-only entry** (arrow keys look). W/A/S/D move, Shift upgrades the sideways command to SR50, Space jumps (hold for bhop by default), R resets, Escape pauses. Try W then W+D then Shift; look at actual horizontal speed and launch bonus. Profile options reset the local run. Select Classic for the unchanged donor motion law on this yard; donor courses, ghosts and Workshop remain available via the reference link. WebGPU is requested by default, WebGL selectable; the first automated browser smoke qualified forced WebGL with SwiftShader requested, not native GPU or human feel.

Development: `npm test` runs existing host regression suites; `npm ci` installs the pinned Playwright development dependency for browser tests; `npm run build` builds the inherited reference distribution. The small project host check is automatic. Historical donor research workflows are preserved in docs/websurf-donor-workflows/; full donor qualification is manually runnable, not automatically replayed on every new change.

## Design contract

- Momentum is physics, not a scripted dash animation, with expressive control rather than frame-perfect execution.
- Movement abilities are unlimited by default; optional profiles may restrict fuel or assists.
- WebGPU primary, retained WebGL fallback, a genuinely CPU-rasterized low-resolution fallback planned. Simulation is authoritative across render backends.
- One memorable dense district before expanding: low/modest verticality, strong architecture, multiple traversable paths and authored landmarks.
- Three contrasting arcade-fiction weapons; mix stealth, aerial movement and combat combos without freezing the player in cover-shooter loops.
- Free roam and structured progression coexist. Keep challenges, retry and tools quick and transparent.

Project source derives from the owner's Websurf repository; retain all existing attribution, dependency licenses, donor provenance and historical evidence. This repository does not assert an inferred upstream license. No public binary release is authorized by the seed.
