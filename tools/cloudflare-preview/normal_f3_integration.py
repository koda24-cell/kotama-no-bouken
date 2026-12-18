"""Private preview only: prepare the normal-game V4 adapter.
No unpublished map or asset bytes are stored in this repository.
"""
import json
import os
import re

FLAG = "f3-layout-v4"
BOOT = "field/f3-v4-normal-bootstrap.js"
LAYOUT = "assets/3d/dungeons/b3_ruins_v4/f3_layout.json"


def once(src, old, new):
    if src.count(old) != 1:
        raise ValueError("normal integration anchor changed")
    return src.replace(old, new, 1)


def add_missing_save(data):
    """Restore a missing last-floor save lamp on a redundant safe-room cell.
    Only a safe '_' cell at boss-room height may change; do not alter the trial.
    """
    floor = data["9F"]
    rows = [list(r) for r in floor["rows"]]
    if sum(r.count("S") for r in rows) == 1:
        return data
    if any("S" in r for r in rows):
        raise ValueError("unexpected save lamp count")
    boss = [(x, y) for y, r in enumerate(rows) for x, c in enumerate(r) if c == "B"]
    if len(boss) != 1:
        raise ValueError("boss gate not unique")
    bx, by = boss[0]
    def adj(x, y):
        return [(xx, yy) for xx, yy in ((x-1,y),(x+1,y),(x,y-1),(x,y+1))
                if 0 <= yy < len(rows) and 0 <= xx < len(rows[yy])]
    def room(cut=None):
        seen, todo = {(bx, by)}, [(bx, by)]
        while todo:
            x, y = todo.pop()
            for xx, yy in adj(x,y):
                if (xx,yy) != cut and (xx,yy) not in seen and rows[yy][xx] in "_B":
                    seen.add((xx,yy))
                    todo.append((xx,yy))
        return seen
    before = room()
    candidates = []
    for x,y in before:
        if rows[y][x] != "_" or abs(x-bx)+abs(y-by) < 2:
            continue
        if floor["h"][y][x] != floor["h"][by][bx]:
            continue
        if any(rows[yy][xx] not in "#_" for xx,yy in adj(x,y)):
            continue
        if sum(rows[yy][xx] == "_" for xx,yy in adj(x,y)) < 2:
            continue
        if room((x,y)) == before - {(x,y)}:
            candidates.append((x,y))
    if not candidates:
        raise ValueError("no safe save-lamp location")
    x,y = min(candidates, key=lambda p: (-abs(p[0]-bx)-abs(p[1]-by),p[1],p[0]))
    rows[y][x] = "S"
    floor["rows"] = ["".join(r) for r in rows]
    return data


def bootstrap(data):
    return """/* Generated only in the protected deployment. */
(() => {
  'use strict';
  const flag = 'f3-layout-v4';
  const data = """ + json.dumps(data, ensure_ascii=True, separators=(",", ":")) + """;
  const trial = () => window.KotamaRuinsV4Playtest === true || window.KotamaCityV3Playtest === true ||
    window.KotamaIndustrialPlaytest === true || new URLSearchParams(location.search).get('f3industrial') === '1';
  const cells = (rows, c) => rows.flatMap((r,y) => [...r].flatMap((v,x) => v === c ? [x+','+y] : []));
  const gatherAliases = {};
  // The layout is available before save deserialization and before any field entry.
  // Require every original progression/event symbol and reward, not merely the map dimensions.
  let available = false;
  if (!trial()) {
    const floors = FIELD_AREAS[3].floors;
    for (let i=0;i<floors.length;i++) {
      const old = floors[i], rows = data[['7F','8F','9F'][i]].rows;
      for (const c of 'PESB<>?abcdefghij') {
        if (cells(old.map,c).length !== cells(rows,c).length) throw Error('F3 layout progression mismatch');
      }
      if (cells(rows,'T').length < cells(old.map,'T').length || cells(rows,'T').length > (old.chests||[]).length)
        throw Error('F3 chest reward mismatch');
      const a = cells(old.map,'G'), b = cells(rows,'G');
      if (b.length < a.length || (data[['7F','8F','9F'][i]].foes||[]).length !== (old.foes||[]).length)
        throw Error('F3 gather or foe mismatch');
      gatherAliases['3-'+i] = Object.fromEntries(a.map((p,j)=>[b[j],p]));
    }
    window.KotamaRuinsV4Layout.setData(data);
    available = true;
  }
  const normal = () => available && !trial() && fieldState.flags[flag] === true;
  const use = () => window.KotamaRuinsV4Playtest === true || normal();
  const legacyProgress = () => Number(fieldState.area) >= 3 ||
    Number(fieldState.checkpoint?.area) === 3 || !!stageEntered[3] || !!stageCleared[3] ||
    Object.keys(fieldState.flags||{}).some(k=>/^(floor:3-|chest:3-|side:a3-|puzzle:a3-|door:a3-|a3-)/.test(k)) ||
    [fieldState.explored,fieldState.manualIcons,fieldState.gatherUsed,fieldState.discovered].some(o=>
      Object.keys(o||{}).some(k=>/^(3-|gather:3-|chest:3-)/.test(k)));
  const select = n => {
    if (n !== 3 || !available || trial() || fieldState.flags[flag] || legacyProgress()) return;
    fieldState.flags[flag] = true;
  };
  const gatherRaw = (key,tx,ty) => {
    const p = gatherAliases[key]?.[tx+','+ty];
    return p ? FIELD_GATHER_POINTS[key]?.[p] || null : null;
  };
  window.KotamaF3Normal = {available, normal, use, select, gatherRaw, legacyProgress, layoutData:()=>data};
})();
"""


