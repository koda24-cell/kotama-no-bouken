"""Floor 6 flower garden: gravel_sparse V1 (pebbles scattered through meadow gaps).

Runs inside the shared Blender 5.3 + ClamAV gateway. Writes only to OUTPUT_DIR.
The GLB contains pebbles only (one joined mesh per material); the meadow-coloured
ground plane is review context for the PNGs and is never exported.
Tile: 1 x 1, origin at the tile centre, ground at z = 0.
"""
import hashlib
import json
import math
import os
import random
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Vector, noise

ASSET = "gravel_sparse"
VERSION = "V2"
SCRIPT = "tools/floor6/gravel_sparse_v1.py"
HALF = 0.5
EDGE_CLEARANCE = 0.012
OUT = Path(os.environ.get("OUTPUT_DIR", "render-output/floor6/gravel_sparse"))
OUT.mkdir(parents=True, exist_ok=True)
rng = random.Random(6061)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x = 1024
scene.render.resolution_y = 1024
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.view_settings.view_transform = "Standard"
world = bpy.data.worlds.new("review_world")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.35, 0.39, 0.43, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.6


def material(name, color, rough):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    return m


# Palette follows the approved V15 rocks (granite / slate / warm) plus pale and
# shadowed pebbles so the scatter does not read as one repeated colour.
PALETTE = [
    (material("gravel_granite", (0.37, 0.39, 0.36), 0.88), 0.34),
    (material("gravel_slate", (0.28, 0.30, 0.30), 0.84), 0.20),
    (material("gravel_warm", (0.43, 0.39, 0.32), 0.90), 0.20),
    (material("gravel_pale", (0.46, 0.45, 0.41), 0.92), 0.16),
    (material("gravel_dark", (0.20, 0.21, 0.20), 0.80), 0.10),
]


def pick_material(radius):
    choices = [(m, w) for m, w in PALETTE if not (radius > 0.03 and m.name == "gravel_dark")]
    total = sum(w for _, w in choices)
    roll = rng.uniform(0, total)
    for m, w in choices:
        roll -= w
        if roll <= 0:
            return m
    return choices[-1][0]


