"""Standalone public-safe architectural modelling lab; no game assets."""
import bpy,bmesh,math,hashlib,json,os,struct
from pathlib import Path
from mathutils import Vector
from math import sin,cos,pi
OUT=Path(os.environ["OUTPUT_DIR"]);OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine="CYCLES";scene.cycles.samples=20;scene.cycles.use_denoising=True
scene.render.resolution_x=900;scene.render.resolution_y=900;scene.render.resolution_percentage=100
scene.render.image_settings.file_format="PNG";scene.world=bpy.data.worlds.new("Lab world");scene.world.use_nodes=True
scene.world.node_tree.nodes["Background"].inputs[0].default_value=(.16,.18,.23,1)
scene.world.node_tree.nodes["Background"].inputs[1].default_value=.35
report={}
def active(o):
    bpy.ops.object.select_all(action="DESELECT");o.select_set(True);bpy.context.view_layer.objects.active=o
def apply(o,m):
    active(o);bpy.ops.object.modifier_apply(modifier=m.name)
def mat(name,col,metal=0,rough=.7,stone=False):
    m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;p=nt.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value=(*col,1);p.inputs["Metallic"].default_value=metal;p.inputs["Roughness"].default_value=rough
    if stone:
        n=nt.nodes.new("ShaderNodeTexNoise");n.inputs["Scale"].default_value=6;n.inputs["Detail"].default_value=5
        t=nt.nodes.new("ShaderNodeTexCoord");nt.links.new(t.outputs["Object"],n.inputs["Vector"])
        ramp=nt.nodes.new("ShaderNodeValToRGB");ramp.color_ramp.elements[0].position=.22;ramp.color_ramp.elements[0].color=tuple(c*.38 for c in col)+(1,)
        ramp.color_ramp.elements[1].position=.78;ramp.color_ramp.elements[1].color=tuple(min(c*1.55,1) for c in col)+(1,)
        nt.links.new(n.outputs["Fac"],ramp.inputs[0]);nt.links.new(ramp.outputs["Color"],p.inputs["Base Color"])
        fine=nt.nodes.new("ShaderNodeTexNoise");fine.inputs["Scale"].default_value=55;fine.inputs["Detail"].default_value=3;nt.links.new(t.outputs["Object"],fine.inputs["Vector"])
        bump=nt.nodes.new("ShaderNodeBump");bump.inputs["Strength"].default_value=.35;bump.inputs["Distance"].default_value=.035
        nt.links.new(fine.outputs["Fac"],bump.inputs["Height"]);nt.links.new(bump.outputs["Normal"],p.inputs["Normal"])
    return m
stone=mat("Weathered slate",(.19,.205,.23),rough=.84,stone=True)
edge=mat("Chiselled limestone",(.36,.32,.27),rough=.78,stone=True)
iron=mat("Blackened iron",(.09,.105,.13),.82,.35)
gold=mat("Aged bronze",(.33,.19,.07),.78,.38)
def cube(name,loc,dim,m):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.dimensions=dim
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if m:o.data.materials.append(m)
    return o
def bevel(o,width,segments=3):
    m=o.modifiers.new("Moulded edges","BEVEL");m.width=width;m.segments=segments;apply(o,m)
def volume(o):
    bm=bmesh.new();bm.from_mesh(o.data);v=abs(bm.calc_volume(signed=True));bm.free();return v
def cut(o,c):
    before=volume(o);m=o.modifiers.new("True stone cut","BOOLEAN");m.operation="DIFFERENCE";m.solver="EXACT";m.object=c;apply(o,m)
    bpy.data.objects.remove(c,do_unlink=True);after=volume(o)
    assert 0<after<before-1e-5,(o.name,before,after)
    return [before,after]
# Monumental arch with a two-centre pointed profile. Custom sweep section is explicitly modelled.
def pointed(width,height,spring,n=24):
    # Two circular arcs meet at the apex; exact spring and apex points.
    a=width/2;h=height-spring;cx=(a*a-h*h)/(2*a);r=a-cx
    # left arc centre at -cx, right centre cx; use mirrored right half.
    right=[(cx+r*cos(t*math.atan2(h,-cx)/n),spring+r*sin(t*math.atan2(h,-cx)/n)) for t in range(n+1)]
    return [(-a,0),(-a,spring)]+[(-x,z) for x,z in right[1:]]+list(reversed(right[:-1]))+[(a,0)]
