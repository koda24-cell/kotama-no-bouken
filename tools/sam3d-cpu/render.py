"""Blender 5.3 candidate: procedural fixture or real SAMT mesh; no fake AI output."""
import bpy, bmesh, json, math, os, sys, hashlib
from pathlib import Path
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
from samt import read_mesh

out=Path(os.environ["OUTPUT_DIR"])
out.mkdir(parents=True,exist_ok=True)
rawdir=os.environ.get("SAM3D_RAW_DIR")
mode="sam3d_raw" if rawdir else "procedural_fixture_not_sam3d"
bpy.ops.wm.read_factory_settings(use_empty=True)
provenance=None
if rawdir:
    raw=Path(rawdir)
    provenance=json.loads((raw/"metrics.json").read_text())
    if provenance.get("status")!="raw_mesh_generated" or provenance.get("dtype") not in ("q4_k","q8_0"):
        raise RuntimeError("missing successful inference receipt")
    for n in ("vertices.samt","faces.samt"):
        if hashlib.sha256((raw/n).read_bytes()).hexdigest()!=provenance.get("raw_hashes",{}).get(n):
            raise RuntimeError("raw hash mismatch")
    v,f=read_mesh(Path(rawdir)/"vertices.samt",Path(rawdir)/"faces.samt")
    mesh=bpy.data.meshes.new("raw_samt")
    mesh.from_pydata(v,[],f)
    mesh.update()
    ob=bpy.data.objects.new("SAM3D_candidate",mesh)
    bpy.context.collection.objects.link(ob)
else:
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=1)
    ob=bpy.context.object
    for v in ob.data.vertices:
        x,y,z=v.co
        v.co *= 1+.14*math.sin(7*x+4*y)*math.cos(6*z-2*y)
        v.co.z *= .72
        v.co.x *= 1.22
    ob.name="procedural_fixture_not_sam3d"
def select():
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active=ob
def export(name):
    select()
    bpy.ops.export_scene.gltf(filepath=str(out/name),export_format="GLB",use_selection=True)
def metrics():
    bm=bmesh.new()
    bm.from_mesh(ob.data)
    m={"vertices":len(bm.verts),"faces":len(bm.faces),"boundary_edges":sum(e.is_boundary for e in bm.edges),"nonmanifold_edges":sum(not e.is_manifold for e in bm.edges)}
    bm.free()
    return m
before=metrics()
export("raw.glb")
# Clean a candidate copy only; raw export and tensors remain immutable.
ob.data=ob.data.copy()
bm=bmesh.new()
bm.from_mesh(ob.data)
bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=1e-6)
bmesh.ops.dissolve_degenerate(bm,edges=list(bm.edges),dist=1e-7)
bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
bm.to_mesh(ob.data)
bm.free()
ob.data.update()
if not ob.data.polygons:
    raise RuntimeError("empty mesh after cleanup")
after=metrics()
# Normalized camera framing for comparison; original raw remains unchanged.
coords=[v.co.copy() for v in ob.data.vertices]
lo=Vector(tuple(min(v[i] for v in coords) for i in range(3)))
hi=Vector(tuple(max(v[i] for v in coords) for i in range(3)))
center=(lo+hi)/2
extent=max(hi-lo)
if extent<=0: raise RuntimeError("zero extent")
for v in ob.data.vertices:
    v.co=(v.co-center)*2/extent
