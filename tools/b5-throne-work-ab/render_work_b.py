"""B candidate: only bounded, data-driven additions from Work review."""
import bpy
import hashlib
import json
import os
import subprocess
from pathlib import Path
from mathutils import Matrix, Vector
from math import pi

SOURCE = Path("assets/3d/dungeons/b5_abyssal_star_realm/models/floor5_abyss_throne_refined_v2.glb")
OUT = Path(os.environ.get("OUTPUT_DIR", "render-output/b5-throne-work-b"))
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

# The review file is data, not Python or shell instructions.
PLAN=Path("tools/b5-throne-work-ab/work-plan-d.json")
assert PLAN.stat().st_size <= 8192
plan=json.loads(PLAN.read_text(encoding="utf8"))
expected={"schema":1,"source_run":46627344670,"review_pr":35,
          "source_sha256":"e2e6d47ad250055fca87e4460b50396211dc9ba7bcdb0e6dec225bc9ddae5f35",
          "original_renders":{"front":"9d585f365a733fab2a4799246a5a71f9b96f1a68bb3cdadd414430e60c795280",
          "side":"3a7d025e01bb18e6508962ad2b588692c5c778e4e538c6356b49bc708d85df95",
          "angle":"26d17530c34a267c12de729f410bd9574c881a0c2cb83bdbb0e1c74b3ef9d642"}}
assert set(plan)==set(expected)|{"operations","rationale","origin"}
assert all(plan[k]==v for k,v in expected.items())
assert plan["source_sha256"]==hashlib.sha256(raw).hexdigest()
assert plan["origin"]=="work_event"
ops=plan["operations"]
assert set(ops)=={"arch_crown","stone_support","iron_trim"}
assert all(type(x) is int and 1<=x<=3 for x in ops.values())
assert isinstance(plan["rationale"],str) and 1<=len(plan["rationale"])<=1500
before={o.name:signature(o) for o in source}
material_before={o.name:tuple(m.name if m else None for m in o.data.materials) for o in source}
stone=bpy.data.materials.get("Carved Ash Stone")
gold=bpy.data.materials.get("Aged Gold")
iron=bpy.data.materials.get("Blackened Silver")
assert stone and gold and iron
aged=gold.copy()
aged.name="AB_B muted old gold"
bsdf=next(n for n in aged.node_tree.nodes if n.type=="BSDF_PRINCIPLED")
bsdf.inputs["Base Color"].default_value=(.24,.14,.055,1)
bsdf.inputs["Roughness"].default_value=.6
back=next(o for o in source if o.name=="Demon_Throne_Back")
a,b=bounds([back])
w=b.x-a.x
h=b.z-a.z
cx=(a.x+b.x)/2
front=a.y
added=[]
def box(name,loc,size,mat,bevel=.015):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    o=bpy.context.object
    o.name="AB_B_"+name
    o.dimensions=size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(mat)
    mod=o.modifiers.new("Chamfer","BEVEL")
    mod.width=min(bevel,min(size)*.24)
    mod.segments=1
    bpy.ops.object.modifier_apply(modifier=mod.name)
    added.append(o)
    return o
def beam(name,p,q,width,depth,mat):
    p,q=Vector(p),Vector(q)
    o=box(name,(p+q)/2,(width,depth,(q-p).length),mat)
    o.rotation_euler=(q-p).to_track_quat("Z","Y").to_euler()
    return o
# Work selected density and protrusion within reviewed limits. Existing mesh
# topology, transform and material assignments are not touched.
level=ops["arch_crown"]
y=front-w*.027
z0=a.z+h*.68
z1=b.z+h*(.06+.025*level)
for sign in (-1,1):
    coords=[(cx+sign*w*.42,y,z0),(cx+sign*w*.36,y,a.z+h*.88),
            (cx+sign*w*.20,y,a.z+h*.99),(cx,y,z1)]
    for i,(p,q) in enumerate(zip(coords,coords[1:])):
        beam("arch_%s_%s"%(sign,i),p,q,w*.055,w*.065,stone)
    for i in range(level):
        q=(cx+sign*w*(.12+.085*i),y-w*.045,a.z+h*(.78+.025*i))
        beam("crown_%s_%s"%(sign,i),q,(q[0],q[1],q[2]+h*.075),w*.035,w*.025,aged)
