"""Reconstruct real inferred relative-depth PNG + explicit silhouette into a closed relief."""
import bpy,bmesh,numpy as np, math, os, json,hashlib,struct
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path
ROOT=Path(os.environ["DEPTH_OUTPUT"]);OUT=Path(os.environ["RELIEF_OUTPUT"]);OUT.mkdir(parents=True,exist_ok=True)
report=json.loads((ROOT/"inference_report.json").read_text())
assert report["device"]=="cpu" and report["metric_depth"] is False
for name in ("target_mask.png","target_depth.png"):
    assert hashlib.sha256((ROOT/name).read_bytes()).hexdigest()==report["files"][name]
bpy.ops.wm.read_factory_settings(use_empty=True);scene=bpy.context.scene
n=192;size=1.2;step=size/n;depth_range=.18
def read(p):
    im=bpy.data.images.load(str(p.resolve()),check_existing=False);im.colorspace_settings.name="Non-Color";assert tuple(im.size)==(n,n)
    a=np.empty(n*n*4,np.float32);im.pixels.foreach_get(a);bpy.data.images.remove(im);return a.reshape(n,n,4)[:,:,0]
mask=read(ROOT/"target_mask.png")>.5;dep=read(ROOT/"target_depth.png")*depth_range
cells=np.argwhere(mask);assert 100<len(cells)<n*n-100
verts=[];faces=[];ids={};edges=[]
def vid(x,z,front):
    key=(int(x),int(z),front)
    if key not in ids:
        d=[float(dep[j,i]) for j in (z-1,z) for i in (x-1,x) if 0<=i<n and 0<=j<n and mask[j,i]]
        ids[key]=len(verts);verts.append((float(x*step-size/2),-sum(d)/len(d) if front else .055,float(z*step-size/2)))
    return ids[key]
for j,i in cells:
    q=[(i,j),(i+1,j),(i+1,j+1),(i,j+1)]
    faces.extend([tuple(vid(x,z,True) for x,z in q),tuple(vid(x,z,False) for x,z in reversed(q))])
    for dj,di,a,b in [(0,-1,q[3],q[0]),(0,1,q[1],q[2]),(-1,0,q[0],q[1]),(1,0,q[2],q[3])]:
        if not (0<=j+dj<n and 0<=i+di<n and mask[j+dj,i+di]):edges.append((a,b))
for a,b in edges:faces.append((vid(*a,True),vid(*b,True),vid(*b,False),vid(*a,False)))
me=bpy.data.meshes.new("AI estimated depth relief");me.from_pydata(verts,[],faces);me.update();assert not me.validate(verbose=False)
bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bad=sum(not e.is_manifold for e in bm.edges);vol=abs(bm.calc_volume(signed=True));bm.to_mesh(me);bm.free()
assert bad==0 and vol>0
ob=bpy.data.objects.new("Inferred depth - sculpt candidate",me);scene.collection.objects.link(ob)
for p in me.polygons:p.use_smooth=True
tree=BVHTree.FromPolygons([v.co.copy() for v in me.vertices],[tuple(p.vertices) for p in me.polygons],all_triangles=False)
hits=np.zeros((n,n),bool);actual=np.zeros((n,n),np.float32)
for j in range(n):
    for i in range(n):
        co,*_=tree.ray_cast(Vector(((i+.5)*step-size/2,-1,(j+.5)*step-size/2)),Vector((0,1,0)),2)
        if co is not None:hits[j,i]=True;actual[j,i]=-co.y
iou=float((hits&mask).sum()/(hits|mask).sum());err=float(np.mean(abs(actual[mask]-dep[mask])))
assert iou>.99 and err<.005,(iou,err)
m=bpy.data.materials.new("Neutral stone");m.use_nodes=True;p=m.node_tree.nodes.get("Principled BSDF");p.inputs["Base Color"].default_value=(.34,.38,.43,1);p.inputs["Roughness"].default_value=.74;me.materials.append(m)
scene.render.engine="CYCLES";scene.cycles.samples=24;scene.cycles.use_denoising=True
scene.render.resolution_x=1000;scene.render.resolution_y=1000;scene.render.resolution_percentage=100;scene.render.image_settings.file_format="PNG"
scene.world=bpy.data.worlds.new("Studio");scene.world.use_nodes=True;scene.world.node_tree.nodes["Background"].inputs[0].default_value=(.055,.065,.08,1);scene.world.node_tree.nodes["Background"].inputs[1].default_value=.45
for loc,power,size in [((-3,-3,3),500,2.3),((2,-2,1),220,2.5),((1,2,3),430,1.6)]:
    bpy.ops.object.light_add(type="AREA",location=loc);l=bpy.context.object;l.data.energy=power;l.data.size=size;l.rotation_euler=(-l.location).to_track_quat("-Z","Y").to_euler()
bpy.ops.object.camera_add();cam=bpy.context.object;cam.data.type="ORTHO";cam.data.ortho_scale=1.35;scene.camera=cam
for name,d in [("front",(0,-1,0)),("angle",(.6,-1,.3)),("side",(1,-.04,0))]:
    cam.location=Vector(d).normalized()*5;cam.rotation_euler=(-cam.location).to_track_quat("-Z","Y").to_euler();scene.render.filepath=str(OUT/(name+".png"));bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=str((OUT/"inferred_relief.blend").resolve()),compress=True)
bpy.ops.object.select_all(action="DESELECT");ob.select_set(True);bpy.context.view_layer.objects.active=ob
bpy.ops.export_scene.gltf(filepath=str((OUT/"inferred_relief.glb").resolve()),export_format="GLB",use_selection=True)
me.calc_loop_triangles();b=(OUT/"inferred_relief.glb").read_bytes();nbytes=struct.unpack_from("<I",b,12)[0];g=json.loads(b[20:20+nbytes]);tris=sum(g["accessors"][p["indices"]]["count"]//3 for m in g["meshes"] for p in m["primitives"])
assert b[:4]==b"glTF" and tris==len(me.loop_triangles)
result={"status":"NOT_APPROVED","blender":bpy.app.version_string,"source_inference":report,"mask_to_mesh_iou":iou,"input_depth_to_mesh_mae_m":err,"triangles":tris,"scope":"relative inferred depth with explicit known mask; metric accuracy and general image reconstruction not claimed","files":{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in OUT.iterdir() if p.is_file()}}
(OUT/"relief_report.json").write_text(json.dumps(result,indent=2))
print("INFERRED_RELIEF_VERIFIED",json.dumps({"triangles":tris,"iou":iou,"input_to_mesh_mae":err}),flush=True)
