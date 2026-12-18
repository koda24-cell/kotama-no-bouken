// Render-only near-camera clearance: keep the authored geometry and all other materials.
// Alpha-cut foliage fades with a small deterministic screen-door pattern, not transparency
// sorting. Preserve the theme's shader modifications and program cache identity.
const patched = new WeakSet();
const anchor = '#include <alphatest_fragment>';
const clearance = `
  float nearFoliageDistance = length(vViewPosition);
  float nearFoliageCoverage = smoothstep(0.55, 1.20, nearFoliageDistance);
  float nearFoliagePattern = fract(dot(mod(floor(gl_FragCoord.xy), 4.0), vec2(0.5, 0.25)) + 0.03125);
  if (nearFoliageCoverage <= nearFoliagePattern) discard;
`;
export function applyNearCameraFoliageClearance(root) {
  root.traverse(object => {
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (!material?.isMeshStandardMaterial || material.name !== 'ivy' || !(material.alphaTest > 0) || patched.has(material)) continue;
      const original = material.onBeforeCompile;
      const originalKey = material.customProgramCacheKey();
      material.onBeforeCompile = function(shader, renderer) {
        original.call(this, shader, renderer);
        if (shader.fragmentShader.includes(anchor)) shader.fragmentShader = shader.fragmentShader.replace(anchor, anchor + clearance);
      };
      material.customProgramCacheKey = () => originalKey + '|near-foliage-clearance-v1';
      material.needsUpdate = true;
      patched.add(material);
    }
  });
}