def sweep(name,points,section,matl):
    # mitered section, x/z tangent, depth along y
    verts=[];faces=[];n=len(section)
    for i,(x,z) in enumerate(points):
        a=Vector(points[max(0,i-1)]);b=Vector(points[min(len(points)-1,i+1)]);t=(b-a).normalized()
        u=Vector((t.y,-t.x))
        for s,d in section:verts.append((x+u.x*s,d,z+u.y*s))
    for i in range(len(points)-1):
        for j in range(n):faces.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j))
    faces += [tuple(reversed(range(n))),tuple(range((len(points)-1)*n,len(points)*n))]
    me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update();o=bpy.data.objects.new(name,me);scene.collection.objects.link(o);o.data.materials.append(matl)
    bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(me);bm.free()
    return o
path=pointed(3.2,4.4,2.4)
profile=[(-.26,-.36),(-.29,-.22),(-.22,-.15),(-.17,-.27),(-.10,-.31),(-.055,-.24),(.03,-.26),(.09,-.36),(.17,-.36),(.23,-.25),(.24,.24),(-.26,.24)]
arch=sweep("Custom multi-tier Gothic moulding",path,profile,stone)
report["custom_profile"]={"vertices":len(arch.data.vertices),"section_vertices":len(profile),"path_points":len(path)}
# Actual Curve to Mesh geometry nodes with a pointed bezier/poly curve and a circle profile.
cu=bpy.data.curves.new("Inner arch path","CURVE");cu.dimensions="3D";sp=cu.splines.new("POLY");sp.points.add(len(path)-1)
for p,(x,z) in zip(sp.points,path):p.co=(x*.87,-.39,z*.95+.08,1)
curve=bpy.data.objects.new("GN curve moulding",cu);scene.collection.objects.link(curve)
g=bpy.data.node_groups.new("Gothic curve to mesh","GeometryNodeTree")
g.interface.new_socket(name="Geometry",in_out="INPUT",socket_type="NodeSocketGeometry");g.interface.new_socket(name="Geometry",in_out="OUTPUT",socket_type="NodeSocketGeometry")
i=g.nodes.new("NodeGroupInput");o=g.nodes.new("NodeGroupOutput");c=g.nodes.new("GeometryNodeCurvePrimitiveCircle");c.inputs["Resolution"].default_value=12;c.inputs["Radius"].default_value=.048
ct=g.nodes.new("GeometryNodeCurveToMesh");ct.inputs["Fill Caps"].default_value=True
sm=g.nodes.new("GeometryNodeSetMaterial");sm.inputs["Material"].default_value=edge
g.links.new(i.outputs["Geometry"],ct.inputs["Curve"]);g.links.new(c.outputs["Curve"],ct.inputs["Profile Curve"]);g.links.new(ct.outputs["Mesh"],sm.inputs["Geometry"]);g.links.new(sm.outputs["Geometry"],o.inputs["Geometry"])
m=curve.modifiers.new("Geometry Nodes custom sweep","NODES");m.node_group=g
active(curve);bpy.ops.object.convert(target="MESH");curve=bpy.context.object
assert len(curve.data.vertices)>100
report["geometry_nodes_curve_to_mesh"]={"vertices":len(curve.data.vertices)}
# Physical incision in a medallion slab: five overlapping-but-independent shallow round cuts.
plaque=cube("Incised stone medallion",(0,.04,2.83),(1.34,.44,1.34),edge);bevel(plaque,.10)
cuts=[]
for k in range(4):
    t=pi*k/2;bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=.25,location=(.23*cos(t),-.215,2.83+.23*sin(t)))
    cutter=bpy.context.object;cutter.scale=(1,.52,1);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);cuts.append(cut(plaque,cutter))
report["boolean_carving"]={"volumes":cuts}
# Chipped stones on independent plinth, preserve all original assets.
base=cube("Stepped plinth",(0,0,-.19),(4.25,1.55,.38),stone);bevel(base,.075)
for x,y,z in [(-2.07,-.71,-.07),(1.97,-.7,-.08),(-1.31,-.75,-.23)]:
    c=cube("chip cutter",(x,y,z),(.22,.26,.23),None);c.rotation_euler=(.3,.55,.27);cuts.append(cut(base,c))
report["boolean_edge_chips"]={"volumes":cuts[-3:]}
for x in [-1.6,1.6]:
    b=cube("Column foot",(x,0,.15),(.83,.82,.32),edge);bevel(b,.065)
    b=cube("Column neck",(x,0,2.18),(.76,.75,.25),edge);bevel(b,.05)
