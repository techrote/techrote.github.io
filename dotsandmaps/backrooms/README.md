# Backrooms

[Open the live layer explorer](https://techrote.github.io/dotsandmaps/backrooms/). There are 12 approved references with registered source images and four art plates each.

- A **separate checkbox** toggles each plate; **Solo** isolates it without changing the other selections.
- Each slot can borrow the **same role from another scene**. Fit keeps donor aspect ratio; 1:1 keeps its pixel scale, centered and cropped where needed.
- Reset restores the active scene's original stack. Move the offset slider to inspect edges and select **Clean candidate** if a registered background retains baked-in edges.
- A slot's **PNG** button downloads the original-size donor plate as transparent PNG. Composite export uses the base canvas and the current controls, with transparent pixels wherever no selected layer covered the canvas.

For local PNG export, serve the gallery using a local HTTP server; restrictive browsers may taint canvases opened directly from disk.

The repository uses lossless WebP whose decoded values have been verified byte-for-byte against the working RGBA plates. `plates.json` records exact source PNG hashes, coverage, and recomposition error. The gallery is a pixel-layer editor and reviewer, not the CyberSand Workbench. Play visual is not collision; the pinned Workbench puts all three decorative native material planes behind Play. A synthetic clean background and an optical alpha estimate are not evidence of hidden original pixels.
