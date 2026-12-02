"""Independent high-poly throne backrest relief study. Original game geometry untouched."""
import bpy, numpy as np, math, os, json, hashlib, struct
from pathlib import Path
from mathutils import Vector
from math import pi,sin,cos
OUT=Path(os.environ["OUTPUT_DIR"]);OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
# Closed sculpted slab, not a plane with a bump texture. Every ornament is vertex displacement.
NX,NZ=640,768
z=np.linspace(0,4.4,NZ+1,dtype=np.float32)
a=1.55;spring=2.6;rise=1.8;cx=(a*a-rise*rise)/(2*a);rad=a-cx
width=np.where(z<=spring,a,cx+np.sqrt(np.maximum(0,rad*rad-(z-spring)**2)))
width=np.maximum(width,.028)
X=width[:,None]*np.linspace(-1,1,NX+1,dtype=np.float32)[None,:]
Z=np.broadcast_to(z[:,None],X.shape)
def smooth(t):
    t=np.clip(t,0,1);return t*t*(3-2*t)
def bell(d,w):return np.exp(-(d/w)**2)
H=np.zeros_like(X)
edge=np.minimum(np.minimum(width[:,None]-np.abs(X),Z),4.4-Z)
# Carved architectural moulding: layered coves, beads and deep re-entrant grooves.
H += .020*smooth(edge/.07)
for center,w,h in [(.035,.019,.048),(.095,.038,.082),(.157,.021,-.030),(.215,.041,.112),(.276,.020,-.028),(.322,.018,.055)]:
    H += h*bell(edge-center,w)
inner=smooth((edge-.33)/.09)
relief=np.zeros_like(X)
def pathdist(points,margin):
    D=np.full(X.shape,10,dtype=np.float32)
    for (x0,z0),(x1,z1) in zip(points[:-1],points[1:]):
        i=max(0,int((min(z0,z1)-margin)/4.4*NZ));j=min(NZ+1,int((max(z0,z1)+margin)/4.4*NZ)+2)
        if j<=i:continue
        xx=X[i:j];zz=Z[i:j];dx=x1-x0;dz=z1-z0
        t=np.clip(((xx-x0)*dx+(zz-z0)*dz)/max(dx*dx+dz*dz,1e-10),0,1)
        dd=(xx-x0-t*dx)**2+(zz-z0-t*dz)**2
        D[i:j]=np.minimum(D[i:j],dd)
    return np.sqrt(D)
def bezier(p0,p1,p2,p3,n=50):
    return [tuple((1-t)**3*np.array(p0)+3*(1-t)**2*t*np.array(p1)+3*(1-t)*t*t*np.array(p2)+t**3*np.array(p3)) for t in np.linspace(0,1,n)]
def stroke(points,w,h,target=relief):
    d=pathdist(points,4*w);target += h*bell(d,w)
def scroll(cx,cz,r,flip,rot=0,turns=1.23):
    pts=[]
    for t in np.linspace(0,1,100):
        angle=rot+flip*(t*turns*2*pi)
        rr=r*(1-.90*t)
        pts.append((cx+rr*cos(angle),cz+rr*sin(angle)))
    stroke(pts,.038,.076)
    stroke(pts,.012,.032)
    return pts
# Central heraldic cartouche: oval dish with concentric ridges and deeply incised inner ring.
r=np.sqrt((X/.67)**2+((Z-2.38)/.90)**2)
relief += .075*smooth((1-r)/.15)
for rr,w,h in [(1.09,.025,.068),(1.00,.035,.115),(.93,.018,-.034),(.88,.024,.048)]:
    relief+=h*bell(r-rr,w)
# A stylized fleur-de-lis sculpted from curved, lobed leaves. Leaves have a central
# raised spine, recessed vein branches and a curled section, not flat polygons.
def leaf(x,z,angle,length,breadth,height,curve=.18,lobes=3):
    global relief
    dx=X-x;dz=Z-z;u=(dx*cos(angle)+dz*sin(angle))/length
    v=(-dx*sin(angle)+dz*cos(angle))/breadth
    uc=np.clip(u,0,1);v=v-curve*sin_np(uc*pi)
    envelope=(np.maximum(0,np.sin(pi*uc))**.72)*(.86+.14*np.cos(lobes*2*pi*uc))
    q=np.abs(v)/np.maximum(envelope,.001)
    inside=(u>0)&(u<1)&(q<1)
    dome=np.sqrt(np.maximum(0,1-q*q))*np.maximum(0,np.sin(pi*uc))**.40
    veins=np.exp(-(v/.085)**2)*np.sin(pi*uc)
    # etched branching diagonal veins cut into the leaf's relief
    branch=np.exp(-((np.sin((uc-.16*np.abs(v))*lobes*2*pi))/.21)**2)*np.minimum(q,1)*.17
    h=height*np.maximum(0,.82*dome+.28*veins-branch)*inside
    relief=np.maximum(relief,h+np.where(inside,0.018,0))
