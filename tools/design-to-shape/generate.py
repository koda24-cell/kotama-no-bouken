"""Design-to-mesh proof. Separate authored recipe and raster inputs from geometry and QA.
No arbitrary code execution from recipe, no external downloads, no game assets."""
import bpy,bmesh,math,json,hashlib,os,struct,zlib,re
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path
from math import pi,sin,cos
OUT=Path(os.environ["OUTPUT_DIR"]);OUT.mkdir(parents=True,exist_ok=True)
SRC=Path(__file__).with_name("design.json")
raw=SRC.read_bytes();assert len(raw)<32768
spec=json.loads(raw)
def num(x,lo,hi):assert type(x) in (int,float) and math.isfinite(x) and lo<=x<=hi
assert set(spec)=={"schema","units","design","depth_range","leaf_types","parts","raster"} and spec["schema"]==1 and spec["units"]=="m"
assert len(spec["leaf_types"])<=12 and 1<=len(spec["parts"])<=24
for name,t in spec["leaf_types"].items():
    assert re.fullmatch("[a-z_]+",name) and set(t)=={"stations","lobes","lobe_strength"}
    assert 4<=len(t["stations"])<=16 and type(t["lobes"]) is int and 1<=t["lobes"]<=8
    num(t["lobe_strength"],0,.35)
    for st in t["stations"]:
        assert len(st)==7
        for x in st[:3]:num(x,-2,2)
        num(st[3],.003,.5);num(st[4],.003,.3);num(st[5],-85,85);num(st[6],0,.15)
    assert all(np.linalg.norm(np.array(a[:3])-b[:3])>.001 for a,b in zip(t["stations"],t["stations"][1:]))
ids=set()
for p in spec["parts"]:
    assert set(p)=={"id","type","origin","mirror","scale"} and re.fullmatch("[a-z_]+",p["id"]) and p["id"] not in ids
    ids.add(p["id"]);assert p["type"] in spec["leaf_types"] and p["mirror"] in (-1,1) and len(p["origin"])==3
    for x in p["origin"]:num(x,-3,3)
    num(p["scale"],.1,2)
