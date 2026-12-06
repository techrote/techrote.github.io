# White spaceflight: matched workflow comparison

The 12 briefs (W01–W12) use conventional 20th-century painted-white space hardware. There are two independently generated branches per brief: **two six-image sheets → panel crop → standalone ImageGen refinement**, and **standalone high-resolution original → standalone ImageGen refinement**. The individual render in the latter branch was not given the sheet crop. Neither branch was artificially enlarged after ImageGen.

| Stage | Native result |
| --- | --- |
| Crops from the two image sheets | 334–359 px wide, 689–836 px high |
| Dedicated refinements of those crops | 793–893 px wide, 1761–1984 px high; 5.59–6.84× the original crop area (median 6.20×) |
| Standalone first passes | 12/12 at 1024 × 1536 |
| Standalone detail passes | 12/12 at 1024 × 1536 again |

Sheet-derived results went taller because they preserved a narrower framing. Their total area and the ordinary standalone results were both approximately **1.57 MP**. Requesting maximum resolution again did not guarantee more pixels.

- **W02 Capsule Stack:** the sheet direction includes a recognizable capsule inside an open gantry. The standalone version replaces that scene with a visually clear pair of facing construction towers; its second pass adds surface detail but does not restore the capsule.
- **W06 Orbital Workshop:** the standalone starts with a more distinct whole shuttle silhouette. The sheet version starts in a narrow, cropped-under-the-keel composition and the faithful refinement preserves that framing.
- **W09 Sample Return Well:** the sheet framing better isolates the dark open shaft; the standalone makes the geological excavation and exposed machinery more prominent. Pick based on which is useful for actual level authoring.

Choose sheet-first for an inexpensive silhouette sweep and narrow formats, then refine only the candidates whose composition reads well. Choose a full standalone initial render for deliberate full-frame control or to clarify a key landmark. Inspect both approaches for important concepts; the example set is too small and uncontrolled to claim a universal success rate. Tags describe visual ideas only. The full [size and PNG hash ledger](data/white-space-native-dimensions.csv) records each stage.
