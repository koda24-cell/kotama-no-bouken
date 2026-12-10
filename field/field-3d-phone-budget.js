export const PHONE_VIEW = /iPhone|iPod|Android.*Mobile|Windows Phone/i.test(navigator.userAgent) || (navigator.maxTouchPoints>0 && matchMedia('(pointer:coarse)').matches && Math.min(screen.width,screen.height)<=600);

// Bound image dimensions before GPU upload. Desktop retains the source images.
export function limitPhoneTextures(scene) {
  if (!PHONE_VIEW) return scene;
  const seen = new Set();
  scene.traverse(object => {
    for (const material of [].concat(object.material || [])) {
      for (const texture of Object.values(material)) {
        if (!texture?.isTexture || seen.has(texture) || texture.isCompressedTexture ||
          texture.isDataTexture || texture.isCubeTexture || texture.isVideoTexture) continue;
        seen.add(texture);
        const image = texture.image;
        const width = image?.naturalWidth || image?.width;
        const height = image?.naturalHeight || image?.height;
        const cap = texture === material.normalMap || texture === material.roughnessMap ||
          texture === material.metalnessMap ? 512 : 1024;
        if (!width || !height || Math.max(width, height) <= cap) continue;
        try {
          const canvas = document.createElement('canvas');
          const scale = cap / Math.max(width, height);
          canvas.width = Math.max(1, Math.round(width * scale));
          canvas.height = Math.max(1, Math.round(height * scale));
          const context = canvas.getContext('2d');
          if (!context) continue;
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          texture.image = canvas;
          texture.needsUpdate = true;
        } catch (error) {
          console.warn('[field-3d] texture resize skipped', error);
        }
      }
    }
  });
  return scene;
}
