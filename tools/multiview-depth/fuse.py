"""Controlled calibrated multi-view depth fusion A/B.
Reconstruct from PNG masks and measured first-hit depth maps only.
A: silhouette-only; B: same silhouettes + signed depth carving.
This tests fusion with known metric depths, NOT independent neural depth accuracy."""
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
for view in VIEWS:
    rgb=np.zeros((N,N,3),np.uint8);occupied=np.zeros((N,N),bool)
    for name,color,_ in PARTS:
        mask,depth=cast(source[name],view,True);assert mask.sum()>60
        np.save(OUT/(name+"_"+view+"_metric_depth.npy"),depth,allow_pickle=False)
        vals=depth[mask];low,high=float(vals.min()),float(vals.max())
        shade=np.where(mask,np.clip((high-depth)/max(high-low,1e-6)*230+25,0,255),0).astype(np.uint8)
        png(OUT/(name+"_"+view+"_depth.png"),np.repeat(shade[:,:,None],3,axis=2))
        # An exploded reference sheet avoids hidden-part ambiguity.
        assert not (occupied&mask).any(),(name,view,"overlap in controlled fixture")
        rgb[mask]=color;occupied|=mask
    png(OUT/("input_"+view+".png"),rgb)
cal={"resolution":N,"span_m":SPAN,"views":VIEWS,"parts":[{"id":n,"rgb":c} for n,c,_ in PARTS],"scope":"calibrated exploded orthographic ID images; metric depth is first hit dot ray direction in metres; heldout reserved for evaluation"}
(OUT/"calibration.json").write_text(json.dumps(cal,indent=2))
scene.render.engine="CYCLES";scene.cycles.samples=20;scene.cycles.use_denoising=True
scene.render.resolution_x=1000;scene.render.resolution_y=1000;scene.render.resolution_percentage=100;scene.render.image_settings.file_format="PNG"
scene.world=bpy.data.worlds.new("Studio");scene.world.use_nodes=True;scene.world.node_tree.nodes["Background"].inputs[0].default_value=(.065,.075,.09,1);scene.world.node_tree.nodes["Background"].inputs[1].default_value=.4
for loc,power,size in [((-3,-4,4),900,3),((4,-2,2),450,3),((1,3,4),650,2.5)]:
    bpy.ops.object.light_add(type="AREA",location=loc);l=bpy.context.object;l.data.energy=power;l.data.size=size;l.rotation_euler=(-l.location).to_track_quat("-Z","Y").to_euler()
bpy.ops.object.camera_add();cam=bpy.context.object;cam.data.type="ORTHO";cam.data.ortho_scale=3.4;scene.camera=cam
def render(name,d,focus=(0,0,0),span=3.4):
    c=Vector(focus);cam.location=c+Vector(d).normalized()*6;cam.rotation_euler=(c-cam.location).to_track_quat("-Z","Y").to_euler();cam.data.ortho_scale=span;scene.render.filepath=str(OUT/(name+".png"));bpy.ops.render.render(write_still=True)
render("source_front",(0,-1,0));render("source_angle",(.5,-1,.5))
for ob in source.values():bpy.data.objects.remove(ob,do_unlink=True)
del source
# Only image files + camera data below. Source 3D is not used for reconstruction.
cal=json.loads((OUT/"calibration.json").read_text())
def contours(mask):
    edges=[]
    for j,i in np.argwhere(mask):
        for dj,di,a,b in [(0,-1,(i,j+1),(i,j)),(0,1,(i+1,j),(i+1,j+1)),(-1,0,(i,j),(i+1,j)),(1,0,(i+1,j+1),(i,j+1))]:
            if not (0<=i+di<N and 0<=j+dj<N and mask[j+dj,i+di]):edges.append((a,b))
    adj={}
    for a,b in edges:adj.setdefault(a,[]).append(b)
    loops=[]
    while adj:
        start=next(iter(adj));p=start;loop=[p]
        while True:
            q=adj[p].pop()
            if not adj[p]:del adj[p]
            p=q
            if p==start:break
            loop.append(p);assert p in adj and len(loop)<=len(edges)
        if len(loop)>=6:loops.append(np.array(loop,float))
    return loops,len(edges)
