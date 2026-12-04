"""V2: high-detail ore, V1 retained."""
import bpy, bmesh, math, random, hashlib, json, os
from pathlib import Path
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree
OUT=Path(os.environ["OUTPUT_DIR"]); OUT.mkdir(parents=True,exist_ok=True)
kind=OUT.name
configs={
 "ore-copper": dict(seed=41,rock=(.075,.065,.055),color=(.48,.19,.055),metal=.85,rough=.29,em=0,trans=0,count=38,length=(.05,.19),radius=(.055,.17)),
 "ore-ice": dict(seed=42,rock=(.16,.23,.27),color=(.21,.68,.88),metal=.0,rough=.09,em=.008,trans=.88,count=24,length=(.16,.98),radius=(.045,.18)),
 "ore-magic": dict(seed=43,rock=(.025,.017,.039),color=(.18,.018,.46),metal=.28,rough=.21,em=1.35,trans=.14,count=27,length=(.12,.83),radius=(.045,.16)),
}
cfg=configs[kind]; rng=random.Random(cfg["seed"])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine="CYCLES";scene.cycles.samples=36
scene.cycles.max_bounces=10
scene.cycles.transmission_bounces=8
scene.render.resolution_x=800;scene.render.resolution_y=800;scene.render.resolution_percentage=100
scene.render.image_settings.file_format="PNG"
scene.world=bpy.data.worlds.new("World");scene.world.use_nodes=True
scene.world.node_tree.nodes["Background"].inputs[0].default_value=(.18,.21,.27,1)
scene.world.node_tree.nodes["Background"].inputs[1].default_value=.25 if kind=="ore-magic" else .40
def mat(name,c,metal=0,rough=.7,em=0,trans=0):
    m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True
    p=m.node_tree.nodes.get("Principled BSDF")
    for k,v in {"Base Color":(*c,1),"Metallic":metal,"Roughness":rough,"Emission Color":(*c,1),"Emission Strength":em,"Transmission Weight":trans,"IOR":1.46}.items(): p.inputs[k].default_value=v
    return m
rocks=[mat("Basalt stratum "+str(i),tuple(x*f for x in cfg["rock"]),rough=.82) for i,f in enumerate((.55,.82,1,1.32,1.65))]
# Existing Shape Lab noise/bump technique, close-up Blender material.
for m in rocks:
    nt=m.node_tree;p=nt.nodes.get("Principled BSDF")
    coord=nt.nodes.new("ShaderNodeTexCoord")
    fine=nt.nodes.new("ShaderNodeTexNoise");fine.inputs["Scale"].default_value=42;fine.inputs["Detail"].default_value=4
    nt.links.new(coord.outputs["Object"],fine.inputs["Vector"])
    bump=nt.nodes.new("ShaderNodeBump");bump.inputs["Strength"].default_value=.30;bump.inputs["Distance"].default_value=.035
    nt.links.new(fine.outputs["Fac"],bump.inputs["Height"]);nt.links.new(bump.outputs["Normal"],p.inputs["Normal"])
minerals=[mat("Mineral facet "+str(i),tuple(min(x*f,1) for x in cfg["color"]),cfg["metal"],cfg["rough"],cfg["em"]*e,cfg["trans"]) for i,(f,e) in enumerate(((.50,.25),(.78,.40),(1,.68),(1.18,2.3)))]
def normals(mesh):
    bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(mesh);bm.free();mesh.update()
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6,radius=1)
host=bpy.context.object;host.name="HOST_rock"
dims={"ore-copper":(1.28,.78,.59),"ore-ice":(.95,.83,.76),"ore-magic":(1.03,.72,.94)}[kind]
offset=Vector((cfg["seed"]*.31,2.4,-1.3))
for v in host.data.vertices:
    p=v.co.copy()
    q=Vector((p.x*2.2,p.y*2.2,p.z*3.7))+offset
    broad=noise.noise_vector(q)[0]
    medium=noise.noise_vector(p*7.5+offset)[1]
    fine=noise.noise_vector(p*22+offset)[2]
    vein=noise.noise_vector(Vector((p.x*3,p.y*4,p.z*12))+offset)[2]
    fissure=max(0,1-abs(vein)*6)**2
    shape=1+.26*broad+.105*medium+.029*fine-.095*fissure
    if kind=="ore-copper":shape+=.065*math.cos(9*p.z+2*p.x)
    elif kind=="ore-ice":shape+=.07*math.sin(6*p.x+4*p.z)
    else:shape+=.09*math.cos(5*p.y-7*p.z)
    v.co=(p.x*dims[0]*shape,p.y*dims[1]*shape,max(-.58,p.z*dims[2]*shape))