beam("crown_base",(cx-w*.23,y-w*.045,a.z+h*.77),(cx+w*.23,y-w*.045,a.z+h*.77),w*.045,w*.035,aged)
level=ops["stone_support"]
for sign in (-1,1):
    x=cx+sign*w*.35
    box("rear_buttress_"+str(sign),(x,b.y+w*.045,a.z+h*.44),(w*.12,w*(.12+.035*level),h*.83),stone)
    box("rear_foot_"+str(sign),(x,b.y+w*.09,a.z+h*.08),(w*.19,w*.32,h*.16),stone)
for name in ["Throne_Dais","Throne_Stair_0","Throne_Stair_1","Throne_Stair_2"]:
    ob=next(o for o in source if o.name==name)
    l,u=bounds([ob]); dx=u.x-l.x; dz=u.z-l.z
    for i in range(1,2+level):
        x=l.x+dx*i/(2+level)
        box(name+"_joint_"+str(i),(x,l.y-.012,l.z+dz*.5),(.035,.045,dz*.82),iron,.006)
        # shallow surface chip facsimile: additive contrasting stone, no boolean cuts.
        o=box(name+"_chip_"+str(i),(x+.045,l.y-.018,l.z+dz*.80),(.10,.05,.07),stone,.014)
        o.rotation_euler.y=.25*(-1)**i
level=ops["iron_trim"]
for sign in (-1,1):
    ob=next(o for o in source if o.name=="Throne_Arm_"+str(sign))
    l,u=bounds([ob])
    dx,dy,dz=u-l
    x=(l.x+u.x)/2
    for edge in (-1,1):
        box("iron_arm_%s_%s"%(sign,edge),(x+edge*dx*.40,(l.y+u.y)/2,u.z+.025),(dx*.15,dy*.93,.055),iron,.01)
    for i in range(level+1):
        box("arm_rivet_%s_%s"%(sign,i),(x,l.y+dy*(i+1)/(level+2),u.z+.045),(dx*.26,dx*.26,.075),aged,.02)
bpy.context.view_layer.update()
assert before=={o.name:signature(o) for o in source}
assert material_before=={o.name:tuple(m.name if m else None for m in o.data.materials) for o in source}
assert len(added)<=64
def counts(objects):
    for o in objects:o.data.calc_loop_triangles()
    return {"mesh_objects":len(objects),"triangles":sum(len(o.data.loop_triangles) for o in objects)}
stats=counts(source+added)
assert stats["triangles"]<=4500,stats
images=render("B-work")
manifest={"source_commit":"ffe8b950197f81c478b9d2faeb7a582f5d936e7c",
          "source_sha256":hashlib.sha256(raw).hexdigest(),"baseline_run":46627344670,
          "plan_sha256":hashlib.sha256(PLAN.read_bytes()).hexdigest(),"plan":plan,
          "blender":bpy.app.version_string,"approval":"NOT_APPROVED",
          "original_meshes_unchanged":True,"original_material_assignments_unchanged":True,
          "B_work":{"renders":images,**stats},
          "camera":{"center":list(center),"ortho_scale":span,"views":views},
          "scope":"same isolated 27 throne meshes; Work chooses bounded operation parameters; code authored by GPT",
          "note":"Only authorized review PNG and manifest in public artifact; no candidate GLB/Blend promotion. Artistic comparison pending."}
(OUT/"comparison.json").write_text(json.dumps(manifest,indent=2,ensure_ascii=False),encoding="utf8")
print("B5_THRONE_WORK_B",json.dumps(manifest,ensure_ascii=False),flush=True)