# Subdivision surface and displacement on a real closed stone sample.
rock=cube("Subdivision and physical erosion",(0,-.02,.48),(1.48,.76,.64),stone)
active(rock);bpy.ops.object.mode_set(mode="EDIT");bpy.ops.mesh.select_all(action="SELECT");bpy.ops.mesh.subdivide(number_cuts=7);bpy.ops.object.mode_set(mode="OBJECT")
sub=rock.modifiers.new("Surface subdivision","SUBSURF");sub.levels=2;sub.render_levels=2;apply(rock,sub)
n=len(rock.data.vertices);v0=[v.co.copy() for v in rock.data.vertices]
tex=bpy.data.textures.new("Erosion","CLOUDS");tex.noise_scale=.19;tex.noise_depth=2
d=rock.modifiers.new("Physical erosion","DISPLACE");d.texture=tex;d.strength=.065;d.texture_coords="GLOBAL";apply(rock,d)
moved=max((a-v.co).length for a,v in zip(v0,rock.data.vertices));assert moved>.001
report["subdivision_displacement"]={"vertices":n,"max_vertex_movement":moved}
# Multiresolution sculptable independent keystone (kept in Blend).
key=cube("Multiresolution keystone",(0,-.10,4.42),(.36,.44,.42),edge)
active(key);mr=key.modifiers.new("Multires sculpt levels","MULTIRES")
for _ in range(2):bpy.ops.object.multires_subdivide(modifier=mr.name,mode="CATMULL_CLARK")
mr.levels=2;mr.render_levels=2
evalkey=key.evaluated_get(bpy.context.evaluated_depsgraph_get());assert len(evalkey.data.vertices)>8
report["multiresolution"]={"base_vertices":len(key.data.vertices),"evaluated_vertices":len(evalkey.data.vertices),"levels":mr.total_levels}
# GN repeat instance and realize along plinth frieze.
holder=cube("GN frieze source",(0,0,0),(.01,.01,.01),None)
g=bpy.data.node_groups.new("Frieze repeated ornaments","GeometryNodeTree")
g.interface.new_socket(name="Geometry",in_out="INPUT",socket_type="NodeSocketGeometry");g.interface.new_socket(name="Geometry",in_out="OUTPUT",socket_type="NodeSocketGeometry")
o=g.nodes.new("NodeGroupOutput");line=g.nodes.new("GeometryNodeMeshLine");line.inputs["Count"].default_value=13;line.inputs["Start Location"].default_value=(-1.8,-.79,-.18);line.inputs["Offset"].default_value=(.30,0,0)
ico=g.nodes.new("GeometryNodeMeshIcoSphere");ico.inputs["Radius"].default_value=.064;ico.inputs["Subdivisions"].default_value=2
inst=g.nodes.new("GeometryNodeInstanceOnPoints");real=g.nodes.new("GeometryNodeRealizeInstances");sm=g.nodes.new("GeometryNodeSetMaterial");sm.inputs["Material"].default_value=gold
g.links.new(line.outputs["Mesh"],inst.inputs["Points"]);g.links.new(ico.outputs["Mesh"],inst.inputs["Instance"]);g.links.new(inst.outputs["Instances"],real.inputs["Geometry"]);g.links.new(real.outputs["Geometry"],sm.inputs["Geometry"]);g.links.new(sm.outputs["Geometry"],o.inputs["Geometry"])
mod=holder.modifiers.new("Frieze instances","NODES");mod.node_group=g;apply(holder,mod)
assert len(holder.data.vertices)>100;report["geometry_nodes_instances"]={"vertices":len(holder.data.vertices),"count":13}
# Real high-to-low tangent space bake on a separate self-authored relief.
def grid(name,n,high):
    vs=[];fs=[]
    for j in range(n+1):
        for i in range(n+1):
            x=2*i/n-1;y=2*j/n-1;r=(x*x+y*y)**.5;t=math.atan2(y,x)
            h=.028+.085*math.exp(-((r-.51-.12*cos(4*t))/.08)**2)+.045*math.exp(-(r/.22)**2) if high else 0
            vs.append((x,y,h))
    for j in range(n):
        for i in range(n):
            a=j*(n+1)+i;fs.append((a,a+1,a+n+2,a+n+1))
    me=bpy.data.meshes.new(name);me.from_pydata(vs,[],fs);me.update();ob=bpy.data.objects.new(name,me);scene.collection.objects.link(ob)
    uv=me.uv_layers.new(name="UVMap")
    for p in me.polygons:
        p.use_smooth=True
        for li in p.loop_indices:
            co=me.vertices[me.loops[li].vertex_index].co;uv.data[li].uv=((co.x+1)/2,(co.y+1)/2)
    return ob
