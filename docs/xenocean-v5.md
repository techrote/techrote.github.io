# Xenocean v5 — Fishing Worlds

Owner-requested cumulative Pages preview: [xenocean-v5.html](../xenocean-v5.html). Preserves the exact published [v4 standalone](../xenocean-v4.html), from source [PR #21](https://github.com/techrote/xenocean/tree/f1c3b542775499356eef8b05ca7099a142b6c447/xenocean-src), and inlines the fishing-habitat module from [PR #22, 631d8a50fa8158fe2103c83e702028c5f8cdc2fb](https://github.com/techrote/xenocean/blob/631d8a50fa8158fe2103c83e702028c5f8cdc2fb/xenocean-src/env/scenes-warframe.js). These source PRs remain unmerged.

## Publication recipe

Starting with the published v4 file (blob 772bf7776c01de46673725ca1512cb0b371228f4): replace the provenance comment and HTML title, replace the no-query default scene with `wf-eidolon-lake` (explicit scene URL/factory behaviour unchanged), insert the exact PR #22 module wrapped in its strict IIFE before `scene-previews.js`, add source-sprite preview generation and a dedicated Warframe-inspired gallery group. The previews are stylised thumbnails, not runtime screenshots. No legacy or v4 file is changed. The new gallery contains fifteen existing worlds plus nine new ones, 44 new species, and the existing Critter Cove cast.

## Qualification

The exact assembled inline script parses in V8, has eighteen inline environment modules, and the tile and index counts are updated. Source PR #22 registration checks passed; full source browser CI and cumulative v5 live-browser/visual qualification are not established by these syntax checks. The v5 page is an experimental showcase, not an admitted source release. Unofficial Warframe-inspired artwork: no extracted game assets. Habitat reference: https://wiki.warframe.com/w/Fishing.