select()
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=.03)
bpy.ops.object.mode_set(mode="OBJECT")
mat=bpy.data.materials.new("procedural_rock_base_color_NOT_AI_TEXTURE")
mat.use_nodes=True
ob.data.materials.clear()
ob.data.materials.append(mat)
nodes=mat.node_tree.nodes
links=mat.node_tree.links
nodes.clear()
tex=nodes.new("ShaderNodeTexNoise")
tex.inputs["Scale"].default_value=5
ramp=nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].color=(.12,.09,.065,1)
ramp.color_ramp.elements[1].color=(.48,.36,.23,1)
emit=nodes.new("ShaderNodeEmission")
output=nodes.new("ShaderNodeOutputMaterial")
links.new(tex.outputs["Fac"],ramp.inputs["Fac"])
links.new(ramp.outputs["Color"],emit.inputs["Color"])
links.new(emit.outputs[0],output.inputs["Surface"])
image=bpy.data.images.new("base_color",width=512,height=512,alpha=False)
image.filepath_raw=str(out/"base_color.png")
image.file_format="PNG"
target=nodes.new("ShaderNodeTexImage")
target.image=image
nodes.active=target
target.select=True
scene=bpy.context.scene
scene.render.engine="CYCLES"
scene.cycles.device="CPU"
scene.cycles.samples=8
scene.render.bake.margin=8
select()
bpy.ops.object.bake(type="EMIT")
image.save()
image.pack()
bsdf=nodes.new("ShaderNodeBsdfPrincipled")
links.new(target.outputs["Color"],bsdf.inputs["Base Color"])
bsdf.inputs["Roughness"].default_value=.8
links.new(bsdf.outputs[0],output.inputs["Surface"])
export("candidate.glb")
# Actual GLB reimport for final renders.
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(out/"candidate.glb"))
if not any(o.type=="MESH" and len(o.data.polygons) for o in bpy.context.scene.objects):
    raise RuntimeError("GLB reimport has no mesh")
scene.render.resolution_x=384
scene.render.resolution_y=384
scene.render.resolution_percentage=100
scene.render.image_settings.file_format="PNG"
scene.render.image_settings.color_mode="RGBA"
scene.render.film_transparent=True
scene.world=bpy.data.worlds.new("review_world")
scene.world.use_nodes=True
scene.world.node_tree.nodes["Background"].inputs[1].default_value=.35
def light(pos,power,size):
    data=bpy.data.lights.new("area","AREA")
    data.energy=power
    data.shape="DISK"
    data.size=size
    o=bpy.data.objects.new("area",data)
    scene.collection.objects.link(o)
    o.location=pos
    o.rotation_euler=(-o.location).to_track_quat("-Z","Y").to_euler()
light((3,-4,5),450,4)
light((-4,1,3),250,3)
cam=bpy.data.objects.new("review_camera",bpy.data.cameras.new("review_camera"))
scene.collection.objects.link(cam)
scene.camera=cam
cam.data.type="ORTHO"
cam.data.ortho_scale=2.9
for name,pos in {"front":(0,-5,0),"side":(5,0,0),"back":(0,5,0),"angle":(4,-5,3)}.items():
    cam.location=pos
    cam.rotation_euler=(-cam.location).to_track_quat("-Z","Y").to_euler()
    scene.render.filepath=str(out/(name+".png"))
    bpy.ops.render.render(write_still=True)
# Only procedural test creates reference image/mask; never treated as SAM result.
if not rawdir:
    import numpy as np
    front=bpy.data.images.load(str(out/"front.png"),check_existing=False)
    pixels=np.empty(len(front.pixels),dtype=np.float32)
    front.pixels.foreach_get(pixels)
    alpha=(pixels.reshape(-1,4)[:,3]>.5).astype(np.float32)
    mask=bpy.data.images.new("fixture_mask",width=front.size[0],height=front.size[1],alpha=True)
    rgba=np.ones((len(alpha),4),dtype=np.float32)
    rgba[:,:3]=alpha[:,None]
    mask.pixels.foreach_set(rgba.ravel())
    mask.filepath_raw=str(out/"mask.png")
    mask.file_format="PNG"
    mask.save()
bpy.ops.wm.save_as_mainfile(filepath=str(out/"candidate.blend"))
files={p.name:{"sha256":hashlib.sha256(p.read_bytes()).hexdigest(),"bytes":p.stat().st_size} for p in out.iterdir() if p.is_file()}
(out/"review.json").write_text(json.dumps({"mode":mode,"approval":"NOT_APPROVED","texture":"procedural color bake, NOT reconstructed image texture","raw_topology":before,"cleaned_topology":after,"normalized_extent":2,"orientation":"not validated for SAM raw","inference":provenance,"files":files},indent=2))
