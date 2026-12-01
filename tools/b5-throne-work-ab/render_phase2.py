"""Phase 2: Work-authored declarative geometry; isolated preview only."""
import bpy
import hashlib
import json
import os
import subprocess
from pathlib import Path
from mathutils import Matrix, Vector
from math import pi

SOURCE = Path("assets/3d/dungeons/b5_abyssal_star_realm/models/floor5_abyss_throne_refined_v2.glb")
OUT = Path(os.environ.get("OUTPUT_DIR", "render-output/b5-throne-phase2"))
OUT.mkdir(parents=True, exist_ok=True)
raw = SOURCE.read_bytes()
assert hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest() == "f855626d6b5f5db774cf35b2fee5a16854382b3d"
subprocess.run(["bash","tools/security/clamav_scan_gate.sh","scan",str(SOURCE),"qa/security/throne-input.log"],check=True)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(SOURCE.resolve()))
source = [o for o in bpy.context.scene.objects if o.type=="MESH" and ("Throne_" in o.name or o.name.startswith("Demon_Throne"))]
assert len(source)==27, [(o.name) for o in source]
# The stored GLB is a modular Z-up prototype. Undo Blender's glTF Y-up conversion
# for the isolated review only. Do not change the actual game asset.
bpy.context.view_layer.update()
world = {o.name: o.matrix_world.copy() for o in source}
rotation = Matrix.Rotation(-pi/2,4,"X")
for o in source:
    o.parent = None
    o.matrix_world = rotation @ world[o.name]
for o in list(bpy.context.scene.objects):
    if o not in source:
        bpy.data.objects.remove(o, do_unlink=True)
bpy.context.view_layer.update()
def bounds(objects):
    pts = [o.matrix_world @ Vector(p) for o in objects for p in o.bound_box]
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])
    return lo,hi
lo,hi=bounds(source)
center=(lo+hi)/2
extent=hi-lo
assert extent.z>1 and extent.x>1 and extent.y>0.1
# Keep the identical framing for both candidates, including original outlying parts.
span=max(extent)*1.25
scene=bpy.context.scene
scene.render.engine="CYCLES"
scene.cycles.samples=24
scene.cycles.seed=20261201
scene.cycles.use_denoising=True
scene.render.resolution_x=640
scene.render.resolution_y=640
scene.render.resolution_percentage=100
scene.render.image_settings.file_format="PNG"
scene.render.film_transparent=False
scene.world.color=(.12,.12,.12)
scene.view_settings.view_transform="AgX"
bpy.ops.object.camera_add()
camera=bpy.context.object
camera.data.type="ORTHO"
camera.data.ortho_scale=span
scene.camera=camera
def light(name,offset,power,size):
    bpy.ops.object.light_add(type="AREA",location=center+Vector(offset)*span)
    o=bpy.context.object
    o.name=name
    o.data.energy=power*span*span
    o.data.size=size*span
    o.rotation_euler=(center-o.location).to_track_quat("-Z","Y").to_euler()
light("Key",(-.5,-.8,1.0),75,.65)
light("Fill",(.9,-.2,.5),30,.8)
light("Rim",(.2,.7,1.1),60,.55)
views={"front":(0,-1,.12),"side":(1,0,.12),"angle":(.75,-1,.6)}
def render(label):
    folder=OUT/label
    folder.mkdir(exist_ok=True)
    for name,offset in views.items():
        camera.location=center+Vector(offset).normalized()*span*2
        camera.rotation_euler=(center-camera.location).to_track_quat("-Z","Y").to_euler()
        scene.render.filepath=str(folder/(name+".png"))
        bpy.ops.render.render(write_still=True)
    return {p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in folder.glob("*.png")}
def signature(o):
    return hashlib.sha256(repr((tuple(tuple(v.co) for v in o.data.vertices),
                                tuple(tuple(p.vertices) for p in o.data.polygons),
                                tuple(tuple(row) for row in o.matrix_world))).encode()).hexdigest()

