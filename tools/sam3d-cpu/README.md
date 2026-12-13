# CPU SAM 3D Objects experiment — NOT_APPROVED

Public experiment only; no user-private reference or production assets. No paid GPU, runner, API, or model mirror. Existing game and studio assets remain unchanged.

## Upstream
- https://github.com/Asher-1/sam-3d-objects-ggml/tree/b10bae0f7432bbab25fcfd666fd6b4e9ed99ce0a (SAM License; CPU raw mesh, Q4_K/Q8_0 support to be validated).
- https://huggingface.co/Asher-1/SAM_3D_OBJECTS_GGUF (review terms, access and per-file hashes before using; no weights committed).
- https://github.com/localai-org/sam3d.cpp (alternate, Objects converted downloads not published according to its README).
- Native PBR relies on CUDA and optional restricted dependencies; do not enable. CPU reconstruction and Blender bake are distinct.

## Acceptance
1. Verify upstream code/submodules, dependency and model licenses, scan external downloads before execution/import with the existing ClamAV gate. Pin source at the Dockerfile SHA and all weights by SHA256. Build from an isolated context containing Dockerfile and the scanned upstream clone (including git metadata and submodules). The Dockerfile is a candidate, not a tested image.
2. Run on public standard Linux GitHub Actions only, or explicitly approved quota-safe private runner. No new credential, no auto-download on push. Check the runtime CLI supports the actual dtype (Q4_K may fail on older CLI). Do not silently substitute Q4_0/F16. A failure is evidence, not a pass.
3. Run benchmark.py with the same image/mask, reviewed weight hash map, immutable local image ID and fresh output directory. Both variants run sequentially under 2 CPU, 12 GiB memory, no network, and time limits. Record metrics.json, actual raw mesh, logs and dtype evidence. Peak RSS is process metric, not whole-container memory. Record OOM/timeouts separately.
4. Use Blender 5.3 + ClamAV shared environment and render.py to convert raw SAMT arrays to GLB, preserve original and report topology before/after, create UVs and bake a neutral material (not reconstructed appearance); reimport and inspect real views. Original geometry kept. No official CUDA PBR equivalence claimed. Compare same cameras with procedural reference baseline, and visually review orientation and reference similarity.
5. Publish only actual safe rendered PNGs after rights/source review using existing progress register.py, stable ID, version, run and commit. Do not post fixture as AI result, publish private reference or auto-approve. Store GLB and PNG as candidate after verification. No new progress site or gameplay integration.

Initial fixture job succeeded: [run 48494958739](https://github.com/koda24-cell/kotama-no-bouken/actions/runs/48494958739), no SAM inference. Later changes and actual CPU build/quantization remain unverified.

For actual comparison, render the baseline first, use its front.png and mask.png for both quantizations, then render each raw directory via SAM3D_RAW_DIR and OUTPUT_DIR. Run Blender with --python-exit-code 1 --python tools/sam3d-cpu/compare.py -- --baseline BASE --q4 Q4 --q8 Q8 --out comparison.json. prepare_registration.py prepares the existing registry manifest only after explicit publication and safety clearance; does not upload or publish. See docs/3d/SAM3D_CPU_EXPERIMENT.md.
