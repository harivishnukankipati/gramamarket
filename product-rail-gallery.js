(function () {
  "use strict";

  const SWATCH_PALETTE = [
    "#EFEBE2",
    "#183D2D",
    "#C5A46D",
    "#758151",
    "#A3D3EB",
    "#B05139",
    "#DE9C31",
    "#CCB2E0",
    "#185B37",
    "#E4DFD3"
  ];

  function esc(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  const activeTimers = new WeakMap();

  function stopAutoplay(container) {
    const timerId = activeTimers.get(container);
    if (timerId) {
      window.clearInterval(timerId);
      activeTimers.delete(container);
    }
  }

  /**
   * Mounts an interactive Product Rail Gallery inside `container`.
   * Supports pointer brushing, keyboard navigation, optional category switcher pills,
   * and live spotlight updates without breaking DOM transitions.
   */
  function mount(container, config) {
    if (!container) return;
    stopAutoplay(container);

    const {
      items = [],
      eyebrow = "INTERACTIVE PRODUCT RAIL",
      heading = "Browse the rail.",
      caption = "Brush along the rail, slide a piece, or click to inspect & buy.",
      categoryPills = [],
      activeCategory = "all",
      onCategoryChange,
      onViewProduct,
      onAddToCart,
      actionLabel = "View & Buy",
      addToCartLabel = "Add to Cart",
      autoplay = true
    } = config || {};

    if (!items.length) {
      container.innerHTML = "";
      return;
    }

    let activeIndex = 0;
    let paused = false;

    const pillsHtml = categoryPills.length
      ? `<div class="prg-cat-pills" role="tablist" aria-label="Filter rail by category">
          ${categoryPills.map(p => `<button type="button" class="prg-cat-pill ${p.value === activeCategory ? "active" : ""}" data-prg-cat="${esc(p.value)}" role="tab" aria-selected="${p.value === activeCategory}">${esc(p.label)}</button>`).join("")}
        </div>`
      : "";

    const hangersHtml = items.map((item, idx) => {
      const swatch = item.color || SWATCH_PALETTE[idx % SWATCH_PALETTE.length];
      return `<button type="button" class="prg-hanger ${idx === 0 ? "is-active" : "is-right"}" data-prg-idx="${idx}" aria-label="${esc(item.name)} — ${esc(item.tag)}" aria-pressed="${idx === 0}">
        <span class="prg-hook" aria-hidden="true"></span>
        <span class="prg-card-thumb">
          <img src="${esc(item.image)}" alt="${esc(item.name)}" loading="lazy" onerror="this.src='assets/farming.jpg'">
          <span class="prg-thumb-tag">${esc(item.tag)}</span>
        </span>
        <span class="prg-swatch" style="background:${esc(swatch)}" aria-hidden="true"></span>
      </button>`;
    }).join("");

    container.innerHTML = `
      <div class="prg-panel">
        <div class="prg-head">
          <div>
            <div class="eyebrow"><span class="eyebrow-line"></span> ${esc(eyebrow)} · ${items.length} ${items.length === 1 ? "ITEM" : "ITEMS"} ON THE RAIL</div>
            <h3 class="prg-title">${esc(heading)}</h3>
            <p class="prg-caption">${esc(caption)}</p>
          </div>
          <div class="prg-nav-controls">
            <button type="button" class="prg-step-btn" data-prg-step="-1" aria-label="Previous item on rail">‹</button>
            <span class="prg-counter" data-prg-counter>1 / ${items.length}</span>
            <button type="button" class="prg-step-btn" data-prg-step="1" aria-label="Next item on rail">›</button>
          </div>
        </div>
        ${pillsHtml}
        <div class="prg-layout">
          <div class="prg-rail-stage" data-prg-stage tabindex="0" aria-label="Product rail gallery, use left and right arrows to browse">
            <div class="prg-bar" aria-hidden="true">
              <span class="prg-bracket left"></span>
              <span class="prg-bracket right"></span>
            </div>
            <div class="prg-hangers">${hangersHtml}</div>
          </div>

          <aside class="prg-spotlight" data-prg-spotlight aria-live="polite"></aside>
        </div>
      </div>
    `;

    const hangerEls = [...container.querySelectorAll("[data-prg-idx]")];
    const spotlightEl = container.querySelector("[data-prg-spotlight]");
    const counterEl = container.querySelector("[data-prg-counter]");
    const stageEl = container.querySelector("[data-prg-stage]");

    const renderSpotlight = () => {
      const item = items[activeIndex] || items[0];
      if (!item || !spotlightEl) return;
      if (counterEl) counterEl.textContent = `${activeIndex + 1} / ${items.length}`;

      hangerEls.forEach((el, idx) => {
        el.classList.toggle("is-active", idx === activeIndex);
        el.classList.toggle("is-left", idx < activeIndex);
        el.classList.toggle("is-right", idx > activeIndex);
        el.setAttribute("aria-pressed", String(idx === activeIndex));
      });

      const detailsHtml = (item.details || []).slice(0, 3)
        .map(d => `<span class="prg-detail-chip">${esc(d)}</span>`)
        .join("");

      spotlightEl.innerHTML = `
        <div class="prg-spot-media" data-prg-open-active>
          <img src="${esc(item.image)}" alt="${esc(item.name)}" onerror="this.src='assets/farming.jpg'">
          ${item.discountPercent > 0 ? `<span class="prg-spot-deal">${item.discountPercent}% OFF</span>` : ""}
        </div>
        <div class="prg-spot-body">
          <div class="prg-spot-meta">
            <span class="prg-spot-kind">${esc(item.category || item.kind || "Local Pick")}</span>
            <span class="prg-spot-price">
              <strong>${esc(item.tag)}</strong>
              ${item.originalTag ? `<del>${esc(item.originalTag)}</del>` : ""}
            </span>
          </div>
          <h4 class="prg-spot-name">${esc(item.name)}</h4>
          <p class="prg-spot-desc">${esc(item.description || "")}</p>
          <div class="prg-spot-details">${detailsHtml}</div>
          <div class="prg-spot-actions">
            <button type="button" class="button button-primary button-small" data-prg-buy="${esc(item.id)}">${esc(actionLabel)} →</button>
            <button type="button" class="small-action" data-prg-cart="${esc(item.id)}">🛒 ${esc(addToCartLabel)}</button>
          </div>
        </div>
      `;
    };

    const setIndex = next => {
      const clamped = ((next % items.length) + items.length) % items.length;
      if (clamped === activeIndex && spotlightEl && spotlightEl.innerHTML !== "") return;
      activeIndex = clamped;
      renderSpotlight();
    };

    renderSpotlight();

    hangerEls.forEach((el, idx) => {
      el.addEventListener("pointerenter", () => setIndex(idx));
      el.addEventListener("focus", () => setIndex(idx));
      el.addEventListener("click", () => {
        if (activeIndex === idx && onViewProduct) {
          onViewProduct(items[idx]);
        } else {
          setIndex(idx);
        }
      });
    });

    if (stageEl) {
      stageEl.addEventListener("keydown", event => {
        if (event.key === "ArrowRight") {
          event.preventDefault();
          setIndex(activeIndex + 1);
          hangerEls[activeIndex]?.focus();
        } else if (event.key === "ArrowLeft") {
          event.preventDefault();
          setIndex(activeIndex - 1);
          hangerEls[activeIndex]?.focus();
        }
      });
    }

    const panel = container.querySelector(".prg-panel");
    if (panel) {
      panel.addEventListener("pointerenter", () => { paused = true; });
      panel.addEventListener("pointerleave", () => { paused = false; });
      panel.addEventListener("focusin", () => { paused = true; });
      panel.addEventListener("focusout", () => { paused = false; });

      panel.addEventListener("click", event => {
        const stepBtn = event.target.closest("[data-prg-step]");
        if (stepBtn) {
          setIndex(activeIndex + Number(stepBtn.dataset.prgStep || 1));
          return;
        }
        const catBtn = event.target.closest("[data-prg-cat]");
        if (catBtn && onCategoryChange) {
          onCategoryChange(catBtn.dataset.prgCat);
          return;
        }
        const buyBtn = event.target.closest("[data-prg-buy]");
        if (buyBtn && onViewProduct) {
          const found = items.find(i => i.id === buyBtn.dataset.prgBuy) || items[activeIndex];
          if (found) onViewProduct(found);
          return;
        }
        const openMedia = event.target.closest("[data-prg-open-active]");
        if (openMedia && onViewProduct) {
          onViewProduct(items[activeIndex]);
          return;
        }
        const cartBtn = event.target.closest("[data-prg-cart]");
        if (cartBtn && onAddToCart) {
          const found = items.find(i => i.id === cartBtn.dataset.prgCart) || items[activeIndex];
          if (found) onAddToCart(found);
        }
      });
    }

    const reduced = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (autoplay && !reduced && items.length > 1) {
      const timerId = window.setInterval(() => {
        if (!container.isConnected) {
          stopAutoplay(container);
          return;
        }
        if (!paused && document.visibilityState !== "hidden") {
          setIndex(activeIndex + 1);
        }
      }, 3800);
      activeTimers.set(container, timerId);
    }
  }

  window.GramaProductRail = { mount, stopAutoplay };
})();
