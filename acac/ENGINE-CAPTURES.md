# Verified Workbench previews

The public index is optional and keyed by stable gallery ID. An entry points to an immutable, receipt-verified framebuffer PNG plus the pinned renderer and recipe. No index entry means the gallery still has its source preview; it does not imply an engine pass.

A renderer runs separately from the static site. It places brushes singly and in offset overlaps, tiles in an exact 3×3 repeat, and stamps against fixed light and dark material backgrounds. Full scenes render at their original dimensions; occupancy-only reconstructions are explicitly labeled as such. Originals and review records are not replaced. A failure to load an engine image falls back to the source and updates the label and link.

The Git check validates files, receipts represented by the reviewed pins, and gallery IDs. It cannot manufacture a capture and does not run a model. The private intake takes only publisher-validated material inputs and queues exact, duplicate-aware Workbench renders. A static page never launches native code on a visitor's computer.