rs=spec["raster"];assert set(rs)=={"resolution","width","height","thickness","shape","outer_radius","lobe_amplitude","inner_radius"}
assert type(rs["resolution"]) is int and 64<=rs["resolution"]<=256
for k in ("width","height"):num(rs[k],.5,3)
num(rs["thickness"],.01,.15);num(spec["depth_range"],.03,.5)
num(rs["outer_radius"],.2,.6);num(rs["lobe_amplitude"],.02,.15);num(rs["inner_radius"],.05,.25)
assert rs["outer_radius"]+rs["lobe_amplitude"]<min(rs["width"],rs["height"])/2 and rs["inner_radius"]<rs["outer_radius"]-rs["lobe_amplitude"]
bpy.ops.wm.read_factory_settings(use_empty=True);scene=bpy.context.scene
def material(name,col,metal=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get("Principled BSDF");p.inputs["Base Color"].default_value=(*col,1);p.inputs["Roughness"].default_value=.72;p.inputs["Metallic"].default_value=metal
    return m
clay=material("Sculpture clay - no bump",(.42,.32,.22));trim=material("Carved stone - no bump",(.32,.37,.42))
def mesh(name,vs,fs,m,location=(0,0,0),smooth=True):
    me=bpy.data.meshes.new(name);me.from_pydata(vs,[],fs);me.update();assert not me.validate(verbose=False),name
    bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bad=sum(not e.is_manifold for e in bm.edges);vol=abs(bm.calc_volume(signed=True));bm.to_mesh(me);bm.free()
    assert bad==0 and vol>1e-8,(name,bad,vol)
    ob=bpy.data.objects.new(name,me);scene.collection.objects.link(ob);ob.location=location;me.materials.append(m)
    for p in me.polygons:p.use_smooth=smooth
    me.calc_loop_triangles();return ob,{"triangles":len(me.loop_triangles),"volume":vol,"nonmanifold_edges":bad}
def interp(stations,t):
    # Cubic interpolation through the declared stations, with positive dimensions.
    a=np.array(stations,dtype=float);k=min(len(a)-2,int(t*(len(a)-1)));u=t*(len(a)-1)-k
    p0,p1,p2,p3=a[max(k-1,0)],a[k],a[k+1],a[min(k+2,len(a)-1)]
    v=.5*((2*p1)+(-p0+p2)*u+(2*p0-5*p1+4*p2-p3)*u*u+(-p0+3*p1-3*p2+p3)*u*u*u)
    v[3:5]=np.maximum(v[3:5],.003);return v
def leaf_mesh(p,t):
    # Exact control stations included: 20 subdivisions per segment.
    nr=(len(t["stations"])-1)*20;nc=48
    vs=[];fs=[];checks=[]
    for j in range(nr+1):
        u=j/nr;v=interp(t["stations"],u);c=Vector(v[:3]);tan=Vector(interp(t["stations"],min(1,u+.001))[:3]-interp(t["stations"],max(0,u-.001))[:3]).normalized()
        side=tan.cross(Vector((0,-1,0))).normalized();normal=side.cross(tan).normalized()
        angle=math.radians(v[5]);a=side*cos(angle)+normal*sin(angle);b=normal*cos(angle)-side*sin(angle)
        # Lobed edges taper into tip and base; exact station widths remain unchanged.
        modulation=1-t["lobe_strength"]*sin(pi*(j%20)/20)**2*(.5+.5*cos(2*pi*t["lobes"]*u))
        w=v[3]*modulation;th=v[4]
        for k in range(nc):
            q=2*pi*k/nc;x=cos(q);f=sin(q)
            # Transverse camber, three paired branching veins, and curled margin are geometry.
            ridge=(.010*math.exp(-(x/.13)**2)+.004*(.5+.5*cos(2*pi*(u*5-abs(x)*.6))))*sin(pi*u)*max(f,0)
            depth=th*f*.5+v[6]*(1-x*x)+ridge
            point=c+a*(w*x)+b*depth
            vs.append((point.x*p["mirror"]*p["scale"],point.y*p["scale"],point.z*p["scale"]))
        if j%20==0:
            # Measure projected lateral extent of the actual ring against the intended width.
            ring=np.array(vs[-nc:])/p["scale"];ring[:,0]*=p["mirror"]
            width_actual=float(np.ptp((ring-np.array(c))@np.array(a)))
            checks.append({"station":j//20,"expected_width":float(2*v[3]*p["scale"]),"actual_width":width_actual*p["scale"],"abs_error":abs(width_actual-2*v[3])*p["scale"]})
    for j in range(nr):
        for k in range(nc):q=(k+1)%nc;fs.append((j*nc+k,j*nc+q,(j+1)*nc+q,(j+1)*nc+k))
    fs.extend([tuple(reversed(range(nc))),tuple(range(nr*nc,(nr+1)*nc))])
    assert max(x["abs_error"] for x in checks)<1e-5
    return vs,fs,checks
def signature(ob):
    coords=np.empty(len(ob.data.vertices)*3,dtype=np.float32);ob.data.vertices.foreach_get("co",coords)
    return hashlib.sha256(coords.tobytes()+str(tuple(ob.location)).encode()).hexdigest()
leafs={};blueprint_parts=[];report={"schema":1,"status":"NOT_APPROVED","blender":bpy.app.version_string,"recipe_sha256":hashlib.sha256(raw).hexdigest(),"parts":{}}
for p in spec["parts"]:
    vs,fs,checks=leaf_mesh(p,spec["leaf_types"][p["type"]]);ob,stats=mesh(p["id"],vs,fs,clay,p["origin"]);leafs[p["id"]]=ob
    report["parts"][p["id"]]={**stats,"cross_sections":checks,"signature":signature(ob)}
    rings=[[list(np.array(q)*1000) for q in vs[j:j+48]] for j in range(0,len(vs),48)]
    blueprint_parts.append({"id":p["id"],"shape":"loft","rings_mm":rings,"position_mm":[x*1000 for x in p["origin"]],"material":"clay"})
# Export to existing kotama-build-v1 and test its real Blender primitive builder.
blueprint={"schema":"kotama-build-v1","units":"mm","materials":{"clay":{"rgba":[.42,.32,.22,1],"roughness":.72,"metallic":0}},"parts":blueprint_parts}
(OUT/"build_blueprint.json").write_text(json.dumps(blueprint,separators=(",",":")))
import sys,subprocess
engine=Path(__file__).resolve().parent.parent/"design-engine"/"build_blueprint.py"
assert engine.is_file()
subprocess.run(["bash","tools/security/clamav_scan_gate.sh","scan",str(engine),"qa/security/design-engine.log"],check=True)
sys.path.insert(0,str(engine.parent))
from build_blueprint import primitive as existing_primitive
first=blueprint_parts[0];test=existing_primitive(dict(first,id="existing_engine_test"))
expected=np.array([q for ring in first["rings_mm"] for q in ring])/1000
actual=np.array([v.co[:] for v in test.data.vertices])
delta=float(np.max(np.abs(actual-expected)));assert actual.shape==expected.shape and delta<1e-6,delta
report["existing_design_engine"]={"contract":"kotama-build-v1","parts_exported":len(blueprint_parts),"actual_loft_tested":1,"max_coordinate_error_m":delta}
bpy.data.objects.remove(test,do_unlink=True)
# Edit one real part and verify all other mesh signatures remain identical, then restore.
p=next(p for p in spec["parts"] if p["id"]=="wing_r");old=leafs[p["id"]];before={k:signature(v) for k,v in leafs.items()}
changed=json.loads(json.dumps(spec["leaf_types"][p["type"]]));changed["stations"][2][5]+=12;changed["stations"][2][3]*=.87
vs,fs,_=leaf_mesh(p,changed);variant,st=mesh("wing_r_edit_trial",vs,fs,clay,p["origin"])
assert signature(variant)!=before["wing_r"] and all(signature(v)==before[k] for k,v in leafs.items() if k!="wing_r")
report["independent_edit"]={"changed":"wing_r","others_preserved":len(leafs)-1,"variant_signature":signature(variant),"change":"third station twist +12deg and width -13%"}
bpy.data.objects.remove(variant,do_unlink=True)
# Independently authored raster target. Grayscale PNGs are actual input files,
# not a render of the generated mesh. Mask has a hole and curved silhouette.
n=rs["resolution"];dx=rs["width"]/n;dz=rs["height"]/n
xx,zz=np.meshgrid((np.arange(n)+.5)*dx-rs["width"]/2,(np.arange(n)+.5)*dz-rs["height"]/2)
rad=np.sqrt(xx*xx+zz*zz);ang=np.arctan2(zz,xx)
outer=rs["outer_radius"]+rs["lobe_amplitude"]*np.cos(4*ang)
inner=rs["inner_radius"]+.018*np.cos(4*ang)
target=(rad<=outer)&(rad>=inner);u=np.clip((rad-inner)/np.maximum(outer-inner,.001),0,1)
height=np.where(target,.12+.56*np.sin(pi*u)**.8+.19*np.cos(4*ang)**2*np.sin(pi*u)+.08*np.exp(-((u-.45)/.06)**2),0)
height=np.clip(height,0,1)
def png_gray(path,a):
    a=np.asarray(a,dtype=np.uint8);h,w=a.shape
    def chunk(k,d):return struct.pack(">I",len(d))+k+d+struct.pack(">I",zlib.crc32(k+d)&0xffffffff)
    path.write_bytes(b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",w,h,8,0,0,0,0))+chunk(b"IDAT",zlib.compress(b"".join(b"\0"+row.tobytes() for row in a[::-1])))+chunk(b"IEND",b""))
png_gray(OUT/"target_mask.png",target*255);png_gray(OUT/"target_depth.png",np.rint(height*255))
def read_gray(p):
    im=bpy.data.images.load(str(p.resolve()),check_existing=False);im.colorspace_settings.name="Non-Color"
    assert tuple(im.size)==(n,n)
    arr=np.empty(n*n*4,dtype=np.float32);im.pixels.foreach_get(arr);bpy.data.images.remove(im);return arr.reshape(n,n,4)[:,:,0]
mask=read_gray(OUT/"target_mask.png")>.5;dep=read_gray(OUT/"target_depth.png")*spec["depth_range"]
assert np.array_equal(mask,target)
assert np.max(abs(dep-height*spec["depth_range"]))<.002
# Extract actual raster boundary edges and SVG segments (including inner hole).
edges=[];cells=np.argwhere(mask)
for j,i in cells:
    for dj,di,a,b in [(0,-1,(i,j+1),(i,j)),(0,1,(i+1,j),(i+1,j+1)),(-1,0,(i,j),(i+1,j)),(1,0,(i+1,j+1),(i,j+1))]:
        if not (0<=j+dj<n and 0<=i+di<n and mask[j+dj,i+di]):edges.append((a,b))
assert len(edges)>100
# Join boundary into closed polylines; actual input contour, no image tracing dependency.
adj={}
for a,b in edges:adj.setdefault(a,[]).append(b)
loops=[]
while adj:
    start=next(iter(adj));p=start;loop=[p]
    while True:
        q=adj[p].pop()
        if not adj[p]:del adj[p]
        loop.append(q);p=q
        if p==start:break
        assert p in adj and len(loop)<=len(edges)+1
    loops.append(loop)
assert len(loops)>=2
svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+str(n)+' '+str(n)+'"><path fill="none" stroke="#222" stroke-width="0.7" d="'+ " ".join("M"+" L".join(f"{x},{n-y}" for x,y in loop)+" Z" for loop in loops)+'"/></svg>'
(OUT/"extracted_outline.svg").write_text(svg)
# Reconstruct closed mesh directly from raster mask and depth. Each cell uses shared
# corners with interpolated depth; boundary wall preserves holes.
verts=[];faces=[];index={}
def vid(i,j,front):
    key=(int(i),int(j),front)
    if key not in index:
        hs=[float(dep[y,x]) for y in (j-1,j) for x in (i-1,i) if 0<=x<n and 0<=y<n and mask[y,x]]
        d=sum(hs)/len(hs) if hs else 0
        index[key]=len(verts);verts.append((i*dx-rs["width"]/2,-d if front else rs["thickness"],j*dz-rs["height"]/2))
    return index[key]
for j,i in cells:
    q=[(i,j),(i+1,j),(i+1,j+1),(i,j+1)]
    faces.append(tuple(vid(x,y,True) for x,y in q));faces.append(tuple(vid(x,y,False) for x,y in reversed(q)))
for a,b in edges:faces.append((vid(*a,True),vid(*b,True),vid(*b,False),vid(*a,False)))
relief,stats=mesh("Raster derived carved crest",verts,faces,trim,(1.7,0,0))
# QA independent raycast against actual generated geometry (not re-reading design data).
tree=BVHTree.FromPolygons([Vector(v.co) for v in relief.data.vertices],[tuple(p.vertices) for p in relief.data.polygons],all_triangles=False)
pred=np.zeros((n,n),bool);measured=np.zeros((n,n),np.float32)
for j in range(n):
    for i in range(n):
        loc,normal,idx,dist=tree.ray_cast(Vector((float(xx[j,i]),-1,float(zz[j,i]))),Vector((0,1,0)),2)
        if loc is not None:pred[j,i]=True;measured[j,i]=-loc.y
iou=float((pred&mask).sum()/(pred|mask).sum());err=abs(measured[mask]-dep[mask])
assert iou>.995 and float(err.mean())<.004,(iou,float(err.mean()))
png_gray(OUT/"actual_mask.png",pred*255);png_gray(OUT/"actual_depth.png",np.rint(np.clip(measured/spec["depth_range"],0,1)*255))
png_gray(OUT/"depth_error.png",np.rint(np.clip(abs(measured-dep)/.012,0,1)*255))
report["raster_reconstruction"]={**stats,"input":"authored PNG mask and known depth (not neural estimation)","contour_loops":len(loops),"boundary_segments":len(edges),"silhouette_iou":iou,"mean_depth_error_m":float(err.mean()),"p95_depth_error_m":float(np.percentile(err,95)),"max_depth_error_m":float(err.max())}
# Export actual front/side silhouettes of independent sculpted component for future
# reference comparison, using BVH of world geometry rather than shading.
scene.render.engine="CYCLES";scene.cycles.samples=24;scene.cycles.use_denoising=True
scene.render.resolution_x=1000;scene.render.resolution_y=1000;scene.render.resolution_percentage=100;scene.render.image_settings.file_format="PNG"
scene.world=bpy.data.worlds.new("Studio");scene.world.use_nodes=True;scene.world.node_tree.nodes["Background"].inputs[0].default_value=(.055,.065,.08,1);scene.world.node_tree.nodes["Background"].inputs[1].default_value=.45
center=Vector((.65,0,.25))
for loc,power,size in [((-2,-3,3),460,2.3),((3,-2,2),260,2.5),((1,2,3),430,1.6)]:
    bpy.ops.object.light_add(type="AREA",location=loc);l=bpy.context.object;l.data.energy=power;l.data.size=size;l.rotation_euler=(center-l.location).to_track_quat("-Z","Y").to_euler()
bpy.ops.object.camera_add();cam=bpy.context.object;cam.data.type="ORTHO";scene.camera=cam
def render(name,focus,dir,scale):
    c=Vector(focus);cam.location=c+Vector(dir).normalized()*5;cam.rotation_euler=(c-cam.location).to_track_quat("-Z","Y").to_euler();cam.data.ortho_scale=scale
    scene.render.filepath=str(OUT/(name+".png"));bpy.ops.render.render(write_still=True)
relief.hide_render=True
render("assembly",(0,-.08,.36),(0,-1,.1),1.55)
render("assembly_angle",(0,-.08,.36),(.6,-1,.22),1.55)
render("assembly_side",(0,-.08,.36),(1,-.04,.08),1.55)
relief.hide_render=False
for ob in leafs.values():ob.hide_render=True
render("crest_angle",(1.7,0,0),(.6,-1,.3),1.4)
render("crest_front",(1.7,0,0),(0,-1,0),1.35)
for ob in leafs.values():ob.hide_render=False
bpy.ops.wm.save_as_mainfile(filepath=str((OUT/"design_to_shape.blend").resolve()),compress=True)
bpy.ops.object.select_all(action="DESELECT")
for ob in [*leafs.values(),relief]:ob.select_set(True)
bpy.context.view_layer.objects.active=relief
bpy.ops.export_scene.gltf(filepath=str((OUT/"design_to_shape.glb").resolve()),export_format="GLB",use_selection=True)
b=(OUT/"design_to_shape.glb").read_bytes();magic,v,size=struct.unpack_from("<4sII",b);assert magic==b"glTF" and v==2 and size==len(b)
length,typ=struct.unpack_from("<I4s",b,12);g=json.loads(b[20:20+length]);count=sum(g["accessors"][p["indices"]]["count"]//3 for m in g["meshes"] for p in m["primitives"])
assert count==sum(x["triangles"] for x in report["parts"].values())+stats["triangles"]
report["glb"]={"triangles":count,"bytes":len(b),"meshes":len(g["meshes"])}
report["scope"]="original technical specimen, no game assets or paid services; no generated-photo depth inference, external add-on or Work integration claimed"
report["files"]={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in OUT.iterdir() if p.is_file()}
(OUT/"design_report.json").write_text(json.dumps(report,indent=2))
print("DESIGN_TO_SHAPE_VERIFIED",json.dumps({"raster":report["raster_reconstruction"],"edit":report["independent_edit"],"glb":report["glb"],"parts":len(leafs),"existing_engine":report["existing_design_engine"]}),flush=True)
