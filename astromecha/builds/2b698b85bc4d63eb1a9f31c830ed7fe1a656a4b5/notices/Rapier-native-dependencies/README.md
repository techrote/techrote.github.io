# Evaluator native dependency sources and notices

This directory accompanies the unmodified Godot Rapier native binaries. Its
inventory conservatively includes every registry package in the pinned wrapper
Cargo.lock, including build-only and target-specific dependencies. It is not a
reproduced native binary linkage map.

The upstream wrapper MIT licence is in upstream/LICENSE. Original dependency
notices are in original-notices. Complete original .crate source archives are in
source-archives. Standard licence texts are additionally supplied in
standard-license-texts from the independently pinned SPDX data release. They do
not replace the original authors' notices or change any package licence.

For MPL-2.0 covered files, the corresponding source is available locally in the
identified crate archive. The inventory provides its original download URL and
authenticated checksum as well. Open the .crate as a gzip-compressed tar archive.
No covered dependency source was modified for this evaluator. Some upstream crate
metadata reports a dirty source Git worktree; the crate archive checksum, not a
claim of pristine Git reproduction, identifies the redistributed source.

Godot's executable and its separate bundled dependencies have their own notice
bundle supplied by the evaluator packager. Keep this complete directory beside
the evaluator. license-audit.json records every included byte hash and any
unresolved obligation. A PASS here certifies source/notice acquisition coverage,
not legal certification, owner acceptance or independent binary reproducibility.
