"""Validated Work-authored leaf shape instructions -> existing Blender design engine.
Only bounded numeric data, no code or path directives. Original references remain unchanged."""
import bpy,math,json,hashlib,os,subprocess,sys,re,numpy as np
from pathlib import Path
from mathutils import Vector
from math import pi,sin,cos
OUT=Path(os.environ["OUTPUT_DIR"]);OUT.mkdir(parents=True,exist_ok=True)
ROOT=Path(__file__).resolve().parent
REF=Path("docs/3d/design-to-shape-review/20261202-v2")
EXPECTED={"assembly.png":"e5e502a9151f2a2ac472771c001242a8d39920ecf7c5eba9e5eb999038578d35","assembly_angle.png":"dad2b4cea8023d6c4bdf6f0e9970d9cb12dd0c26c86d17cea2c5e85c5c7e4333","assembly_side.png":"16349d8cc005d5f2b322add6cd176bd566fa8eaf0525c43cbe0a25a5b7142d8b"}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
for p,s in EXPECTED.items():assert sha(REF/p)==s
subprocess.run(["bash","tools/security/clamav_scan_gate.sh","scan",str(REF),"qa/security/work-reference.log"],check=True)
planpath=ROOT/"work-plan.json";assert planpath.stat().st_size<=24576
subprocess.run(["bash","tools/security/clamav_scan_gate.sh","scan",str(planpath),"qa/security/work-plan.log"],check=True)
P=json.loads(planpath.read_text())
def num(v,a,b):assert type(v) in (int,float) and math.isfinite(v) and a<=v<=b,(v,a,b)
assert set(P)=={"schema","origin","source_run","image_sha256","observations","parts"} and P["schema"]==1 and P["origin"]=="work_event" and P["source_run"]==46786617243 and P["image_sha256"]==EXPECTED
assert isinstance(P["observations"],str) and 20<=len(P["observations"])<=1800
assert type(P["parts"]) is list and 3<=len(P["parts"])<=12
ids=set()
for p in P["parts"]:
    assert set(p)=={"id","origin_m","stations","lobes","lobe_strength"} and isinstance(p["id"],str) and re.fullmatch("[a-z][a-z0-9_]{0,31}",p["id"]) and p["id"] not in ids
    ids.add(p["id"]);assert len(p["origin_m"])==3
    for v in p["origin_m"]:num(v,-1.2,1.2)
    assert type(p["lobes"]) is int and 1<=p["lobes"]<=8;num(p["lobe_strength"],0,.35)
    assert 4<=len(p["stations"])<=10
    for row in p["stations"]:
        assert len(row)==7
        for x in row[:3]:num(x,-1,1)
        num(row[3],.003,.3);num(row[4],.003,.18);num(row[5],-85,85);num(row[6],0,.10)
    for a,b in zip(p["stations"],p["stations"][1:]):assert np.linalg.norm(np.array(a[:3])-b[:3])>.008
engine=ROOT.parent/"design-engine"/"build_blueprint.py"
subprocess.run(["bash","tools/security/clamav_scan_gate.sh","scan",str(engine),"qa/security/work-engine.log"],check=True)
sys.path.insert(0,str(engine.parent))
from build_blueprint import primitive
bpy.ops.wm.read_factory_settings(use_empty=True);scene=bpy.context.scene
m=bpy.data.materials.new("Neutral carved stone");m.use_nodes=True;p=m.node_tree.nodes.get("Principled BSDF");p.inputs["Base Color"].default_value=(.42,.32,.22,1);p.inputs["Roughness"].default_value=.72
def sample(a,t):
    a=np.asarray(a,dtype=float);k=min(len(a)-2,int(t*(len(a)-1)));u=t*(len(a)-1)-k
    p0,p1,p2,p3=a[max(k-1,0)],a[k],a[k+1],a[min(k+2,len(a)-1)]
    v=.5*(2*p1+(-p0+p2)*u+(2*p0-5*p1+4*p2-p3)*u*u+(-p0+3*p1-3*p2+p3)*u**3)
    v[3:5]=np.maximum(v[3:5],.003);return v
