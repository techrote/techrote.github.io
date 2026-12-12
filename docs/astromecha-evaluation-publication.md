# ASTROMECHA experimental Web evaluation publication

This review-branch staging helper intentionally makes no live changes on its own.
It requires a complete source-matched Web artifact and passing actual Chromium
and Firefox evidence, including both ordinary input and shared physical probes.
It checks every manifested payload hash and refuses to overwrite an existing
immutable source directory with different bytes.

Stage into a clean IO review checkout, with artifacts extracted outside that
checkout:

    python .github/scripts/stage-astromecha-evaluation.py --io . --site /tmp/export/site --chromium /tmp/chromium-evidence --firefox /tmp/firefox-evidence --commit FULL_SHA --tree FULL_TREE --source-run RUN_ID --select

The selector and both project index entries are written only after payload
and report checks. Review the changes before committing and merging the IO
publication. No ASTROMECHA development or main branch merge is involved.

The public path is /astromecha/evaluation/ and the runtime is located in
/astromecha/builds/FULL_SHA/. Source directories remain immutable. To roll back,
review a prior build's evidence and update the selector and redirect together.
Do not update individual runtime files, change site-wide service workers, or
label an untested export as playable.

Qualification scope is initial browser development gates, not owner hardware
acceptance, exhaustive native/Web equivalence, or final product acceptance.
After Pages deployment, verify the actual public URL in a real browser,
check the displayed and loaded source identity and real backend, and retain
that distinct live evidence. GitHub repository commit or Pages deployment
alone is not proof of playable execution.
