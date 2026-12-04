"""Original ore review trio; one variant per shared Blender render job."""
import bpy, bmesh, math, random, hashlib, json, os
from pathlib import Path
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree
OUT=Path(os.environ["OUTPUT_DIR"]); OUT.mkdir(parents=True,exist_ok=True)
kind=OUT.name
configs={
 "ore-copper": dict(seed=41,rock=(.12,.105,.085),color=(.49,.23,.075),metal=.78,rough=.29,em=0,trans=0,count=30,length=(.09,.32),radius=(.07,.19)),
 "ore-ice": dict(seed=42,rock=(.14,.22,.29),color=(.10,.55,.83),metal=.0,rough=.17,em=.035,trans=.55,count=17,length=(.24,.98),radius=(.055,.17)),
 "ore-magic": dict(seed=43,rock=(.065,.047,.09),color=(.24,.035,.56),metal=.18,rough=.25,em=.8,trans=.10,count=22,length=(.17,.74),radius=(.055,.15)),
}
cfg=configs[kind]; rng=random.Random(cfg["seed"])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine="CYCLES";scene.cycles.samples=20
scene.render.resolution_x=640;scene.render.resolution_y=640;scene.render.resolution_percentage=100
scene.render.image_settings.file_format="PNG"
scene.world=bpy.data.worlds.new("World");scene.world.use_nodes=True
scene.world.node_tree.nodes["Background"].inputs[0].default_value=(.18,.21,.27,1)
scene.world.node_tree.nodes["Background"].inputs[1].default_value=.45
def mat(name,c,metal=0,rough=.7,em=0,trans=0):
    m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True
    p=m.node_tree.nodes.get("Principled BSDF")
    for k,v in {"Base Color":(*c,1),"Metallic":metal,"Roughness":rough,"Emission Color":(*c,1),"Emission Strength":em,"Transmission Weight":trans,"IOR":1.46}.items(): p.inputs[k].default_value=v
    return m
rocks=[mat("Basalt stratum "+str(i),tuple(x*f for x in cfg["rock"]),rough=.82) for i,f in enumerate((.55,.82,1,1.32,1.65))]
minerals=[mat("Mineral facet "+str(i),tuple(min(x*f,1) for x in cfg["color"]),cfg["metal"],cfg["rough"],cfg["em"]*e,cfg["trans"]) for i,(f,e) in enumerate(((.46,.38),(.8,.7),(1,1),(1.22,1.2)))]
def normals(mesh):
    bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(mesh);bm.free();mesh.update()
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4,radius=1)
host=bpy.context.object;host.name="HOST_rock"
for v in host.data.vertices:
    p=v.co.copy(); q=Vector((p.x*2.2,p.y*2.2,p.z*3.7))
    a=noise.noise_vector(q)[0];b=noise.noise_vector(p*8.5)[1]
    fracture=abs(noise.noise_vector(Vector((p.x*3,p.y*4,p.z*13)))[2])
    r=1+.19*a+.07*b-.09*max(0,1-fracture*5)
    v.co=(p.x*1.15*r,p.y*.80*r,max(-.58,p.z*.75*r))
normals(host.data)
for m in rocks:host.data.materials.append(m)
for f in host.data.polygons:
    p=f.center; n=noise.noise_vector(Vector((p.x*3,p.y*3,p.z*12)))[0]
    f.material_index=max(0,min(4,int(2.5+n*3)))
base_hash=hashlib.sha256(repr([tuple(v.co) for v in host.data.vertices]).encode()).hexdigest()
tree=BVHTree.FromPolygons([v.co.copy() for v in host.data.vertices],[tuple(p.vertices) for p in host.data.polygons],all_triangles=True)
def crystal(name,origin,axis,length,radius,sides):
    axis=axis.normalized();u=axis.cross(Vector((0,0,1)))
    if u.length<.01:u=axis.cross(Vector((0,1,0)))
    u.normalize();v=axis.cross(u).normalized()
    phase=rng.uniform(0,math.tau);verts=[];faces=[]
    ring=[(-.20,.82),(0,1),(.55,.93),(.79,.71),(1,.07)]
    if kind=="ore-copper":ring=[(-.35,.75),(0,1),(.50,1.04),(.85,.66),(1,.32)]
    for h,scale in ring:
        for j in range(sides):
            t=phase+math.tau*j/sides
            p=origin+axis*(h*length)+radius*scale*(1+rng.uniform(-.10,.10))*(math.cos(t)*u+math.sin(t)*v)
            verts.append(tuple(p))
    for i in range(len(ring)-1):
        for j in range(sides):
            a=i*sides+j;b=i*sides+(j+1)%sides;faces.append((a,b,b+sides,a+sides))
    faces.extend([tuple(reversed(range(sides))),tuple(range((len(ring)-1)*sides,len(ring)*sides))])
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);normals(mesh)
    ob=bpy.data.objects.new(name,mesh);scene.collection.objects.link(ob)
    for m in minerals:mesh.materials.append(m)
    for p in mesh.polygons:p.material_index=rng.choices((0,1,2,3),(1,3,6,2))[0]
    return ob
