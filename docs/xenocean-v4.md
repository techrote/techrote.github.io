# Xenocean v4 — Critter Cove

Published at [xenocean-v4.html](../xenocean-v4.html) by owner request. This standalone Pages edition is based on [Xenocean source `f1c3b542775499356eef8b05ca7099a142b6c447`](https://github.com/techrote/xenocean/tree/f1c3b542775499356eef8b05ca7099a142b6c447/xenocean-src), from [draft PR #21](https://github.com/techrote/xenocean/pull/21). It does not merge or change the source repository.

## Reproduction

1. Check out the exact source commit above.
2. In `xenocean-src/core.html`, replace `<title>Xenoflora Lab</title>` with `<title>Xenocean v4 — Critter Cove</title>`.
3. In `xenocean-src/env/scenes.js`, replace only the boot fallback `load(q?.id || 'trappist1e-terminator', {seed: q?.seed, checkpoint: false})` with `load(q?.id || 'aquatic-critter-cove', {seed: q?.seed, checkpoint: false})`. Preserve explicit scene URLs, factory mode, lock handling, and the old planetary recipe.
4. Run `node xenocean-src/build.mjs --out xenocean-v4.html` and insert the provenance comment immediately after the doctype as in the published file. All 17 manifest modules are included. No other application logic is changed.

Published standalone blob: `772bf7776c01de46673725ca1512cb0b371228f4`.

## Behaviour and optical refinement

The Cove starts with 23 individuals representing all sixteen species. Local timed routines, mixed-family affinity, personal-space reactions, startle, curiosity and nutrient-attraction sensing share the existing actor and ecology systems. A Sprite edge highlights setting retains only 42% of the original pale outer-ink contrast by default. Cove water/terrain edge and foam parameters are reduced; the visual transfer at the water surface is eased without moving the physical boundary.

## Evidence

Exact source and Pages 17-module scripts parsed together. Extracted actual creature code passed the existing and extended behavioural regressions using a lightweight V8 test harness, including timed transitions, mixed-family shoaling, puffer startle, shark curiosity, octopus retreat, stable collision footprints and selective rim softening. Scene staging: 15/15 deterministic grid/seed cases, each with 23 valid deferred admissions and sixteen distinct species. These are local code/staging checks, not a live browser witness. [New Worlds CI](https://github.com/techrote/xenocean/actions/runs/47458486446) and [recovery CI](https://github.com/techrote/xenocean/actions/runs/47458486445) were running at publication. Owner visual acceptance remains separate.

The prior `xenocean.html`, `xenocean-v2.html` and `xenocean-v3.html` are unchanged.
