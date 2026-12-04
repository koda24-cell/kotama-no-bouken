"""Local (Claude sandbox) same-pose screenshots: current view vs daylight V8 flag.

Local-first counterpart of verify-daylight.mjs (docs/agent-guides/local-first-execution.md):
uses the installed Python Playwright + Chrome and a local three.js r180 checkout instead of
waiting for Actions. Loopback HTTP only; saves are blocked; nothing is installed.

  python3 tools/f1-v8/local_shots.py --three /tmp/three-r180 --out /tmp/f1shots --floors 1,2 --modes daylight
"""
import argparse
import functools
import http.server
import json
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

INIT = """(q)=>{const old=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(this===localStorage&&(k==='fantasyRpgSave'||/^kotamaSaveSlot\\d+$/.test(String(k))))return;return old.call(this,k,v);};
localStorage.setItem('kotama.field3d.quality',q);localStorage.setItem('kotama.field3d.maxFps','20');
localStorage.setItem('kotamaAudioSettings',JSON.stringify({bgmEnabled:false,seEnabled:false,bgmVolume:0,seVolume:0}));}"""
PREP = """()=>{window.persistAutoSave=()=>true;try{tutorialFinish();tutorialClose();}catch{}
tutorialState.phase='complete';tutorialState.completed=true;tutorialState.started=false;
document.querySelectorAll('#tutorial-overlay').forEach(el=>el.hidden=true);document.body.classList.remove('tutorial-home-focus','tutorial-active');
state.firstStageStarted=true;state.maxUnlockedStage=5;fieldState.flags.prologue=true;fieldState.flags['labyrinth-tutorial']=true;
for(let f=0;f<3;f++)fieldState.flags['floor:1-'+f]=true;if(typeof eventRead!=='undefined')for(const e of stageEvents||[])eventRead[e.id]=true;
fieldState.nextEncounter=1000000;fieldState.steps=0;}"""
DIALOG = """()=>{if(fieldDialogTyping){fieldDialogTyping();return true;}if(fieldDialogAdvance){const n=fieldDialogAdvance;fieldDialogAdvance=null;n();return true;}
if(fieldChoiceState){fieldChoiceState.done(fieldChoiceState.count-1);return true;}for(const el of document.querySelectorAll('#story-event'))if(!el.hidden)el.querySelector('button')?.click();return false;}"""
BUILT = """([f,day])=>{const api=window.KotamaField3D,d=api.gameReviewState();return api.active()&&d.builtKey==='1-'+f&&!d.buildingKey&&(day?!!(d.daylightV8Info||d.daylightV8Error):!d.daylightV8Info);}"""
POSES = """({openings,windows})=>{const geo=KotamaField3D.natureGeometryReview(),walk=new Set(geo.walkTiles.map(t=>t.join(',')));
const w=(x,z)=>walk.has(x+','+z),dirs=[['up',0,-1],['right',1,0],['down',0,1],['left',-1,0]];
const along=geo.walkTiles.map(([x,z])=>({x,z,dir:w(x,z-1)&&w(x,z+1)?'up':w(x-1,z)&&w(x+1,z)?'right':null})).filter(p=>p.dir);
const r={corridor:along[Math.floor(along.length*.45)]};
outer:for(const[ox,oz]of openings)for(const[dir,dx,dz]of dirs)if(w(ox-dx,oz-dz)&&w(ox-2*dx,oz-2*dz)){r.toward_sky={x:ox-2*dx,z:oz-2*dz,dir};r.under_sky={x:ox-dx,z:oz-dz,dir};break outer;}
const names={'0,-1':'up','1,0':'right','0,1':'down','-1,0':'left'};
const open=new Set((window.__openTiles||[]).map(t=>t.join(',')));const oc=along.filter(p=>open.has(p.x+','+p.z)&&open.has(p.dir==='up'?p.x+','+(p.z-1):(p.x+1)+','+p.z)&&open.has(p.dir==='up'?p.x+','+(p.z-2):(p.x+2)+','+p.z));if(oc.length)r.open_corridor=oc[Math.floor(oc.length*.5)];
if(windows[0])r.forest_window={x:windows[0].tile[0],z:windows[0].tile[1],dir:names[windows[0].dir.join(',')]};
return r;}"""
STAND = """({x,z,dir})=>{const p=fieldTileCenter(x,z);fieldState.x=p.x;fieldState.y=p.y;fieldState.dir=dir;fieldState.positioned=true;fieldState.view=null;fieldState.stepUntil=0;fieldState.triggerTile=x+','+z;fieldUpdateVision(true);fieldUpdateNear();KotamaField3D.build();}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--three", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--floors", default="1,2,3")
    ap.add_argument("--modes", default="daylight,current")
    ap.add_argument("--poses", default="")
    ap.add_argument("--quality", default="high")
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--chrome", default="/usr/bin/google-chrome")
    ap.add_argument("--pre", default="", help="debug JS evaluated before each screenshot")
    a = ap.parse_args()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    three = Path(a.three).resolve()
    server = http.server.ThreadingHTTPServer(("127.0.0.1", a.port), functools.partial(Quiet, directory="."))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    report = {"floors": [], "errors": [], "timing": {}}
    t0 = time.time()

    def three_route(route):
        rel = route.request.url.split("three@0.180.0/", 1)[1].split("?")[0]
        f = (three / rel).resolve()
        if not str(f).startswith(str(three)) or not f.is_file():
            return route.abort()
        route.fulfill(path=str(f), content_type="text/javascript")

    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=a.chrome, headless=True, args=["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = b.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
        ctx.route("https://cdn.jsdelivr.net/npm/three@0.180.0/**", three_route)
        ctx.route(lambda u: u.startswith("http") and not u.startswith(f"http://127.0.0.1:{a.port}") and "cdn.jsdelivr.net/npm/three@0.180.0" not in u, lambda r: r.abort())
        ctx.add_init_script(f"({INIT})({json.dumps(a.quality)})")
        page = ctx.new_page()
        page.on("pageerror", lambda e: report["errors"].append(str(e)))
        page.on("console", lambda m: report["errors"].append(m.text) if m.type == "error" and ("WebGLProgram" in m.text or "shader" in m.text.lower()) else None)
        page.goto(f"http://127.0.0.1:{a.port}/index.html?skipOpening", wait_until="domcontentloaded")
        page.wait_for_function("()=>typeof fieldEnterArea==='function'&&window.KotamaField3D?.gameReviewState", timeout=180000)
        page.evaluate(PREP)
        report["timing"]["boot_s"] = round(time.time() - t0, 1)
        for floor in [int(x) - 1 for x in a.floors.split(",")]:
            tf = time.time()
            page.evaluate("async f=>{await fieldEnterArea(1,{floor:f,adminSkip:true,fromHome:f===0});}", floor)
            for _ in range(90):
                if not page.evaluate(DIALOG):
                    break
                page.wait_for_timeout(80)
            page.wait_for_function(BUILT, arg=[floor, False], timeout=240000)
            modes = a.modes.split(",")
            entry = {"floor": floor + 1}

            def set_mode(day):
                page.evaluate("on=>{window.KotamaF1Daylight=on;}", day)
                page.wait_for_function("()=>window.KotamaField3D.rebuild()", timeout=120000, polling=500)
                page.wait_for_function(BUILT, arg=[floor, day], timeout=240000)

            set_mode(True)
            d = page.evaluate("()=>KotamaField3D.gameReviewState()")
            entry["daylightError"] = d.get("daylightV8Error")
            info = d.get("daylightV8Info") or {}
            entry["counts"] = info.get("counts")
            page.evaluate("t=>{window.__openTiles=t;}", info.get("openTiles", []))
            poses = page.evaluate(POSES, {"openings": info.get("openings") or [], "windows": info.get("windows", [])})
            if a.poses:
                poses = {k: v for k, v in poses.items() if k in a.poses.split(",")}
            entry["poses"] = poses
            for mode in modes:
                if mode == "current":
                    set_mode(False)
                for name, pose in poses.items():
                    if not pose:
                        continue
                    page.evaluate(STAND, pose)
                    page.wait_for_function("({x,z})=>{const p=KotamaField3D.gameReviewState().camera?.position;return p&&Math.hypot(p[0]-x*4,p[2]-z*4)<2;}", arg=pose, timeout=120000)
                    page.wait_for_timeout(1200)
                    if a.pre:
                        print("PRE", page.evaluate(a.pre), flush=True)
                        page.wait_for_timeout(600)
                    page.screenshot(path=str(out / f"{floor + 1}f-{name}-{mode}.png"))
            entry["seconds"] = round(time.time() - tf, 1)
            report["floors"].append(entry)
            print("FLOOR", floor + 1, json.dumps(entry, ensure_ascii=False), flush=True)
        report["saveKeys"] = page.evaluate("()=>Object.keys(localStorage).filter(k=>k==='fantasyRpgSave'||/^kotamaSaveSlot\\d+$/.test(k))")
        b.close()
    server.shutdown()
    report["timing"]["total_s"] = round(time.time() - t0, 1)
    (out / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1))
    print("ERRORS", report["errors"][:5], "TIME", report["timing"])


if __name__ == "__main__":
    main()