def sin_np(x):return np.sin(x)
# Lily emblem at center; flower petals fan out above the stem.
for angle,L,W,h in [(pi/2,.59,.125,.175),(pi*.78,.47,.145,.155),(pi*.22,.47,.145,.155)]:
    leaf(0,2.28,angle,L,W,h,.17,3)
for sign in [-1,1]:
    pts=bezier((0,2.24),(sign*.43,2.23),(sign*.37,2.75),(sign*.14,2.60))
    stroke(pts,.055,.090);stroke(pts,.019,.025)
stroke([(0,1.88),(0,2.32)],.050,.095)
stroke([(-.22,2.15),(.22,2.15)],.047,.078)
for s in [-1,1]:leaf(0,1.94,pi/2+s*1.9,.29,.085,.115,.12,2)
# Four symmetrical acanthus scroll fields, each has individual curved leaves and stems.
for sign in [-1,1]:
    for zz,rr in [(1.20,.33),(2.85,.31)]:
        scroll(sign*.92,zz,rr,sign,pi*.5)
    pts=bezier((sign*.25,.48),(sign*1.30,.58),(sign*1.05,1.52),(sign*.94,1.98))
    stroke(pts,.040,.070);stroke(pts,.014,.024)
    pts=bezier((sign*.94,1.98),(sign*1.15,2.50),(sign*1.15,3.10),(sign*.16,3.76))
    stroke(pts,.040,.070);stroke(pts,.014,.024)
    for zz,xx in [(.60,.51),(.78,.72),(.99,.96),(1.38,1.03),(1.66,.97),(1.91,.98),(2.16,1.03),(2.44,1.08),(2.66,1.03),(3.08,.91),(3.30,.68),(3.48,.44)]:
        for side in [-1,1]:
            ang=pi/2+sign*side*.86
            leaf(sign*xx,zz,ang,.29 if zz<3 else .24,.105,.115,.24*side,3)
# Top rose and lower palmette: distinct high relief rosettes.
def rose(x,z,rad,petals):
    for i in range(petals):
        t=2*pi*i/petals
        leaf(x+rad*.13*cos(t),z+rad*.13*sin(t),t,rad*.87,rad*.19,.105,.16,2)
    d=np.sqrt((X-x)**2+(Z-z)**2)
    relief[:]+= .065*bell(d,.060)+.046*bell(d-rad*.28,.019)
rose(0,3.63,.26,8);rose(0,.62,.28,9)
for s in [-1,1]:
    for j in range(9):
        zz=.29+j*.40
        d=np.sqrt((X-s*(width[:,None]-.22))**2+(Z-zz)**2)
        H+=.045*bell(d,.038)
# Chisel marks and shallow cut lines on the field, actual geometry, not shader bump.
for pts in [[(-.98,.19),(-.81,.31),(-.74,.32)],[(1.17,.25),(1.08,.42),(1.12,.48)],[(-1.30,2.18),(-1.16,2.32),(-1.19,2.39)]]:
    d=pathdist(pts,.05);H-=.018*bell(d,.012)
# Layer the field carving over the moulding. Add subtle multi-scale stone tool marks.
H+=relief*inner
H+=.0020*np.sin(X*118+Z*27)*np.sin(Z*91-X*43)+.0011*np.sin(X*213+Z*187)
H+=.004*np.sin(X*21+Z*13)*np.cos(Z*19-X*8)
assert np.isfinite(H).all(), 'nonfinite relief'
# Assemble closed topology. Front face oriented toward -Y, back face planar.
rows,cols=X.shape;front=np.stack([X,-.14-H,Z],axis=-1).reshape(-1,3)
verts=front.tolist()
faces=[]
for i in range(NZ):
    j=i*cols
    faces.extend([(j+k,j+k+1,j+cols+k+1,j+cols+k) for k in range(NX)])
boundary=list(range(cols))+[i*cols+NX for i in range(1,rows)]+[NZ*cols+k for k in range(NX-1,-1,-1)]+[i*cols for i in range(NZ-1,0,-1)]
N=len(verts)
verts.extend([(float(front[i,0]),.14,float(front[i,2])) for i in boundary])
for i,j in enumerate(boundary):
    k=(i+1)%len(boundary);faces.append((boundary[k],j,N+i,N+k))
