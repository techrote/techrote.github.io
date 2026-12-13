"""Stage one reviewed standalone release. Run from the Pages checkout with
python .github/scripts/stage-glyphpoint-studio.py ../gpoint/GlyphPoint-RC.html
Use --check to compare the staged file against the specified build.
"""
import argparse
import hashlib
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
DESTINATION = ROOT / 'glyphpoint-studio' / 'index.html'

# All paths under techrote.github.io share one storage origin. Keep both the
# legacy preference fallback and the bounded recovery archive separate.
STORAGE_KEYS = {
    'palette.v2': 1, 'palette.v3': 1, 'uiMode.v1': 1, 'recovery.v1': 1,
    'colourways.v1': 1, 'prefabs.v1': 1, 'panels': 2,
}


def stage(source):
    if 'data-edition="studio"' not in source or 'glyphpoint-v4' not in source:
        raise ValueError('Expected the unified standalone GlyphPoint build')
    for key, count in STORAGE_KEYS.items():
        old = f"'glyphpoint.{key}'"
        if source.count(old) != count:
            raise ValueError(f'Review browser storage before deploying. Unexpected occurrences of {key}')
        source = source.replace(old, f"'glyphpoint-studio.{key}'")
    return source


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('source', type=Path)
    cli.add_argument('--check', action='store_true')
    args = cli.parse_args()
    original = args.source.read_text(encoding='utf-8')
    print('Source SHA-256', hashlib.sha256(original.encode()).hexdigest())
    hosted = stage(original)
    if args.check:
        if DESTINATION.read_text(encoding='utf-8') != hosted:
            raise SystemExit('Staged Studio differs from the supplied build')
    else:
        DESTINATION.parent.mkdir(exist_ok=True)
        DESTINATION.write_bytes(hosted.encode('utf-8'))
    print('Studio SHA-256', hashlib.sha256(hosted.encode()).hexdigest())