# Sample actual host surface; embed roots and avoid uniformly radial spikes.
placed=[]
for i in range(cfg["count"]):
    for attempt in range(80):
        if kind=="ore-copper":
            x=rng.uniform(-.9,.9); z=.24*math.sin(x*3)+rng.uniform(-.16,.15)
            d=Vector((x,-.95,z)).normalized()
        else:
            d=Vector((rng.uniform(-.95,.95),rng.uniform(-.9,.35),rng.uniform(.25,1))).normalized()
        point,n,_,_=tree.ray_cast(d*3,-d)
        if point is not None and all((point-p).length>.13 for p in placed):break
    else:continue
    placed.append(point.copy())
    axis=(n*.75+Vector((rng.uniform(-.3,.3),rng.uniform(-.3,.2),.55))).normalized()
    length=rng.uniform(*cfg["length"]);radius=rng.uniform(*cfg["radius"])
    crystal("MINERAL_%02d"%i,point-n*radius*.28,axis,length,radius,rng.choice((5,6,6,7)))
assert len(placed)>=10
assert base_hash==hashlib.sha256(repr([tuple(v.co) for v in host.data.vertices]).encode()).hexdigest()
assets=[o for o in scene.objects if o.type=="MESH"]
# Merge only mineral mesh objects by material while preserving separate host.
bpy.ops.object.select_all(action="DESELECT")
for o in assets:
    if o!=host:o.select_set(True)
bpy.context.view_layer.objects.active=next(o for o in assets if o!=host)
bpy.ops.object.join();bpy.context.object.name="MINERAL_cluster"
assets=[o for o in scene.objects if o.type=="MESH"]
for o in assets:o.select_set(True)
host.select_set(True)
bpy.context.view_layer.objects.active=host
glb=OUT/(kind+".glb")
assert "FINISHED" in bpy.ops.export_scene.gltf(filepath=str(glb),export_format="GLB",use_selection=True,export_apply=True)
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat("-Z","Y").to_euler()
def light(name,loc,power,color,size):
    d=bpy.data.lights.new(name,"AREA");d.energy=power;d.color=color;d.shape="DISK";d.size=size
    o=bpy.data.objects.new(name,d);scene.collection.objects.link(o);o.location=loc;aim(o,(0,0,.15))
light("Key",(-3,-4,5),530,(1,.9,.8),4)
light("Fill",(3,-1,3),310,(.65,.82,1),3)
light("Rim",(1,4,4),500,(.75,.8,1),3)
camd=bpy.data.cameras.new("Review");cam=bpy.data.objects.new("Review",camd);scene.collection.objects.link(cam);scene.camera=cam
camd.type="ORTHO";camd.ortho_scale=3.8
for name,loc in {"front":(0,-6,1.6),"side":(6,0,1.6),"angle":(4,-5,4)}.items():
    cam.location=loc;aim(cam,(0,0,.24));scene.render.filepath=str(OUT/(name+".png"));bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/(kind+".blend")))
expected=[glb,OUT/(kind+".blend")]+[OUT/(v+".png") for v in ("front","side","angle")]
assert all(p.is_file() and p.stat().st_size>100 for p in expected)
for o in assets:o.data.calc_loop_triangles()
manifest={"version":"V1","status":"NOT_APPROVED","kind":kind,"config":cfg,"host_unchanged_after_attachment":True,"host_sha256":base_hash,"mineral_count":len(placed),"mesh_count":len(assets),"triangles":sum(len(o.data.loop_triangles) for o in assets),"blender":bpy.app.version_string,"files":{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in expected},"limitations":"Python procedural mesh, not full Geometry Nodes framework; Web transmission and performance not verified."}
(OUT/"manifest.json").write_text(json.dumps(manifest,indent=2))
print("ORE_REVIEW",json.dumps(manifest))