# Triangle fan back avoids a huge concave ngon.
back_center=len(verts);verts.append((0,.14,1.8))
for i in range(len(boundary)):faces.append((back_center,N+(i+1)%len(boundary),N+i))
me=bpy.data.meshes.new("Closed high-density carved stone");me.from_pydata(verts,[],faces);me.update()
assert not me.validate(verbose=False),"Mesh validation found defects"
obj=bpy.data.objects.new("Gothic throne backrest - sculpt study",me);scene.collection.objects.link(obj)
# Recalculate normals via Blender's native mesh operation.
bpy.context.view_layer.objects.active=obj;obj.select_set(True);bpy.ops.object.mode_set(mode="EDIT");bpy.ops.mesh.select_all(action="SELECT");bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode="OBJECT")
for p in me.polygons:p.use_smooth=p.index<NX*NZ
me.calc_loop_triangles();tris=len(me.loop_triangles)
assert 900000<=tris<=1050000,tris
print("SCULPT_GEOMETRY",json.dumps({"vertices":len(me.vertices),"faces":len(me.polygons),"triangles":tris,"relief_min":float(H.min()),"relief_max":float(H.max())}),flush=True)
# Monochrome stone, geometry-readable light: no image texture, no bump map.
m=bpy.data.materials.new("Warm aged limestone clay");m.use_nodes=True;n=m.node_tree;p=n.nodes.get("Principled BSDF")
p.inputs["Base Color"].default_value=(.35,.30,.24,1);p.inputs["Roughness"].default_value=.78
me.materials.append(m)
scene.render.engine="CYCLES";scene.cycles.samples=24;scene.cycles.use_denoising=True
scene.render.resolution_x=1200;scene.render.resolution_y=1440;scene.render.resolution_percentage=100
scene.render.image_settings.file_format="PNG";scene.world=bpy.data.worlds.new("Sculpture studio");scene.world.use_nodes=True
scene.world.node_tree.nodes["Background"].inputs[0].default_value=(.055,.065,.080,1);scene.world.node_tree.nodes["Background"].inputs[1].default_value=.35
center=Vector((0,0,2.18))
for loc,energy,size in [((-3.5,-4.3,5.8),1500,2.3),((3,-2.3,2.9),400,3.0),((1.8,2,5.4),900,2.5)]:
    bpy.ops.object.light_add(type="AREA",location=loc);l=bpy.context.object;l.data.energy=energy;l.data.size=size;l.rotation_euler=(center-l.location).to_track_quat("-Z","Y").to_euler()
bpy.ops.object.camera_add();cam=bpy.context.object;cam.data.type="ORTHO";scene.camera=cam
def render(name,direction,focus,scale):
    c=Vector(focus);cam.data.ortho_scale=scale;cam.location=c+Vector(direction).normalized()*10;cam.rotation_euler=(c-cam.location).to_track_quat("-Z","Y").to_euler()
    scene.render.filepath=str(OUT/(name+".png"));bpy.ops.render.render(write_still=True)
# Save original editable high-poly geometry before rendering.
bpy.ops.wm.save_as_mainfile(filepath=str((OUT/"highpoly_carving.blend").resolve()),compress=True)
render("front",(0,-1,.03),center,4.95)
render("angle",(.60,-1,.20),center,5.05)
render("side",(1,-.10,.03),center,4.95)
render("detail_crest",(.20,-1,.15),(0,-.05,2.38),2.1)
render("detail_foliage",(.25,-1,.1),(.93,-.08,1.25),1.5)
bpy.ops.object.select_all(action="DESELECT");obj.select_set(True);bpy.context.view_layer.objects.active=obj
bpy.ops.export_scene.gltf(filepath=str((OUT/"highpoly_carving.glb").resolve()),export_format="GLB",use_selection=True)
data=(OUT/"highpoly_carving.glb").read_bytes();magic,ver,total=struct.unpack_from("<4sII",data)
assert magic==b"glTF" and total==len(data) and ver==2
n,typ=struct.unpack_from("<I4s",data,12);g=json.loads(data[20:20+n])
export_tris=sum(g["accessors"][p["indices"]]["count"]//3 for m in g["meshes"] for p in m["primitives"])
assert export_tris==tris,(export_tris,tris)
report={"status":"NOT_APPROVED","scope":"independent throne backrest sculpt specimen, not an installed game asset","blender":bpy.app.version_string,"vertices":len(me.vertices),"polygons":len(me.polygons),"triangles":tris,"glb_triangles":export_tris,"depth_range_m":[float(H.min()),float(H.max())],"geometry_only":True,"external_addons_used":False,"source":"original procedural sculpture; no external image assets","run_id":int(os.environ.get("GITHUB_RUN_ID","0")),"source_sha":os.environ.get("GITHUB_SHA",""),"files":{p.name:{"sha256":hashlib.sha256(p.read_bytes()).hexdigest(),"bytes":p.stat().st_size} for p in OUT.iterdir() if p.is_file()}}
(OUT/"sculpt_report.json").write_text(json.dumps(report,indent=2))
print("SCULPT_VERIFIED",json.dumps(report),flush=True)
