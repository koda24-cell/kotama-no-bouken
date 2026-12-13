# Gemini layer animation bridge

Purpose: reusable cutout-style animation from separately prepared full-canvas transparent PNG layers. Existing 2D Animation Studio PNG sequence/sheet format is retained. No game runtime or approved asset changes.

## Production input
Create a dedicated project with rig.json and transparent PNGs of equal dimensions. Keep the source illustration separately unchanged. Layer order in rig.json is back to front. Each layer has id, file (PNG basename), pivot [x,y]. Set width, height, fps, frame_count (24 recommended), loop, ground_y, and source. Hair, arm, body, and cloth are example names. The artist/ArtCraft must create clean separated layers and fill newly exposed areas. A single flattened portrait is not a rig. No automatic masking, occlusion repair, skeletal deformation or original-art segmentation is claimed.

## Execution
- Use the existing verified Pillow 13.0.0 environment and ClamAV gates. Scan actual inputs before reading and outputs before use.
- `python tools/gemini/layer_motion.py project/rig.json motion.json` sends only layer IDs, pivots, canvas and timing for one bounded magic-cast planning request with the existing Gemini API configuration.
- `python tools/gemini/layer_animation.py render project motion.json output` applies independent translation and rotation at pivots; emits numbered PNG frames, APNG preview, sheet.png and sheet.json.
- Keep output NOT_APPROVED and preserve original sources. Save verified outputs and source/run hashes to the task branch; publish only authorized assets following progress-site rules.

## Integration status
The CI test uses synthetic shapes, not the mage art. The private 2d-animation-studio foundation catalog and foreground QA PR #9 were reviewed; compatible PNG sequence and sheet metadata are the interchange boundary. No private repository files are copied or remote credentials added. Direct invocation of studio tools, ArtCraft separation, game integration, and visual acceptance remain pending. Existing mage PR #882 stays intact. Avoid exhaustive edge-case tests now; fix specific issues when using the environment. Required scans, minimal real execution and approval remain mandatory.

## Next
Use real mage layers prepared separately, then connect illustration and Blender/UI routes to existing production tools, not a new duplicate stack. Limit simultaneous production to 5 after checking active jobs and budget. No new paid service, automatic merge or publication.