def spline(loop):
    # Periodic cubic uniform B-spline: exact cubic Bezier controls + sampled curve.
    # Preserve large contours; don't invent additional holes.
    p=loop[::2] if len(loop)>16 else loop
    segments=[];samples=[]
    for j in range(len(p)):
        a,b,c,d=[p[(j+k)%len(p)] for k in (-1,0,1,2)]
        q0=(a+4*b+c)/6;q1=(4*b+2*c)/6;q2=(2*b+4*c)/6;q3=(b+4*c+d)/6
        segments.append([q0,q1,q2,q3])
        for t in np.linspace(0,1,4,endpoint=False):samples.append((1-t)**3*q0+3*(1-t)**2*t*q1+3*(1-t)*t*t*q2+t**3*q3)
    return segments,np.asarray(samples)
def fill(loops):
    a=np.zeros((N,N),bool);x=np.arange(N)+.5
    for pts in loops:
        q=np.roll(pts,-1,axis=0)
        for j in range(max(0,int(pts[:,1].min())),min(N,int(pts[:,1].max())+1)):
            y=j+.5;ok=(pts[:,1]>y)!=(q[:,1]>y)
            pp=pts[ok];qq=q[ok];cross=np.sort(pp[:,0]+(y-pp[:,1])*(qq[:,0]-pp[:,0])/(qq[:,1]-pp[:,1]))
            assert len(cross)%2==0
            for l,r in cross.reshape(-1,2):a[j]^=(x>=l)&(x<r)
    return a
masks={};smooth={};depths={};curve_report={};svgpaths=[]
for view in VIEWS:
    rgb=load(OUT/("input_"+view+".png"))
    for part in cal["parts"]:
        name=part["id"];color=part["rgb"];mask=np.all(rgb==color,axis=2);assert mask.sum()>60
        masks[name,view]=mask
        depth=np.load(OUT/(name+"_"+view+"_metric_depth.npy"),allow_pickle=False)
        assert depth.shape==(N,N) and np.isfinite(depth).all() and np.max(abs(depth))<SPAN
        depths[name,view]=depth
        loops,count=contours(mask);assert loops
        spl=[spline(l) for l in loops];sm=fill([x[1] for x in spl]);score=iou(mask,sm);smooth[name,view]=sm
        curve_report[name+"_"+view]={"boundary_edges":count,"cubic_segments":sum(len(x[0]) for x in spl),"mask_iou_after_smoothing":score}
        def fmt(p):return f"{p[0]:.3f},{N-p[1]:.3f}"
        d=" ".join("M"+fmt(segs[0][0])+" "+" ".join("C"+" ".join(fmt(q) for q in seg[1:]) for seg in segs)+" Z" for segs,_ in spl)
        if view=="front":svgpaths.append(f'<path fill="none" stroke="rgb({",".join(map(str,color))})" stroke-width="0.7" d="{d}"/>')
        png(OUT/(name+"_"+view+"_mask.png"),np.repeat((mask*255).astype(np.uint8)[:,:,None],3,axis=2))
        if view=="front":png(OUT/(name+"_smooth_mask.png"),np.repeat((sm*255).astype(np.uint8)[:,:,None],3,axis=2))
