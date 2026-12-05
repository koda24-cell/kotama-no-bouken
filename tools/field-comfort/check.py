"""Local check for the field comfort settings (Claude sandbox, no Actions).

Usage:
  python3 tools/field-comfort/check.py --repo . --out /tmp/comfort --three /tmp/three-r180 [--areas 1,2,3,4,5] [--skip-ui] [--skip-perf]

Writes screenshots and report.json:
  settings-display.png        home settings > 表示
  dialog-*.png                in-map conversation with a portrait
  field-settings.png          field menu > その他 (display settings)
  loading                     progress values seen while building each area
  perf                        per-area render calls / triangles / ms-per-frame at the start pose, and far-cull stats
"""
import argparse, functools, http.server, json, os, threading, time
from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser()
ap.add_argument("--repo", default="."); ap.add_argument("--out", required=True); ap.add_argument("--three", required=True)
ap.add_argument("--areas", default="1,2,3,4,5"); ap.add_argument("--port", type=int, default=8811)
ap.add_argument("--skip-ui", action="store_true"); ap.add_argument("--skip-perf", action="store_true")
ap.add_argument("--viewport", default="1280x800")
a = ap.parse_args(); os.makedirs(a.out, exist_ok=True); os.chdir(a.repo)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *x): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", a.port), functools.partial(Q, directory=".")); threading.Thread(target=srv.serve_forever, daemon=True).start()
def three_route(route):
    rel = route.request.url.split("three@0.180.0/", 1)[1].split("?")[0]; f = os.path.realpath(os.path.join(a.three, rel))
    return route.fulfill(path=f, content_type="text/javascript") if f.startswith(os.path.realpath(a.three)) and os.path.isfile(f) else route.abort()
report = {"errors": [], "loading": {}, "perf": {}}
FRAME = """async()=>{await new Promise(r=>setTimeout(r,1200));const t=performance.now();let n=0;await new Promise(r=>{const f=()=>{if(++n>=12)r();else requestAnimationFrame(f)};requestAnimationFrame(f)});
  const d=KotamaField3D.gameReviewState(),ri=KotamaField3D.renderInfo();return {ms:Math.round((performance.now()-t)/12),calls:ri.calls,triangles:ri.triangles,far:d.drawDistance,farCull:d.farCull||null};}"""
with sync_playwright() as p:
    vw, vh = (int(v) for v in a.viewport.split("x"))
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    c = b.new_context(viewport={"width": vw, "height": vh})
    c.route("https://cdn.jsdelivr.net/npm/three@0.180.0/**", three_route)
    c.route(lambda u: u.startswith("http") and not u.startswith(f"http://127.0.0.1:{a.port}") and "three@0.180.0" not in u, lambda r: r.abort())
    c.add_init_script("try{localStorage.setItem('kotama.field3d.quality','high')}catch(_){}")
    pg = c.new_page(); pg.on("pageerror", lambda e: report["errors"].append(str(e)[:300]))
    pg.goto(f"http://127.0.0.1:{a.port}/index.html?skipOpening", wait_until="domcontentloaded")
    pg.wait_for_function("()=>typeof fieldEnterArea==='function'&&window.KotamaField3D?.gameReviewState", timeout=180000); pg.wait_for_timeout(2000)
    pg.evaluate("()=>{for(let s=1;s<=6;s++){try{stageCleared[s]=true}catch(_){}};try{for(let f=0;f<4;f++)for(let ar=1;ar<=6;ar++)fieldState.flags['floor:'+ar+'-'+f]=true}catch(_){}}")
    has_vs = pg.evaluate("()=>!!window.KotamaViewSettings")
    report["viewSettings"] = has_vs
    if not a.skip_ui and has_vs:
        pg.locator("button:visible", has_text="設定").first.click(); pg.wait_for_timeout(800)
        pg.locator("[data-settings-section=display]").click(); pg.wait_for_timeout(600)
        pg.screenshot(path=f"{a.out}/settings-display.png")
        report["settingsRows"] = pg.evaluate("()=>[...document.querySelectorAll('#settings-display .view-setting-row')].map(r=>r.dataset.viewSetting)")
        pg.evaluate("()=>{KotamaViewSettings.set('shake',false);KotamaViewSettings.set('gamma',1.2)}")
        report["persisted"] = pg.evaluate("()=>[localStorage.getItem('kotama.view.shake'),localStorage.getItem('kotama.view.gamma'),getComputedStyle(document.documentElement).getPropertyValue('--kotama-view-filter').trim()]")
        pg.evaluate("()=>{KotamaViewSettings.set('gamma',1);KotamaViewSettings.set('shake',true)}")
        pg.locator("button:visible", has_text="戻る").first.click() if pg.locator("button:visible", has_text="戻る").count() else None
    for area in [int(x) for x in a.areas.split(",")]:
        pg.evaluate("()=>{window.__prog=[];const L=window.Kotama3DLoading;if(L&&!L.__wrapped){const o=L.progress;L.progress=(v,s)=>{window.__prog.push([Math.round(performance.now()),Math.round(v),s]);return o(v,s)};L.__wrapped=true;}}")
        t0 = time.time()
        pg.evaluate("async ar=>{await fieldEnterArea(ar,{floor:0,adminSkip:true,fromHome:true});}", area)
        for _ in range(60):
            if pg.evaluate("()=>{const d=document.querySelector('dialog[open]:not(#field-inventory-dialog)');if(d){d.close?.();return true}return false}") is False: break
            pg.wait_for_timeout(100)
        try:
            pg.wait_for_function("ar=>{const d=KotamaField3D.gameReviewState();return KotamaField3D.active()&&d.builtKey&&!d.buildingKey&&d.environment.area===ar}", arg=area, timeout=300000)
        except Exception as e:
            report["errors"].append(f"area {area} build timeout"); continue
        prog = pg.evaluate("()=>window.__prog")
        report["loading"][area] = {"seconds": round(time.time() - t0, 1), "updates": len(prog), "steps": [[v, s, t - (prog[0][0] if prog else 0)] for t, v, s in prog][:80]}
        if not a.skip_perf:
            report["perf"][area] = pg.evaluate(FRAME)
            pg.screenshot(path=f"{a.out}/area{area}-start.png")
        print("AREA", area, report["loading"][area]["seconds"], report["perf"].get(area), flush=True)
        if area == 1 and not a.skip_ui:
            for scene in ["a1-enter", "a1-herb-girl"]:
                pg.evaluate("s=>{fieldPlayScene(s)}", scene); pg.wait_for_timeout(2200)
                pg.screenshot(path=f"{a.out}/dialog-{scene}.png")
                for _ in range(12):
                    pg.evaluate("()=>{if(typeof fieldDialogTyping==='function')fieldDialogTyping();else if(typeof fieldDialogAdvance==='function')fieldDialogAdvance();}"); pg.wait_for_timeout(250)
                    if pg.evaluate("()=>document.getElementById('field-dialog').hidden"): break
            if has_vs:
                pg.click("#field-inventory-open"); pg.wait_for_timeout(800)
                pg.click("#field-inventory-settings-tab"); pg.wait_for_timeout(800)
                pg.screenshot(path=f"{a.out}/field-settings.png")
                pg.click("#field-return-to-exploration"); pg.wait_for_timeout(500)
    json.dump(report, open(f"{a.out}/report.json", "w"), ensure_ascii=False, indent=1)
    print("ERRORS", report["errors"][:5])