objects=[];report={}
for p in P["parts"]:
    a=p["stations"];nr=(len(a)-1)*12;nc=48;rings=[];errors=[]
    for j in range(nr+1):
        t=j/nr;v=sample(a,t);c=Vector(v[:3]);tan=Vector(sample(a,min(1,t+.001))[:3]-sample(a,max(0,t-.001))[:3]).normalized()
        ref=Vector((0,-1,0))
        if abs(tan.dot(ref))>.98:ref=Vector((1,0,0))
        u=tan.cross(ref).normalized();n=u.cross(tan).normalized();tw=math.radians(v[5]);s=u*cos(tw)+n*sin(tw);b=n*cos(tw)-u*sin(tw)
        w=v[3]*(1-p["lobe_strength"]*sin(pi*(j%12)/12)**2*(.5+.5*cos(2*pi*t*p["lobes"])))
        ring=[]
        for k in range(nc):
            q=2*pi*k/nc;x=cos(q);f=sin(q)
            # Curved margin and independently modeled central/branching vein relief.
            ridge=(.009*math.exp(-(x/.15)**2)+.003*(.5+.5*cos(2*pi*(t*6-abs(x)*.7))))*sin(pi*t)*max(0,f)
            co=c+s*(w*x)+b*(v[4]*.5*f+v[6]*(1-x*x)+ridge)
            ring.append([1000*x for x in co])
        rings.append(ring)
        if j%12==0:
            actual=float(np.ptp((np.array(ring)/1000-np.array(c))@np.array(s)));errors.append(abs(actual-2*v[3]))
    assert max(errors)<1e-5
    ob=primitive({"id":p["id"],"shape":"loft","rings_mm":rings});ob.location=p["origin_m"];ob.data.materials.append(m)
    for f in ob.data.polygons:f.use_smooth=True
    ob.data.calc_loop_triangles();objects.append(ob);report[p["id"]]={"triangles":len(ob.data.loop_triangles),"section_width_error_m":max(errors),"rings":len(rings)}
scene.render.engine="CYCLES";scene.cycles.samples=24;scene.cycles.use_denoising=True
scene.render.resolution_x=1100;scene.render.resolution_y=1100;scene.render.resolution_percentage=100;scene.render.image_settings.file_format="PNG"
scene.world=bpy.data.worlds.new("Studio");scene.world.use_nodes=True;scene.world.node_tree.nodes["Background"].inputs[0].default_value=(.055,.065,.08,1);scene.world.node_tree.nodes["Background"].inputs[1].default_value=.45
bpy.context.view_layer.update()
coords=[ob.matrix_world@Vector(c) for ob in objects for c in ob.bound_box]
lo=Vector([min(v[i] for v in coords) for i in range(3)]);hi=Vector([max(v[i] for v in coords) for i in range(3)]);center=(lo+hi)/2;span=max(hi-lo)*1.2
assert .1<span<4
for off,power,size in [((-1,-2,2),450,2),((2,-1,1),250,2),((1,2,2),400,1.5)]:
    bpy.ops.object.light_add(type="AREA",location=center+Vector(off)*span);l=bpy.context.object;l.data.energy=power*span**2;l.data.size=size*span;l.rotation_euler=(center-l.location).to_track_quat("-Z","Y").to_euler()
bpy.ops.object.camera_add();cam=bpy.context.object;cam.data.type="ORTHO";cam.data.ortho_scale=span;scene.camera=cam
for name,d in [("front",(0,-1,.1)),("angle",(.6,-1,.22)),("side",(1,-.04,.08))]:
    cam.location=center+Vector(d).normalized()*span*4;cam.rotation_euler=(center-cam.location).to_track_quat("-Z","Y").to_euler();scene.render.filepath=str(OUT/(name+".png"));bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=str((OUT/"work_design.blend").resolve()),compress=True)
bpy.ops.object.select_all(action="DESELECT")
for ob in objects:ob.select_set(True)
bpy.context.view_layer.objects.active=objects[0]
bpy.ops.export_scene.gltf(filepath=str((OUT/"work_design.glb").resolve()),export_format="GLB",use_selection=True)
assert (OUT/"work_design.glb").read_bytes()[:4]==b"glTF"
(OUT/"work_report.json").write_text(json.dumps({"status":"NOT_APPROVED","origin":"work_event","plan_sha256":sha(planpath),"reference_images":EXPECTED,"parts":report,"observations":P["observations"],"files":{f.name:sha(f) for f in OUT.iterdir() if f.is_file()}},indent=2))
print("WORK_SHAPE_VERIFIED",json.dumps({"parts":report,"plan_sha256":sha(planpath)}),flush=True)
