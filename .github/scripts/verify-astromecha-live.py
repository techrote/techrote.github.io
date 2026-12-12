"""Verify actual deployed ASTROMECHA runtime at a source-selected Pages URL."""
from __future__ import annotations
import argparse
import hashlib
import json
from pathlib import Path
import re
import time
import traceback
from urllib.parse import urljoin, urlparse
from urllib.request import Request, urlopen
from playwright.sync_api import sync_playwright

def require(ok, message):
    if not ok:
        raise AssertionError(message)

def request(url, timeout=45):
    with urlopen(Request(url, headers={"User-Agent":"ASTROMECHA-Live-Verification/1", "Cache-Control":"no-cache"}), timeout=timeout) as response:
        return response.read(), dict(response.headers)

def read(path):
    return json.loads(path.read_text(encoding="utf-8"))

def wait_selection(base, commit, timeout=480):
    deadline = time.monotonic() + timeout
    last = None
    while time.monotonic() < deadline:
        try:
            raw, _ = request(urljoin(base, "selection.json") + "?verify=" + commit)
            selection = json.loads(raw)
            if selection.get("source") == commit:
                return selection
            last = selection.get("source")
        except Exception as exc:
            last = repr(exc)
        time.sleep(8)
    raise RuntimeError("Expected source not deployed at selection URL; last observation: " + str(last))

def browser_probe(browser, url, commit, build_url, out, report):
    context = browser.new_context(viewport={"width":1280,"height":720})
    page = context.new_page()
    errors, responses, failures, console = [], [], [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: responses.append({"url":r.url,"status":r.status}))
    page.on("requestfailed", lambda r: failures.append({"url":r.url,"failure":r.failure}))
    page.on("console", lambda m: console.append({"type":m.type,"text":m.text}))
    report.update(page_errors=errors,responses=responses,request_failures=failures,console=console)
    def ready():
        begin = time.monotonic()
        page.goto(url, wait_until="domcontentloaded", timeout=90000)
        page.locator("#play").click(timeout=120000)
        page.wait_for_function("window.astromechaState && window.astromechaState.backend === 'RapierPhysicsServer3D'", timeout=180000)
        require(page.url.rstrip("/") in (build_url.rstrip("/"), build_url+"index.html"), "Unexpected runtime location: "+page.url)
        require(page.evaluate("window.astromechaBuild.commit") == commit, "Displayed build identity differs")
        state = page.evaluate("window.astromechaState")
        require(state["engine"].startswith("4.7.2") and state["rapier"] == "0.36.1", "Runtime identity differs")
        require(state["scene"] == "res://scenes/astromecha/asteroid_run.tscn" and state["field"]["asteroids"] >= 14, "Ordinary scene did not initialize")
        require(page.evaluate("!crossOriginIsolated"), "Unexpected cross-origin isolation")
        return (time.monotonic()-begin)*1000, state
    try:
        report["cold_start_ms"],report["initial_state"] = ready()
        canvas = page.locator("#canvas")
        canvas.click()
        page.wait_for_function("document.pointerLockElement === document.getElementById('canvas')",timeout=20000)
        page.wait_for_function("window.astromechaState.armed && window.astromechaState.mouse_captured",timeout=20000)
        page.keyboard.press("Digit1")
        page.keyboard.down("KeyW")
        try:
            page.wait_for_function("window.astromechaState.speed > 1 && window.astromechaState.main_throttle > .99",timeout=60000)
            report["propulsion_state"] = page.evaluate("window.astromechaState")
        finally:
            page.keyboard.up("KeyW")
        page.keyboard.press("KeyM")
        page.wait_for_function("window.astromechaState.paused && window.astromechaState.menu", timeout=30000)
        page.screenshot(path=str(out/"public-runtime.png"))
        report["warm_start_ms"],report["reload_state"] = ready()
        require(not errors, "Uncaught browser errors: "+repr(errors))
        require(not [r for r in responses if r["status"] >= 400], "HTTP errors: "+repr([r for r in responses if r["status"]>=400]))
        report["status"]="PASS"
    finally:
        context.close()

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--io",type=Path,required=True)
    parser.add_argument("--url",required=True)
    parser.add_argument("--browser",choices=["chromium","firefox"],required=True)
    parser.add_argument("--output",type=Path,required=True)
    args=parser.parse_args()
    require(re.fullmatch(r"https://techrote\.github\.io/(?:pr-preview/pr-[0-9]+/)?astromecha/evaluation/",args.url),"Unexpected Pages URL")
    out=args.output
    out.mkdir(parents=True,exist_ok=True)
    selection=read(args.io/"astromecha/evaluation/selection.json")
    commit=selection["source"]
    require(re.fullmatch("[0-9a-f]{40}",commit),"Invalid selected source")
    build_url=urljoin(args.url, "../builds/"+commit+"/")
    local=args.io/"astromecha/builds"/commit
    manifest=read(local/"MANIFEST.json")
    report={"status":"FAIL","url":args.url,"build_url":build_url,"source":commit,
            "tree":selection["tree"],"browser":args.browser,"renderer":"hosted software rendering","runtime_hashes":{}}
    try:
        live=wait_selection(args.url,commit)
        require(live==selection,"Live selector differs from checked-out selector")
        raw,_=request(build_url+"MANIFEST.json")
        require(raw==(local/"MANIFEST.json").read_bytes(),"Live manifest differs")
        require(manifest["source"]["commit"]==commit and manifest["source"]["tree"]==selection["tree"],"Manifest identity mismatch")
        # All executable runtime files and build metadata must retain exact bytes
        # on the public host. License and evidence files are checked in Git.
        for name in sorted(manifest["files"]):
            if "/" in name or not (name.endswith((".wasm",".js",".pck",".html",".json",".png",".svg",".ico"))):
                continue
            body,headers=request(build_url+name,120)
            entry=manifest["files"][name]
            digest=hashlib.sha256(body).hexdigest()
            require(len(body)==entry["bytes"] and digest==entry["sha256"],"Live runtime custody failure: "+name)
            report["runtime_hashes"][name]={"bytes":len(body),"sha256":digest,"content_type":headers.get("Content-Type",headers.get("content-type"))}
        for name in ("index.html","index.wasm","index.side.wasm","godot_rapier.wasm","index.pck","build.json"):
            require(name in report["runtime_hashes"],"Missing live runtime: "+name)
        with sync_playwright() as p:
            browser=(p.chromium.launch(headless=False,args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage"])
                     if args.browser=="chromium" else p.firefox.launch(headless=False,firefox_user_prefs={"webgl.force-enabled":True}))
            report["version"]=browser.version
            try:
                browser_probe(browser,args.url,commit,build_url,out,report)
            finally:
                browser.close()
    except Exception as exc:
        report.update(error=repr(exc),traceback=traceback.format_exc())
    finally:
        (out/"live-report.json").write_text(json.dumps(report,indent=2,sort_keys=True)+"\n",encoding="utf-8")
    return 0 if report["status"]=="PASS" else 1

if __name__=="__main__":
    raise SystemExit(main())
