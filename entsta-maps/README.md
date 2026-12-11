# Entropy Station orbital atlas on GitHub Pages

This folder serves https://techrote.github.io/entsta-maps/ in the user’s
GitHub Pages repository. The source of artwork and test evidence remains
https://github.com/techrote/entsta-maps. The renderer and gameplay repository
are unchanged. No ChatGPT-hosted site, build server, third-party scripts,
asset mirrors or credentials are needed.

The initial catalogue pins originals and proof images by the artwork
commit. It includes the four initial plates and timestamped concepts and
layer experiments. The browser also checks the public source tree and
lists later completed run folders, with a pinned README/source link; those
automatically discovered entries have only basic discovery metadata until
the next catalogue export. Network outages or rate limiting leave the
bundled pinned catalogue usable. Search matches all entered words; collection
and tag narrow the results. Original PNGs are not recompressed.

Backrooms starts with The Quiet Seam, a registered four-state comparison.
It uses actual alpha on the door, not a painted backdrop. This is a
fixed-view experiment, not an animation or traversal test.

Refresh rich metadata manually with 
\`python3 build_catalogue.py\`, or point it at a checked-out art repo with
\`python3 build_catalogue.py --repo /path/to/entsta-maps\`. Commit the generated
catalogue.json here. Test locally using \`python3 -m http.server\`.