def pebble_mesh(name, radius, angular):
    """Flattened, noise-deformed pebble; angular ones get 2-4 fracture planes."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3 if radius > 0.03 else 2, radius=1.0)
    sx, sy, sz = 1.0, rng.uniform(0.62, 0.92), rng.uniform(0.38, 0.62)
    seed = rng.uniform(0, 100)
    for v in bm.verts:
        co = v.co.copy()
        lumpy = noise.noise(Vector((co.x * 1.7 + seed, co.y * 1.7 - seed, co.z * 1.7 + seed * 0.5)))
        f = 1 + 0.16 * lumpy
        v.co = Vector((co.x * sx * f, co.y * sy * f, co.z * sz * f))
    for face in bm.faces:
        face.smooth = True
    if angular:
        for _ in range(rng.randint(2, 4)):
            normal = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-0.6, 0.9))).normalized()
            support = math.sqrt((normal.x * sx) ** 2 + (normal.y * sy) ** 2 + (normal.z * sz) ** 2)
            point = normal * rng.uniform(0.58, 0.82) * support
            geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
            cut = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=point, plane_no=normal, clear_outer=True)
            edges = [e for e in cut["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
            filled = bmesh.ops.holes_fill(bm, edges=edges, sides=0)
            for face in filled["faces"]:
                face.smooth = False
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bmesh.ops.scale(bm, vec=(radius, radius, radius), verts=bm.verts[:])
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return mesh


def footprint(mesh, rotation):
    rot = rotation.to_matrix()
    pts = [rot @ v.co for v in mesh.vertices]
    return (min(p.x for p in pts), max(p.x for p in pts), min(p.y for p in pts),
            max(p.y for p in pts), min(p.z for p in pts), max(p.z for p in pts))


stones = []


def try_place(radius, x, y, angular):
    reach = radius * 1.2
    if abs(x) > HALF - EDGE_CLEARANCE - reach or abs(y) > HALF - EDGE_CLEARANCE - reach:
        return False
    for s in stones:
        if math.hypot(s["x"] - x, s["y"] - y) < (s["r"] + radius) * 0.9:
            return False
    idx = len(stones)
    mesh = pebble_mesh(f"{ASSET}_pebble_{idx:02d}", radius, angular)
    rotation = Euler((rng.uniform(-0.4, 0.4), rng.uniform(-0.4, 0.4), rng.uniform(0, math.tau)))
    x0, x1, y0, y1, z0, z1 = footprint(mesh, rotation)
    if not (-HALF + EDGE_CLEARANCE <= x + x0 and x + x1 <= HALF - EDGE_CLEARANCE
            and -HALF + EDGE_CLEARANCE <= y + y0 and y + y1 <= HALF - EDGE_CLEARANCE):
        bpy.data.meshes.remove(mesh)
        return False
    height = z1 - z0
    sink = rng.uniform(0.30, 0.58)  # fraction of the pebble hidden below the meadow
    z = -sink * height - z0
    obj = bpy.data.objects.new(mesh.name, mesh)
    obj.location = (x, y, z)
    obj.rotation_euler = rotation
    bpy.context.collection.objects.link(obj)
    mat = pick_material(radius)
    obj.data.materials.append(mat)
    stones.append(dict(obj=obj, r=radius, x=x, y=y, sink=sink, angular=angular, material=mat.name,
                       bottom=z + z0, top=z + z1))
    return True


# Non-uniform layout: three loose clusters around a larger stone, then sparse
# singles anywhere in the tile.
centers = []
while len(centers) < 3:
    c = (rng.uniform(-0.3, 0.3), rng.uniform(-0.3, 0.3))
    if all(math.hypot(c[0] - o[0], c[1] - o[1]) > 0.3 for o in centers):
        centers.append(c)
for cx, cy in centers:
    for _ in range(40):
        if try_place(rng.uniform(0.034, 0.055), cx, cy, rng.random() < 0.6):
            break
    placed, attempts = 0, 0
    goal = rng.randint(6, 10)
    while placed < goal and attempts < 400:
        attempts += 1
        r = rng.uniform(0.011, 0.024)
        if try_place(r, rng.gauss(cx, 0.05), rng.gauss(cy, 0.05), rng.random() < 0.5):
            placed += 1
singles, attempts = 0, 0
while singles < 10 and attempts < 1000:
    attempts += 1
    r = rng.uniform(0.014, 0.032) if rng.random() < 0.3 else rng.uniform(0.011, 0.018)
    if try_place(r, rng.uniform(-HALF, HALF), rng.uniform(-HALF, HALF), rng.random() < 0.5):
        singles += 1

# Join per material: few draw calls, origin stays at the tile centre.
exported = []
for mat, _ in PALETTE:
    group = [s["obj"] for s in stones if s["material"] == mat.name]
    if not group:
        continue
    bpy.ops.object.select_all(action="DESELECT")
    for o in group:
        o.select_set(True)
    bpy.context.view_layer.objects.active = group[0]
    if len(group) > 1:
        bpy.ops.object.join()
    joined = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    joined.name = f"{ASSET}_{mat.name}"
    joined.data.name = joined.name
    exported.append(joined)

bpy.ops.object.select_all(action="DESELECT")
for o in exported:
    o.select_set(True)
glb = OUT / f"{ASSET}.glb"
bpy.ops.export_scene.gltf(filepath=str(glb.resolve()), export_format="GLB", use_selection=True)

# Geometry QA on the exported objects (world space).
verts = [o.matrix_world @ v.co for o in exported for v in o.data.vertices]
tris = sum(len(p.vertices) - 2 for o in exported for p in o.data.polygons)
bounds = dict(x=[min(v.x for v in verts), max(v.x for v in verts)],
              y=[min(v.y for v in verts), max(v.y for v in verts)],
              z=[min(v.z for v in verts), max(v.z for v in verts)])
checks = {
    "inside_tile": max(abs(bounds["x"][0]), abs(bounds["x"][1]), abs(bounds["y"][0]), abs(bounds["y"][1])) <= HALF - 0.005,
    "every_pebble_embedded": all(s["bottom"] < -0.001 and s["top"] > 0.001 for s in stones),
    "stone_count_in_range": 25 <= len(stones) <= 45,
}

# Review renders: meadow-tone ground (context only, not in GLB).
ground_mesh = bpy.data.meshes.new("review_ground")
ground_mesh.from_pydata([(-HALF, -HALF, 0), (HALF, -HALF, 0), (HALF, HALF, 0), (-HALF, HALF, 0)], [], [(0, 1, 2, 3)])
ground = bpy.data.objects.new("review_ground_not_exported", ground_mesh)
bpy.context.collection.objects.link(ground)
ground.data.materials.append(material("review_meadow_tone", (0.42, 0.50, 0.28), 0.95))
# Review-only grass blades (not exported) so the PNGs show how much of the gravel
# stays visible through a meadow; blades avoid the pebble footprints.
grass_mesh = bpy.data.meshes.new("review_grass")
gverts, gfaces = [], []
for _ in range(1400):
    gx, gy = rng.uniform(-HALF + 0.01, HALF - 0.01), rng.uniform(-HALF + 0.01, HALF - 0.01)
    if any(math.hypot(s["x"] - gx, s["y"] - gy) < s["r"] * 1.1 for s in stones):
        continue
    h, w, a = rng.uniform(0.025, 0.065), rng.uniform(0.003, 0.006), rng.uniform(0, math.tau)
    lean = rng.uniform(-0.01, 0.01)
    dx, dy = math.cos(a) * w, math.sin(a) * w
    i = len(gverts)
    gverts += [(gx - dx, gy - dy, 0), (gx + dx, gy + dy, 0), (gx + lean, gy + lean * 0.5, h)]
    gfaces.append((i, i + 1, i + 2))
grass_mesh.from_pydata(gverts, [], gfaces)
grass = bpy.data.objects.new("review_grass_not_exported", grass_mesh)
bpy.context.collection.objects.link(grass)
grass.data.materials.append(material("review_grass_tone", (0.30, 0.40, 0.18), 0.9))
sun = bpy.data.objects.new("review_sun", bpy.data.lights.new("review_sun", "SUN"))
sun.data.energy = 1.7
sun.data.angle = math.radians(4)
sun.rotation_euler = Euler((math.radians(48), 0, math.radians(35)))
bpy.context.collection.objects.link(sun)
fill = bpy.data.objects.new("review_fill", bpy.data.lights.new("review_fill", "AREA"))
fill.data.energy = 150
fill.data.size = 4
fill.location = (-2, 2, 3)
bpy.context.collection.objects.link(fill)


def render(name, position, target, scale):
    cam = bpy.data.objects.new("review_" + name, bpy.data.cameras.new("review_" + name))
    bpy.context.collection.objects.link(cam)
    cam.location = position
    cam.rotation_euler = (Vector(target) - Vector(position)).to_track_quat("-Z", "Y").to_euler()
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = scale
    scene.camera = cam
    scene.render.filepath = str((OUT / f"{name}.png").resolve())
    bpy.ops.render.render(write_still=True)


largest = max(stones, key=lambda s: s["r"])
focus = (largest["x"], largest["y"], 0.0)
render("front", (0, -3, 1.2), (0, 0, 0), 1.25)
render("side", (3, 0, 1.2), (0, 0, 0), 1.25)
render("angle", (2.0, -2.4, 2.1), (0, 0, 0), 1.35)
render("top", (0, -0.001, 3), (0, 0, 0), 1.08)
render("closeup", (focus[0] + 0.6, focus[1] - 0.75, 0.55), focus, 0.32)
ground.hide_render = True
grass.hide_render = True
render("angle_stones_only", (2.0, -2.4, 2.1), (0, 0, 0), 1.35)
ground.hide_render = False
grass.hide_render = False
bpy.ops.wm.save_as_mainfile(filepath=str((OUT / f"{ASSET}.blend").resolve()), compress=True)

files = {}
for p in sorted(OUT.iterdir()):
    if p.suffix in (".glb", ".png", ".blend"):
        files[p.name] = dict(bytes=p.stat().st_size, sha256=hashlib.sha256(p.read_bytes()).hexdigest())
manifest = dict(
    asset_id=ASSET, version=VERSION, floor=6, status="NOT_APPROVED", tile_size=[1, 1],
    origin="tile centre, meadow ground at z=0", blender=bpy.app.version_string, source_script=SCRIPT,
    source_commit=os.environ.get("GITHUB_SHA", "local"), render_run_id=os.environ.get("GITHUB_RUN_ID", "local"),
    stone_count=len(stones), angular_count=sum(s["angular"] for s in stones), triangles=tris,
    draw_calls=len(exported), materials={o.name: len(o.data.polygons) for o in exported},
    bounds=bounds, sink_fraction=[round(min(s["sink"] for s in stones), 3), round(max(s["sink"] for s in stones), 3)],
    radius_range=[round(min(s["r"] for s in stones), 4), round(max(s["r"] for s in stones), 4)],
    checks=checks, review_context="meadow-tone ground and grass blades in PNGs only; not exported", files=files,
)
(OUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
print("F6_GRAVEL_QA", json.dumps(dict(stones=len(stones), tris=tris, checks=checks)))
if not all(checks.values()):
    raise SystemExit("F6 gravel QA failed: " + json.dumps(checks))
print("F6_GRAVEL_DONE", ASSET)
