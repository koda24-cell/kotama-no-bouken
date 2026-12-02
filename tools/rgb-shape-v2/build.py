"""RGB-derived masks + relative depth, no original geometry or truth data.
Five calibrated orthographic images. Depth is a conservative shape prior, not metric."""
import bpy,bmesh,numpy as np,math,os,json,hashlib,zlib,struct
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
ROOT=Path(os.environ["DEPTH_OUTPUT"]);OUT=Path(os.environ["RELIEF_OUTPUT"]);OUT.mkdir(parents=True,exist_ok=True)
N=384;SPAN=3.4;PIX=SPAN/N;STEP=.012
def basis(d,up):
    d=Vector(d).normalized();u=d.cross(Vector(up)).normalized();v=u.cross(d).normalized()
    return [list(x) for x in (u,v,d)]
VIEWS={"front":basis((0,1,0),(0,0,1)),"angle":basis((-.5,1,-.5),(0,0,1)),"side":basis((-1,0,0),(0,0,1)),"back":basis((0,-1,0),(0,0,1)),"opposite":basis((1,0,0),(0,0,1))}
PARTS=[("part_1",(230,110,65)),("part_2",(100,180,120)),("part_3",(95,135,220))]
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

report=json.loads((ROOT/"inference_report.json").read_text())
assert report["metric_depth"] is False and len(report["parts"])==3
for name,h in report["files"].items():
    p=(ROOT/name).resolve();assert p.is_relative_to(ROOT.resolve()) and hashlib.sha256(p.read_bytes()).hexdigest()==h
bpy.ops.wm.read_factory_settings(use_empty=True);scene=bpy.context.scene
masks={};smooth={};depths={};curve_report={};svgpaths=[]
for view in VIEWS:
    depth=np.load(ROOT/(view+"_relative.npy"),allow_pickle=False)[::-1].copy()
    assert depth.shape==(N,N) and np.isfinite(depth).all()
    depths[view]=depth
    for name,color in PARTS:
        mask=load(ROOT/(name+"_"+view+"_mask.png"))[:,:,0]>127
        assert mask.sum()>120
        masks[name,view]=mask
        loops,count=contours(mask);assert loops
        spl=[spline(l) for l in loops];sm=fill([x[1] for x in spl]);score=iou(mask,sm)
        assert score>.90,(name,view,score)
        smooth[name,view]=sm
        curve_report[name+"_"+view]={"boundary_edges":count,"cubic_segments":sum(len(x[0]) for x in spl),"mask_iou_after_smoothing":score}
        def fmt(p):return f"{p[0]:.3f},{N-p[1]:.3f}"
        path=" ".join("M"+fmt(segs[0][0])+" "+" ".join("C"+" ".join(fmt(q) for q in seg[1:]) for seg in segs)+" Z" for segs,_ in spl)
        svgpaths.append(f'<path fill="none" stroke="rgb({",".join(map(str,color))})" stroke-width="0.7" d="{path}"/>')
        png(OUT/(name+"_"+view+"_smooth.png"),np.repeat((sm*255).astype(np.uint8)[:,:,None],3,axis=2))
    (OUT/(view+"_outline.svg")).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {N} {N}">'+"".join(svgpaths)+"</svg>")
    svgpaths=[]
def reconstruct(name,fuse):
    bounds=[range_from(masks[name,"front"],1),range_from(masks[name,"side"],1),range_from(masks[name,"front"],0)]
    axes=[np.arange(a-.04,b+.04,STEP) for a,b in bounds]
    assert math.prod(len(a) for a in axes)<5_000_000
    x,y,z=np.meshgrid(*axes,indexing="ij");field=np.full(x.shape,1.,np.float32);cache={}
    for view in VIEWS:
        u,v,d=VIEWS[view];sd=distance(smooth[name,view])
        def project(w):return (w[0]*x+w[1]*y+w[2]*z+SPAN/2)/PIX-.5
        a,b=project(u),project(v)
        i=np.clip(np.floor(a).astype(int),0,N-2);j=np.clip(np.floor(b).astype(int),0,N-2)
        u0=np.clip(a-i,0,1);v0=np.clip(b-j,0,1)
        q=(1-u0)*(1-v0)*sd[j,i]+u0*(1-v0)*sd[j,i+1]+(1-u0)*v0*sd[j+1,i]+u0*v0*sd[j+1,i+1]
        q=np.where((a>=0)&(a<N-1)&(b>=0)&(b<N-1),q,-1)
        field=np.minimum(field,q);cache[view]=(i,j,u0,v0,q,d[0]*x+d[1]*y+d[2]*z)
    baseline=field.copy();assert (baseline>0).sum()>200
    details={}
    if fuse:
        # Calibrate RELATIVE depth to the silhouette hull, not to hidden truth.
        # Only carve limited positive residuals in the foreground interior.
        for view,(i,j,u0,v0,q,along) in cache.items():
            near=np.full((N,N),np.inf,np.float32);valid=baseline>0
            ii=np.clip(i+(u0>.5),0,N-1);jj=np.clip(j+(v0>.5),0,N-1)
            np.minimum.at(near,(jj[valid],ii[valid]),along[valid])
            rel=depths[view];fitmask=np.isfinite(near)&smooth[name,view]
            assert fitmask.sum()>80
            a=rel[fitmask];h=near[fitmask]
            fit=np.linalg.lstsq(np.column_stack((a,np.ones_like(a))),h,rcond=None)[0]
            # Model predicts inverse relative depth. If alignment contradicts that,
            # use only a small local high-pass prior with an explicit confidence limit.
            corr=float(np.corrcoef(a,h)[0,1])
            if not np.isfinite(corr) or corr>-.15 or fit[0]>=0:
                details[view]={"used":False,"reason":"relative depth disagrees with hull","correlation":corr if np.isfinite(corr) else None}
                continue
            slope=float(np.clip(fit[0],-.5,0))
            intercept=float(np.median(h-slope*a))
            target=slope*rel+intercept
            residual=np.zeros_like(rel);residual[fitmask]=np.clip(target[fitmask]-near[fitmask],0,.020)
            carve=residual[jj,ii];localnear=near[jj,ii]
            confident=(q>.025)&np.isfinite(localnear)&(carve>.002)
            clipping=along-localnear-carve+STEP
            field=np.minimum(field,np.where(confident,clipping,1.))
            details[view]={"used":True,"correlation":corr,"relative_depth_scale":slope,"offset_m_assumed":intercept,"max_carve_m":float(carve.max()),"constrained_voxels":int(confident.sum()),"calibration":"silhouette hull prior only"}
        assert int((field>0).sum())>.65*int((baseline>0).sum())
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
    return ob,int((field>0).sum()),details

