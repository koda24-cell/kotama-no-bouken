"""Run official pinned add-on geometry probes inside a networkless, unprivileged Blender container."""
import bpy,sys,os,math,json,traceback,importlib,importlib.util,addon_utils
from pathlib import Path
from mathutils import Vector
ROOT=Path("/input/package");OUT=Path("/output");kind=sys.argv[-1]
sys.path.insert(0,str(ROOT.parent))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
def create_mesh(name,verts,edges,faces):
    m=bpy.data.meshes.new(name);m.from_pydata(verts,edges,faces);m.update()
    o=bpy.data.objects.new(name,m);scene.collection.objects.link(o);return o
def meshify(o):
    bpy.ops.object.select_all(action="DESELECT");o.select_set(True);bpy.context.view_layer.objects.active=o
    if o.type=="CURVE":
        o.data.bevel_depth=.035;o.data.bevel_resolution=3
        bpy.ops.object.convert(target="MESH")
    return bpy.context.object
def register_package(name):
    # Package name fixed by adapter, not archive-provided command.
    # Register through Blender's normal enable path so the add-on preferences exist.
    home=Path(os.environ["HOME"]);home.mkdir(parents=True,exist_ok=True)
    (home/name).symlink_to(ROOT,target_is_directory=True)
    sys.path.insert(0,str(home))
    mod=addon_utils.enable(name,default_set=True,persistent=False)
    assert mod is not None and addon_utils.check(name)[1], "Blender add-on enable failed"
    return mod
