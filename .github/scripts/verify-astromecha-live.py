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

def wait_versioned_manifest(build_url, expected, timeout=480):
    deadline=time.monotonic()+timeout
    last=None
    while time.monotonic()<deadline:
        try:
            raw,_=request(build_url+"MANIFEST.json",45)
            if raw==expected:
                return
            last="served manifest differs"
        except Exception as exc:
            last=repr(exc)
        time.sleep(8)
    raise RuntimeError("Versioned build not deployed with expected manifest: "+str(last))

def browser_probe(browser, url, commit, build_url, out, report, expected_defaults=None):
    context = browser.new_context(viewport={"width":1280,"height":720})
    page = context.new_page()
    errors, responses, failures, console = [], [], [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: responses.append({"url":r.url,"status":r.status}))
    page.on("requestfailed", lambda r: failures.append({"url":r.url,"failure":r.failure}))
    page.on("console", lambda m: console.append({"type":m.type,"text":m.text}))
    report.update(page_errors=errors,responses=responses,request_failures=failures,console=console)
    def ready(target=url):
        begin = time.monotonic()
        page.goto(target, wait_until="domcontentloaded", timeout=90000)
        page.locator("#play").click(timeout=120000)
        page.wait_for_function("window.astromechaState && window.astromechaState.backend === 'RapierPhysicsServer3D'", timeout=180000)
        require(page.url.rstrip("/") in (build_url.rstrip("/"), build_url+"index.html"), "Unexpected runtime location: "+page.url)
        require(page.evaluate("window.astromechaBuild.commit") == commit, "Displayed build identity differs")
        state = page.evaluate("window.astromechaState")
        require(state["engine"].startswith("4.7.2") and state["rapier"] == "0.36.1", "Runtime identity differs")
        require(state["scene"] == "res://scenes/astromecha/asteroid_run.tscn" and state["field"]["asteroids"] >= 14, "Ordinary scene did not initialize")
        if expected_defaults:
            require(state.get("propulsion_management", {}).get("preset") == expected_defaults["control_preset"],
                    "Live control preset differs from the explicit delivery contract")
            require(state.get("mode") == expected_defaults["flight_mode"],
                    "Live initial flight mode differs from the explicit delivery contract")
            require(len(state.get("arms", {}).get("arms", [])) == expected_defaults["ordinary_arm_count"],
                    "Live ordinary arm count differs from the explicit delivery contract")
            require(not state.get("propulsion_management", {}).get("engaged", True),
                    "Live main engine did not initialize in standby")
        require(page.evaluate("!crossOriginIsolated"), "Unexpected cross-origin isolation")
        return (time.monotonic()-begin)*1000, state
    def wait_state(expression, timeout=30000):
        page.wait_for_function(expression, timeout=timeout)
        return page.evaluate("window.astromechaState")
    try:
        report["cold_start_ms"],report["initial_state"] = ready()
        cumulative = report["initial_state"].get("propulsion_management", {}).get("preset") == "esdf"
        canvas = page.locator("#canvas")
        canvas.click()
        page.wait_for_function("document.pointerLockElement === document.getElementById('canvas')",timeout=20000)
        page.wait_for_function("window.astromechaState.armed && window.astromechaState.mouse_captured",timeout=20000)
        if cumulative:
            require(report["initial_state"]["mode"] == "acro", "Cumulative default is not Acro")
            require(len(report["initial_state"].get("arms", {}).get("arms", [])) == 1,
                    "Ordinary cumulative field lacks the physical arm")
            require(not report["initial_state"]["propulsion_management"]["engaged"], "Main engine engaged at launch")
            before = page.evaluate("astromechaState.propulsion_management.setpoint")
            page.keyboard.press("KeyD")
            reduced = wait_state(f"astromechaState.propulsion_management.setpoint < {before - .01}")
            page.keyboard.press("KeyE")
            raised = wait_state(f"astromechaState.propulsion_management.setpoint > {reduced['propulsion_management']['setpoint'] + .01}")
            page.keyboard.press("ShiftLeft")
            report["propulsion_state"] = wait_state(
                "astromechaState.speed > 1 && astromechaState.main_throttle > .1 && astromechaState.propulsion_management.engaged", 60000)
            page.keyboard.press("ShiftLeft")
            report["coast_state"] = wait_state(
                "!astromechaState.propulsion_management.engaged && astromechaState.propulsion_management.actual_output < .005", 30000)
            require(report["coast_state"]["speed"] > .5, "Disengagement erased physical flight momentum")
            page.keyboard.press("KeyT")
            report["cumulative_camera_lock"] = wait_state("astromechaState.camera.lock_requested")["camera"]
            page.keyboard.press("KeyT")
            wait_state("!astromechaState.camera.lock_requested")
            report["cumulative_throttle_adjustment"] = {"before": before,
                "reduced": reduced["propulsion_management"], "raised": raised["propulsion_management"]}
            report["cumulative_live_controls_pass"] = True
        else:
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
        if cumulative:
            menu = wait_state("Object.keys(astromechaState.menu_controls || {}).length > 0")
            required = {"control_preset", "camera_follow", "render_profile", "render_scale",
                        "arm_lab_field", "arm_lab_field_comparison", "arm_lab_transit"}
            require(required <= set(menu["menu_controls"]), "Missing cumulative ordinary console settings")
            profiles = {o["value"] for o in menu["menu_controls"]["render_profile"]["options"]}
            require({"standard", "fast", "laboratory", "laboratory-batched"} <= profiles,
                    "Missing cumulative rendering profiles")
            report["cumulative_menu"] = menu["menu_controls"]
        # The historical evaluator is retained as a regression reference.
        # For integrated 003, require the new ordinary menu and controls.
        if commit == "2b698b85bc4d63eb1a9f31c830ed7fe1a656a4b5":
            def wait(expression, timeout=30000):
                page.wait_for_function(expression, timeout=timeout)
                return page.evaluate("window.astromechaState")
            menu = wait("Object.keys(astromechaState.menu_controls || {}).length > 0")
            required = {"alignment_activation", "camera_follow", "camera_omega", "camera_damping",
                        "camera_max_displacement", "render_profile", "render_scale"}
            require(required <= set(menu["menu_controls"]), "Missing integrated ordinary console settings")
            profiles = {o["value"] for o in menu["menu_controls"]["render_profile"]["options"]}
            require({"standard","fast","laboratory","laboratory-batched"} <= profiles,
                    "Missing playable rendering profiles")
            report["integrated_menu"] = menu["menu_controls"]
            page.keyboard.press("KeyM")
            wait("!astromechaState.menu && !astromechaState.paused")
            canvas.click()
            wait("document.pointerLockElement === document.getElementById('canvas')")
            wait("astromechaState.armed && astromechaState.mouse_captured")
            page.keyboard.press("KeyR")
            locked = wait("astromechaState.camera.lock_requested")
            generation = locked["spawn_generation"]
            for key, profile, scale in (("KeyK","fast",.75),("KeyK","laboratory",.5),
                                        ("KeyL","laboratory",.375),("KeyK","standard",1.0)):
                page.keyboard.press(key)
                state = wait(f"astromechaState.render_lab.profile === '{profile}' && Math.abs(astromechaState.render_lab.scale_readback - {scale}) < .000001")
                require(state["spawn_generation"] == generation and state["camera"]["lock_requested"],
                        "Render switch reset generation or camera lock")
                report.setdefault("render_switches",[]).append(state["render_lab"])
            # Exercise F+R together before returning to independent view.
            page.keyboard.down("KeyF")
            try:
                combined = wait("astromechaState.alignment.active && astromechaState.camera.lock_requested")
                report["alignment_active_with_lock"] = combined["alignment"]
            finally:
                page.keyboard.up("KeyF")
            wait("!astromechaState.alignment.active")
            page.keyboard.press("KeyR")
            wait("!astromechaState.camera.lock_requested")
            before = page.evaluate("astromechaState.shots")
            page.mouse.down()
            try:
                wait(f"astromechaState.shots > {before}")
            finally:
                page.mouse.up()
            report["integrated_controls_pass"] = True
        report["warm_start_ms"],report["reload_state"] = ready()
        report["direct_versioned_start_ms"],report["direct_versioned_state"] = ready(build_url)
        if cumulative:
            for name in ("reload_state", "direct_versioned_state"):
                state = report[name]
                require(state.get("propulsion_management", {}).get("preset") == "esdf"
                        and state.get("mode") == "acro"
                        and not state["propulsion_management"]["engaged"]
                        and len(state.get("arms", {}).get("arms", [])) == 1,
                        "Cumulative reload/direct route lost its ESDF Acro physical-arm defaults")
        if commit == "2b698b85bc4d63eb1a9f31c830ed7fe1a656a4b5":
            # The direct immutable URL must also support accelerated ordinary
            # gameplay, not merely instantiate the same WASM.
            canvas.click()
            wait("document.pointerLockElement === document.getElementById('canvas')")
            wait("astromechaState.armed && astromechaState.mouse_captured")
            page.keyboard.press("KeyK")
            wait("astromechaState.render_lab.profile === 'fast'")
            page.keyboard.press("KeyK")
            initial = wait("astromechaState.render_lab.profile === 'laboratory' && Math.abs(astromechaState.render_lab.scale_readback - .5) < .000001")
            page.keyboard.press("Digit1")
            wait("astromechaState.mode === 'manual'")
            page.keyboard.down("KeyW")
            try:
                accelerated = wait("astromechaState.speed > 1 && astromechaState.main_throttle > .99",60000)
            finally:
                page.keyboard.up("KeyW")
            page.keyboard.down("KeyB")
            try:
                wait("astromechaState.speed < .16 && astromechaState.brake",120000)
            finally:
                page.keyboard.up("KeyB")
            page.keyboard.press("Digit2")
            wait("astromechaState.mode === 'assisted'")
            # Same curated first-flight excavation route as the qualified
            # ordinary browser probe; C neutralizes initial pointer bias.
            page.keyboard.press("KeyC")
            before = page.evaluate("astromechaState")
            page.mouse.down(button="left")
            try:
                excavated = wait(f"astromechaState.shots > {before['shots']} && astromechaState.field.detached_cells > {before['field']['detached_cells']}",60000)
            finally:
                page.mouse.up(button="left")
            require(excavated["spawn_generation"] == initial["spawn_generation"],
                    "Accelerated gameplay replaced ordinary craft")
            report["accelerated_play"] = {"propulsion": accelerated, "excavation": excavated}
            # Bounded ordinary orbit stroke; no game-state writes. Full
            # spherical and spring predicates are independently native-qualified.
            box=canvas.bounding_box()
            x,y=box["x"]+box["width"]/2,box["y"]+box["height"]/2
            page.mouse.move(x,y)
            page.mouse.move(x+12,y-6)
            page.mouse.move(x,y)
            page.keyboard.press("KeyC")
            before_view = wait("!astromechaState.camera.lock_requested")["camera_forward"]
            page.mouse.down(button="right")
            try:
                wait("astromechaState.camera.orbit_input_active")
                page.mouse.move(x+80,y+20,steps=3)
                after_view = wait("astromechaState.camera_forward.some((v,i)=>Math.abs(v-"+json.dumps(before_view)+"[i])>0.01)",30000)
            finally:
                page.mouse.up(button="right")
            wait("!astromechaState.camera.orbit_input_active")
            report["accelerated_orbit"] = {"before":before_view,"after":after_view["camera_forward"]}
            page.screenshot(path=str(out/"accelerated-ordinary-gameplay.png"))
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
    parser.add_argument("--candidate-source", help="Verify an unselected immutable build without changing the public selector")
    args=parser.parse_args()
    require(re.fullmatch(r"https://techrote\.github\.io/(?:pr-preview/pr-[0-9]+/)?astromecha/evaluation/",args.url),"Unexpected Pages URL")
    out=args.output
    out.mkdir(parents=True,exist_ok=True)
    selection=read(args.io/"astromecha/evaluation/selection.json")
    commit=args.candidate_source or selection["source"]
    require(re.fullmatch(r"[0-9a-f]{40}",commit),"Invalid source")
    build_url=urljoin(args.url, "../builds/"+commit+"/")
    local=args.io/"astromecha/builds"/commit
    manifest=read(local/"MANIFEST.json")
    expected_tree=manifest["source"]["tree"] if args.candidate_source else selection["tree"]
    delivery_contract=selection
    if args.candidate_source:
        pending=read(args.io/".github/astromecha-pending-version.json")
        delivery_contract=pending
        require(pending["source"]==commit and pending["tree"]==expected_tree,
                "Unselected candidate does not match scoped pending request")
        require(hashlib.sha256((local/"MANIFEST.json").read_bytes()).hexdigest()==pending["manifest_sha256"],
                "Unselected candidate manifest hash differs")
        require(selection["source"]==pending["previous_selection"],"Prior public selection was not retained")
    report={"status":"FAIL","url":args.url,"build_url":build_url,"source":commit,
            "tree":expected_tree,"browser":args.browser,"renderer":"hosted software rendering","runtime_hashes":{},
            "probe_kind":"UNSELECTED_VERSIONED_LIVE" if args.candidate_source else "SELECTED_LIVE",
            "expected_public_selection":selection["source"]}
    try:
        live=wait_selection(args.url,selection["source"])
        require(live==selection,"Live selector differs from checked-out selector")
        wait_versioned_manifest(build_url,(local/"MANIFEST.json").read_bytes())
        require(manifest["source"]["commit"]==commit and manifest["source"]["tree"]==expected_tree,"Manifest identity mismatch")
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
                browser_probe(browser,build_url if args.candidate_source else args.url,commit,build_url,out,report,
                              delivery_contract.get("expected_defaults"))
            finally:
                browser.close()
    except Exception as exc:
        report.update(error=repr(exc),traceback=traceback.format_exc())
    finally:
        (out/"live-report.json").write_text(json.dumps(report,indent=2,sort_keys=True)+"\n",encoding="utf-8")
    return 0 if report["status"]=="PASS" else 1

if __name__=="__main__":
    raise SystemExit(main())
