"""Render original public-safe reference fixture; RGB only, no masks or truth depths."""
import bpy,bmesh,math,numpy as np,os,json,hashlib,zlib,struct,subprocess
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
OUT=Path(os.environ["OUTPUT_DIR"]);OUT.mkdir(parents=True,exist_ok=True)
SRC=Path("docs/3d/design-to-shape-review/20261202-v2/design_to_shape.glb")
assert hashlib.sha256(SRC.read_bytes()).hexdigest()=="77e979750ba86fdcb8f4f1ce8033874e9b1e8f43f4b2d78ec4556243cfba23c1"
subprocess.run(["bash","tools/security/clamav_scan_gate.sh","scan",str(SRC),"qa/security/multiview-source.log"],check=True)
N=384;SPAN=3.2;PIX=SPAN/N;STEP=.008
PARTS=[("crown",(230,64,45),(-.83,-.83,-.83)),("wing_r",(55,225,95),(0,0,0)),("lower_l",(65,105,245),(.83,.83,.83))]
def basis(d,up):
    d=Vector(d).normalized();u=d.cross(Vector(up)).normalized();v=u.cross(d).normalized()
    return [list(x) for x in (u,v,d)]
VIEWS={"front":basis((0,1,0),(0,0,1)),"side":basis((-1,0,0),(0,0,1)),"top":basis((0,0,-1),(0,1,0)),"diagonal":basis((-1,1,0),(0,0,1)),"back":basis((0,-1,0),(0,0,1)),"opposite":basis((1,0,0),(0,0,1)),"bottom":basis((0,0,1),(0,1,0)),"heldout":basis((-.5,1,-.5),(0,0,1))}
TRAIN=tuple(v for v in VIEWS if v!="heldout")
def png(path,a):
    a=np.asarray(a,dtype=np.uint8);h,w,c=a.shape
    def chunk(k,d):return struct.pack(">I",len(d))+k+d+struct.pack(">I",zlib.crc32(k+d)&0xffffffff)
    path.write_bytes(b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",w,h,8,2,0,0,0))+chunk(b"IDAT",zlib.compress(b"".join(b"\0"+row.tobytes() for row in a[::-1])))+chunk(b"IEND",b""))
def load(path):
    im=bpy.data.images.load(str(path.resolve()),check_existing=False);im.colorspace_settings.name="Non-Color";assert tuple(im.size)==(N,N)
    a=np.empty(N*N*4,np.float32);im.pixels.foreach_get(a);bpy.data.images.remove(im)
    return np.rint(a.reshape(N,N,4)[:,:,:3]*255).astype(np.uint8)
def iou(a,b):return float((a&b).sum()/max(1,(a|b).sum()))
def cast(ob,view,with_depth=False):
    u,v,d=map(Vector,VIEWS[view]);pts=[ob.matrix_world@q.co for q in ob.data.vertices];tree=BVHTree.FromPolygons(pts,[tuple(p.vertices) for p in ob.data.polygons],all_triangles=False)
    xy=np.array([(p.dot(u),p.dot(v)) for p in pts]);lo=np.maximum(0,np.floor((xy.min(axis=0)+SPAN/2)/PIX).astype(int)-1);hi=np.minimum(N,np.ceil((xy.max(axis=0)+SPAN/2)/PIX).astype(int)+1)
    mask=np.zeros((N,N),bool);depth=np.zeros((N,N),np.float32)
    for j in range(lo[1],hi[1]):
        for i in range(lo[0],hi[0]):
            p=u*((i+.5)*PIX-SPAN/2)+v*((j+.5)*PIX-SPAN/2)-d*5
            hit,*_=tree.ray_cast(p,d,10);mask[j,i]=hit is not None
            if hit is not None:depth[j,i]=hit.dot(d)
    return (mask,depth) if with_depth else mask
def mesh(name,verts,faces):
    me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update();ob=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(ob)
    bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(me);bm.free()
    return ob
def material(ob,color):
    m=bpy.data.materials.new(ob.name);m.use_nodes=True;p=m.node_tree.nodes.get("Principled BSDF");p.inputs["Base Color"].default_value=(*[c/255*.50 for c in color],1);p.inputs["Roughness"].default_value=.72;ob.data.materials.clear();ob.data.materials.append(m)
    for p in ob.data.polygons:p.use_smooth=True
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(SRC.resolve()))
original={}
for name,color,origin in PARTS:
    s=bpy.data.objects.get(name);assert s and s.type=="MESH",name
    vs=np.array([tuple(s.matrix_world@v.co) for v in s.data.vertices]);center=(vs.min(axis=0)+vs.max(axis=0))/2
    vs=(vs-center)*(.65/max(np.ptp(vs,axis=0)))+np.array(origin)
    original[name]=(vs.tolist(),[tuple(p.vertices) for p in s.data.polygons])
bpy.ops.wm.read_factory_settings(use_empty=True);scene=bpy.context.scene
source={}
for name,color,_ in PARTS:
    source[name]=mesh("source_"+name,*original[name]);material(source[name],color)
del original
scene.render.engine="CYCLES";scene.cycles.samples=20;scene.cycles.use_denoising=True
scene.render.resolution_x=1000;scene.render.resolution_y=1000;scene.render.resolution_percentage=100;scene.render.image_settings.file_format="PNG"
scene.world=bpy.data.worlds.new("Studio");scene.world.use_nodes=True;scene.world.node_tree.nodes["Background"].inputs[0].default_value=(.065,.075,.09,1);scene.world.node_tree.nodes["Background"].inputs[1].default_value=.4
for loc,power,size in [((-3,-4,4),900,3),((4,-2,2),450,3),((1,3,4),650,2.5)]:
    bpy.ops.object.light_add(type="AREA",location=loc);l=bpy.context.object;l.data.energy=power;l.data.size=size;l.rotation_euler=(-l.location).to_track_quat("-Z","Y").to_euler()
bpy.ops.object.camera_add();cam=bpy.context.object;cam.data.type="ORTHO";cam.data.ortho_scale=3.4;scene.camera=cam
def render(name,d,focus=(0,0,0),span=3.4):
    c=Vector(focus);cam.location=c+Vector(d).normalized()*6;cam.rotation_euler=(c-cam.location).to_track_quat("-Z","Y").to_euler();cam.data.ortho_scale=span;scene.render.filepath=str(OUT/(name+".png"));bpy.ops.render.render(write_still=True)
for name,d in [("front",(0,-1,0)),("angle",(.5,-1,.5)),("side",(1,0,0)),("back",(0,1,0)),("opposite",(-1,0,0))]:
    render("source_"+name,d)
(OUT/"reference_manifest.json").write_text(json.dumps({"status":"NOT_APPROVED","projection":"orthographic","span_m":3.4,"views":["front","angle","side","back","opposite"],"files":{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in OUT.glob("*.png")}},indent=2))
