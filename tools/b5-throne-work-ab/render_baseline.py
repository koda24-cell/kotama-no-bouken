"""Same-source B5 throne visual comparison; original and conventional additive candidate."""
import bpy
import hashlib
import json
import os
import subprocess
from pathlib import Path
from mathutils import Matrix, Vector
from math import pi

SOURCE = Path("assets/3d/dungeons/b5_abyssal_star_realm/models/floor5_abyss_throne_refined_v2.glb")
OUT = Path(os.environ.get("OUTPUT_DIR", "render-output/b5-throne-work-ab"))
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
before={o.name:signature(o) for o in source}
original=render("original")
# Conventional fixed rule: add modest stone relief bands and aged gold studs.
# No removal, reshaping, material edits, or Work call.
stone=bpy.data.materials.get("Carved Ash Stone")
gold=bpy.data.materials.get("Aged Gold")
assert stone and gold
back=next(o for o in source if o.name=="Demon_Throne_Back")
a,b=bounds([back])
width=b.x-a.x
height=b.z-a.z
front=a.y
assert width>0.1 and height>0.1
added=[]
def box(name,loc,scale,material,bevel):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    obj=bpy.context.object
    obj.name=name
    obj.dimensions=scale
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    obj.data.materials.append(material)
    mod=obj.modifiers.new("Edge chamfer","BEVEL")
    mod.width=bevel
    mod.segments=2
    bpy.ops.object.modifier_apply(modifier=mod.name)
    added.append(obj)
for side in (-1,1):
    x=(a.x+b.x)/2+side*width*.40
    box("AB_A_relief_"+str(side),(x,front-width*.012,a.z+height*.53),
        (width*.075,width*.04,height*.73),stone,width*.012)
    for i in range(3):
        box("AB_A_stud_%s_%s"%(side,i),(x,front-width*.045,a.z+height*(.25+i*.22)),
            (width*.065,width*.035,width*.065),gold,width*.012)
bpy.context.view_layer.update()
assert before=={o.name:signature(o) for o in source}
a_images=render("A-conventional")
def counts(objects):
    for o in objects:o.data.calc_loop_triangles()
    return {"mesh_objects":len(objects),"triangles":sum(len(o.data.loop_triangles) for o in objects)}
manifest={"source_commit":"ffe8b950197f81c478b9d2faeb7a582f5d936e7c","source_blob":"f855626d6b5f5db774cf35b2fee5a16854382b3d",
          "source_sha256":hashlib.sha256(raw).hexdigest(),"blender":bpy.app.version_string,
          "scope":"27 named throne meshes from actual game modular GLB; isolated review, not entire scene",
          "approval":"NOT_APPROVED","work_called":False,"original_meshes_unchanged":True,
          "source_meshes":sorted(before),"original":{"renders":original,**counts(source)},
          "A_conventional":{"renders":a_images,**counts(source+added)},
          "B_work":{"status":"not_run","reason":"requires real Work review of source render"},
          "camera":{"center":list(center),"ortho_scale":span,"views":views},
          "note":"Public preview PNG only. No unpublished candidate GLB or Blend uploaded. No game integration."}
(OUT/"comparison.json").write_text(json.dumps(manifest,indent=2),encoding="utf8")
print("B5_THRONE_AB_BASELINE",json.dumps(manifest),flush=True)
