/* Shop shelf and counter presentation. Pricing and inventory transactions live in script.js. */
(() => {
  "use strict";

  window.KotamaShopArt = window.KotamaShopArt || {
    merchant: "./assets/characters/shopkeeper.webp",
    items: {}
  };
  const kindArt = {
    SWORD: "./assets/ui/shop-sword.webp",
    SHIELD: "./assets/ui/shop-shield.webp",
    ARMOR: "./assets/ui/shop-armor.webp",
    STAFF: "./assets/ui/shop-staff.webp",
    KNUCKLE: "./assets/ui/shop-knuckle.webp",
    CHARM: "./assets/ui/shop-charm.webp",
    POTION: "./assets/ui/shop-potion.webp",
    MATERIAL: "./assets/ui/shop-material.webp",
    SCROLL: "./assets/ui/shop-scroll.webp",
    KATANA: "./assets/ui/shop-katana.webp"
  };
  kindArt.ETHER = kindArt.POTION;
  const bladeArt = {
    "forest-guard-sword": "./assets/ui/shop-forest-blade.webp",
    "kotama-weapon-03": "./assets/ui/shop-forest-blade.webp",
    "great-sword": "./assets/ui/shop-fire-blade.webp",
    "thunder-hero-sword": "./assets/ui/shop-thunder-blade.webp",
    "kotama-weapon-02": "./assets/ui/shop-scimitar.webp",
    "kotama-weapon-01": "./assets/ui/shop-short-sword.webp"
  };
  const categoryMarks = {
    weapon: "⚔", frontArmor: "⬟", backArmor: "◇", shield: "⬟",
    staff: "✧", knuckle: "✦", accessory: "◈", other: "❖", sell: "⇄"
  };
  const artPreviewRoot = "https://koda24-cell.github.io/koda24-cell-illustration-ai-studio/runs/";
  const pageSize = 6;
  const baseRender = renderShop;
  let selectedKey = "", lastContext = "", page = 0;

  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    return node;
  };

  function merchant() {
    const node = element("div", "shop-merchant-art");
    const label = element("span", "shop-merchant-placeholder", "武具店の店主");
    node.append(label);
    const source = window.KotamaShopArt.merchant;
    if (typeof source === "string" && source.startsWith("./assets/")) {
      const portrait = new Image(672, 630);
      portrait.alt = label.textContent;
      portrait.decoding = "async";
      portrait.onload = () => {
        label.textContent = "店主";
        label.setAttribute("aria-hidden", "true");
        node.prepend(portrait);
      };
      portrait.src = source;
    }
    return node;
  }

  function addArtwork(art, source, className) {
    const img = element("img", className);
    img.alt = "";
    img.decoding = "async";
    img.loading = "lazy";
    img.onload = () => {
      img.classList.add("is-loaded");
      art.classList.add("has-image");
    };
    img.onerror = () => img.remove();
    img.src = source;
    art.append(img);
  }

  function artFor(card, key) {
    const art = element("span", "shop-shelf-art");
    art.setAttribute("aria-hidden", "true");
    const kind = card.querySelector(".item-icon")?.textContent || itemById(key)?.icon || "MATERIAL";
    art.append(element("span", "shop-art-fallback", "◇"));
    addArtwork(art, bladeArt[key] || kindArt[kind] || kindArt.MATERIAL, "shop-kind-art");
    const assigned = window.KotamaShopArt.items?.[key];
    if (typeof assigned === "string" && (assigned.startsWith("./assets/") ||
        (assigned.startsWith(artPreviewRoot) && assigned.endsWith(".png") && !assigned.includes("..")))) {
      addArtwork(art, assigned, "shop-assigned-art");
    }
    return art;
  }

  function addPurchaseQuantity(card, key) {
    const store = card.querySelector('[data-buy-mode="store"]');
    const equip = card.querySelector('[data-buy-mode="equip"]');
    const item = itemById(key);
    if (!store || !item) return;
    const availableGold = adminInfiniteResources() || item.price === 0 ? Infinity : Math.floor(state.gold / item.price);
    const limit = Math.min(carriedRoom(), availableGold);
    let quantity = 1;
    const chooser = element("div", "shop-quantity");
    chooser.setAttribute("role", "group");
    chooser.setAttribute("aria-label", "購入数");
    const minus = element("button", "shop-step", "−");
    const plus = element("button", "shop-step", "+");
    const count = element("output", "shop-quantity-value");
    minus.type = plus.type = "button";
    minus.setAttribute("aria-label", "購入数を減らす");
    plus.setAttribute("aria-label", "購入数を増やす");
    chooser.append(minus, count, plus);
    const originalLabel = store.textContent;
    const originalEquipDisabled = equip?.disabled;
    function update() {
      minus.disabled = quantity <= 1;
      plus.disabled = quantity >= limit;
      count.value = String(quantity);
      store.textContent = originalLabel + " (" + (item.price * quantity).toLocaleString("ja-JP") + " G)";
      store.disabled = limit < 1;
      if (equip) equip.disabled = originalEquipDisabled || quantity !== 1;
    }
    minus.onclick = () => { quantity--; update(); };
    plus.onclick = () => { quantity++; update(); };
    store.onclick = () => buyItem(key, "store", quantity);
    (store.closest(".shop-buy-choices") || store).before(chooser);
    update();
  }

  renderShop = function renderShopShelf() {
    const root = document.getElementById("shop");
    const box = document.getElementById("shop-items");
    if (!root || !box) return baseRender();
    root.classList.remove("shop-shelf-ui");
    baseRender();
    if (tutorialState.started && !tutorialState.completed) return;
    root.classList.add("shop-shelf-ui");

    const context = currentCategory + ":" + shopBuyerId;
    if (lastContext !== context) {
      lastContext = context;
      selectedKey = "";
      page = 0;
    }

    const cards = Array.from(box.querySelectorAll(":scope > article.shop-item"));
    const empty = box.querySelector(".empty-note");
    const catalogue = element("div", "shop-catalogue");
    const shelf = element("div", "shop-shelf");
    shelf.setAttribute("aria-label", "商品棚");
    catalogue.append(shelf);

    const counter = element("aside", "shop-counter");
    const detail = element("div", "shop-counter-detail");
    counter.append(detail, merchant());
    detail.setAttribute("aria-label", currentCategory === "sell" ? "売却する商品" : "商品の詳細");

    const entries = cards.map(card => {
      const heading = card.querySelector("h3");
      const name = heading?.textContent || "商品";
      const key = card.dataset.itemId || name;
      const tile = element("button", "shop-shelf-product");
      tile.type = "button";
      tile.dataset.productKey = key;
      tile.classList.toggle("shop-shelf-locked", card.classList.contains("shop-locked"));
      const label = element("span", "shop-shelf-name", name);
      const price = element("span", "shop-shelf-price", card.querySelector(".price")?.textContent.replace(" GOLD", " G"));
      tile.append(artFor(card, key), label, price);
      tile.addEventListener("click", () => { selectedKey = key; select(); });
      shelf.append(tile);

      if (heading) {
        const header = element("div", "shop-item-heading");
        heading.before(header);
        header.append(artFor(card, key), heading);
      }
      addPurchaseQuantity(card, key);
      const body = element("div", "shop-item-body");
      const purchase = element("div", "shop-item-purchase");
      for (const child of Array.from(card.children)) {
        const isControl = child.matches(".shop-quantity, .shop-buy-choices, [data-buy-item], [data-sell-row], label");
        (isControl ? purchase : body).append(child);
      }
      card.append(body);
      if (purchase.childElementCount) card.append(purchase);
      detail.append(card);
      return { card, tile, key };
    });

    const pageCount = Math.max(1, Math.ceil(entries.length / pageSize));
    const pager = element("nav", "shop-pages");
    pager.setAttribute("aria-label", "商品棚のページ");
    const previous = element("button", "shop-step", "‹");
    const next = element("button", "shop-step", "›");
    const pageLabel = element("span", "shop-page-label");
    pageLabel.setAttribute("aria-live", "polite");
    previous.type = next.type = "button";
    previous.setAttribute("aria-label", "前の商品ページ");
    next.setAttribute("aria-label", "次の商品ページ");
    previous.onclick = () => { page--; select(); };
    next.onclick = () => { page++; select(); };
    pager.append(previous, pageLabel, next);
    if (pageCount > 1) catalogue.append(pager);

    function select() {
      page = Math.min(pageCount - 1, Math.max(0, page));
      const start = page * pageSize;
      const shown = entries.slice(start, start + pageSize);
      if (!shown.some(entry => entry.key === selectedKey)) selectedKey = shown[0]?.key || "";
      for (const entry of entries) {
        entry.tile.hidden = !shown.includes(entry);
        const chosen = entry.key === selectedKey;
        entry.card.hidden = !chosen;
        entry.tile.setAttribute("aria-pressed", String(chosen));
      }
      pageLabel.textContent = (page + 1) + " / " + pageCount;
      previous.disabled = page === 0;
      next.disabled = page === pageCount - 1;
    }

    if (!entries.length) {
      shelf.append(empty || element("p", "empty-note", box.textContent || "商品がありません。"));
      detail.hidden = true;
    }
    box.replaceChildren(catalogue, counter);
    select();

    const gold = document.getElementById("shop-shelf-gold");
    if (gold) gold.textContent = state.gold.toLocaleString("ja-JP") + " G";
    const tabs = document.getElementById("shop-category-tabs");
    tabs?.querySelectorAll("button").forEach(button => {
      button.setAttribute("aria-pressed", String(button.classList.contains("active")));
      const mark = element("span", "shop-category-mark", categoryMarks[button.dataset.category] || "⇄");
      mark.setAttribute("aria-hidden", "true");
      button.prepend(mark);
    });
  };
})();