normals(host.data)
tex=bpy.data.textures.new("Fine erosion",type="CLOUDS");tex.noise_scale=.105;tex.noise_depth=2
disp=host.modifiers.new("Physical fine erosion","DISPLACE");disp.texture=tex;disp.strength=.028;disp.texture_coords="GLOBAL"
bpy.ops.object.modifier_apply(modifier=disp.name)
normals(host.data)
for m in rocks:host.data.materials.append(m)
for f in host.data.polygons:
    p=f.center;n=noise.noise_vector(Vector((p.x*3,p.y*3,p.z*7))+offset)[0]
    f.material_index=max(0,min(4,int(2.5+n*2.0)))
    f.use_smooth=True
base_hash=hashlib.sha256(repr([tuple(v.co) for v in host.data.vertices]).encode()).hexdigest()
tree=BVHTree.FromPolygons([v.co.copy() for v in host.data.vertices],[tuple(p.vertices) for p in host.data.polygons],all_triangles=False)
def crystal(name,origin,axis,length,radius,sides):
    axis=axis.normalized();u=axis.cross(Vector((0,0,1)))
    if u.length<.01:u=axis.cross(Vector((0,1,0)))
    u.normalize();v=axis.cross(u).normalized()
    phase=rng.uniform(0,math.tau);verts=[];faces=[]
    ring=[(-.28,.82),(0,1),(.64,.96),(.86,.64),(1,.04)]
    if kind=="ore-copper":ring=[(-.45,.85),(0,1),(.50,1.04),(.82,.81),(1,.48)]
    if kind=="ore-magic":ring=[(-.30,.72),(0,1),(.43,.89),(.75,.75),(1,.035)]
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
    facet=[rng.choices((0,1,2,3),(1,3,7,1))[0] for _ in range(sides)]
    for p in mesh.polygons:
        p.material_index=facet[p.index%sides] if p.index<(len(ring)-1)*sides else 1
        if kind=="ore-magic" and p.index//sides==2 and p.index%sides==0:p.material_index=3
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active=ob
    ob.select_set(True)
    bevel=ob.modifiers.new("Crystal edge polish","BEVEL");bevel.width=min(.006,radius*.035);bevel.segments=2
    bpy.ops.object.modifier_apply(modifier=bevel.name)
    ob.select_set(False)
    return ob
# Sample actual host surface; embed roots and avoid uniformly radial spikes.
placed=[]
for i in range(cfg["count"]):
    for attempt in range(80):
        if kind=="ore-copper":
            x=rng.uniform(-1.15,1.15); z=.24*math.sin(x*3)+rng.uniform(-.22,.21)
            d=Vector((x,-.95,z)).normalized()
        else:
            d=Vector((rng.uniform(-.95,.95),rng.uniform(-.9,.35),rng.uniform(.25,1))).normalized()
        point,n,_,_=tree.ray_cast(d*3,-d)
        if point is not None and all((point-p).length>(.09 if kind=="ore-copper" else .12) for p in placed):break
    else:continue
    placed.append(point.copy())
    axis=(n*.80+Vector((rng.uniform(-.23,.23),rng.uniform(-.23,.2),.55))).normalized()
    if kind=="ore-copper":axis=n.normalized()
    length=rng.uniform(*cfg["length"]);radius=rng.uniform(*cfg["radius"])
    crystal("MINERAL_%02d"%i,point-n*radius*.48,axis,length,radius,rng.choice((5,6,6,7)))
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
light("Key",(-3,-4,5),420,(1,.9,.8),2.4)
light("Fill",(3,-1,3),150 if kind=="ore-magic" else 260,(.65,.82,1),2.5)
light("Rim",(1,4,4),540,(.75,.8,1),2.4)
camd=bpy.data.cameras.new("Review");cam=bpy.data.objects.new("Review",camd);scene.collection.objects.link(cam);scene.camera=cam
camd.type="ORTHO";camd.ortho_scale=3.8
for name,loc in {"front":(0,-6,1.6),"side":(6,0,1.6),"angle":(4,-5,4)}.items():
    cam.location=loc;aim(cam,(0,0,.24));scene.render.filepath=str(OUT/(name+".png"));bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/(kind+".blend")))
expected=[glb,OUT/(kind+".blend")]+[OUT/(v+".png") for v in ("front","side","angle")]
assert all(p.is_file() and p.stat().st_size>100 for p in expected)
for o in assets:o.data.calc_loop_triangles()
manifest={"version":"V2","status":"NOT_APPROVED","kind":kind,"config":cfg,"host_unchanged_after_attachment":True,"host_sha256":base_hash,"mineral_count":len(placed),"mesh_count":len(assets),"triangles":sum(len(o.data.loop_triangles) for o in assets),"blender":bpy.app.version_string,"files":{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in expected},"methods":["multiscale mesh deformation","applied Clouds Displace","Noise-to-Bump closeup shader","applied crystal edge bevel","coherent facet materials","surface raycast attachment"],"limitations":"Blender procedural bump not baked to GLB; Geometry Nodes and high-to-low normal bake not implemented in this specimen; Web transmission and performance not verified."}
(OUT/"manifest.json").write_text(json.dumps(manifest,indent=2))
print("ORE_REVIEW",json.dumps(manifest))
