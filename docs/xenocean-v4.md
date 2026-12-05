# Xenocean v4 — Critter Cove

Published at [xenocean-v4.html](../xenocean-v4.html) by owner request. This standalone Pages edition is based on [Xenocean source `fd3541bde5e97892ccec406a73026f058e731df7`](https://github.com/techrote/xenocean/tree/fd3541bde5e97892ccec406a73026f058e731df7/xenocean-src), from [draft PR #21](https://github.com/techrote/xenocean/pull/21). It does not merge or change the source repository.

## Reproduction

1. Check out the exact source commit above.
2. In `xenocean-src/core.html`, replace `<title>Xenoflora Lab</title>` with `<title>Xenocean v4 — Critter Cove</title>`.
3. In `xenocean-src/env/scenes.js`, replace only the boot fallback `load(q?.id || 'trappist1e-terminator', {seed: q?.seed, checkpoint: false})` with `load(q?.id || 'aquatic-critter-cove', {seed: q?.seed, checkpoint: false})`. Preserve explicit scene URLs, factory mode, lock handling, and the old planetary recipe.
4. Run `node xenocean-src/build.mjs --out xenocean-v4.html` and insert the provenance comment immediately after the doctype as in the published file. All 17 manifest modules are included. No other application logic is changed.

Published standalone blob: `637db0e67b6e88bb9ae60521998fa57464af6151`.

## Evidence

Source revision: both static matrix jobs and all three generated-browser playability jobs passed ([Worlds CI](https://github.com/techrote/xenocean/actions/runs/47455990703)). The [recovery workflow](https://github.com/techrote/xenocean/actions/runs/47455990705) passed. Full inherited browser campaign was still running at preparation; physical GPU and owner visual acceptance are separate. The Pages-only startup override has been syntax checked; source browser evidence exercises explicit Critter Cove loading, not the modified no-query boot path.

The prior `xenocean.html`, `xenocean-v2.html` and `xenocean-v3.html` are unchanged.
