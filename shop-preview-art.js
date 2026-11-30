/* Non-destructive, temporary shop previews from the independent illustration studio.
 * No official asset promotion, save changes or item-stat modifications.
 * If the public gallery is unavailable, the original game icons remain.
 */
(() => {
  "use strict";
  const site = "https://koda24-cell.github.io/koda24-cell-illustration-ai-studio/";
  const manifestUrl = site + "shop-assignments.json";
  const sourcePrefix = site + "runs/";
  const itemIdPattern = /^[a-z0-9][a-z0-9-]{0,79}$/;
  const imagePathPattern = /^runs\/[a-zA-Z0-9_-]+\/stages\/cutout\/[a-zA-Z0-9_-]+\.png$/;

  async function loadProvisionalShopArt() {
    try {
      const response = await fetch(manifestUrl, { mode: "cors", cache: "no-store" });
      if (!response.ok) return;
      const manifest = await response.json();
      if (manifest?.schema !== 1 || !Array.isArray(manifest.items)) return;
      const art = window.KotamaShopArt || (window.KotamaShopArt = { merchant: null, items: {} });
      if (!art.items || typeof art.items !== "object") art.items = {};
      const next = Object.create(null);
      for (const entry of manifest.items) {
        if (!entry || entry.provisional !== true || typeof entry.item_id !== "string" ||
            !itemIdPattern.test(entry.item_id) || typeof entry.image !== "string" ||
            !imagePathPattern.test(entry.image)) continue;
        const url = new URL(entry.image, site);
        if (url.href.startsWith(sourcePrefix)) next[entry.item_id] = url.href;
      }
      // Keep any manually assigned, local approved artwork. Temporary previews fill empty slots only.
      for (const [id, image] of Object.entries(next)) {
        if (!art.items[id] || art.items[id] === art.provisionalImages?.[id]) art.items[id] = image;
      }
      art.provisionalImages = next;
      art.provisionalManifest = manifestUrl;
      art.provisionalUpdatedAt = manifest.generated_at || null;
      const root = document.getElementById("shop");
      if (root?.classList.contains("shop-shelf-ui") && typeof renderShop === "function") {
        renderShop();
      }
    } catch (_) {
      // Offline, CORS failure, future private repo, or temporary Pages outage: preserve existing icons.
    }
  }
  loadProvisionalShopArt();
})();
