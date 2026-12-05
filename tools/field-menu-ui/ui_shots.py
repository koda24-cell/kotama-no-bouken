"""Local screenshots of the home screens and the field menu (inventory dialog) for UI comparison.
Usage: python3 tools/field-menu-ui/ui_shots.py <repo> <outdir> "編成,強化" [WxH]
"""
import sys, json, time, functools, threading, http.server, os
from playwright.sync_api import sync_playwright
repo, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True); os.chdir(repo)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",8799),functools.partial(Q,directory="."));threading.Thread(target=srv.serve_forever,daemon=True).start()
three="/tmp/three-r180"
def tr(route):
    rel=route.request.url.split("three@0.180.0/",1)[1].split("?")[0]; f=os.path.realpath(os.path.join(three,rel))
    return route.fulfill(path=f,content_type="text/javascript") if os.path.isfile(f) else route.abort()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",headless=True,args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    vw,vh=(int(v) for v in (sys.argv[4] if len(sys.argv)>4 else "1280x800").split("x"))
    c=b.new_context(viewport={"width":vw,"height":vh})
    c.route("https://cdn.jsdelivr.net/npm/three@0.180.0/**",tr)
    c.route(lambda u:u.startswith("http") and not u.startswith("http://127.0.0.1:8799") and "three@0.180.0" not in u,lambda r:r.abort())
    pg=c.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("http://127.0.0.1:8799/index.html?skipOpening",wait_until="domcontentloaded")
    pg.wait_for_function("()=>typeof fieldEnterArea==='function'",timeout=120000); pg.wait_for_timeout(2500)
    pg.screenshot(path=f"{out}/home.png")
    btns=pg.evaluate("()=>[...document.querySelectorAll('button')].filter(b=>b.offsetParent).map(b=>b.textContent.trim().slice(0,20))")
    print("HOME BUTTONS",btns[:40])
    for label in sys.argv[3].split(","):
        el=pg.locator("button:visible",has_text=label).first
        if el.count():
            el.click(); pg.wait_for_timeout(1200); pg.screenshot(path=f"{out}/home-{label}.png")
            print("OPENED",label, pg.evaluate("()=>document.body.dataset.screen"))
            pg.keyboard.press("Escape"); pg.wait_for_timeout(500)
            back=pg.locator("button:visible",has_text="戻る").first
            if back.count(): back.click(); pg.wait_for_timeout(600)
    pg.evaluate("async()=>{await fieldEnterArea(1,{floor:0,adminSkip:true,fromHome:true});}"); pg.wait_for_timeout(4000)
    for _ in range(30):
        if not pg.evaluate("()=>!!document.querySelector('dialog[open]:not(#field-inventory-dialog)')"): break
        pg.keyboard.press("Enter"); pg.wait_for_timeout(300)
    pg.click("#field-inventory-open"); pg.wait_for_timeout(1200); pg.screenshot(path=f"{out}/inv-0.png")
    tabs=pg.evaluate("()=>[...document.querySelectorAll('#field-inventory-dialog nav button')].map(b=>b.textContent.trim())"); print("TABS",tabs)
    for i,t in enumerate(tabs[:8]):
        pg.locator("#field-inventory-dialog nav button").nth(i).click(); pg.wait_for_timeout(700); pg.screenshot(path=f"{out}/inv-{i+1}.png")
    print("ERRS",errs[:5])