(OUT/"smooth_front.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {N} {N}">'+"".join(svgpaths)+"</svg>")
def range_from(mask,axis):
    q=np.argwhere(mask)[:,axis];return (q.min()*PIX-SPAN/2-STEP*2,(q.max()+1)*PIX-SPAN/2+STEP*2)
def distance(mask):
    # Chamfer signed distance in pixel units, independent of the source mesh.
    def dt(seed):
        a=np.where(seed,0.,1000.).astype(np.float32)
        for _ in range(38):
            old=a.copy()
            p=np.pad(a,1,constant_values=1000)
            a=np.minimum.reduce([a,p[:-2,1:-1]+1,p[2:,1:-1]+1,p[1:-1,:-2]+1,p[1:-1,2:]+1,p[:-2,:-2]+1.414214,p[:-2,2:]+1.414214,p[2:,:-2]+1.414214,p[2:,2:]+1.414214])
            if np.array_equal(a,old):break
        return a
    return (dt(~mask)-dt(mask))*PIX
def blur(a,passes=3):
    for _ in range(passes):
        for axis in range(3):
            pad=[(0,0)]*3;pad[axis]=(1,1);p=np.pad(a,pad,mode="edge")
            left=[slice(None)]*3;mid=left.copy();right=left.copy()
            left[axis]=slice(None,-2);mid[axis]=slice(1,-1);right[axis]=slice(2,None)
            a=(p[tuple(left)]+2*p[tuple(mid)]+p[tuple(right)])*.25
    return a
def reconstruct(name,fuse):
    bounds=[range_from(masks[name,"front"],1),range_from(masks[name,"side"],1),range_from(masks[name,"front"],0)]
    axes=[np.arange(a-STEP,b+STEP,STEP) for a,b in bounds]
    x,y,z=np.meshgrid(*axes,indexing="ij")
    field=np.full(x.shape,1.,np.float32)
    for view in TRAIN:
        u,v,d=cal["views"][view];sd=distance(smooth[name,view])
        def project(w):return (w[0]*x+w[1]*y+w[2]*z+SPAN/2)/PIX-.5
        a,b=project(u),project(v);i=np.floor(a).astype(int);j=np.floor(b).astype(int);assert i.min()>=0 and i.max()<N-1 and j.min()>=0 and j.max()<N-1
        u0=a-i;v0=b-j
        # Bilinear interpolation of signed distances; no hard voxel mask boundary.
        q=(1-u0)*(1-v0)*sd[j,i]+u0*(1-v0)*sd[j,i+1]+(1-u0)*v0*sd[j+1,i]+u0*v0*sd[j+1,i+1]
        field=np.minimum(field,q)
        if fuse:
            # Restrict only reliable foreground interior, ignoring depth discontinuities.
            mask=masks[name,view];dep=depths[name,view]
            valid=mask[j,i]&mask[j,i+1]&mask[j+1,i]&mask[j+1,i+1]
            samples=[dep[j,i],dep[j,i+1],dep[j+1,i],dep[j+1,i+1]]
            stable=np.maximum.reduce(samples)-np.minimum.reduce(samples)<.045
            interp=(1-u0)*(1-v0)*samples[0]+u0*(1-v0)*samples[1]+(1-u0)*v0*samples[2]+u0*v0*samples[3]
            along=d[0]*x+d[1]*y+d[2]*z
            # Preserve contour and permit sampling/calibration tolerance.
            # No constraint from an occluded or background pixel.
            clipping=along-interp+STEP*.45
            field=np.minimum(field,np.where(valid&stable,clipping,1.))
    field=blur(field,2);field-=.000001
    corners=np.array([(0,0,0),(1,0,0),(1,1,0),(0,1,0),(0,0,1),(1,0,1),(1,1,1),(0,1,1)])
    slices=[field[i:field.shape[0]-1+i,j:field.shape[1]-1+j,k:field.shape[2]-1+k] for i,j,k in corners]
    cell_min=np.minimum.reduce(slices);cell_max=np.maximum.reduce(slices);active=np.argwhere((cell_min<0)&(cell_max>0))
    tetra=[(0,5,1,6),(0,1,2,6),(0,2,3,6),(0,3,7,6),(0,7,4,6),(0,4,5,6)]
    vs=[];faces=[];ids={};base=np.array([a[0] for a in axes])
    def cross(a,b,fa,fb):
        ka,kb=tuple(a),tuple(b);key=tuple(sorted((ka,kb)))
        if key not in ids:
            ids[key]=len(vs);t=fa/(fa-fb);vs.append(tuple(base+(a+t*(b-a))*STEP))
        return ids[key]
    for q in active:
        c=corners+q;f=[float(field[tuple(p)]) for p in c]
        for tet in tetra:
            pos=[i for i in tet if f[i]>0];neg=[i for i in tet if f[i]<0]
            if not pos or not neg:continue
            def ix(i,j):return cross(c[i],c[j],f[i],f[j])
            if len(pos)==1:faces.append(tuple(ix(pos[0],i) for i in neg))
            elif len(neg)==1:faces.append(tuple(ix(neg[0],i) for i in pos))
            else:
                a,b,c0,d=ix(pos[0],neg[0]),ix(pos[0],neg[1]),ix(pos[1],neg[1]),ix(pos[1],neg[0])
                faces.extend([(a,b,c0),(a,c0,d)])
    assert len(vs)>100 and len(faces)>100
    ob=mesh(name,vs,faces);bpy.ops.object.select_all(action="DESELECT");ob.select_set(True);bpy.context.view_layer.objects.active=ob
    # Light final relaxation only; continuous field removes the voxel stair steps.
    mod=ob.modifiers.new("Surface relaxation","SMOOTH");mod.factor=.35;mod.iterations=2;bpy.ops.object.modifier_apply(modifier=mod.name)
    return ob,int((field>0).sum())
def quality(ob,name):
    result={}
    for view in VIEWS:
        mask,pred=cast(ob,view,True);target=masks[name,view];common=mask&target
        err=abs(pred[common]-depths[name,view][common])
        result[view]={"iou":iou(mask,target),"depth_mae_mm":float(err.mean()*1000) if len(err) else None,"depth_p95_mm":float(np.percentile(err,95)*1000) if len(err) else None,"overlap_pixels":int(common.sum()),"target_pixels":int(target.sum())}
    return result
def export_group(objects,tag):
    bpy.ops.wm.save_as_mainfile(filepath=str((OUT/(tag+".blend")).resolve()),compress=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects.values():o.select_set(True)
    bpy.context.view_layer.objects.active=next(iter(objects.values()))
    bpy.ops.export_scene.gltf(filepath=str((OUT/(tag+".glb")).resolve()),export_format="GLB",use_selection=True)
    b=(OUT/(tag+".glb")).read_bytes();assert b[:4]==b"glTF";n=struct.unpack_from("<I",b,12)[0];g=json.loads(b[20:20+n]);assert len(g["meshes"])==3
    return sum(g["accessors"][p["indices"]]["count"]//3 for m in g["meshes"] for p in m["primitives"])
metrics={}
for tag,fuse in [("silhouette",False),("depth_fused",True)]:
    objects={};rows={}
    for name,color,_ in PARTS:
        ob,cells=reconstruct(name,fuse);objects[name]=ob;material(ob,color);ob.data.calc_loop_triangles()
        rows[name]={"triangles":len(ob.data.loop_triangles),"voxels":cells,"views":quality(ob,name)}
    render(tag+"_front",(0,-1,0));render(tag+"_angle",(.5,-1,.5));render(tag+"_side",(1,0,0))
    for n,ob in objects.items():
        center=sum((v.co for v in ob.data.vertices),Vector())/len(ob.data.vertices)
        for k,o in objects.items():o.hide_render=k!=n
        render(tag+"_"+n+"_detail",(.55,-1,.28),center,.85)
    for o in objects.values():o.hide_render=False
    tris=export_group(objects,tag)
    assert tris==sum(x["triangles"] for x in rows.values())
    metrics[tag]={"parts":rows,"triangles":tris}
    for ob in objects.values():bpy.data.objects.remove(ob,do_unlink=True)
    print("FUSION_STAGE",tag,json.dumps({n:v["views"]["heldout"] for n,v in rows.items()}),flush=True)
compare={}
for name,_,_ in PARTS:
    a=metrics["silhouette"]["parts"][name]["views"];b=metrics["depth_fused"]["parts"][name]["views"]
    compare[name]={"heldout_silhouette":a["heldout"],"heldout_depth_fused":b["heldout"],"training_mean_depth_mae_mm_before":float(np.mean([a[v]["depth_mae_mm"] for v in TRAIN])),"training_mean_depth_mae_mm_after":float(np.mean([b[v]["depth_mae_mm"] for v in TRAIN]))}
report={"status":"NOT_APPROVED","source_sha256":hashlib.sha256(SRC.read_bytes()).hexdigest(),"blender":bpy.app.version_string,"scope":"calibrated measured first-hit depth maps from original fixture; no neural multi-view inference claimed; heldout never used for building either candidate","training_views":list(TRAIN),"comparison":compare,"variants":metrics,"contours":curve_report,"files":{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in OUT.iterdir() if p.is_file()}}
(OUT/"fusion_report.json").write_text(json.dumps(report,indent=2));print("DEPTH_FUSION_VERIFIED",json.dumps({"comparison":compare,"triangles":{k:v["triangles"] for k,v in metrics.items()}}),flush=True)
