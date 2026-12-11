"""Fixed synthetic Blender fixture, run only inside the offline render container."""
import os
from pathlib import Path
import socket

import bpy
from mathutils import Vector

def require(condition, message):
    if not condition:
        raise RuntimeError(message)

require(bpy.app.version == (5, 3, 0), "unexpected Blender version")
require(os.getuid() != 0 and os.getgid() != 0, "root identity forbidden")
status = dict(line.split(":", 1) for line in Path("/proc/self/status").read_text().splitlines() if ":" in line)
require(int(status["CapEff"].strip(), 16) == 0, "effective capabilities")
require(status["NoNewPrivs"].strip() == "1", "privilege escalation boundary")
require({name for _, name in socket.if_nameindex()} == {"lo"}, "network boundary")
require(not Path("/var/run/docker.sock").exists(), "docker socket exposure")
require(not any(k in os.environ for k in ("GH_TOKEN", "GITHUB_TOKEN", "SSH_AUTH_SOCK", "OPENAI_API_KEY")), "credential exposure")
for target in (Path("/input/render.py"), Path("/input/probe.txt"), Path("/sandbox-probe")):
    try:
        # Opening existing script in append mode makes no change even if a boundary fails.
        with target.open("a"):
            pass
    except OSError:
        pass
    else:
        raise RuntimeError("unexpected writable location")
Path("/tmp/blender-sandbox-probe").write_text("ok")
out = Path("/output")
require(out.is_dir() and not any(out.iterdir()), "output must be empty")
print("BLENDER_SANDBOX_BOUNDARY_PASS", flush=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 8
scene.render.resolution_x = 256
scene.render.resolution_y = 256
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.threads_mode = "FIXED"
scene.render.threads = 2
world = bpy.data.worlds.new("Fixture World")
scene.world = world
world.use_nodes = True
world.node_tree.nodes.get("Background").inputs[0].default_value = (0.19, 0.21, 0.25, 1)
world.node_tree.nodes.get("Background").inputs[1].default_value = 0.5

bpy.ops.mesh.primitive_cube_add(size=1.8)
body = bpy.context.object
body.name = "SandboxFixture"
body.scale = (1, 0.72, 0.82)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
bevel = body.modifiers.new("Rounded edges", "BEVEL")
bevel.width = 0.16
bevel.segments = 3
bpy.ops.object.modifier_apply(modifier=bevel.name)
material = bpy.data.materials.new("Fixture blue")
material.diffuse_color = (0.06, 0.35, 0.62, 1)
material.use_nodes = True
material.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = material.diffuse_color
body.data.materials.append(material)

bpy.ops.object.select_all(action="DESELECT")
body.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.export_scene.gltf(filepath=str(out / "fixture.glb"), export_format="GLB", use_selection=True)

bpy.ops.object.camera_add()
camera = bpy.context.object
camera.data.type = "ORTHO"
camera.data.ortho_scale = 3.5
scene.camera = camera
for loc, power, size in [((3, -4, 5), 600, 4), ((-3, 2, 3), 350, 3)]:
    bpy.ops.object.light_add(type="AREA", location=loc)
    lamp = bpy.context.object
    lamp.data.energy = power
    lamp.data.shape = "DISK"
    lamp.data.size = size
    lamp.rotation_euler = (-lamp.location).to_track_quat("-Z", "Y").to_euler()
for name, location in (("front", (0,-6,0)), ("side", (6,0,0)), ("angle", (4,-6,3))):
    camera.location = location
    camera.rotation_euler = (-Vector(location)).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = str(out / (name + ".png"))
    bpy.ops.render.render(write_still=True)
print("BLENDER_SANDBOX_RENDER_PASS", flush=True)
