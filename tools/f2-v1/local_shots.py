"""Local (Claude sandbox) same-pose screenshots for layer 2 (frozen spring): current vs frost V1 flag.

Local-first counterpart of verify-daylight.mjs (docs/agent-guides/local-first-execution.md):
uses the installed Python Playwright + Chrome and a local three.js r180 checkout instead of
waiting for Actions. Loopback HTTP only; saves are blocked; nothing is installed.

  python3 tools/f2-v1/local_shots.py --three /tmp/three-r180 --out /tmp/f2shots --floors 1 --modes current,frost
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
for(let f=0;f<3;f++)fieldState.flags['floor:1-'+f]=true,fieldState.flags['floor:2-'+f]=true;if(typeof eventRead!=='undefined')for(const e of stageEvents||[])eventRead[e.id]=true;
fieldState.nextEncounter=1000000;fieldState.steps=0;}"""
DIALOG = """()=>{if(fieldDialogTyping){fieldDialogTyping();return true;}if(fieldDialogAdvance){const n=fieldDialogAdvance;fieldDialogAdvance=null;n();return true;}
if(fieldChoiceState){fieldChoiceState.done(fieldChoiceState.count-1);return true;}for(const el of document.querySelectorAll('#story-event'))if(!el.hidden)el.querySelector('button')?.click();return false;}"""
BUILT = """([f,day])=>{const api=window.KotamaField3D,d=api.gameReviewState(),t=api.themeInfo?.()||{};return api.active()&&String(d.builtKey).startsWith('2-')&&!d.buildingKey&&d.environment.area===2&&(day?!!(t.frostV1||t.frostV1Error):!t.frostV1);}"""
POSES = """()=>{const m=fieldArea().floor.map,w=(x,z)=>m[z]&&m[z][x]&&m[z][x]!=='#';const dirs=[['up',0,-1],['right',1,0],['down',0,1],['left',-1,0]];
const runs=[];for(let z=0;z<m.length;z++)for(let x=0;x<m[z].length;x++)if(w(x,z))for(const[d,dx,dz]of dirs){let n=0;while(w(x+dx*(n+1),z+dz*(n+1)))n++;if(n>=4&&!w(x-dx,z-dz))runs.push({x,z,dir:d,n});}
runs.sort((a,b)=>b.n-a.n);const r={};if(runs[0])r.long=runs[0];if(runs[3])r.long2=runs[3];if(runs[8])r.long3=runs[8];
const sp=[];for(let z=0;z<m.length;z++)for(let x=0;x<m[z].length;x++)if('*~T'.includes(m[z][x]))for(const[d,dx,dz]of dirs)if(w(x-dx,z-dz)&&w(x-2*dx,z-2*dz)){sp.push({x:x-2*dx,z:z-2*dz,dir:d,c:m[z][x]});break;}
const wr=runs.filter(q=>{const v={up:[0,-1],right:[1,0],down:[0,1],left:[-1,0]}[q.dir];return m[q.z+v[1]]&&m[q.z+v[1]][q.x+v[0]]==='*'&&m[q.z+2*v[1]]&&m[q.z+2*v[1]][q.x+2*v[0]]==='*';});if(wr[0])r.water=wr[0];if(sp[0])r.feature=sp[0];if(sp[2])r.feature2=sp[2];return r;}"""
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
    ap.add_argument("--posejson", default="", help='extra poses per floor: {"1":{"name":{"x":3,"z":20,"dir":"left"}}}')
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
        page.on("console", lambda m: report["errors"].append(m.text[:400]) if m.type in ("error", "warning") and "GPU stall" not in m.text and ("WebGL" in m.text or "shader" in m.text.lower() or "frost" in m.text.lower() or "GL_" in m.text) else None)
        page.goto(f"http://127.0.0.1:{a.port}/index.html?skipOpening", wait_until="domcontentloaded")
        page.wait_for_function("()=>typeof fieldEnterArea==='function'&&window.KotamaField3D?.gameReviewState", timeout=180000)
        page.evaluate(PREP)
        report["timing"]["boot_s"] = round(time.time() - t0, 1)
        for floor in [int(x) - 1 for x in a.floors.split(",")]:
            tf = time.time()
            page.evaluate("async f=>{await fieldEnterArea(2,{floor:f,adminSkip:true,fromHome:f===0});}", floor)
            for _ in range(90):
                if not page.evaluate(DIALOG):
                    break
                page.wait_for_timeout(80)
            page.wait_for_function(BUILT, arg=[floor, False], timeout=240000)
            modes = a.modes.split(",")
            entry = {"floor": floor + 1}

            def set_mode(day):
                page.evaluate("()=>{window.__lastKey=KotamaField3D.gameReviewState().builtKey}")
                page.evaluate("on=>{window.KotamaF2Frost=on;}", day)
                page.evaluate("async f=>{await fieldEnterArea(2,{floor:(f+1)%3,adminSkip:true});}", floor)
                page.wait_for_function("f=>{const d=KotamaField3D.gameReviewState();return d.builtKey&&!d.buildingKey&&String(d.builtKey)!==String(window.__lastKey)}", arg=floor, timeout=240000)
                page.evaluate("async f=>{await fieldEnterArea(2,{floor:f,adminSkip:true});}", floor)   # 入り直して作り直す（ゲーム本体は変更しない）
                page.wait_for_function(BUILT, arg=[floor, day], timeout=240000)

            poses = page.evaluate(POSES)
            if a.poses and a.poses != "only":
                poses = {k: v for k, v in poses.items() if k in a.poses.split(",")}
            if a.posejson:
                extra = json.loads(a.posejson).get(str(floor + 1), {})
                poses = extra if a.poses == "only" else {**poses, **extra}
            entry["poses"] = poses
            for mode in modes:
                set_mode(mode == "frost")
                t = page.evaluate("()=>KotamaField3D.themeInfo?.()||{}")
                entry[mode] = {"frost": t.get("frostV1"), "error": t.get("frostV1Error"), "render": page.evaluate("()=>KotamaField3D.renderInfo()")}
                fi = t.get("frostV1") or {}
                names = ["up", "right", "down", "left"]
                if fi.get("niches") and (not a.poses or "niche" in a.poses):
                    n0 = fi["niches"][0]; poses["niche"] = {"x": n0[0], "z": n0[1], "dir": names[n0[2]]}
                if fi.get("lanterns") and (not a.poses or "lantern" in a.poses):
                    lx, lz = fi["lanterns"][0]
                    for nm, (dx, dz) in zip(names, [(0, -1), (1, 0), (0, 1), (-1, 0)]):
                        if page.evaluate("([x,z])=>{const m=fieldArea().floor.map;return !!(m[z]&&m[z][x]&&m[z][x]!=='#')}", [lx - 2 * dx, lz - 2 * dz]) and page.evaluate("([x,z])=>{const m=fieldArea().floor.map;return !!(m[z]&&m[z][x]&&m[z][x]!=='#')}", [lx - dx, lz - dz]):
                            poses["lantern"] = {"x": lx - 2 * dx, "z": lz - 2 * dz, "dir": nm}; break
                for name, pose in poses.items():
                    if not pose:
                        continue
                    page.evaluate(STAND, pose)
                    page.wait_for_function("({x,z})=>{const p=KotamaField3D.gameReviewState().camera?.position;return p&&Math.hypot(p[0]-x*4,p[2]-z*4)<2;}", arg=pose, timeout=120000)
                    page.wait_for_timeout(1200)
                    if a.pre:
                        print("PRE", page.evaluate(a.pre), flush=True)
                        page.wait_for_timeout(600)
                    page.screenshot(path=str(out / f"a2-{floor + 1}f-{name}-{mode}.png"))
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
