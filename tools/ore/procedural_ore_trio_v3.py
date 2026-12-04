"""V3: vein networks, clustered crystal growth, internal inclusions and real normal bake. V1/V2 retained."""
import bpy, bmesh, math, random, hashlib, json, os, struct, array
from pathlib import Path
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree
OUT=Path(os.environ["OUTPUT_DIR"]); OUT.mkdir(parents=True,exist_ok=True)
kind=OUT.name
configs={
 "ore-copper": dict(seed=41,rock=(.075,.065,.055),color=(.48,.19,.055),metal=.85,rough=.29,em=0,trans=0,count=38,length=(.05,.19),radius=(.055,.17)),
 "ore-ice": dict(seed=42,rock=(.16,.23,.27),color=(.21,.68,.88),metal=.0,rough=.09,em=.008,trans=.88,count=24,length=(.16,.98),radius=(.045,.18)),
 "ore-magic": dict(seed=43,rock=(.025,.017,.039),color=(.18,.018,.46),metal=.05,rough=.14,em=.25,trans=.76,count=27,length=(.12,.83),radius=(.045,.16)),
}
cfg=configs[kind]; rng=random.Random(cfg["seed"])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine="CYCLES";scene.cycles.samples=32
scene.cycles.use_denoising=True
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
vein_material=mat("Mineral vein",tuple(c*.67 for c in cfg["color"]),cfg["metal"],.32,cfg["em"]*.8,0)
inclusion_material=mat("Internal inclusions",(.12,.16,.19) if kind=="ore-ice" else (.25,.025,.45),0,.28,.8 if kind=="ore-magic" else 0,0)
fracture_material=mat("Internal fracture",(.63,.86,.95) if kind=="ore-ice" else (.55,.12,.75),0,.34,.45 if kind=="ore-magic" else 0,0)
core_material=mat("Inner mineral core",(.12,.58,.87) if kind=="ore-ice" else (.40,.03,.78),0,.23,2.8 if kind=="ore-magic" else 0,0)
internal_objects=[]
def mesh_object(name,verts,faces,material):
    me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update()
    ob=bpy.data.objects.new(name,me);scene.collection.objects.link(ob);me.materials.append(material)
    return ob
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
def crystal(name,origin,axis,length,radius,sides,inside=True):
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
        p.material_index=max(0,min(3,facet[p.index%sides]+(1 if p.index//sides==2 else 0)-(1 if p.index//sides==0 else 0))) if p.index<(len(ring)-1)*sides else 1
        if kind=="ore-magic" and p.index//sides==2 and p.index%sides==0:p.material_index=3
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active=ob
    ob.select_set(True)
    bevel=ob.modifiers.new("Crystal edge polish","BEVEL");bevel.width=min(.006,radius*.035);bevel.segments=2
    bpy.ops.object.modifier_apply(modifier=bevel.name)
    ob.select_set(False)
    if inside and kind!="ore-copper":
        # Thin irregular fracture sheets are physically inside the outer shell.
        # Radius and axial range are intentionally bounded by the crystal rings.
        for j in range(2):
            h=.25+j*.26+rng.uniform(-.035,.035)
            center=origin+axis*(h*length)
            w=radius*rng.uniform(.40,.63)
            pts=[center+u*w,center+v*w*.8+axis*length*.028,center-u*w*.8,center-v*w*.65-axis*length*.025]
            sheet=mesh_object(name+"_fracture_"+str(j),[tuple(p) for p in pts],[(0,1,2),(0,2,3)],fracture_material)
            internal_objects.append(sheet)
        # Small closed mineral inclusions, and a narrow emissive inner core in magic ore.
        for j in range(3):
            center=origin+axis*(length*rng.uniform(.18,.58))+u*radius*rng.uniform(-.23,.23)+v*radius*rng.uniform(-.23,.23)
            r=radius*rng.uniform(.055,.13)
            pts=[center+r*k for k in (u,-u,v,-v,axis,-axis)]
            inc=mesh_object(name+"_inclusion_"+str(j),[tuple(p) for p in pts],[(0,2,4),(2,1,4),(1,3,4),(3,0,4),(2,0,5),(1,2,5),(3,1,5),(0,3,5)],inclusion_material)
            normals(inc.data);internal_objects.append(inc)
        if kind=="ore-magic":
            center=origin+axis*length*.39
            pts=[center+axis*length*.22,center-axis*length*.19]+[center+radius*.23*(math.cos(math.tau*k/6)*u+math.sin(math.tau*k/6)*v) for k in range(6)]
            faces=[(0,2+k,2+(k+1)%6) for k in range(6)]+[(1,2+(k+1)%6,2+k) for k in range(6)]
            core=mesh_object(name+"_inner_core",[tuple(p) for p in pts],faces,core_material);normals(core.data);internal_objects.append(core)
    return ob
# Surface-aware mineral seam. Dense raycast samples prevent long floating spans.
def surface(x,z):
    d=Vector((x,-.95,z)).normalized()
    p,n,_,_=tree.ray_cast(d*3,-d)
    return (p,n.normalized()) if p is not None else None
vein_routes=[]
for branch_i in range(3):
    route=[]
    for i in range(31):
        t=i/30
        x=(-1.08+2.16*t) if branch_i==0 else (-.75+1.5*t)*(.8 if branch_i==1 else .65)
        z=.17+.28*math.sin(t*math.pi*1.55)+.06*math.sin(t*math.tau*2)
        if kind!="ore-copper":z+=.35
        if branch_i==1:z+=.21*(t-.25)
        if branch_i==2:z-=.38*(t-.2)
        hit=surface(x,z)
        if hit:route.append(hit)
    if len(route)>4:vein_routes.append(route)
assert len(vein_routes)==3
def node_group(name):
    g=bpy.data.node_groups.new(name,"GeometryNodeTree")
    g.interface.new_socket(name="Geometry",in_out="INPUT",socket_type="NodeSocketGeometry")
    g.interface.new_socket(name="Geometry",in_out="OUTPUT",socket_type="NodeSocketGeometry")
    return g,g.nodes.new("NodeGroupInput"),g.nodes.new("NodeGroupOutput")
def evaluated_copy(ob,name):
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get()
    me=bpy.data.meshes.new_from_object(ob.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg)
    assert len(me.vertices)>0,name
    new=bpy.data.objects.new(name,me);scene.collection.objects.link(new)
    ob.hide_render=True;ob.hide_set(True)
    return new
curve=bpy.data.curves.new("Embedded mineral vein paths","CURVE");curve.dimensions="3D"
for j,route in enumerate(vein_routes):
    sp=curve.splines.new("POLY");sp.points.add(len(route)-1)
    for i,(pt,(p,n)) in enumerate(zip(sp.points,route)):
        pt.co=(*(p-n*.018),1)
        pt.radius=(.80 if j==0 else .48)*(.72+.28*math.sin(math.pi*i/(len(route)-1)))
vein_src=bpy.data.objects.new("EDIT_GN mineral vein paths",curve);scene.collection.objects.link(vein_src)
g,gi,go=node_group("Ore GN vein curve to mesh")
profile=g.nodes.new("GeometryNodeCurvePrimitiveCircle");profile.inputs["Resolution"].default_value=8;profile.inputs["Radius"].default_value=.055 if kind=="ore-copper" else .041
ct=g.nodes.new("GeometryNodeCurveToMesh");ct.inputs["Fill Caps"].default_value=True
sm=g.nodes.new("GeometryNodeSetMaterial");sm.inputs["Material"].default_value=vein_material
g.links.new(gi.outputs["Geometry"],ct.inputs["Curve"]);g.links.new(profile.outputs["Curve"],ct.inputs["Profile Curve"]);g.links.new(ct.outputs["Mesh"],sm.inputs["Geometry"]);g.links.new(sm.outputs["Geometry"],go.inputs["Geometry"])
mod=vein_src.modifiers.new("GN continuous veins","NODES");mod.node_group=g
vein_obj=evaluated_copy(vein_src,"MINERAL_continuous_vein")
# Several cluster centers along the same vein, each with dominant and subordinate growth.
placed=[];main_crystals=[];satellite_points=[];satellite_scales=[];centers=[]
route=vein_routes[0]
groups=6 if kind=="ore-copper" else 5
for group in range(groups):
    idx=round((.10+.80*group/max(1,groups-1))*(len(route)-1))
    root,n=route[idx];centers.append(tuple(root))
    # Related axes in one cluster; different dominant direction between clusters.
    main_axis=(n*.7+Vector((rng.uniform(-.22,.22),-.08,.75))).normalized()
    if kind=="ore-copper":main_axis=n
    for j in range(5 if kind=="ore-copper" else 4):
        for attempt in range(24):
            if j==0:d=root.normalized()
            else:d=(root+Vector((rng.uniform(-.21,.21),rng.uniform(-.11,.11),rng.uniform(-.19,.21)))).normalized()
            p,nn,_,_=tree.ray_cast(d*3,-d)
            if p is not None and all((p-q).length>.055 for q in placed):break
        else:continue
        nn.normalize()
        axis=(main_axis+nn*.38+Vector((rng.uniform(-.15,.15),rng.uniform(-.13,.13),rng.uniform(-.10,.10)))).normalized()
        if kind=="ore-copper":axis=nn
        dominant=1 if j==0 else rng.uniform(.28,.69)
        length=cfg["length"][1]*dominant*rng.uniform(.78,1.07)
        radius=cfg["radius"][1]*(.72+.28*dominant)*rng.uniform(.66,1.02)
        if kind=="ore-copper":length*=.72
        ob=crystal("MINERAL_%02d"%len(placed),p-nn*radius*.52,axis,length,radius,6 if kind!="ore-copper" else rng.choice((5,6,7)))
        main_crystals.append(ob);placed.append(p.copy())
    # Additional small mineral crystallites near each seed, generated by actual GN instancing.
    for j in range(9):
        d=(root+Vector((rng.uniform(-.28,.28),rng.uniform(-.12,.12),rng.uniform(-.22,.22)))).normalized()
        p,nn,_,_=tree.ray_cast(d*3,-d)
        if p is None:continue
        satellite_points.append(tuple(p-nn*.022));scale=rng.uniform(.42,1.15)
        satellite_scales.append((scale,scale,scale))
assert len(placed)>=10 and len(satellite_points)>=20
# GN instancing uses a separate crystal prototype with variable point scale.
prototype=crystal("EDIT_GN satellite prototype",Vector((0,0,0)),Vector((0,-.86,.35) if kind=="ore-copper" else (0,-.4,.93)),.105 if kind=="ore-copper" else .18,.057,6,inside=False)
points_mesh=bpy.data.meshes.new("Growth seed points");points_mesh.from_pydata(satellite_points,[],[]);points_mesh.update()
attr=points_mesh.attributes.new("growth_scale","FLOAT_VECTOR","POINT")
for i,value in enumerate(satellite_scales):attr.data[i].vector=value
point_src=bpy.data.objects.new("EDIT_GN clustered growth seeds",points_mesh);scene.collection.objects.link(point_src)
gg,gin,gout=node_group("Ore GN clustered crystal growth")
info=gg.nodes.new("GeometryNodeObjectInfo");info.inputs["Object"].default_value=prototype
named=gg.nodes.new("GeometryNodeInputNamedAttribute");named.data_type="FLOAT_VECTOR";named.inputs["Name"].default_value="growth_scale"
inst=gg.nodes.new("GeometryNodeInstanceOnPoints");real=gg.nodes.new("GeometryNodeRealizeInstances")
gg.links.new(gin.outputs["Geometry"],inst.inputs["Points"]);gg.links.new(info.outputs["Geometry"],inst.inputs["Instance"]);gg.links.new(named.outputs["Attribute"],inst.inputs["Scale"]);gg.links.new(inst.outputs["Instances"],real.inputs["Geometry"]);gg.links.new(real.outputs["Geometry"],gout.inputs["Geometry"])
mod=point_src.modifiers.new("GN growth from seed points","NODES");mod.node_group=gg
satellites=evaluated_copy(point_src,"MINERAL_GN_satellites")
prototype.hide_render=True;prototype.hide_set(True)
assert len(satellites.data.vertices)>=len(satellite_points)*6
# Combine selected generated families, preserve host, continuous vein and editable GN sources.
def join_family(objects,name):
    if not objects:return None
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    if len(objects)>1:bpy.ops.object.join()
    ob=bpy.context.object;ob.name=name;return ob
main=join_family(main_crystals,"MINERAL_primary_clusters")
interior=join_family(internal_objects,"MINERAL_internal_features")
assets=[host,vein_obj,main,satellites]+([interior] if interior else [])
# Real tangent-space normal bake of the host's procedural bump, not a dummy texture.
# Use the current host topology (no claim of high-to-low geometry reduction).
bpy.ops.object.select_all(action="DESELECT");host.select_set(True);bpy.context.view_layer.objects.active=host
bpy.ops.object.mode_set(mode="EDIT");bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=.012)
bpy.ops.object.mode_set(mode="OBJECT")
assert host.data.uv_layers.active is not None
im=bpy.data.images.new("Ore host tangent normal",width=1024,height=1024,alpha=False)
im.colorspace_settings.name="Non-Color"
for m in rocks:
    nt=m.node_tree
    node=nt.nodes.new("ShaderNodeTexImage");node.name="Bake target";node.image=im
    for n in nt.nodes:n.select=False
    node.select=True;nt.nodes.active=node
scene.cycles.samples=8;scene.render.bake.use_selected_to_active=False;scene.render.bake.margin=8
assert "FINISHED" in bpy.ops.object.bake(type="NORMAL",normal_space="TANGENT")
pixels=array.array("f",[0])*(1024*1024*4);im.pixels.foreach_get(pixels)
normal_variation=sum(1 for i in range(0,len(pixels),4) if pixels[i+2]>.5 and (abs(pixels[i]-.5)>.025 or abs(pixels[i+1]-.5)>.025))
assert normal_variation>1000,normal_variation
normal_path=OUT/"host_normal.png";im.filepath_raw=str(normal_path);im.file_format="PNG";im.save();im.pack()
for m in rocks:
    nt=m.node_tree;p=nt.nodes.get("Principled BSDF")
    for link in list(p.inputs["Normal"].links):nt.links.remove(link)
    n=nt.nodes.new("ShaderNodeNormalMap");n.space="TANGENT"
    nt.links.new(nt.nodes["Bake target"].outputs["Color"],n.inputs["Color"]);nt.links.new(n.outputs["Normal"],p.inputs["Normal"])
scene.cycles.samples=32
assert base_hash==hashlib.sha256(repr([tuple(v.co) for v in host.data.vertices]).encode()).hexdigest()
bpy.ops.object.select_all(action="DESELECT")
for ob in assets:ob.select_set(True)
bpy.context.view_layer.objects.active=host
glb=OUT/(kind+".glb")
assert "FINISHED" in bpy.ops.export_scene.gltf(filepath=str(glb),export_format="GLB",use_selection=True,export_apply=True)
raw=glb.read_bytes();assert raw[:4]==b"glTF"
size,chunk=struct.unpack_from("<II",raw,12);assert chunk==0x4E4F534A
gltf=json.loads(raw[20:20+size])
assert any(m.get("normalTexture") for m in gltf.get("materials",[])),"normal map absent from exported GLB"
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat("-Z","Y").to_euler()
def light(name,loc,power,color,size):
    d=bpy.data.lights.new(name,"AREA");d.energy=power;d.color=color;d.shape="DISK";d.size=size
    o=bpy.data.objects.new(name,d);scene.collection.objects.link(o);o.location=loc;aim(o,(0,0,.15))
light("Key",(-3,-4,5),420,(1,.9,.8),2.4)
light("Fill",(3,-1,3),150 if kind=="ore-magic" else 260,(.65,.82,1),2.5)
light("Rim",(1,4,4),540,(.75,.8,1),2.4)
camd=bpy.data.cameras.new("Review");cam=bpy.data.objects.new("Review",camd);scene.collection.objects.link(cam);scene.camera=cam
camd.type="ORTHO";camd.ortho_scale=3.6
for name,loc in {"front":(0,-6,1.6),"side":(6,0,1.6),"angle":(4,-5,4)}.items():
    cam.location=loc;aim(cam,(0,0,.24));scene.render.filepath=str(OUT/(name+".png"));bpy.ops.render.render(write_still=True)
camd.ortho_scale=2.15;cam.location=(3,-5,2.5);aim(cam,(0,-.35,.30));scene.render.filepath=str(OUT/"closeup.png");bpy.ops.render.render(write_still=True)
camd.ortho_scale=3.6
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/(kind+".blend")))
expected=[glb,OUT/(kind+".blend"),normal_path]+[OUT/(v+".png") for v in ("front","side","angle","closeup")]
assert all(p.is_file() and p.stat().st_size>100 for p in expected)
for o in assets:o.data.calc_loop_triangles()
manifest={"version":"V3","status":"NOT_APPROVED","kind":kind,"config":cfg,"host_unchanged_after_attachment":True,"host_sha256":base_hash,"mineral_count":len(placed),"mesh_count":len(assets),"triangles":sum(len(o.data.loop_triangles) for o in assets),"blender":bpy.app.version_string,"files":{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in expected},"methods":["multiscale mesh deformation","embedded GN curve-to-mesh veins","clustered seeded primary growth","GN instance-on-points satellites","internal fracture and inclusion meshes (transparent variants)","1024px tangent-space normal bake on host"],"growth_groups":groups,"satellite_count":len(satellite_points),"vein_vertices":len(vein_obj.data.vertices),"gn_satellite_vertices":len(satellites.data.vertices),"internal_features":len(internal_objects),"normal_bake_nonflat_pixels":normal_variation,"glb_normal_texture":True,"limitations":"Copper opaque: no visible internal inclusions; internal feature meshes for ice and magic are artistic approximations, not mineral simulation. Normal baked on existing high-detail host, not high-to-low LOD. Web performance and transparency not verified."}
(OUT/"manifest.json").write_text(json.dumps(manifest,indent=2))
print("ORE_REVIEW",json.dumps(manifest))