scene.render.engine="CYCLES";scene.cycles.samples=20;scene.cycles.use_denoising=True
scene.render.resolution_x=1000;scene.render.resolution_y=1000;scene.render.resolution_percentage=100;scene.render.image_settings.file_format="PNG"
scene.world=bpy.data.worlds.new("Studio");scene.world.use_nodes=True;scene.world.node_tree.nodes["Background"].inputs[0].default_value=(.065,.075,.09,1);scene.world.node_tree.nodes["Background"].inputs[1].default_value=.4
for loc,power,size in [((-3,-4,4),900,3),((4,-2,2),450,3),((1,3,4),650,2.5)]:
    bpy.ops.object.light_add(type="AREA",location=loc);l=bpy.context.object;l.data.energy=power;l.data.size=size;l.rotation_euler=(-l.location).to_track_quat("-Z","Y").to_euler()
bpy.ops.object.camera_add();cam=bpy.context.object;cam.data.type="ORTHO";scene.camera=cam
def render(name,d,focus=(0,0,0),span=3.4):
    c=Vector(focus);cam.location=c+Vector(d).normalized()*6;cam.rotation_euler=(c-cam.location).to_track_quat("-Z","Y").to_euler();cam.data.ortho_scale=span;scene.render.filepath=str(OUT/(name+".png"));bpy.ops.render.render(write_still=True)
variants={}
for tag,fuse in [("silhouette",False),("ai_depth",True)]:
    objects={};rows={}
    for name,color in PARTS:
        ob,cells,details=reconstruct(name,fuse);objects[name]=ob;material(ob,color);ob.data.calc_loop_triangles()
        rows[name]={"triangles":len(ob.data.loop_triangles),"voxels":cells,"depth_constraints":details,"input_view_iou":{v:iou(cast(ob,v),masks[name,v]) for v in VIEWS}}
    for view,d in [("front",(0,-1,0)),("angle",(.5,-1,.5)),("side",(1,0,0)),("back",(0,1,0)),("heldout",(.4,.65,.5))]:render(tag+"_"+view,d)
    bpy.ops.wm.save_as_mainfile(filepath=str((OUT/(tag+".blend")).resolve()),compress=True)
    bpy.ops.object.select_all(action="DESELECT")
    for ob in objects.values():ob.select_set(True)
    bpy.context.view_layer.objects.active=next(iter(objects.values()))
    bpy.ops.export_scene.gltf(filepath=str((OUT/(tag+".glb")).resolve()),export_format="GLB",use_selection=True)
    raw=(OUT/(tag+".glb")).read_bytes();assert raw[:4]==b"glTF";n=struct.unpack_from("<I",raw,12)[0];g=json.loads(raw[20:20+n]);assert len(g["meshes"])==3
    variants[tag]=rows
    for ob in objects.values():bpy.data.objects.remove(ob,do_unlink=True)
    print("RGB_SHAPE_VARIANT",tag,json.dumps(rows),flush=True)
result={"status":"NOT_APPROVED","blender":bpy.app.version_string,"scope":"five ordinary RGB views, SAM masks, relative-depth prior calibrated to silhouette hull; no metric accuracy or unseen-side accuracy claimed","contours":curve_report,"variants":variants,"input_inference_sha256":hashlib.sha256((ROOT/"inference_report.json").read_bytes()).hexdigest(),"files":{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in OUT.iterdir() if p.is_file()}}
(OUT/"rgb_shape_report.json").write_text(json.dumps(result,indent=2))
print("RGB_SHAPE_VERIFIED",json.dumps(variants),flush=True)
