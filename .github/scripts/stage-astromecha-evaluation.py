"""Stage a verified ASTROMECHA Web payload into an IO review checkout.

Does not commit, push, deploy, or execute untrusted content. A source revision
is immutable once staged. Select only after reviewed initial browser gates.
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import tempfile

def read(path):
    return json.loads(path.read_text(encoding="utf-8"))

def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2, sort_keys=True) + "\n", encoding="utf-8")

def require(condition, message):
    if not condition:
        raise RuntimeError(message)

def sha(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()

def source_matches(source, commit, tree):
    return source.get("commit") == commit and source.get("tree") == tree and source.get("dirty") is False

def verify_payload(site, commit, tree):
    manifest = read(site / "MANIFEST.json")
    require(source_matches(manifest["source"], commit, tree), "Manifest source identity mismatch")
    require(manifest.get("self_excluded") is True, "Unexpected manifest format")
    entries = manifest["files"]
    require(isinstance(entries, dict) and len(entries) > 0, "Empty manifest")
    paths = set()
    for name, entry in entries.items():
        rel = PurePosixPath(name)
        require(not rel.is_absolute() and ".." not in rel.parts and "\\" not in name and ":" not in name,
                "Unsafe payload path: " + name)
        path = site / rel
        require(not path.is_symlink() and path.is_file() and path.resolve().is_relative_to(site.resolve()),
                "Missing or unsafe file: " + name)
        require(path.stat().st_size == entry["bytes"] and sha(path) == entry["sha256"],
                "Payload digest mismatch: " + name)
        require(path.stat().st_size < 100 * 1024 * 1024, "Exceeds GitHub individual-file ceiling: " + name)
        paths.add(name)
    for path in site.rglob("*"):
        require(not path.is_symlink(), "Unexpected symlink")
    require({p.relative_to(site).as_posix() for p in site.rglob("*") if p.is_file()} == paths | {"MANIFEST.json"},
            "Unexpected payload file set")
    build = read(site / "build.json")
    provenance = read(site / "PROVENANCE.json")
    require(source_matches(build, commit, tree) and source_matches(provenance["source"], commit, tree),
            "Build/provenance source mismatch")
    require(build["engine"] == "4.7.2-stable" and build["rapier"] == "0.36.1" and
            build["main_scene"] == "res://scenes/astromecha/asteroid_run.tscn", "Unexpected runtime identity")
    require(provenance["status"] == "EXPORTED_NOT_QUALIFIED" and provenance["threads"] is False
            and provenance["extensions"] is True, "Unexpected export configuration")
    for name in ("index.html", "index.js", "index.wasm", "index.side.wasm", "index.pck", "godot_rapier.wasm"):
        require(name in paths, "Missing runtime payload: " + name)
    require(provenance["exported_rapier"] == "godot_rapier.wasm" and
            provenance["rapier_wasm"]["sha256"] == entries["godot_rapier.wasm"]["sha256"],
            "WASM binary custody mismatch")
    return manifest

def verify_browser(directory, name, commit, tree):
    report = read(directory / "browser-report.json")
    require(report.get("status") == "PASS" and source_matches(report["source"], commit, tree),
            "Browser report failed or mismatched: " + name)
    info = report["browsers"].get(name, {})
    require(all(info.get(gate) is True for gate in ("ordinary", "shared_smoke", "shared_stress")),
            "Incomplete initial browser gates: " + name)
    summaries = {}
    for kind in ("ordinary", "smoke", "stress"):
        raw = read(directory / name / (kind + ".json"))
        require(raw.get("status") == "PASS" and raw.get("checks") and
                all(row.get("pass") is True for row in raw["checks"]), "Failed case: " + name + "/" + kind)
        summaries[kind] = raw
    capture = read(directory / name / "capture.json")
    require(capture.get("source", {}).get("commit") == commit and capture.get("backend") == "RapierPhysicsServer3D"
            and capture.get("rapier_version") == "0.36.1" and capture.get("sample_count", 0) > 0,
            "Capture not source matched: " + name)
    require((directory / name / "capture.csv").stat().st_size > 100, "Missing capture CSV")
    return {"report": report, "results": summaries, "capture": capture}

def immutable_copy(source, destination, commit, tree):
    destination.parent.mkdir(parents=True, exist_ok=True)
    if destination.exists():
        original = verify_payload(destination, commit, tree)
        incoming = verify_payload(source, commit, tree)
        require(original == incoming, "Existing immutable build differs; select another source revision")
        return
    with tempfile.TemporaryDirectory(dir=destination.parent, prefix="astromecha-stage-") as temporary:
        staged = Path(temporary) / "build"
        shutil.copytree(source, staged)
        verify_payload(staged, commit, tree)
        staged.rename(destination)

def index_updates(io):
    home = io / "index.html"
    directory = io / "directory.html"
    a, b = home.read_text(encoding="utf-8"), directory.read_text(encoding="utf-8")
    if 'href="astromecha/evaluation/"' not in a:
        cards = list(re.finditer(r'<article class="card"[^>]*>[\s\S]*?</article>', a))
        require(cards, "Could not locate existing IO project cards")
        nums = [int(x) for x in re.findall(r'class="index">(\d+) //', a)]
        number = max(nums, default=0) + 1
        card = f'''
 
          <article class="card" style="--accent:#89b7ed" id="astromecha-evaluator">
            <div class="card-head"><span class="index">{number:02d} // GAME</span><span class="status">EXPERIMENTAL / HOLD</span></div>
            <div class="card-copy">
              <h3>ASTROMECHA</h3>
              <p>Experimental physical spaceflight and asteroid excavation evaluator. Same Godot / Rapier3D application as native delivery. Browser development candidate; not an accepted stable release.</p>
              <div class="actions"><a href="astromecha/evaluation/">PLAY EVALUATOR</a><a href="https://github.com/techrote/astromecha/pull/2">SOURCE</a></div>
            </div>
            <span class="card-scan" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          </article>'''
        end = cards[-1].end()
        a = a[:end] + card + a[end:]
    if 'href="astromecha/evaluation/"' not in b:
        anchor = re.search(r'<li><a href="websurf/">[\s\S]*?</li>', b)
        require(anchor, "Could not locate IO directory game entry")
        b = b[:anchor.end()] + '\n<li><a href="astromecha/evaluation/">ASTROMECHA</a> <span>Experimental browser evaluator · Draft / HOLD</span></li>' + b[anchor.end():]
    return (home, a), (directory, b)

def select(io, commit, tree, source_run):
    home_update, directory_update = index_updates(io)
    selected = io / "astromecha/evaluation"
    selected.mkdir(parents=True, exist_ok=True)
    target = "../builds/" + commit + "/"
    escaped = html.escape(target, quote=True)
    landing = ('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
               '<title>ASTROMECHA development evaluator</title><meta http-equiv="refresh" content="0;url=' + escaped + '">'
               '<body><h1>ASTROMECHA — experimental / HOLD</h1><p>Selected source: <code>' + commit + '</code></p>'
               '<p><a href="' + escaped + '">Open evaluator</a> · <a href="../../">Project index</a></p></body></html>\n')
    write(selected / "selection.json", {"source": commit, "tree": tree, "build": target, "source_run": source_run,
          "disposition": "EXPERIMENTAL_DRAFT_HOLD", "qualification": "INITIAL_BROWSER_GATES_PASS",
          "owner_hardware_acceptance": "NOT_RUN", "live_deployment": "VERIFY_SEPARATELY"})
    (selected / "index.html").write_text(landing, encoding="utf-8")
    for path, content in (home_update, directory_update):
        path.write_text(content, encoding="utf-8")

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--io", type=Path, required=True)
    p.add_argument("--site", type=Path, required=True)
    p.add_argument("--chromium", type=Path, required=True)
    p.add_argument("--firefox", type=Path, required=True)
    p.add_argument("--commit", required=True)
    p.add_argument("--tree", required=True)
    p.add_argument("--source-run", required=True, type=int)
    p.add_argument("--select", action="store_true")
    a = p.parse_args()
    io = a.io.resolve()
    require(all(re.fullmatch("[0-9a-f]{40}", x) for x in (a.commit, a.tree)), "Full source identities required")
    status = subprocess.check_output(["git", "-C", str(io), "status", "--porcelain=v1"], text=True)
    require(not status.strip(), "Use a clean IO checkout; preserve concurrent work")
    manifest = verify_payload(a.site.resolve(), a.commit, a.tree)
    reports = {name: verify_browser(directory.resolve(), name, a.commit, a.tree)
               for name, directory in (("chromium", a.chromium), ("firefox", a.firefox))}
    # Build the exact immutable payload before touching any selector or index.
    dest = io / "astromecha/builds" / a.commit
    immutable_copy(a.site.resolve(), dest, a.commit, a.tree)
    evidence = io / "astromecha/evidence" / a.commit
    evidence.mkdir(parents=True, exist_ok=True)
    for name, data in reports.items():
        write(evidence / (name + ".json"), data)
    write(evidence / "stage.json", {"source": manifest["source"], "run": a.source_run,
          "manifest_sha256": sha(dest / "MANIFEST.json"), "file_count": len(manifest["files"]),
          "selected": a.select, "disposition": "EXPERIMENTAL_DRAFT_HOLD"})
    if a.select:
        select(io, a.commit, a.tree, a.source_run)
    print(json.dumps({"source": a.commit, "tree": a.tree, "files": len(manifest["files"]),
                     "stage": str(dest), "selected_in_checkout": a.select}, indent=2))

if __name__ == "__main__":
    main()
