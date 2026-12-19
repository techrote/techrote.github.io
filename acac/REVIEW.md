# ACAC-005 · Canvas Studies publication and review

This is a static shell. The versioned, same-folder catalogue.json is initially empty deliberately. Serve the folder over HTTP, not file://. Never ingest raw provider logs, machine paths, credentials, unapproved assets, or private review packets.

## Catalogue
Schema version 1 accepts entries keyed by unique id. Fields: title, model, route, resolution (display string or two integers), width/height, shape, status, native_status (use verified_native for an actual pass), score (number 0–5 or null), scores (layout/geometry/originality/coherence, numbers 0–5 or null), pair_id (matched group), artwork/thumbnail (approved HTTP(S) or relative URL), prompt/notes (plain public text), evidence (label/url), frames (ordered label/url for actual recorded intermediate native states). Missing fields display as unavailable rather than fabricated. The scrubber ends at artwork, not at a fabricated interpolation. Pair consistency is a research claim; only assign pair_id when both used predeclared matched factors. The gallery allows manual comparisons that are not matched.

For an audit-grade blind panel, export random opaque row IDs and image names in a separate bundle containing only plates, dimensions and anonymous IDs. Keep the ID mapping sealed until scores are signed. Gallery Blind Review hides model, route, status, prompts, scores, and revealed checkpoint labels in the UI; it is not a secure blind packet because the public JSON and artwork URLs remain inspectable. Never store private model prompts or votes in the site.

## Rating axes, 0–5
- Layout: composition, framing, use of negative space, focal hierarchy. 0 no compositional evidence; 3 clear hierarchy but imbalanced; 5 deliberate framing at both thumbnail and native scale.
- Readable geometry: distinguishable forms, useful contours/negative space and tolerable artifacts. 0 unreadable; 3 main forms readable with localized tangles; 5 crisp intentional silhouette and strong internal separation.
- Originality: purposeful departures relative to the task family, not arbitrary errors or prompt defiance. 0 generic boilerplate; 3 one strong design choice; 5 clear and coherent distinctive visual concept.
- Coherence: whether motifs and levels of detail support each other. 0 incompatible parts; 3 mostly consistent; 5 a unified style with no significant unresolved artifacts.

Use integers, independent judges, and blind ordering. Record missing/unscorable separately; never assign a zero because native replay failed or media is absent. Reveal prompt for a separate prompt-following measure if useful; never overwrite the blind rating. Save per-judge ratings, paired outcome, judge count, disagreement and dimensions; preregister an aggregation such as the equally weighted mean of complete four-axis ballots and report the denominator. Native statuses, applied-vs-preview and scope leakage are independent of aesthetics.

## Hold-out
Freeze fixture/design IDs before selecting promising routes. Hold out complete subject/shape families when testing generalization, not arbitrary near-duplicate frames. Stratify the blind panel across resolution, shape family and paired treatments; sample via a fixed recorded seed/algorithm, keep groups intact, and include a small random second-grade set plus every consequential disagreement. Hidden repeated plates detect intra-judge drift but count once in study summaries. Show attempted, usable, native-passed and scored counts separately. Avoid claiming broad superiority from within-family duplicates or selected survivors.