os.environ.setdefault("USER","shape-lab");os.environ.setdefault("LOGNAME","shape-lab")
report={"tool":kind,"blender":bpy.app.version_string,"status":"FAILED_OR_BLOCKED"}
try:
    if kind=="arch":
        register_package("arch_generator")
        for i,(style,pillar) in enumerate([("GOTHIC","COMPOUND"),("LANCET","FLUTED"),("TREFOIL","SOLOMONIC")]):
            scene.cursor.location=(i*5.5,0,0);assert bpy.ops.mesh.arch_create()=={"FINISHED"}
            o=bpy.context.object;props=o.arch_props;props.arch_style=style;props.pillar_style=pillar;props.width=2.8;props.height=1.6
            assert len(o.data.vertices)>50 and len(o.data.polygons)>40
            report[style]={"vertices":len(o.data.vertices),"faces":len(o.data.polygons),"pillar":pillar}
    elif kind=="geom":
        for i,(file,operator,kwargs) in enumerate([("lancet_arch_curve_gen.py","primitive_lancet_add",{"radius":1.3,"sharpness":.9,"arch_weight":.15}),("foil_curve_gen.py","primitive_foil_add",{"radius":1.2,"foil_count":4})]):
            spec=importlib.util.spec_from_file_location(file[:-3],ROOT/"curves"/file)
            m=importlib.util.module_from_spec(spec);sys.modules[spec.name]=m;spec.loader.exec_module(m);m.register()
            # UI-only poll requires a VIEW_3D area. Headless default screen has one.
            # Use actual registered operator, no source modification.
            win=bpy.context.window;area=next((a for a in win.screen.areas if a.type=="VIEW_3D"),None) if win else None
            assert area is not None,"VIEW_3D context unavailable in background"
            before=set(bpy.data.objects)
            with bpy.context.temp_override(window=win,area=area):
                scene.cursor.location=(i*3.4,0,0);assert getattr(bpy.ops.curve,operator)(**kwargs)=={"FINISHED"}
            o=next(o for o in bpy.data.objects if o not in before);o.rotation_euler.x=math.pi/2
            o=meshify(o);assert len(o.data.vertices)>20
            report[operator]={"vertices":len(o.data.vertices),"faces":len(o.data.polygons)}
    elif kind=="sverchok":
        register_package("sverchok")
        tree=bpy.data.node_groups.new("Parametric tracery test","SverchCustomTreeType")
        node=tree.nodes.new("SvCircleNode")
        # Real node methods, no reimplementation; samples as separate meshes.
        for i,r in enumerate([1.25,.65,.30]):
            verts=node.make_verts(360,48,r);edges=node.make_edges(360,48)
            assert len(verts)==48 and len(edges)==48
            c=bpy.data.curves.new("Sverchok ring","CURVE");c.dimensions="3D";s=c.splines.new("POLY");s.points.add(len(verts)-1);s.use_cyclic_u=True
            for pt,(x,y,z) in zip(s.points,verts):pt.co=(x,0,y,1)
            ob=bpy.data.objects.new("Sverchok actual circle geometry",c);scene.collection.objects.link(ob);ob.location=(i*3,0,1.4)
            meshify(ob)
        report["circle_node"]={"samples":3,"vertices_per_path":48,"node":"SvCircleNode","scope":"actual node generation methods; full graph execution not claimed"}
    elif kind=="cad":
        # Official Linux release includes solver wheels. Use wheel extracted by trusted preparation step.
        sys.path.insert(0,"/input/wheel")
        m=register_package("CAD_Sketcher")
        entities=scene.sketcher.entities;entities.ensure_origin_elements(bpy.context)
        en=entities.add_sketch(entities.origin_plane_XY)
        from CAD_Sketcher.utilities.curve_data import create_sketch_curve_object
        from CAD_Sketcher.model.sketch_ref import Sketch,stamp_sketch_props,set_active_sketch
        from CAD_Sketcher.model.curve_ref import PointRef,LineRef,CircleRef
        create_sketch_curve_object(bpy.context,en);stamp_sketch_props(en.target_object)
        sk=Sketch(en.target_object);set_active_sketch(bpy.context,en.target_object)
        p0=PointRef.create(sk,(0,0),fixed=True);p1=PointRef.create(sk,(2,.3));ln=LineRef.create(sk,p0,p1)
        sk.constraints.add_horizontal(curve_id_1=ln.curve_id)
        sk.constraints.add_distance(curve_id_1=p0.curve_id,curve_id_2=p1.curve_id).value=2
        ct=PointRef.create(sk,(1,1),fixed=True);circ=CircleRef.create(sk,ct,.7)
        sk.constraints.add_diameter(curve_id_1=circ.curve_id).value=1.4
        assert sk.solve(bpy.context),"CAD constraint solve failed"
        # CAD Sketcher 0.32+ uses new native Curves, not legacy Curve.splines.
        obj=en.target_object;assert obj.type in ("CURVE","CURVES"),obj.type
        q0,q1=tuple(p0.co),tuple(p1.co);center2=tuple(ct.co);radius=float(circ.radius)
        assert abs(q0[1]-q1[1])<1e-4 and abs(float(ln.length)-2)<1e-4 and abs(radius-.7)<1e-4,(q0,q1,radius)
        # Export the actual solved coordinates through a legacy-curve-to-mesh
        # adapter. This verifies the solver+geometry handoff, not CAD's native solid modifier.
        for name,points,cyclic in [("Solved line",[q0,q1],False),("Solved circle",[(center2[0]+radius*math.cos(2*math.pi*i/64),center2[1]+radius*math.sin(2*math.pi*i/64)) for i in range(64)],True)]:
            c=bpy.data.curves.new(name,"CURVE");c.dimensions="3D";s=c.splines.new("POLY");s.points.add(len(points)-1);s.use_cyclic_u=cyclic
            for pt,(x,y) in zip(s.points,points):pt.co=(x,0,y,1)
            ob=bpy.data.objects.new(name,c);scene.collection.objects.link(ob);meshify(ob)
        report["constraint_solve"]={"horizontal_error":abs(q0[1]-q1[1]),"distance":float(ln.length),"diameter":radius*2,"source_type":obj.type,"scope":"actual solved points/radius to export mesh adapter"}
    else:raise ValueError(kind)
    objs=[o for o in scene.objects if o.type=="MESH" and len(o.data.polygons)>0]
    assert objs,"no generated mesh"
    coords=[o.matrix_world@Vector(c) for o in objs for c in o.bound_box];lo=Vector([min(v[i] for v in coords) for i in range(3)]);hi=Vector([max(v[i] for v in coords) for i in range(3)]);center=(lo+hi)/2;span=max(hi-lo)*1.22
    assert 0<span<100
    mat=bpy.data.materials.new("Lab stone");mat.diffuse_color=(.34,.30,.24,1)
    for o in objs:
        if not o.data.materials:o.data.materials.append(mat)
    scene.render.engine="CYCLES";scene.cycles.samples=16;scene.cycles.use_denoising=True;scene.render.resolution_x=900;scene.render.resolution_y=600;scene.render.resolution_percentage=100
    scene.world=bpy.data.worlds.new("Studio");scene.world.use_nodes=True;scene.world.node_tree.nodes["Background"].inputs[1].default_value=.4
    mat.use_nodes=True;mat.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value=(.34,.30,.24,1)
    for off,power in [((-.7,-1,1.2),70),((.8,-.6,.8),30)]:
        bpy.ops.object.light_add(type="AREA",location=center+Vector(off)*span);l=bpy.context.object;l.data.energy=power*span*span;l.data.size=span*.65;l.rotation_euler=(center-l.location).to_track_quat("-Z","Y").to_euler()
    scene.render.image_settings.file_format="PNG"
    bpy.ops.object.camera_add();cam=bpy.context.object;cam.data.type="ORTHO";cam.data.ortho_scale=span;scene.camera=cam
    cam.location=center+Vector((.45,-1,.4)).normalized()*span*2;cam.rotation_euler=(center-cam.location).to_track_quat("-Z","Y").to_euler()
    scene.render.filepath=str(OUT/"angle.png");bpy.ops.render.render(write_still=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(OUT/"sample.glb"),export_format="GLB",use_selection=True,export_tangents=True)
    assert (OUT/"sample.glb").read_bytes()[:4]==b"glTF"
    report["status"]="GENERATED";report["meshes"]=len(objs);report["vertices"]=sum(len(o.data.vertices) for o in objs)
except Exception as e:
    report["error"]=str(e);traceback.print_exc()
finally:
    (OUT/"result.json").write_text(json.dumps(report,indent=2))
    print("ADDON_PROBE",json.dumps(report),flush=True)
