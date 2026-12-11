# Xenocean v6 / Living Worlds

**Experimental / Draft / HOLD.** This is a separately identifiable preview of the original Xenocean living-world direction. The proposed production file is `xenocean-v6.html`; this branch does not authorise replacing live v1–v5 or merging either source or publication PR.

## Source and reproducibility

Canonical implementation: [techrote/xenocean, Draft PR #23](https://github.com/techrote/xenocean/pull/23).

Exact selected source commit, tree, canonical input digest, standalone SHA-256 and retained edition hashes are recorded in [xenocean-v6-provenance.json](xenocean-v6-provenance.json). The publication file is a **byte-for-byte copy** of the generated canonical standalone. All implementation changes belong in `techrote/xenocean/xenocean-src`; there are no publication-specific source patches.

Reproduce it in the canonical checkout with `node xenocean-src/build.mjs`, then verify with `node xenocean-src/build.mjs --check`. Copy only the resulting `xenocean-v6.html` here and update the provenance record. Normal builds need Node only. The file contains its scene assets and needs no backend or network access.

## Checkpoint 6 — intermediate preview only

The preview now carries the exact checkpoint 6 HTML from canonical commit `4117b5790dd4fd74564fc6c02a8664a3c1dde0e5`, independently checksum-verified from the [exhibition artifact](https://github.com/techrote/xenocean/actions/runs/48862165304/artifacts/16563264354). Source reproduction and exhibition packaging passed. Both browser jobs failed the authored Colonial Gardens grazing witness; subsequent witnesses did not run. Engineering donor 004-A and final integration are outstanding. Do not promote this preview or interpret it as a completed qualification. The hosted-style and file-origin preview checks must be repeated on the selected final bytes.

## Product

The candidate retains all fifteen v4 worlds and sixteen Critter Cove companions and adds eight original habitats and four native species. It starts in Kelp Cathedral. Bounded organism intelligence, actual liquid sensing/feedback, conservative sediment exchange, resource-sensitive behaviour, native dry colonies, five native submerged growth forms, and an optional clean exhibition mode share the existing simulation and collision authority.

The Warframe-inspired v5 edition remains a historical investigative comparison. Its content module is not included or required by v6. Useful engineering ideas have been implemented in reusable canonical modules.

Use **SCENES** for the 23-world catalogue and **LIVING** for inspection, actual independent controls and comparisons. **EXHIBIT** offers safe observation, auto-hiding controls, optional fullscreen and gradual lighting. **All controls** and **L → ENV** preserve the existing laboratory. The new scene previews are captured from the running application; the retained Critter Cove preview remains clearly labelled as a source-sprite illustration.

See the [owner testing guide](https://github.com/techrote/xenocean/blob/integration/living-environment-renaissance-002/docs/living-003/OWNER-GUIDE.md), [implementation report](https://github.com/techrote/xenocean/blob/integration/living-environment-renaissance-002/docs/living-002/REPORT.md), and [source provenance](https://github.com/techrote/xenocean/blob/integration/living-environment-renaissance-002/docs/living-002/PROVENANCE.md).

## Publication gates

`tests/xenocean-v6.test.mjs` verifies exact standalone/provenance hashes, unchanged historical files, offline and hosted boot, no external asset request, original startup, calm defaults, the complete gallery and independent controls. The existing gallery test retains the v5 native behaviour witnesses and checks the sixth Xenocean tile. It also corrects the pre-existing entry-count assertion to account for the already published WebSurf card.

An isolated PR preview is suitable for review. The production URL must not be described as deployed until it is actually deployed with owner authorisation. Headless/software browser qualification is not a claim of physical desktop GPU performance or final product admission.