import math, sys, re
sys.path.insert(0,str(Path(__file__).resolve().parent))
from phase2_plan import validate
# One full replacement recipe per round. The original geometry is never removed.
plan_path=Path(os.environ.get("THRONE_PLAN","tools/b5-throne-work-ab/phase2/round-1.json"))
assert plan_path.parent == Path("tools/b5-throne-work-ab/phase2")
assert re.fullmatch(r"round-[123]\.json",plan_path.name)
plan=validate(json.loads(plan_path.read_text()),int(plan_path.stem[-1]))
assert hashlib.sha256(raw).hexdigest()==plan["source_sha256"]
source_signatures={o.name:signature(o) for o in source}
source_materials={o.name:tuple(m.name if m else None for m in o.data.materials) for o in source}
anchors={
 "back": ["Demon_Throne_Back"],
 "seat": ["Demon_Throne_Seat"],
 "arm_left":["Throne_Arm_-1"], "arm_right":["Throne_Arm_1"],
 "dais":["Throne_Dais"], "step0":["Throne_Stair_0"],
 "step1":["Throne_Stair_1"],"step2":["Throne_Stair_2"],
 "pier_left":["Throne_Frame_Pier_-1"],"pier_right":["Throne_Frame_Pier_1"]}
anchor_bounds={k:bounds([o for o in source if o.name in names]) for k,names in anchors.items()}
materials={}
def material(spec):
    key=spec["id"]
    m=bpy.data.materials.new("P2_"+key);m.use_nodes=True
    nt=m.node_tree;p=nt.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value=(*spec["color"],1)
    p.inputs["Metallic"].default_value=spec["metallic"]
    p.inputs["Roughness"].default_value=spec["roughness"]
    if spec["bump"]>0:
        noise=nt.nodes.new("ShaderNodeTexNoise");noise.inputs["Scale"].default_value=spec["grain"]
        noise.inputs["Detail"].default_value=3
        tex=nt.nodes.new("ShaderNodeTexCoord");nt.links.new(tex.outputs["Object"],noise.inputs["Vector"])
        bump=nt.nodes.new("ShaderNodeBump");bump.inputs["Strength"].default_value=spec["bump"]
        bump.inputs["Distance"].default_value=.025
        nt.links.new(noise.outputs["Fac"],bump.inputs["Height"]);nt.links.new(bump.outputs["Normal"],p.inputs["Normal"])
    materials[key]=m
for spec in plan["materials"]:material(spec)
added=[]; groups={}
def mesh(name,verts,faces,mat):
    me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update()
    assert not me.validate(verbose=False), "invalid mesh"
    o=bpy.data.objects.new(name,me);scene.collection.objects.link(o)
    o.data.materials.append(mat)
    added.append(o);return o
def bevel(o,amount):
    if not amount:return
    bpy.context.view_layer.objects.active=o
    mod=o.modifiers.new("Rounded edges","BEVEL");mod.width=amount;mod.segments=2
    bpy.ops.object.modifier_apply(modifier=mod.name)
def pos(anchor,p):
    l,u=anchor_bounds[anchor];d=u-l
    return Vector([l[i]+p[i]*d[i] for i in range(3)])
def size(anchor,s):
    l,u=anchor_bounds[anchor];return Vector([(u[i]-l[i])*s[i] for i in range(3)])
def ring_mesh(name,rings,mat):
    n=len(rings[0]);verts=[v for ring in rings for v in ring]
    faces=[tuple(reversed(range(n)))]
    for i in range(len(rings)-1):
        for j in range(n):
            k=(j+1)%n;faces.append((i*n+j,i*n+k,(i+1)*n+k,(i+1)*n+j))
    faces.append(tuple(range((len(rings)-1)*n,len(rings)*n)))
    return mesh(name,verts,faces,mat)
