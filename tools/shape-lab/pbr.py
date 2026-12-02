"""Official Poly Haven CC0 PBR samples, with independently reported failures."""
import bpy, json, hashlib, os, urllib.request, urllib.parse, subprocess, tempfile
from pathlib import Path
from mathutils import Vector
OUT=Path(os.environ["OUTPUT_DIR"]);OUT.mkdir(parents=True,exist_ok=True)
ASSETS=("stone_block_wall","stone_tile_wall","old_stone_wall")
HEAD={"User-Agent":"KotamaShapeLab/1.0 (Powered by Poly Haven)"}
def get(url,hosts,cap):
    assert urllib.parse.urlparse(url).scheme=="https" and urllib.parse.urlparse(url).hostname in hosts
    req=urllib.request.Request(url,headers=HEAD)
    with urllib.request.urlopen(req,timeout=25) as resp:
        assert urllib.parse.urlparse(resp.geturl()).hostname in hosts
        b=resp.read(cap+1);assert len(b)<=cap and len(b)>0
    return b
def scan(p,name):
    subprocess.run(["bash","tools/security/clamav_scan_gate.sh","scan",str(p),f"qa/security/{name}.log"],check=True)
def record(asset,folder):
    # Official API provides checksums and URL. No scraping / auth bypass.
    meta=json.loads(get("https://api.polyhaven.com/files/"+asset,{"api.polyhaven.com"},2_000_000))
    files={}
    for key in ("diff","nor_gl","rough"):
        aliases={"diff":("diff","diffuse","basecolor","base_color"),"nor_gl":("nor_gl","normal_gl","normal (gl)"),"rough":("rough","roughness")}
        match=next((k for k in meta if k.lower() in aliases[key]),None)
        assert match is not None, (key, sorted(meta))
        m=meta[match]["1k"]["jpg"]
        b=get(m["url"],{"dl.polyhaven.org","dl.polyhaven.com"},12_000_000)
        assert hashlib.md5(b).hexdigest()==m["md5"] and len(b)==m["size"]
        assert b[:2]==b"\xff\xd8"
        p=folder/(key+".jpg");p.write_bytes(b);scan(p,asset+"-"+key)
        files[key]={"path":str(p),"sha256":hashlib.sha256(b).hexdigest(),"url":m["url"],"bytes":len(b),"license":"CC0"}
    return files
report={}
for i,asset in enumerate(ASSETS):
    try:
        folder=OUT/asset;folder.mkdir(exist_ok=True)
        files=record(asset,folder)
        bpy.ops.wm.read_factory_settings(use_empty=True)
        scene=bpy.context.scene
        scene.render.engine="CYCLES";scene.cycles.samples=20;scene.cycles.use_denoising=True
        scene.render.resolution_x=640;scene.render.resolution_y=640;scene.render.resolution_percentage=100
        scene.render.image_settings.file_format="PNG"
        scene.world=bpy.data.worlds.new("Studio");scene.world.use_nodes=True
        scene.world.node_tree.nodes["Background"].inputs[1].default_value=.25
        m=bpy.data.materials.new(asset);m.use_nodes=True;n=m.node_tree;p=n.nodes.get("Principled BSDF")
        images={}
        for key,spec in files.items():
            im=bpy.data.images.load(str(Path(spec["path"]).resolve()),check_existing=False)
            assert im.size[0]>=512 and im.size[1]>=512
            if key!="diff":im.colorspace_settings.name="Non-Color"
            im.pack();t=n.nodes.new("ShaderNodeTexImage");t.image=im;images[key]=t
        n.links.new(images["diff"].outputs["Color"],p.inputs["Base Color"])
        n.links.new(images["rough"].outputs["Color"],p.inputs["Roughness"])
        normal=n.nodes.new("ShaderNodeNormalMap");n.links.new(images["nor_gl"].outputs["Color"],normal.inputs["Color"]);n.links.new(normal.outputs["Normal"],p.inputs["Normal"])
        # Stone slab with planar front UV, real bevel and enough thickness.
        bpy.ops.mesh.primitive_cube_add(size=2);ob=bpy.context.object;ob.scale=(1,.18,1);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
        uv=ob.data.uv_layers.active
        for face in ob.data.polygons:
            for li in face.loop_indices:
                co=ob.data.vertices[ob.data.loops[li].vertex_index].co
                uv.data[li].uv=((co.x+1)/2,(co.z+1)/2)
        ob.data.materials.append(m);be=ob.modifiers.new("Stone edge","BEVEL");be.width=.05;be.segments=3;bpy.ops.object.modifier_apply(modifier=be.name)
        bpy.ops.object.camera_add(location=(3,-5,2.3));cam=bpy.context.object;cam.data.type="ORTHO";cam.data.ortho_scale=3.4;cam.rotation_euler=(-cam.location).to_track_quat("-Z","Y").to_euler();scene.camera=cam
        for loc,energy in [((-3,-4,4),850),((4,-2,1),350)]:
            bpy.ops.object.light_add(type="AREA",location=loc);l=bpy.context.object;l.data.energy=energy;l.data.size=3;l.rotation_euler=(-l.location).to_track_quat("-Z","Y").to_euler()
        scene.render.filepath=str(folder/"preview.png");bpy.ops.render.render(write_still=True)
        bpy.ops.wm.save_as_mainfile(filepath=str((folder/"sample.blend").resolve()))
        bpy.ops.object.select_all(action="DESELECT");ob.select_set(True);bpy.context.view_layer.objects.active=ob
        bpy.ops.export_scene.gltf(filepath=str((folder/"sample.glb").resolve()),export_format="GLB",use_selection=True,export_tangents=True)
        raw=(folder/"sample.glb").read_bytes();assert raw[:4]==b"glTF"
        length=int.from_bytes(raw[12:16],"little");g=json.loads(raw[20:20+length])
        assert any(x.get("normalTexture") and x.get("pbrMetallicRoughness",{}).get("baseColorTexture") and x.get("pbrMetallicRoughness",{}).get("metallicRoughnessTexture") for x in g["materials"])
        report[asset]={"state":"GENERATED","source":files,"preview_sha256":hashlib.sha256((folder/"preview.png").read_bytes()).hexdigest(),"glb_sha256":hashlib.sha256(raw).hexdigest(),"maps_embedded":True}
    except Exception as e:
        report[asset]={"state":"BLOCKED_OR_FAILED","error":str(e)}
        print("PBR_FAILURE",asset,repr(e),flush=True)
(OUT/"pbr_report.json").write_text(json.dumps({"credit":"Powered by Poly Haven","approval":"NOT_APPROVED","assets":report},indent=2))
print("PBR_RESULTS",json.dumps(report),flush=True)