def replace_height_predicates(src):
    # Match only the three combined V3/V4 height predicates, not the
    # standalone fallback in wantV4.
    old = 'window.KotamaCityV3Playtest===true||window.KotamaRuinsV4Playtest===true'
    new = 'window.KotamaCityV3Playtest===true||(window.KotamaF3Normal?.use()??(window.KotamaRuinsV4Playtest === true))'
    if src.count(old) != 3:
        raise ValueError("theme height anchors changed")
    return src.replace(old, new)


def install(tree, backups, state):
    def read(rel):
        with open(os.path.join(tree, rel), encoding="utf-8") as f:
            return f.read()
    def edit(rel, transform):
        src = read(rel)
        dst = transform(src)
        backups.setdefault(rel, src)
        with open(os.path.join(tree, rel), "w", encoding="utf-8") as f:
            f.write(dst)

    data = add_missing_save(json.loads(read(LAYOUT)))
    boot_path = os.path.join(tree, BOOT)
    if os.path.exists(boot_path):
        raise ValueError("generated integration file already present")
    state["copied"].append(BOOT)
    with open(boot_path, "w", encoding="utf-8") as f:
        f.write(bootstrap(data))
        f.write("\n" + read("tools/cloudflare-preview/f3_save_migration.js"))

    def html(src):
        matches = re.findall(r'^.*<script src="\./field/f3-ruins-v4-layout\.js[^"]*" defer></script>.*$', src, re.M)
        if len(matches) != 1:
            raise ValueError("layout script anchor changed")
        return once(src, matches[0], matches[0] + '\n  <script src="./' + BOOT + '?v=20261211-1" defer></script>')
    edit("index.html", html)

    def field(src):
        src = once(src, 'cacheKey = rnd ? \x60${key}@${rnd.tag}\x60 : key;', 'cacheKey = rnd ? \x60${key}@${rnd.tag}\x60 : (n===3&&(window.KotamaF3Normal?.use()??(window.KotamaRuinsV4Playtest===true))?key+"@v4":key);')
        src = once(src, 'window.KotamaRuinsV4Playtest===true&&window.KotamaRuinsV4Layout?.data', '(window.KotamaF3Normal?.use()??(window.KotamaRuinsV4Playtest===true))&&window.KotamaRuinsV4Layout?.data')
        return once(src, 'const a = { n, f, key, def, floor, grid, w, h, start, up, down, objects };', 'const a = { n, f, key, def, floor, grid, w, h, start, up, down, objects }; if(floor.ruinsV4)a.buildKey=cacheKey;')
    # Explicit literals instead of replacing source globally; fail on anchor drift.
    edit("field.js", field)
    edit("field/field-navigation.js", lambda src: once(src,
        '  if (opts.fromHome || opts.afterBoss) { fieldFullHeal();',
        '  if(n===3&&!window.KotamaF3Normal&&window.KotamaRuinsV4Playtest!==true&&window.KotamaCityV3Playtest!==true){setSystemMessage("第3層 霧に沈む遺跡街の読み込みに失敗しました。再読み込みしてください。");return;}\n  window.KotamaF3Normal?.select(n);\n  if (opts.fromHome || opts.afterBoss) { fieldFullHeal();'))
    edit("field/field-navigation.js", lambda src: once(src, '  dlg.hidden = false;', '  window.KotamaF3Normal?.addMigrationControls?.(box);\n  dlg.hidden = false;'))
    def loot(src):
        src = once(src, 'function fieldGatherPointRaw(floorKey, tx, ty) { return',
            'function fieldGatherPointRaw(floorKey, tx, ty) { if(floorKey.startsWith("3-")&&window.KotamaF3Normal?.normal())return window.KotamaF3Normal.gatherRaw(floorKey,tx,ty); return')
        return once(src, 'const sig = typeof fieldRandomMazeSig === "function" ? fieldRandomMazeSig() : "";',
            'const sig = (typeof fieldRandomMazeSig === "function" ? fieldRandomMazeSig() : "") + ((window.KotamaF3Normal?.use()??(window.KotamaRuinsV4Playtest===true))?"|v4":"|legacy");')
    edit("field/field-interactions.js", loot)

    def view(src):
        src = once(src, 'if (g.theme?.area === 3) return Promise.resolve(g.theme);',
            'const wantV4=window.KotamaF3Normal?.use()??(window.KotamaRuinsV4Playtest===true);\n  if (g.theme?.area === 3 && !!g.theme.kotamaRuinsV4 === wantV4) return Promise.resolve(g.theme);')
        line = [l for l in src.splitlines() if 'return import(window.KotamaRuinsV4Playtest===true?' in l]
        if len(line) != 1 or not line[0].endswith('}));'):
            raise ValueError("theme import anchor changed")
        new = line[0].replace('window.KotamaRuinsV4Playtest===true?', 'wantV4?', 1)[:-1] + '.then(t=>{t.kotamaRuinsV4=wantV4;return t;});'
        src = once(src, line[0], new)
        return replace_height_predicates(src)
    edit("field/field-3d-view.js", view)

    # Runtime compatibility guard is also committed to the normal source.
    # Modified files are already in the bundle; track them for rollback.
    for rel in ("index.html","field.js","field/field-navigation.js","field/field-interactions.js","field/field-3d-view.js"):
        state["modified"][rel] = True
    verify_runtime(tree)