def build(spec):
    k=spec["kind"];anchor=spec["anchor"];mat=materials[spec["material"]]
    name="P2_"+spec["id"]
    if k=="box":
        c=pos(anchor,spec["center"]);s=size(anchor,spec["size"])
        bpy.ops.mesh.primitive_cube_add(size=1,location=c);o=bpy.context.object;o.name=name
        o.dimensions=s;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
        o.data.materials.append(mat);added.append(o);bevel(o,min(s)*spec["bevel"])
    elif k=="relief":
        # arbitrary simple polygon in normalized x/z, extruded in local y.
        points=spec["profile"]; y=spec["depth_at"];th=spec["thickness"]
        rings=[[pos(anchor,(x,y+offset,z)) for x,z in points] for offset in (0,th)]
        o=ring_mesh(name,rings,mat);bevel(o,min(size(anchor,(1,th,1)))*.12)
    elif k=="loft":
        # rectangular/tapered stone mouldings with variable cross-section at each z.
        rings=[]
        for z,x,y,w,d in spec["sections"]:
            rings.append([pos(anchor,(x+sx*w/2,y+sy*d/2,z)) for sx,sy in [(-1,-1),(1,-1),(1,1),(-1,1)]])
        o=ring_mesh(name,rings,mat);bevel(o,min(size(anchor,(.03,.1,.03))))
    elif k=="lathe":
        c=spec["center"];rings=[]
        for z,r in spec["profile"]:
            rings.append([pos(anchor,(c[0]+r*math.cos(2*pi*i/spec["sides"]),c[1]+r*math.sin(2*pi*i/spec["sides"]),z)) for i in range(spec["sides"])])
        o=ring_mesh(name,rings,mat)
        for p in o.data.polygons:p.use_smooth=True
    elif k=="curve":
        # Work controls all control points and section thickness, not preset arches.
        cu=bpy.data.curves.new(name,"CURVE");cu.dimensions="3D";cu.resolution_u=12
        cu.bevel_depth=spec["radius"]*min(size(anchor,(1,1,1)));cu.bevel_resolution=2;cu.use_fill_caps=True
        sp=cu.splines.new("BEZIER");sp.bezier_points.add(len(spec["points"])-1)
        for p,v in zip(sp.bezier_points,spec["points"]):
            p.co=pos(anchor,v);p.handle_left_type=p.handle_right_type="AUTO"
        o=bpy.data.objects.new(name,cu);scene.collection.objects.link(o)
        o.data.materials.append(mat);bpy.context.view_layer.objects.active=o
        bpy.ops.object.select_all(action="DESELECT");o.select_set(True);bpy.ops.object.convert(target="MESH")
        o=bpy.context.object;added.append(o)
    else:raise ValueError(k)
    groups.setdefault(anchor,[]).append(o)
for spec in plan["shapes"]:build(spec)
bpy.context.view_layer.update()
assert source_signatures=={o.name:signature(o) for o in source}
assert source_materials=={o.name:tuple(m.name if m else None for m in o.data.materials) for o in source}
def tris(objects):
    for o in objects:o.data.calc_loop_triangles()
    return sum(len(o.data.loop_triangles) for o in objects)
assert tris(source+added)<=18000
# Fixed full views identical to previous A/B experiment, plus fixed anchor close-ups.
images=render("candidate")
folder=OUT/"detail";folder.mkdir(exist_ok=True)
details={}
for label,keys,direction in [
 ("back",["back","pier_left","pier_right"],(.15,-1,.15)),
 ("rear",["back"],(.6,1,.35)),
 ("arms",["arm_left","arm_right","seat"],(.55,-1,.65)),
 ("base",["dais","step0","step1","step2"],(.5,-1,.4))]:
    parts=[o for o in source if any(o.name in anchors[k] for k in keys)]
    l,u=bounds(parts);c=(l+u)/2;s=max(u-l)*1.35
    camera.data.ortho_scale=s;camera.location=c+Vector(direction).normalized()*span*2
    camera.rotation_euler=(c-camera.location).to_track_quat("-Z","Y").to_euler()
    path=folder/(label+".png");scene.render.filepath=str(path);bpy.ops.render.render(write_still=True)
    details[label]=hashlib.sha256(path.read_bytes()).hexdigest()
manifest={"status":"NOT_APPROVED","round":plan["round"],"plan_sha256":hashlib.sha256(plan_path.read_bytes()).hexdigest(),
 "source_sha256":hashlib.sha256(raw).hexdigest(),"previous_run":plan["previous_run"],"origin":plan["origin"],
 "plan":plan,"mesh_count":len(source+added),"triangles":tris(source+added),"original_preserved":True,
 "full_views":images,"details":details,"blender":bpy.app.version_string,
 "limits":"Public review PNG only; procedural bump not baked to GLB; no formal promotion. Geometry count is not aesthetic score."}
(OUT/"comparison.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2))
print("THRONE_PHASE2",json.dumps(manifest,ensure_ascii=False))
