# Build only from a checked, scanned, pinned source tree at upstream/.
FROM ubuntu:24.04
RUN apt-get update && apt-get install -y --no-install-recommends build-essential cmake git libjpeg-dev libopencv-dev ca-certificates python3 time && rm -rf /var/lib/apt/lists/*
COPY upstream /src
RUN test "$(git -C /src rev-parse HEAD)" = b10bae0f7432bbab25fcfd666fd6b4e9ed99ce0a
# GCC 13 compatibility: upstream sparse_ops.cpp uses fprintf/stderr without <cstdio>.
# Verify the exact original blob before applying this isolated build-time patch.
RUN test "$(git -C /src hash-object cpp_ggml/src/sparse_ops.cpp)" = 4a0ebd90ae789c83259a22d600eb4570e0ff0b3b && sed -i '/^#include <cstring>$/a #include <cstdio>' /src/cpp_ggml/src/sparse_ops.cpp && git -C /src diff --check && git -C /src diff -- cpp_ggml/src/sparse_ops.cpp
RUN cmake -S /src/cpp_ggml -B /build -DCMAKE_BUILD_TYPE=Release -DSAM3D_GGML_CUDA=OFF -DSAM3D_GGML_VULKAN=OFF -DSAM3D_GGML_METAL=OFF -DSAM3D_GGML_HIPBLAS=OFF -DSAM3D_GGML_NATIVE_PBR=OFF -DSAM3D_GGML_MESHFIX_GPL=OFF -DSAM3D_GGML_NVDIFFRAST_NONCOMMERCIAL=OFF && cmake --build /build --parallel 2
WORKDIR /tmp
ENTRYPOINT ["/usr/bin/time","-v","/build/bin/sam3d-cli"]