def verify_runtime(tree):
    """Execute a non-browser integration smoke check before any private upload."""
    import subprocess
    harness = r"""
const fs = require('node:fs'), vm = require('node:vm');
const assert = require('node:assert/strict');
const files = ['data/field-maps.js','data/field-gathering.js','field/f3-ruins-v4-layout.js','field/f3-v4-normal-bootstrap.js'];
const run = (explicit) => {
  const ctx = {URLSearchParams,location:{search:''},console,assert};
  ctx.window = ctx;
  if(explicit)ctx[explicit]=true;
  vm.createContext(ctx);
  vm.runInContext('let fieldState={area:1,flags:{},explored:{},manualIcons:{},gatherUsed:{},discovered:{}};let stageEntered={},stageCleared={};',ctx);
  for(const file of files) vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
  return ctx;
};
const ctx = run();
vm.runInContext('const api=window.KotamaF3Normal;assert.equal(api.available,true);'+
  'api.select(2);assert.equal(api.use(),false);api.select(3);assert.equal(api.normal(),true);'+
  'assert.equal(fieldState.flags["f3-layout-v4"],true);'+
  'for(let i=0;i<3;i++){const f=window.KotamaRuinsV4Layout.create(i,FIELD_AREAS[3].floors[i]).floor;assert.equal(f.ruinsV4,true);assert.equal(f.map.length,29);assert.ok(f.map.every(r=>r.length===33));'+
  'if(i===2)assert.equal(f.map.join("").split("S").length,2);'+
  'if(i<2){const old=FIELD_AREAS[3].floors[i].map.flatMap((r,y)=>[...r].flatMap((c,x)=>c==="G"?[x+","+y]:[]));const next=f.map.flatMap((r,y)=>[...r].flatMap((c,x)=>c==="G"?[[x,y]]:[]));'+
  'old.forEach((p,j)=>assert.deepEqual(api.gatherRaw("3-"+i,...next[j]),FIELD_GATHER_POINTS["3-"+i][p]||null));}}'+
  'fieldState={area:2,flags:{"floor:3-0":true},explored:{}};api.select(3);assert.equal(api.use(),false);'+
  'fieldState={area:1,flags:{},explored:{"3-0":[1]}};api.select(3);assert.equal(api.use(),false);'+
  'fieldState={area:3,flags:{"f3-layout-v4":true},explored:{}};assert.equal(api.use(),true);',ctx);
assert.equal(run('KotamaCityV3Playtest').KotamaF3Normal.use(),false);
assert.equal(run('KotamaRuinsV4Playtest').KotamaF3Normal.use(),true);
"""
    result = subprocess.run(["node", "-e", harness], cwd=tree, capture_output=True, timeout=30)
    if result.returncode:
        raise ValueError("normal integration runtime smoke failed")
    for rel in ("script.js", BOOT, "field.js", "field/field-navigation.js",
                "field/field-interactions.js", "field/field-3d-view.js"):
        with open(os.path.join(tree, rel), "rb") as f:
            src = f.read()
        mode = "module" if rel.endswith("field-3d-view.js") else "commonjs"
        result = subprocess.run(["node", "--input-type="+mode, "--check"], input=src,
                                capture_output=True, timeout=30)
        if result.returncode:
            raise ValueError("normal integration syntax check failed")