hi=grid("High sculpt relief source",96,True);lo=grid("Baked low relief",1,False)
bm=mat("Baked relief",(.23,.20,.16),rough=.73);lo.data.materials.append(bm);nt=bm.node_tree
im=bpy.data.images.new("Tangent normal bake",width=256,height=256,alpha=False);im.colorspace_settings.name="Non-Color"
inode=nt.nodes.new("ShaderNodeTexImage");inode.image=im;nt.nodes.active=inode
active(lo);hi.select_set(True);scene.render.bake.use_selected_to_active=True;scene.render.bake.cage_extrusion=.25;scene.render.bake.max_ray_distance=.50;scene.render.bake.margin=4
scene.cycles.samples=8;bpy.ops.object.bake(type="NORMAL",normal_space="TANGENT")
pixels=list(im.pixels);spread=max(pixels[0::4])-min(pixels[0::4]);assert spread>.08,spread
im.filepath_raw=str(OUT/"relief_normal.png");im.file_format="PNG";im.save();im.pack()
nn=nt.nodes.new("ShaderNodeNormalMap");nt.links.new(inode.outputs["Color"],nn.inputs["Color"]);nt.links.new(nn.outputs["Normal"],nt.nodes.get("Principled BSDF").inputs["Normal"])
report["high_to_low_normal_bake"]={"high_triangles":len(hi.data.polygons)*2,"low_triangles":2,"resolution":256,"red_channel_range":spread}
hi.hide_render=True;hi.hide_set(True);lo.rotation_euler.x=pi/2;lo.location=(0,-.38,1.26);lo.scale=(.56,.56,.56)
# Keep editable high-poly source in Blend but omit hidden high source from GLB.
scene.cycles.samples=20
bpy.ops.object.camera_add();cam=bpy.context.object;cam.data.type="ORTHO";scene.camera=cam
center=Vector((0,0,2.0));cam.data.ortho_scale=5.8
for name,pos,energy,size in [("Warm key",(-4,-5,7),1200,4),("Soft fill",(4,-3,4),650,3),("Rim",(2,4,6),1400,3)]:
    bpy.ops.object.light_add(type="AREA",location=pos);l=bpy.context.object;l.name=name;l.data.energy=energy;l.data.shape="DISK";l.data.size=size;l.rotation_euler=(center-l.location).to_track_quat("-Z","Y").to_euler()
def render(name,direction):
    cam.location=center+Vector(direction).normalized()*10;cam.rotation_euler=(center-cam.location).to_track_quat("-Z","Y").to_euler()
    scene.render.filepath=str(OUT/(name+".png"));bpy.ops.render.render(write_still=True)
render("front",(0,-1,.10));render("side",(1,0,.13));render("angle",(.68,-1,.27))
# Save editable scene and exported geometry. Procedural shader networks are not claimed baked.
bpy.ops.wm.save_as_mainfile(filepath=str((OUT/"shape_lab.blend").resolve()))
bpy.ops.object.select_all(action="DESELECT")
for obj in scene.objects:
    if obj.type=="MESH" and obj!=hi:obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=str((OUT/"shape_lab.glb").resolve()),export_format="GLB",use_selection=True,export_tangents=True)
p=OUT/"shape_lab.glb";raw=p.read_bytes();magic,version,length=struct.unpack_from("<4sII",raw);assert magic==b"glTF" and version==2 and length==len(raw)
n,kind=struct.unpack_from("<I4s",raw,12);assert kind==b"JSON";doc=json.loads(raw[20:20+n])
assert any(m.get("normalTexture") for m in doc.get("materials",[])), "baked normal map not in GLB"
report["glb"]={"meshes":len(doc.get("meshes",[])),"primitives":sum(len(m["primitives"]) for m in doc["meshes"]),"bytes":len(raw),"baked_normal_embedded":True,"procedural_stone_bake_pending":True}
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p.resolve()))
assert len([o for o in bpy.context.scene.objects if o.type=="MESH"])>5
report["glb"]["reimport_ok"]=True
report["blender"]=bpy.app.version_string;report["approval"]="NOT_APPROVED";report["scope"]="public-safe standalone samples, not game asset"
report["files"]={f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in OUT.iterdir() if f.is_file()}
(OUT/"lab_report.json").write_text(json.dumps(report,indent=2));print("SHAPE_LAB_VERIFIED",json.dumps(report),flush=True)
