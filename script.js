(() => {
  "use strict";

  const TOKEN_KEY = "gramaMarketAuthToken";
  const LANG_KEY = "gramaMarketLanguage";

  const categories = [
    { name: "Vegetables & Fruits", label: "Vegetables & Fruits", icon: "✿" },
    { name: "Clothing", label: "Clothing Stores", icon: "◇" },
    { name: "Grocery", label: "Grocery Stores", icon: "▤" },
    { name: "Dairy Businesses", label: "Dairy Businesses", icon: "◍" },
    { name: "Bakeries", label: "Bakery Shops", icon: "♨" },
    { name: "Medical Stores", label: "Medical Shops", icon: "✚" },
    { name: "Furniture Shops", label: "Furniture Shops", icon: "⌂" },
    { name: "Electronics", label: "Electronics", icon: "⌁" },
    { name: "Agriculture", label: "Agriculture Businesses", icon: "♧" },
    { name: "Handicrafts", label: "Handicrafts", icon: "✳" },
    { name: "Home & Kitchen", label: "Home & Kitchen", icon: "☕" },
    { name: "Beauty & Personal Care", label: "Beauty & Personal Care", icon: "❀" },
    { name: "Stationery & Books", label: "Stationery & Books", icon: "✎" },
    { name: "Mobile Accessories", label: "Mobile Accessories", icon: "▣" },
    { name: "Sports & Fitness", label: "Sports & Fitness", icon: "⚑" },
    { name: "Footwear", label: "Footwear", icon: "👟" },
    { name: "Bags & Luggage", label: "Bags & Luggage", icon: "🧳" },
    { name: "Pet Care", label: "Pet Care", icon: "🐾" },
    { name: "Hardware Shops", label: "Tools & Hardware", icon: "⚒" },
    { name: "Fashion Accessories", label: "Fashion Accessories", icon: "⌚" },
    { name: "Organic Products", label: "Organic Products", icon: "🌱" },
    { name: "Snacks & Beverages", label: "Snacks & Beverages", icon: "🍿" },
    { name: "Home Decor", label: "Home Decor", icon: "🕯" },
    { name: "Electrical Products", label: "Electrical Products", icon: "⚡" },
    { name: "Local Village Special Products", label: "Local Village Special Products", icon: "🍯" },
    { name: "Repair Services", label: "Repair Services", icon: "⚙" },
    { name: "Tailoring", label: "Tailoring Shops", icon: "◌" },
    { name: "Local Food", label: "Local Food", icon: "◉" },
    { name: "Other Local Businesses", label: "Other Local Businesses", icon: "✦" }
  ];

  const HOME_DELIVERY_STEPS = [
    "Order Placed",
    "Seller Confirmed",
    "Delivery Partner Assigned",
    "Delivery Accepted",
    "Picked Up",
    "Shipped / On the Way",
    "Out for Delivery",
    "Delivered",
    "COD Collected"
  ];
  const SELF_PICKUP_STEPS = [
    "Order Placed",
    "Seller Confirmed",
    "Seller Preparing Order",
    "Ready for Pickup",
    "Delivered",
    "COD Collected"
  ];

  function genIdempotencyKey() {
    return `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  const ONLINE_PAY_PROVIDERS = [
    { id: "Google Pay", icon: "🔵", label: "Google Pay", hint: "GPay UPI" },
    { id: "PhonePe", icon: "🟣", label: "PhonePe", hint: "UPI Instant" },
    { id: "Paytm", icon: "💠", label: "Paytm", hint: "UPI / Wallet" },
    { id: "PayPal", icon: "🅿️", label: "PayPal", hint: "Card / PayPal" },
    { id: "BHIM UPI", icon: "🇮🇳", label: "BHIM UPI", hint: "Any UPI App" },
    { id: "FamPay", icon: "🟠", label: "FamPay", hint: "FamPay UPI" },
    { id: "Card / NetBanking", icon: "💳", label: "Cards / Bank", hint: "Debit / Credit" }
  ];

  function renderOnlinePayPanelHtml(wrapperId, inputId) {
    return `<div class="online-pay-panel hidden" id="${wrapperId}">
      <label class="online-pay-heading">Choose Online Payment App / Wallet *</label>
      <div class="online-providers-grid">
        ${ONLINE_PAY_PROVIDERS.map((p, idx) => `
          <label class="online-provider-card ${idx === 0 ? "selected" : ""}">
            <input type="radio" name="onlineProvider" value="${escapeHtml(p.id)}" ${idx === 0 ? "checked" : ""}>
            <span class="provider-icon" aria-hidden="true">${p.icon}</span>
            <span><strong>${escapeHtml(p.label)}</strong><small>${escapeHtml(p.hint)}</small></span>
          </label>
        `).join("")}
      </div>
      <div class="form-field" style="margin-top:10px;margin-bottom:0">
        <label for="${inputId}">${t("upiIdLabel")}</label>
        <input id="${inputId}" name="upiId" placeholder="e.g., name@okaxis, name@ybl, or PayPal email">
      </div>
    </div>`;
  }

  function renderPaymentMethodSelectorHtml(wrapperId, inputId) {
    return `<div class="form-field">
      <label>${t("paymentMethodLabel")} *</label>
      <div class="delivery-option-cards">
        <label class="delivery-option-card selected">
          <input type="radio" name="paymentMethod" value="cod" checked>
          <div><strong>💵 ${t("codOption")}</strong><span>Pay cash in person when the order is delivered.</span></div>
        </label>
        <label class="delivery-option-card">
          <input type="radio" name="paymentMethod" value="online">
          <div><strong>💳 ${t("onlinePayOption")}</strong><span>Google Pay, PhonePe, Paytm, PayPal, BHIM UPI &amp; Cards.</span></div>
        </label>
      </div>
      ${renderOnlinePayPanelHtml(wrapperId, inputId)}
    </div>`;
  }

  function formatOnlinePaymentRef(data) {
    const provider = String(data.get("onlineProvider") || "PhonePe").trim();
    const upi = String(data.get("upiId") || "").trim();
    return upi ? `${provider} · ${upi}` : provider;
  }

  function isCompletedOrder(status) {
    return status === "Delivered" || status === "COD Collected";
  }

  function isClosedOrder(status) {
    return ["Delivered", "COD Collected", "Cancelled", "Rejected", "Delivery Failed"].includes(status);
  }

  const $ = (selector, root = document) => root.querySelector(selector);
  const t = key => (window.GRAMA_I18N ? window.GRAMA_I18N.t(language, key) : key);
  const tStatus = status => (window.GRAMA_I18N ? window.GRAMA_I18N.statusLabel(language, status) : status);

  const SAMPLE_ACCOUNTS = {
    customer: {
      role: "customer",
      title: "Buyer / Customer",
      username: "buyer",
      email: "buyer@gramamarket.local",
      phone: "9000000001",
      password: "12345678"
    },
    seller: {
      role: "seller",
      title: "Seller",
      username: "seller",
      email: "seller@gramamarket.local",
      phone: "9000000002",
      password: "12345678"
    },
    delivery_partner: {
      role: "delivery_partner",
      title: "Delivery Partner",
      username: "partner",
      email: "partner@gramamarket.local",
      phone: "9000000003",
      password: "12345678"
    },
    admin: {
      role: "admin",
      title: "Admin",
      username: "admin",
      email: "admin@gramamarket.local",
      phone: "9000000004",
      password: "12345678"
    }
  };

  const DEMO_ACCOUNTS = {
    customer: {
      role: "customer",
      title: "Demo Customer",
      username: "buyer.demo",
      email: "customer.demo@gramamarket.local",
      phone: "0000000003",
      password: "CustomerDemo123"
    },
    seller: {
      role: "seller",
      title: "Demo Seller",
      username: "seller.demo",
      email: "seller.demo@gramamarket.local",
      phone: "0000000002",
      password: "SellerDemo123"
    },
    delivery_partner: {
      role: "delivery_partner",
      title: "Demo Delivery Partner",
      username: "partner.demo",
      email: "partner.demo@gramamarket.local",
      phone: "0000000004",
      password: "PartnerDemo123"
    },
    admin: {
      role: "admin",
      title: "Demo Admin",
      username: "admin.demo",
      email: "admin.demo@gramamarket.local",
      phone: "0000000001",
      password: "AdminDemo123"
    }
  };

  let staticDemoMode = false;
  let apiBase = window.location.protocol === "file:" ? "http://localhost:3000" : "";
  let authToken = localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || "";
  let language = localStorage.getItem(LANG_KEY) === "te" ? "te" : "en";
  let businesses = [];
  let products = [];
  let users = [];
  let orders = [];
  let notifications = [];
  let favorites = [];
  let savedProducts = [];
  let cartItems = [];
  let addresses = [];
  let supportTickets = [];
  let reviews = [];
  let reports = [];
  let deliveryPartners = [];
  let marketplaceStats = { businessesCount: 0, productsCount: 0, ordersCount: 0, deliveredCount: 0, openRequestsCount: 0, villagesCount: 0 };
  let productRequests = [];
  let deliveryConfig = { defaultDeliveryCharge: 25, allowFreeDelivery: true, globalFreeDeliveryAbove: 0 };
  let currentUser = null;
  let activeCategory = "all";
  let activeBusinessCategory = "all";
  let activeVillage = "all";
  let villageAutoSet = false;
  let adminOrderFilter = "all";
  let buyerTab = "home";
  let buyerSearchQuery = "";
  let buyerCategoryFilter = "all";
  let buyerVillageFilter = "all";
  let buyerSortFilter = "featured";
  let trackedOrderId = "";
  let activeOtpState = { otpId: "", phone: "", verified: false, purpose: "", preview: "" };
  let gpsWatchId = null;
  let gpsActiveOrderId = "";
  let gpsErrorMsg = "";
  let gpsLastSentAt = 0;
  let gpsLastCoords = null;
  let gpsPermissionExplained = false;
  let activeChatOrderId = "";
  let buyerMapInstance = null;
  let buyerPartnerMarker = null;
  let buyerRouteLayer = null;
  let adminMapInstance = null;
  let eventSource = null;
  let pollTimer = null;

  function setToken(token) {
    const nextToken = token || "";
    if (nextToken !== authToken) {
      disconnectRealtime();
    }
    authToken = nextToken;
    if (authToken) {
      localStorage.setItem(TOKEN_KEY, authToken);
      sessionStorage.setItem(TOKEN_KEY, authToken);
    } else {
      localStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
    }
  }

  async function apiFetch(url, options = {}) {
    if (staticDemoMode && window.GRAMA_DEMO_API) {
      return window.GRAMA_DEMO_API.handle(url, options, authToken);
    }

    const headers = { ...(options.headers || {}) };
    if (options.body && !(options.body instanceof FormData)) {
      headers["Content-Type"] = "application/json";
    }
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }
    const doFetch = async (base, timeoutMs = 0) => {
      const fetchOpts = { ...options, headers };
      if (timeoutMs > 0 && typeof AbortSignal !== "undefined" && AbortSignal.timeout) {
        fetchOpts.signal = AbortSignal.timeout(timeoutMs);
      }
      const response = await fetch(`${base}${url}`, fetchOpts);
      const contentType = response.headers.get("content-type") || "";
      let data = {};
      if (contentType.includes("application/json")) {
        try { data = await response.json(); } catch { data = {}; }
      }
      return { response, data, isJson: contentType.includes("application/json") };
    };

    const isLocalHost = ["localhost", "127.0.0.1", ""].includes(window.location.hostname);
    const tryBackendHosts = async () => {
      if (!isLocalHost && window.location.protocol !== "file:") return null;
      const candidates = ["http://localhost:3000", "http://127.0.0.1:3000"];
      for (const candidate of candidates) {
        try {
          const res = await doFetch(candidate, 1200);
          if (res.isJson) {
            apiBase = candidate;
            return res;
          }
        } catch {}
      }
      return null;
    };

    const activateStaticDemoFallback = async () => {
      if (!window.GRAMA_DEMO_API) return null;
      staticDemoMode = true;
      return window.GRAMA_DEMO_API.handle(url, options, authToken);
    };

    let result;
    try {
      if (apiBase === "" && window.location.port !== "3000" && isLocalHost) {
        const direct = await tryBackendHosts();
        if (direct) result = direct;
      }
      if (!result) result = await doFetch(apiBase);
    } catch {
      const recovered = await tryBackendHosts();
      if (recovered) result = recovered;
      else {
        const demoRes = await activateStaticDemoFallback();
        if (demoRes !== null) return demoRes;
        throw new Error("Backend server is not running. Start 'node server.js' and open http://localhost:3000.");
      }
    }

    if ((result.response.status === 404 || result.response.status === 405 || !result.isJson) && !result.isJson) {
      const fallback = await tryBackendHosts();
      if (fallback) result = fallback;
      else {
        const demoRes = await activateStaticDemoFallback();
        if (demoRes !== null) return demoRes;
        throw new Error("This page is on a static server (405). Start 'node server.js' and open http://localhost:3000.");
      }
    }

    if (!result.response.ok) {
      if (result.response.status === 405) {
        const demoRes = await activateStaticDemoFallback();
        if (demoRes !== null) return demoRes;
        throw new Error("Static server cannot process requests (405). Start 'node server.js' and open http://localhost:3000.");
      }
      throw new Error(result.data.error || `Request failed (${result.response.status})`);
    }
    return result.data;
  }

  async function refreshState(silent = false) {
    try {
      const data = await apiFetch("/api/bootstrap");
      businesses = Array.isArray(data.businesses) ? data.businesses : [];
      products = Array.isArray(data.products) ? data.products : [];
      reviews = Array.isArray(data.reviews) ? data.reviews : [];
      marketplaceStats = data.stats || marketplaceStats;
      productRequests = Array.isArray(data.productRequests) ? data.productRequests : [];
      deliveryConfig = data.deliveryConfig || deliveryConfig;
      currentUser = data.user || null;
      if (currentUser && currentUser.village && !villageAutoSet && activeVillage === "all") {
        const hasVillageItems = products.some(p => (p.village || "").toLowerCase() === currentUser.village.toLowerCase());
        if (hasVillageItems) activeVillage = currentUser.village;
        villageAutoSet = true;
      }
      if (!currentUser && authToken) {
        setToken("");
        disconnectRealtime();
      }
      favorites = Array.isArray(data.favorites) ? data.favorites : [];
      savedProducts = Array.isArray(data.savedProducts) ? data.savedProducts : [];
      cartItems = Array.isArray(data.cartItems) ? data.cartItems : [];
      addresses = Array.isArray(data.addresses) ? data.addresses : [];
      supportTickets = Array.isArray(data.supportTickets) ? data.supportTickets : [];
      orders = Array.isArray(data.orders) ? data.orders : [];
      if (gpsActiveOrderId) {
        const activeTracked = orders.find(o => o.id === gpsActiveOrderId);
        if (!activeTracked || ["Delivered", "Cancelled", "Delivery Failed", "Rejected"].includes(activeTracked.status)) {
          stopGpsSharing();
        }
      }
      notifications = Array.isArray(data.notifications) ? data.notifications : [];
      users = Array.isArray(data.users) ? data.users : [];
      reports = Array.isArray(data.reports) ? data.reports : [];
      deliveryPartners = Array.isArray(data.deliveryPartners) ? data.deliveryPartners : [];
      renderAll();
      if (currentUser) {
        connectRealtime();
      }
    } catch (error) {
      if (!silent) toast(error.message || "Could not connect to server.", true);
    }
  }

  function connectRealtime() {
    if (!authToken || staticDemoMode) return;
    if (!eventSource && typeof EventSource === "function") {
      eventSource = new EventSource(`${apiBase}/api/events?token=${encodeURIComponent(authToken)}`);
      eventSource.addEventListener("update", async event => {
        try {
          const payload = JSON.parse(event.data || "{}");
          if (payload.type === "location_updated" && payload.orderId && payload.location) {
            const loc = payload.location;
            orders = orders.map(o => o.id === payload.orderId ? {
              ...o,
              partnerLat: loc.lat,
              partnerLng: loc.lng,
              partnerAccuracy: loc.accuracy,
              partnerHeading: loc.heading,
              partnerSpeed: loc.speed,
              remainingDistanceKm: loc.remainingDistanceKm,
              etaMinutes: loc.etaMinutes,
              partnerLocationUpdatedAt: loc.updatedAt,
              trackingActive: true
            } : o);
            updateLiveMapMarker(payload.orderId, loc);
            if (currentUser && currentUser.role === "admin" && $("#dashboard") && !$("#dashboard").classList.contains("hidden")) {
              initAdminLiveMap();
            }
            return;
          }
          if (payload.type === "chat_updated" && activeChatOrderId && payload.orderId === activeChatOrderId) {
            await loadChatMessages(activeChatOrderId);
            return;
          }
          await refreshState(true);
          if (payload.type === "orders_updated" && notifications.length) {
            const latestUnread = notifications.find(n => !n.isRead);
            if (latestUnread) {
              toast(language === "te" ? latestUnread.messageTe : latestUnread.message);
            }
          }
        } catch {
          await refreshState(true);
        }
      });
      eventSource.onerror = () => {
        if (eventSource) {
          eventSource.close();
          eventSource = null;
        }
      };
    }
    if (!pollTimer) {
      pollTimer = window.setInterval(() => {
        if (currentUser && document.visibilityState === "visible") {
          refreshState(true);
        }
      }, 10000);
    }
  }

  function disconnectRealtime() {
    if (eventSource) {
      eventSource.close();
      eventSource = null;
    }
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function toast(message, error = false) {
    const region = $("#toastRegion");
    if (!region) return;
    const node = document.createElement("div");
    node.className = `toast${error ? " error" : ""}`;
    node.textContent = message;
    region.append(node);
    window.setTimeout(() => node.remove(), 4000);
  }

  function escapeHtml(value = "") {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
  }

  function currency(value) {
    return `₹${Number(value || 0).toLocaleString("en-IN")}`;
  }

  function formatDateTime(iso) {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleString(language === "te" ? "te-IN" : "en-IN", {
        day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"
      });
    } catch {
      return iso;
    }
  }

  function businessFor(id) {
    return businesses.find(business => business.id === id);
  }

  function categoryLabel(name) {
    const category = categories.find(item => item.name === name);
    return category ? category.label : name || "Local business";
  }

  function approvedBusinesses() {
    return businesses.filter(business => business.approved !== false);
  }

  function computeDeliveryFee(business, deliveryOption, productSubtotal) {
    if (deliveryOption === "self_pickup") return 0;
    if (!business) return Number(deliveryConfig.defaultDeliveryCharge || 0);
    if (business.freeDelivery) return 0;
    if (Number(business.freeDeliveryAbove || 0) > 0 && productSubtotal >= Number(business.freeDeliveryAbove)) return 0;
    if (Number(deliveryConfig.globalFreeDeliveryAbove || 0) > 0 && productSubtotal >= Number(deliveryConfig.globalFreeDeliveryAbove)) return 0;
    return Math.max(0, Number(business.deliveryCharge ?? deliveryConfig.defaultDeliveryCharge ?? 0));
  }

  function deliveryBadgeText(business) {
    if (!business) return "";
    if (business.freeDelivery) return t("freeDelivery");
    const fee = Number(business.deliveryCharge ?? deliveryConfig.defaultDeliveryCharge ?? 0);
    if (fee <= 0) return t("freeDelivery");
    return `${t("deliveryCharge")}: ${currency(fee)}`;
  }

  function renderCounts() {
    const bizCount = Number(marketplaceStats.businessesCount || approvedBusinesses().length);
    const prodCount = Number(marketplaceStats.productsCount || products.filter(p => p.availability !== false).length);
    const villCount = Number(marketplaceStats.villagesCount || new Set(approvedBusinesses().map(b => (b.village || "").trim().toLowerCase()).filter(Boolean)).size);
    const delivCount = Number(marketplaceStats.deliveredCount || 0);
    $("#businessCount").textContent = String(bizCount).padStart(2, "0");
    $("#productCount").textContent = String(prodCount).padStart(2, "0");
    if ($("#villageCount")) $("#villageCount").textContent = String(villCount).padStart(2, "0");
    if ($("#deliveredCount")) $("#deliveredCount").textContent = String(delivCount).padStart(2, "0");
  }

  const CATEGORY_SHOWCASE_ITEMS = [
    { name: "Vegetables & Fruits", title: "Vegetables & Fruits", te: "కూరగాయలు & పండ్లు", subtitle: "Tomatoes, potatoes, onions, leafy greens, mangoes, bananas & seasonal fruits", img: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1200&q=80" },
    { name: "Clothing", title: "Clothing Stores", te: "బట్టల దుకాణాలు", subtitle: "Men's shirts, jeans, kurtas, women's sarees, dresses, churidars & kidswear", img: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1200&q=80" },
    { name: "Grocery", title: "Grocery Stores", te: "కిరాణా దుకాణాలు", subtitle: "Rice, wheat, dal, cooking oil, sugar, spices, dry fruits & home essentials", img: "https://images.unsplash.com/photo-1604719312566-8912e9227c6a?auto=format&fit=crop&w=1200&q=80" },
    { name: "Dairy Businesses", title: "Dairy Businesses", te: "డెయిరీ & పాల ఉత్పత్తులు", subtitle: "Fresh cow/buffalo milk, curd, butter, ghee, paneer, cheese & buttermilk", img: "https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=1200&q=80" },
    { name: "Bakeries", title: "Bakery Shops", te: "బేకరీ షాపులు", subtitle: "Cakes, biscuits, fresh bread, cookies, pastries, puffs, donuts & sweets", img: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=1200&q=80" },
    { name: "Medical Stores", title: "Medical Shops", te: "మెడికల్ షాపులు", subtitle: "Medicines, first-aid kits, bandages, masks, thermometers & health essentials", img: "https://images.unsplash.com/photo-1587854692152-cbe660dbde88?auto=format&fit=crop&w=1200&q=80" },
    { name: "Furniture Shops", title: "Furniture Shops", te: "ఫర్నిచర్ దుకాణాలు", subtitle: "Sofas, wooden beds, dining tables, chairs, wardrobes, cupboards & shelves", img: "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=1200&q=80" },
    { name: "Electronics", title: "Electronics", te: "ఎలక్ట్రానిక్స్", subtitle: "Smartphones, laptops, LED TVs, headphones, speakers, chargers & appliances", img: "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=1200&q=80" },
    { name: "Agriculture", title: "Agriculture Businesses", te: "వ్యవసాయ వ్యాపారాలు", subtitle: "Seeds, fertilizers, farming tools, pesticides, irrigation & machinery", img: "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=1200&q=80" },
    { name: "Handicrafts", title: "Handicrafts", te: "గ్రామ హస్తకళలు", subtitle: "Handmade baskets, clay pottery, wooden crafts, folk art & bamboo decor", img: "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=1200&q=80" },
    { name: "Home & Kitchen", title: "Home & Kitchen", te: "ఇల్లు & వంటగది", subtitle: "Cookware, plates, cups, pressure cookers, steel utensils & appliances", img: "assets/catalog/banner-home-kitchen.jpg" },
    { name: "Beauty & Personal Care", title: "Beauty & Personal Care", te: "అందం & వ్యక్తిగత సంరక్షణ", subtitle: "Shampoo, skincare, herbal soaps, cosmetics, perfumes & haircare", img: "assets/catalog/banner-beauty-personal-care.jpg" },
    { name: "Stationery & Books", title: "Stationery & Books", te: "స్టేషనరీ & పుస్తకాలు", subtitle: "Notebooks, pens, pencils, school bags, textbooks & office supplies", img: "assets/catalog/banner-stationery-books.jpg" },
    { name: "Mobile Accessories", title: "Mobile Accessories", te: "మొబైల్ యాక్సెసరీలు", subtitle: "Phone cases, tempered glass guards, cables, power banks & earphones", img: "assets/catalog/banner-mobile-accessories.jpg" },
    { name: "Sports & Fitness", title: "Sports & Fitness", te: "క్రీడలు & ఫిట్‌నెస్", subtitle: "Cricket bats, footballs, sports shoes, gym dumbbells & yoga mats", img: "assets/catalog/banner-sports-fitness.jpg" },
    { name: "Footwear", title: "Footwear", te: "చెప్పులు & బూట్లు", subtitle: "Men's shoes, women's sandals, slippers, chappals & kids footwear", img: "assets/catalog/banner-footwear.jpg" },
    { name: "Bags & Luggage", title: "Bags & Luggage", te: "బ్యాగులు & లగేజ్", subtitle: "School bags, laptop backpacks, handbags, travel bags & leather wallets", img: "assets/catalog/banner-bags-luggage.jpg" },
    { name: "Pet Care", title: "Pet Care", te: "పెంపుడు జంతువుల సంరక్షణ", subtitle: "Pet food, chew toys, collars, leashes, bowls & grooming products", img: "assets/catalog/banner-pet-care.jpg" },
    { name: "Hardware Shops", title: "Tools & Hardware", te: "టూల్స్ & హార్డ్‌వేర్", subtitle: "Hammers, screwdrivers, power drills, spanners, nails & plumbing gear", img: "https://images.unsplash.com/photo-1530124566582-a618bc2615dc?auto=format&fit=crop&w=1200&q=80" },
    { name: "Fashion Accessories", title: "Fashion Accessories", te: "ఫ్యాషన్ యాక్సెసరీలు", subtitle: "Wristwatches, sunglasses, belts, temple jewellery & fashion accessories", img: "assets/catalog/banner-fashion-accessories.jpg" },
    { name: "Organic Products", title: "Organic Products", te: "సేంద్రీయ ఉత్పత్తులు", subtitle: "Organic rice, pulses, wild honey, millets & cold-pressed oils", img: "assets/catalog/banner-organic-products.jpg" },
    { name: "Snacks & Beverages", title: "Snacks & Beverages", te: "స్నాక్స్ & పానీయాలు", subtitle: "Chips, chocolates, biscuits, fruit juices, sodas & village murukku", img: "assets/catalog/banner-snacks-beverages.jpg" },
    { name: "Home Decor", title: "Home Decor", te: "హోమ్ డెకర్", subtitle: "Wall paintings, brass lamps, ceramic pots, clocks & decorative accents", img: "assets/catalog/banner-home-decor.jpg" },
    { name: "Electrical Products", title: "Electrical Products", te: "ఎలక్ట్రికల్ ఉత్పత్తులు", subtitle: "LED bulbs, switches, copper wires, ceiling fans & extension boards", img: "assets/catalog/banner-electrical-products.jpg" },
    { name: "Local Village Special Products", title: "Local Village Special Products", te: "స్థానిక గ్రామ ప్రత్యేక ఉత్పత్తులు", subtitle: "Millets, homemade pickles, ariselu, forest produce & village crafts", img: "assets/catalog/banner-local-village-special-products.jpg" }
  ];

  const categoryPageState = {
    openCategory: "",
    subCategory: "all",
    search: "",
    priceRange: "all",
    popularity: "all",
    sort: "popular",
    limit: 9
  };

  let homeProductsLimit = 12;
  let loadMoreObserver = null;

  function setupLoadMoreAutoScroll() {
    if (loadMoreObserver) {
      loadMoreObserver.disconnect();
      loadMoreObserver = null;
    }
    if (typeof IntersectionObserver !== "function") return;
    const catBtn = $("#catLoadMoreBtn");
    const homeBtn = $("#homeLoadMoreBtn");
    const targets = [catBtn, homeBtn].filter(Boolean);
    if (!targets.length) return;
    loadMoreObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        if (entry.target.id === "catLoadMoreBtn" && categoryPageState.openCategory) {
          categoryPageState.limit += 9;
          renderCategoryPage();
          break;
        }
        if (entry.target.id === "homeLoadMoreBtn" && !categoryPageState.openCategory) {
          homeProductsLimit += 12;
          renderProducts();
          break;
        }
      }
    }, { rootMargin: "180px" });
    targets.forEach(tEl => loadMoreObserver.observe(tEl));
  }

  function getCategoryShowcaseItem(catName) {
    if (catName === "all") {
      return {
        name: "all",
        title: t("allProductsTitle"),
        te: t("allProductsTitle"),
        subtitle: t("allProductsSub"),
        img: "https://images.unsplash.com/photo-1488459716781-31db52582fe9?auto=format&fit=crop&w=1400&q=80"
      };
    }
    return CATEGORY_SHOWCASE_ITEMS.find(c => c.name === catName) || CATEGORY_SHOWCASE_ITEMS[0];
  }

  function getCategoryCombinedItems(catName) {
    const fallbackImg = catName === "all"
      ? "assets/farming.jpg"
      : getCategoryShowcaseItem(catName).img;
    return products
      .filter(p => (catName === "all" || p.category === catName) &&
        p.availability !== false && Number(p.stockQty ?? 25) > 0 &&
        (!businessFor(p.businessId) || businessFor(p.businessId).approved !== false))
      .map((p, idx) => {
        const b = businessFor(p.businessId);
        const rInfo = productRatingSummary(p.id);
        return {
          id: p.id,
          isLiveProduct: true,
          liveProduct: p,
          name: p.name,
          category: p.category,
          price: Number(p.price),
          originalPrice: Number(p.originalPrice || 0),
          discountPercent: Number(p.discountPercent || 0),
          unit: p.unit || "each",
          seller: b ? b.name : "Verified Village Seller",
          businessId: p.businessId,
          village: p.village || (b && b.village) || "Local Village",
          rating: rInfo.count ? rInfo.avg : (b ? Number(b.rating || 4.8) : 4.8),
          reviews: rInfo.count || 12 + (idx % 38),
          popularity: (p.isFeatured ? 120 : 80) + Number(p.discountPercent || 0) - (idx % 20),
          img: p.image || fallbackImg,
          desc: p.description || ""
        };
      });
  }

  let homeRailCategory = "all";

  function buildRailItemsForCategory(catName, sourceItems = null) {
    let pool = Array.isArray(sourceItems) ? sourceItems : getCategoryCombinedItems(catName);
    if (catName === "all" && !Array.isArray(sourceItems)) {
      const seenCats = new Set();
      const diverse = [];
      for (const item of pool) {
        if (!seenCats.has(item.category)) {
          seenCats.add(item.category);
          diverse.push(item);
        }
        if (diverse.length >= 10) break;
      }
      pool = diverse.length >= 4 ? diverse : pool;
    }
    return pool.slice(0, 10).map(item => ({
      id: item.id,
      name: item.name,
      category: categoryLabel(item.category),
      tag: currency(item.price),
      originalTag: item.originalPrice > item.price ? currency(item.originalPrice) : "",
      discountPercent: item.discountPercent || 0,
      image: item.img,
      description: item.desc || `${item.seller} · ${item.village}`,
      details: [item.unit, item.village, `★ ${Number(item.rating).toFixed(1)}`].filter(Boolean)
    }));
  }

  function mountCategoryRail(container, catName, options = {}) {
    if (!container || !window.GramaProductRail) return;
    const railItems = buildRailItemsForCategory(catName, options.sourceItems || null);
    const meta = getCategoryShowcaseItem(catName);
    const title = language === "te" ? meta.te : meta.title;
    window.GramaProductRail.mount(container, {
      items: railItems,
      eyebrow: options.eyebrow || (catName === "all" ? "ALL 25 CATEGORIES · INTERACTIVE RAIL" : `${title.toUpperCase()} RAIL`),
      heading: options.heading || (catName === "all"
        ? (language === "te" ? "అన్ని వర్గాల ఉత్పత్తులను రైల్‌పై బ్రౌజ్ చేయండి" : "Brush along the rail across all categories.")
        : (language === "te" ? `${title} — రైల్ గ్యాలరీ` : `${title} on the rail.`)),
      caption: options.caption || (language === "te"
        ? "ఏదైనా ఉత్పత్తిపై కర్సర్ కదపండి లేదా క్లిక్ చేసి వివరాలు చూడండి."
        : "Brush along the rail, slide a piece, or click to inspect details & buy."),
      categoryPills: options.categoryPills || [],
      activeCategory: options.activeCategory || catName,
      onCategoryChange: options.onCategoryChange,
      actionLabel: t("viewProductBtn"),
      addToCartLabel: t("addToCart"),
      onViewProduct: item => {
        const prod = products.find(p => p.id === item.id);
        if (prod) productModal(prod);
      },
      onAddToCart: item => addToCart(item.id, 1)
    });
  }

  function renderCategoryShowcase() {
    const grid = $("#categoryShowcase");
    if (!grid) return;
    grid.innerHTML = CATEGORY_SHOWCASE_ITEMS.map(item => {
      const cat = categories.find(c => c.name === item.name);
      const count = getCategoryCombinedItems(item.name).length;
      const bizCount = approvedBusinesses().filter(b => b.category === item.name).length;
      const title = language === "te" ? item.te : item.title;
      const isSelected = categoryPageState.openCategory === item.name;
      return `<button type="button" class="category-showcase-card ${isSelected ? "active" : ""}" data-showcase-category="${escapeHtml(item.name)}">
        <img src="${item.img}" alt="${escapeHtml(title)}" loading="lazy" onerror="this.src='assets/farming.jpg'">
        <div class="category-showcase-overlay">
          <span class="cat-badge-icon">${cat ? cat.icon : "✳"}</span>
          <strong>${escapeHtml(title)}</strong>
          <small>${count} ${language === "te" ? "ఉత్పత్తులు" : "products"} · ${Math.max(1, bizCount)} ${language === "te" ? "దుకాణాలు" : "shops"}</small>
        </div>
      </button>`;
    }).join("");

    const homeRail = $("#homeCategoryRail");
    if (homeRail) {
      const pills = [
        { value: "all", label: t("allCategories") },
        ...CATEGORY_SHOWCASE_ITEMS.map(c => ({ value: c.name, label: language === "te" ? c.te : c.title }))
      ];
      mountCategoryRail(homeRail, homeRailCategory, {
        categoryPills: pills,
        activeCategory: homeRailCategory,
        onCategoryChange: nextCat => {
          homeRailCategory = nextCat || "all";
          renderCategoryShowcase();
        }
      });
    }
  }

  const MAIN_HOME_SECTIONS = ["#home", ".trust-strip", "#explore", "#businesses", "#request-product", "#how-it-works"];

  function closeCategoryPage(scrollBack = false) {
    categoryPageState.openCategory = "";
    const pageEl = $("#categoryPage");
    if (pageEl) {
      const catRail = $("#catPageRail");
      if (catRail && window.GramaProductRail) window.GramaProductRail.stopAutoplay(catRail);
      pageEl.classList.add("hidden");
    }
    MAIN_HOME_SECTIONS.forEach(sel => {
      document.querySelector(sel)?.classList.remove("hidden");
    });
    renderCategoryShowcase();
    setupLoadMoreAutoScroll();
    if (scrollBack) {
      $("#categoryShowcaseWrap")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function openCategoryPage(catName) {
    if (!catName) {
      closeCategoryPage(false);
      return;
    }
    categoryPageState.openCategory = catName;
    categoryPageState.subCategory = "all";
    categoryPageState.search = "";
    categoryPageState.priceRange = "all";
    categoryPageState.popularity = "all";
    categoryPageState.sort = "popular";
    categoryPageState.limit = 9;
    hideDashboard();
    $("#sellerProfile")?.classList.add("hidden");
    MAIN_HOME_SECTIONS.forEach(sel => {
      document.querySelector(sel)?.classList.add("hidden");
    });
    const pageEl = $("#categoryPage");
    if (pageEl) {
      pageEl.classList.remove("hidden");
      renderCategoryPage();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    renderCategoryShowcase();
  }

  function renderCategoryPage() {
    const pageEl = $("#categoryPage");
    if (!pageEl || !categoryPageState.openCategory) return;
    const catName = categoryPageState.openCategory;
    const isAllMode = catName === "all";
    const meta = getCategoryShowcaseItem(catName);
    const title = language === "te" ? meta.te : meta.title;
    const allItems = getCategoryCombinedItems(catName);

    const term = categoryPageState.search.trim().toLowerCase();
    let filtered = allItems.filter(item => {
      if (isAllMode && categoryPageState.subCategory !== "all" && item.category !== categoryPageState.subCategory) return false;
      const textMatch = !term || `${item.name} ${item.category} ${item.seller} ${item.village} ${item.desc}`.toLowerCase().includes(term);
      let priceMatch = true;
      if (categoryPageState.priceRange === "under100") priceMatch = item.price < 100;
      else if (categoryPageState.priceRange === "100to500") priceMatch = item.price >= 100 && item.price <= 500;
      else if (categoryPageState.priceRange === "500to1500") priceMatch = item.price > 500 && item.price <= 1500;
      else if (categoryPageState.priceRange === "above1500") priceMatch = item.price > 1500;

      let popMatch = true;
      if (categoryPageState.popularity === "top_rated") popMatch = Number(item.rating) >= 4.8;
      else if (categoryPageState.popularity === "bestseller") popMatch = Number(item.popularity) >= 90;
      else if (categoryPageState.popularity === "budget") popMatch = Number(item.price) <= 300;
      return textMatch && priceMatch && popMatch;
    });

    if (categoryPageState.sort === "popular") {
      filtered.sort((a, b) => Number(b.popularity) - Number(a.popularity));
    } else if (categoryPageState.sort === "price-low") {
      filtered.sort((a, b) => Number(a.price) - Number(b.price));
    } else if (categoryPageState.sort === "price-high") {
      filtered.sort((a, b) => Number(b.price) - Number(a.price));
    } else if (categoryPageState.sort === "rating") {
      filtered.sort((a, b) => Number(b.rating) - Number(a.rating));
    }

    const shown = filtered.slice(0, categoryPageState.limit);
    const hasMore = shown.length < filtered.length;

    pageEl.innerHTML = `
      <div class="category-hero-banner">
        <img src="${meta.img}" alt="${escapeHtml(title)}" onerror="this.src='assets/farming.jpg'">
        <div class="category-hero-overlay">
          <div class="cat-banner-top">
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="button button-cream button-small" type="button" id="catBackBtn">← ${t("backToCategoriesBtn")}</button>
              <button class="button button-outline button-small" style="background:rgba(245,240,230,.15);color:#FFFDF8;border-color:rgba(197,164,109,.55)" type="button" data-cat-switch="all">${t("viewAllProductsBtn")}</button>
            </div>
            <div class="cat-quick-pills">
              ${CATEGORY_SHOWCASE_ITEMS.map(c => `<button type="button" class="cat-switch-pill ${c.name === catName ? "active" : ""}" data-cat-switch="${escapeHtml(c.name)}">${escapeHtml(language === "te" ? c.te : c.title)}</button>`).join("")}
            </div>
          </div>
          <div class="cat-banner-copy">
            <span class="eyebrow eyebrow-light"><span class="eyebrow-line"></span> ${allItems.length} ${t("categoryItemsAvailable")}</span>
            <h1>${escapeHtml(title)}</h1>
            <p>${escapeHtml(meta.subtitle)}</p>
          </div>
        </div>
      </div>

      <div class="prg-mount" id="catPageRail"></div>

      <div class="cat-toolbar-panel ${isAllMode ? "with-category" : ""}">
        <div class="inline-search cat-search-box">
          <span aria-hidden="true">⌕</span>
          <input id="catPageSearchInput" type="search" value="${escapeHtml(categoryPageState.search)}" placeholder="${t("searchInCategoryPlaceholder")}">
          <button class="voice-search-btn mini" id="catPageVoiceBtn" type="button" aria-label="Voice search">🎙</button>
        </div>
        ${isAllMode ? `<select id="catPageCategoryFilter" aria-label="Filter by category">
          <option value="all">${t("allCategories")}</option>
          ${CATEGORY_SHOWCASE_ITEMS.map(c => `<option value="${escapeHtml(c.name)}" ${categoryPageState.subCategory === c.name ? "selected" : ""}>${escapeHtml(language === "te" ? c.te : c.title)}</option>`).join("")}
        </select>` : ""}
        <select id="catPriceFilter" aria-label="Filter by price">
          <option value="all" ${categoryPageState.priceRange === "all" ? "selected" : ""}>${t("allPricesOption")}</option>
          <option value="under100" ${categoryPageState.priceRange === "under100" ? "selected" : ""}>Under ₹100</option>
          <option value="100to500" ${categoryPageState.priceRange === "100to500" ? "selected" : ""}>₹100 – ₹500</option>
          <option value="500to1500" ${categoryPageState.priceRange === "500to1500" ? "selected" : ""}>₹500 – ₹1,500</option>
          <option value="above1500" ${categoryPageState.priceRange === "above1500" ? "selected" : ""}>Above ₹1,500</option>
        </select>
        <select id="catPopularityFilter" aria-label="Filter by popularity">
          <option value="all" ${categoryPageState.popularity === "all" ? "selected" : ""}>${t("allPopularityOption")}</option>
          <option value="bestseller" ${categoryPageState.popularity === "bestseller" ? "selected" : ""}>${t("mostPopularOption")}</option>
          <option value="top_rated" ${categoryPageState.popularity === "top_rated" ? "selected" : ""}>${t("topRatedOption")}</option>
          <option value="budget" ${categoryPageState.popularity === "budget" ? "selected" : ""}>${t("budgetPicksOption")}</option>
        </select>
        <select id="catSortFilter" aria-label="Sort products">
          <option value="popular" ${categoryPageState.sort === "popular" ? "selected" : ""}>${t("sortPopularFirst")}</option>
          <option value="price-low" ${categoryPageState.sort === "price-low" ? "selected" : ""}>${t("sortPriceLow")}</option>
          <option value="price-high" ${categoryPageState.sort === "price-high" ? "selected" : ""}>${t("sortPriceHigh")}</option>
          <option value="rating" ${categoryPageState.sort === "rating" ? "selected" : ""}>${t("sortHighestRated")}</option>
        </select>
      </div>

      <div class="cat-results-meta">
        <span>${language === "te" ? `${filtered.length} లో ${shown.length} ఉత్పత్తులు చూపిస్తోంది` : `Showing ${shown.length} of ${filtered.length} products in ${meta.title}`}</span>
      </div>

      <div class="cat-3col-grid" id="catPageGrid">
        ${shown.length ? shown.map(item => `
          <article class="cat-product-card">
            <div class="cat-card-media" data-cat-view="${escapeHtml(item.id)}">
              <img src="${escapeHtml(item.img)}" alt="${escapeHtml(item.name)}" loading="lazy" onerror="this.src='${escapeHtml(meta.img)}'">
              ${item.discountPercent > 0 ? `<span class="product-deal-badge">${item.discountPercent}% OFF</span>` : ""}
              <span class="cat-rating-pill">★ ${Number(item.rating).toFixed(1)}</span>
            </div>
            <div class="cat-card-body">
              <h3>${escapeHtml(item.name)}</h3>
              ${item.desc ? `<p class="cat-card-desc">${escapeHtml(item.desc)}</p>` : ""}
              <div class="cat-card-shop-row">
                <span class="cat-shop-name">${escapeHtml(item.seller)} <b class="verified-tick" title="Verified">✓</b></span>
                <span class="cat-village-tag">⌖ ${escapeHtml(item.village)}</span>
              </div>
              <div class="cat-card-price-row">
                <div class="cat-card-price">
                  <strong>${currency(item.price)}</strong>
                  ${item.originalPrice > item.price ? `<del class="mrp-price">${currency(item.originalPrice)}</del>` : ""}
                  <span>/ ${escapeHtml(item.unit)}</span>
                </div>
                <span class="cat-review-count">★ ${Number(item.rating).toFixed(1)} (${item.reviews})</span>
              </div>
              <div class="cat-card-actions">
                <button class="small-action" type="button" data-add-to-cart="${escapeHtml(item.id)}">🛒 ${t("addToCart")}</button>
                <button class="button button-primary button-small" type="button" data-cat-view="${escapeHtml(item.id)}">${t("viewProductBtn")} →</button>
              </div>
            </div>
          </article>
        `).join("") : `<div class="empty-state"><strong>${t("noCategoryProductsMatch")}</strong></div>`}
      </div>

      ${hasMore ? `<div class="cat-load-more-wrap"><button class="button button-cream" type="button" id="catLoadMoreBtn">${t("loadMoreBtn")} (${filtered.length - shown.length} ${t("moreRemainingLabel")}) ↓</button></div>` : ""}
    `;
    const catRail = $("#catPageRail");
    if (catRail) {
      mountCategoryRail(catRail, catName, { sourceItems: filtered });
    }
    setupLoadMoreAutoScroll();
  }

  function openCategoryProductModal(catName, itemId) {
    const product = products.find(p => p.id === itemId);
    if (product) {
      productModal(product);
    }
  }

  function renderVillageSelector() {
    const select = $("#villageFilter");
    if (!select) return;
    const villageNames = [...new Set([
      ...approvedBusinesses().map(b => (b.village || "").trim()),
      ...products.map(p => (p.village || "").trim())
    ].filter(Boolean))].sort((a, b) => a.localeCompare(b));
    select.innerHTML = `<option value="all">${t("allVillagesOption")}</option>` +
      villageNames.map(v => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join("");
    if (activeVillage !== "all" && !villageNames.some(v => v.toLowerCase() === activeVillage.toLowerCase())) {
      activeVillage = "all";
    }
    select.value = activeVillage;
  }

  function productRatingSummary(productId) {
    const list = reviews.filter(r => r.productId === productId);
    if (!list.length) return { avg: 0, count: 0 };
    const sum = list.reduce((s, r) => s + Number(r.rating || 0), 0);
    return { avg: Math.round((sum / list.length) * 10) / 10, count: list.length };
  }

  function renderProductCard(product, badgeOverride = "") {
    const business = businessFor(product.businessId);
    const saved = savedProducts.includes(product.id);
    const deliveryTag = business ? deliveryBadgeText(business) : "";
    const stockQty = product.stockQty === undefined || product.stockQty === null ? 25 : Number(product.stockQty);
    const inStock = product.availability !== false && stockQty > 0;
    const discountPct = Number(product.discountPercent || 0);
    const hasDeal = discountPct > 0 || Boolean(product.offerLabel);
    const ratingInfo = productRatingSummary(product.id);
    const dealTag = badgeOverride || (discountPct > 0 ? `${discountPct}% OFF` : (product.offerLabel || ""));
    const villageName = product.village || (business && business.village) || "Local Village";

    return `<article class="product-card ${!inStock ? "out-of-stock" : ""}">
      <div class="product-photo" data-open-product="${escapeHtml(product.id)}">
        <img src="${escapeHtml(product.image || "")}" alt="${escapeHtml(product.name)}" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=75'">
        ${hasDeal || badgeOverride ? `<span class="product-deal-badge">${escapeHtml(dealTag)}</span>` : ""}
        ${deliveryTag ? `<span class="product-badge">${escapeHtml(deliveryTag)}</span>` : ""}
        <button class="favorite-button ${saved ? "active" : ""}" data-save-product="${escapeHtml(product.id)}" aria-label="${saved ? "Remove saved product" : "Save product"}">${saved ? "♥" : "♡"}</button>
      </div>
      <div class="product-info">
        <div class="product-top-line">
          <span class="product-category">${escapeHtml(categoryLabel(product.category))}</span>
          <span class="stock-pill ${inStock ? (stockQty <= 5 ? "low" : "in") : "out"}">${inStock ? (stockQty <= 5 ? `${t("lowStockLabel")} (${stockQty})` : `${t("inStockLabel")} (${stockQty})`) : t("outOfStockLabel")}</span>
        </div>
        <h3 data-open-product="${escapeHtml(product.id)}">${escapeHtml(product.name)}</h3>
        <div class="product-meta">
          <span class="village">${escapeHtml(business ? business.name : "Local seller")}${business && business.approved !== false ? ' <b class="verified-tick" title="Verified Seller">✓</b>' : ""}</span>
          <span>⌖ ${escapeHtml(villageName)}</span>
        </div>
        <div class="product-price-row">
          <div class="product-price">
            <strong>${currency(product.price)}</strong>
            ${product.originalPrice > product.price ? `<del class="mrp-price">${currency(product.originalPrice)}</del>` : ""}
            <span>${escapeHtml(product.unit || "each")}</span>
          </div>
          ${ratingInfo.count ? `<span class="prod-rating-chip">★ ${ratingInfo.avg.toFixed(1)} <small>(${ratingInfo.count})</small></span>` : ""}
        </div>
        <div class="product-card-actions">
          <button class="small-action" type="button" data-add-to-cart="${escapeHtml(product.id)}" ${!inStock ? "disabled" : ""}>🛒 ${t("addToCart")}</button>
          <button class="small-action primary-mini" type="button" data-order-product="${escapeHtml(product.id)}" ${!inStock ? "disabled" : ""}>${inStock ? t("placeOrder") : t("outOfStockLabel")}</button>
        </div>
      </div>
    </article>`;
  }

  function renderDealsAndFeatured() {
    const grid = $("#dealsFeaturedGrid");
    if (!grid) return;
    const eligible = products.filter(p => {
      const b = businessFor(p.businessId);
      return p.availability !== false && Number(p.stockQty ?? 25) > 0 && (!b || b.approved !== false);
    });
    const sorted = [...eligible].sort((a, b) => {
      const aScore = (Number(a.discountPercent || 0) * 2) + (a.isFeatured ? 30 : 0) + (a.offerLabel ? 10 : 0);
      const bScore = (Number(b.discountPercent || 0) * 2) + (b.isFeatured ? 30 : 0) + (b.offerLabel ? 10 : 0);
      return bScore - aScore;
    });
    const list = sorted.slice(0, 4);
    grid.innerHTML = list.length
      ? list.map(p => renderProductCard(p)).join("")
      : `<div class="empty-state"><strong>No active deals yet.</strong></div>`;
  }

  function renderNearbyVillageProducts() {
    const grid = $("#nearbyProductsGrid");
    if (!grid) return;
    const eligible = products.filter(p => {
      const b = businessFor(p.businessId);
      return p.availability !== false && Number(p.stockQty ?? 25) > 0 && (!b || b.approved !== false);
    });
    const selected = activeVillage !== "all"
      ? eligible.filter(p => (p.village || (businessFor(p.businessId)?.village || "")).toLowerCase() === activeVillage.toLowerCase())
      : [];
    const others = eligible.filter(p => !selected.includes(p));
    const list = (selected.length ? [...selected, ...others] : eligible).slice(0, 4);
    const sub = $("#nearbyVillageSubtitle");
    if (sub) {
      sub.textContent = activeVillage !== "all"
        ? (language === "te"
          ? `${activeVillage} మరియు సమీప గ్రామాలలో అందుబాటులో ఉన్న ఉత్పత్తులు`
          : `Showing ${selected.length} products in ${activeVillage} and nearby villages`)
        : t("nearbyVillagesSub");
    }
    grid.innerHTML = list.length
      ? list.map(p => renderProductCard(p)).join("")
      : `<div class="empty-state"><strong>No nearby products listed yet.</strong></div>`;
  }

  function renderRecentlyAddedProducts() {
    const grid = $("#recentProductsGrid");
    if (!grid) return;
    const eligible = products.filter(p => {
      const b = businessFor(p.businessId);
      return p.availability !== false && (!b || b.approved !== false);
    });
    const recent = [...eligible].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 4);
    grid.innerHTML = recent.length
      ? recent.map(p => renderProductCard(p, language === "te" ? "కొత్తది" : "New")).join("")
      : `<div class="empty-state"><strong>No recent arrivals yet.</strong></div>`;
  }

  function renderCommunityRequests() {
    const catSelect = $("#reqCategory");
    if (catSelect && catSelect.options.length === 0) {
      catSelect.innerHTML = categories.map(c => `<option value="${escapeHtml(c.name)}">${escapeHtml(categoryLabel(c.name))}</option>`).join("");
    }
    if (currentUser) {
      if ($("#reqName") && !$("#reqName").value) $("#reqName").value = currentUser.name || "";
      if ($("#reqPhone") && !$("#reqPhone").value) $("#reqPhone").value = currentUser.phone || "";
      if ($("#reqVillage") && !$("#reqVillage").value) $("#reqVillage").value = currentUser.village || "";
    }
    const listEl = $("#communityRequestsList");
    if (!listEl) return;
    if (!productRequests.length) {
      listEl.innerHTML = `<div class="empty-state"><strong>${t("noProductRequestsYet")}</strong>${t("noProductRequestsHint")}</div>`;
      return;
    }
    listEl.innerHTML = productRequests.slice(0, 6).map(req => `<article class="request-card community-req-card">
      <div>
        <strong>${escapeHtml(req.productName)} ${req.quantityNeeded ? `<small>(${escapeHtml(req.quantityNeeded)})</small>` : ""}</strong>
        <span>⌖ ${escapeHtml(req.village)} · ${escapeHtml(categoryLabel(req.category))} · ${t("requestedByLabel")} ${escapeHtml(req.requesterName)}</span>
        ${req.notes ? `<p class="req-note-line">${escapeHtml(req.notes)}</p>` : ""}
        ${req.fulfilledByBusinessName ? `<small class="req-fulfilled-by">✓ ${escapeHtml(req.fulfilledByBusinessName)}</small>` : ""}
      </div>
      <span class="status-pill ${req.status === "Available Now" ? "status-delivered" : req.status === "Open" ? "pending" : ""}">${escapeHtml(req.status)}</span>
    </article>`).join("");
  }

  function renderCategories() {
    const list = $("#categoryList");
    const categoryNames = language === "te" ? {
      "All finds": "అన్ని", "Grocery": "కిరాణా దుకాణాలు", "Vegetables & Fruits": "కూరగాయలు & పండ్లు", "Agriculture": "వ్యవసాయ వ్యాపారాలు",
      "Clothing": "బట్టల దుకాణాలు", "Handicrafts": "గ్రామ హస్తకళలు", "Electronics": "ఎలక్ట్రానిక్స్", "Home Services": "గృహ సేవలు",
      "Tailoring": "టైలరింగ్ దుకాణాలు", "Local Food": "స్థానిక ఆహారం", "Mobile Shops": "మొబైల్ దుకాణాలు",
      "Hardware Shops": "టూల్స్ & హార్డ్‌వేర్", "Medical Stores": "మెడికల్ షాపులు", "Bakeries": "బేకరీ షాపులు",
      "Furniture Shops": "ఫర్నిచర్ దుకాణాలు", "Repair Services": "రిపేర్ సేవలు", "Dairy Businesses": "డెయిరీ వ్యాపారాలు",
      "Home & Kitchen": "ఇల్లు & వంటగది", "Beauty & Personal Care": "అందం & వ్యక్తిగత సంరక్షణ",
      "Stationery & Books": "స్టేషనరీ & పుస్తకాలు", "Mobile Accessories": "మొబైల్ యాక్సెసరీలు",
      "Sports & Fitness": "క్రీడలు & ఫిట్‌నెస్", "Footwear": "చెప్పులు & బూట్లు",
      "Bags & Luggage": "బ్యాగులు & లగేజ్", "Pet Care": "పెంపుడు జంతువుల సంరక్షణ",
      "Fashion Accessories": "ఫ్యాషన్ యాక్సెసరీలు", "Organic Products": "సేంద్రీయ ఉత్పత్తులు",
      "Snacks & Beverages": "స్నాక్స్ & పానీయాలు", "Home Decor": "హోమ్ డెకర్",
      "Electrical Products": "ఎలక్ట్రికల్ ఉత్పత్తులు", "Local Village Special Products": "స్థానిక గ్రామ ప్రత్యేక ఉత్పత్తులు",
      "Other Local Businesses": "ఇతర స్థానిక వ్యాపారాలు"
    } : {};
    list.innerHTML = `<button class="category-pill ${activeCategory === "all" ? "active" : ""}" data-category="all"><span>✳</span>${categoryNames["All finds"] || t("allFinds")}</button>` +
      categories.map(category => `<button class="category-pill ${activeCategory === category.name ? "active" : ""}" data-category="${escapeHtml(category.name)}"><span>${category.icon}</span>${escapeHtml(categoryNames[category.name] || category.label)}</button>`).join("");
    const select = $("#categoryFilter");
    select.innerHTML = `<option value="all">${t("allCategories")}</option>` + categories.map(category => `<option value="${escapeHtml(category.name)}">${escapeHtml(categoryNames[category.name] || category.label)}</option>`).join("");
    select.value = activeCategory;
    const businessSelect = $("#businessCategoryFilter");
    businessSelect.innerHTML = `<option value="all">${t("allBusinessCategories")}</option>` + categories.map(category => `<option value="${escapeHtml(category.name)}">${escapeHtml(categoryNames[category.name] || category.label)}</option>`).join("");
    businessSelect.value = activeBusinessCategory;
    renderCategoryShowcase();
    renderVillageSelector();
  }

  function renderProducts() {
    const term = $("#productSearch").value.trim().toLowerCase();
    const category = $("#categoryFilter").value;
    const villageVal = $("#villageFilter") ? $("#villageFilter").value : activeVillage;
    const sort = $("#sortFilter").value;
    let visible = products.filter(product => {
      const business = businessFor(product.businessId);
      const prodVillage = (product.village || (business && business.village) || "").trim();
      const searchable = `${product.name} ${product.category} ${prodVillage} ${product.description || ""} ${business ? business.name : ""}`.toLowerCase();
      return product.availability !== false && Number(product.stockQty ?? 25) > 0 && (!business || business.approved !== false) &&
        (category === "all" || product.category === category) &&
        (villageVal === "all" || prodVillage.toLowerCase() === villageVal.toLowerCase()) &&
        (!term || searchable.includes(term));
    });
    if (sort === "featured") {
      visible.sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0) || Number(b.discountPercent || 0) - Number(a.discountPercent || 0));
    } else if (sort === "deals") {
      visible.sort((a, b) => Number(b.discountPercent || 0) - Number(a.discountPercent || 0));
    } else if (sort === "recent") {
      visible.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } else if (sort === "price-low") {
      visible.sort((a, b) => Number(a.price) - Number(b.price));
    } else if (sort === "price-high") {
      visible.sort((a, b) => Number(b.price) - Number(a.price));
    }
    const shown = visible.slice(0, homeProductsLimit);
    $("#resultCount").textContent = language === "te"
      ? `మార్కెట్‌లో ${visible.length} ఉత్పత్తులు (ఇప్పుడు ${shown.length})`
      : `Showing ${shown.length} of ${visible.length} ${visible.length === 1 ? "find" : "finds"}`;
    const grid = $("#productGrid");
    const moreWrap = $("#homeLoadMoreWrap");
    if (!visible.length) {
      grid.innerHTML = `<div class="empty-state"><strong>${language === "te" ? "ఉత్పత్తులు కనుగొనబడలేదు." : "No finds just yet."}</strong>${language === "te" ? "దొరకని ఉత్పత్తిని కింద అభ్యర్థించండి." : "Cannot find what you need? Request it below and nearby sellers will stock it."} <div style="margin-top:10px"><button class="button button-primary button-small" type="button" data-prefill-request="${escapeHtml(term)}">+ ${t("requestUnavailableBtn")}</button></div></div>`;
      if (moreWrap) moreWrap.innerHTML = "";
    } else {
      grid.innerHTML = shown.map(product => renderProductCard(product)).join("");
      if (moreWrap) {
        const remaining = visible.length - shown.length;
        moreWrap.innerHTML = `
          ${remaining > 0 ? `<button class="button button-cream" type="button" id="homeLoadMoreBtn">${t("loadMoreProductsBtn")} (${remaining} ${t("moreRemainingLabel")}) ↓</button>` : ""}
          <button class="button button-primary" type="button" id="homeViewAllBtn">${t("viewAllProductsBtn")} (${products.filter(p => p.availability !== false).length}) →</button>
        `;
      }
    }
    renderDealsAndFeatured();
    renderNearbyVillageProducts();
    renderRecentlyAddedProducts();
    renderCommunityRequests();
    setupLoadMoreAutoScroll();
  }

  function renderBusinesses() {
    const term = $("#businessSearch").value.trim().toLowerCase();
    const list = approvedBusinesses().filter(business => {
      const searchable = `${business.name} ${business.owner} ${business.village} ${business.mandal} ${business.district} ${business.address} ${categoryLabel(business.category)}`.toLowerCase();
      return (activeBusinessCategory === "all" || business.category === activeBusinessCategory) && (!term || searchable.includes(term));
    });
    const grid = $("#businessGrid");
    if (!list.length) {
      grid.innerHTML = `<div class="empty-state"><strong>${language === "te" ? "వ్యాపారాలు కనుగొనబడలేదు." : "No businesses match this search."}</strong>${language === "te" ? "వేరే గ్రామం లేదా వ్యాపార పేరు ప్రయత్నించండి." : "Try a different village, business name or category."}</div>`;
      return;
    }
    grid.innerHTML = list.map(business => `<article class="business-card" data-open-business="${escapeHtml(business.id)}" tabindex="0" role="button" aria-label="View ${escapeHtml(business.name)}">
      <div class="business-photo"><img src="${escapeHtml(business.image || "")}" alt="${escapeHtml(business.name)}" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=75'"><img class="business-owner-thumb" src="${escapeHtml(business.sellerPhoto || business.image || "")}" alt="${escapeHtml(business.owner || "Seller")}" loading="lazy"></div>
      <div class="business-card-content">
        <span class="business-category">${escapeHtml(categoryLabel(business.category))}</span>
        <span class="sample-card-tag">${business.approved !== false ? `✓ ${t("verifiedSellerBadge")} · ` : ""}${escapeHtml(deliveryBadgeText(business))}</span>
        <h3>${escapeHtml(business.name)}</h3>
        <p>${escapeHtml(business.description || "A local business in your community.")}</p>
        <div class="business-card-foot"><span>⌖ ${escapeHtml(business.village || "Your village")}</span><span class="rating">★ ${Number(business.rating || 5).toFixed(1)}</span></div>
      </div>
    </article>`).join("");
  }

  function showBusinessProfile(business) {
    if (!business) return;
    const profile = $("#sellerProfile");
    const listing = products.filter(product => product.businessId === business.id && product.availability !== false);
    const reviewList = reviews.filter(review => review.businessId === business.id);
    const photos = [...new Set([business.image, ...(business.gallery || [])].filter(Boolean))];
    const placeParts = [business.address].filter(Boolean);
    if (business.village && !(business.address || "").toLowerCase().includes(business.village.toLowerCase())) placeParts.push(business.village);
    if (business.mandal) placeParts.push(business.mandal);
    if (business.district) placeParts.push(business.district);
    const place = placeParts.join(", ") || business.village || "";
    const mapUrl = validMapUrl(business.mapsUrl) || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
    const phone = String(business.phone || "").replace(/[^\d+]/g, "");
    const whatsapp = whatsappNumber(business.whatsapp || business.phone);

    profile.innerHTML = `<div class="profile-topline"><button class="text-link profile-back" type="button" id="profileBack">← ${language === "te" ? "వ్యాపారాలకు తిరిగి వెళ్ళండి" : "Back to businesses"}</button><span class="sample-note">${escapeHtml(deliveryBadgeText(business))}</span></div>
      <div class="profile-cover"><img src="${escapeHtml(business.image || "")}" alt="${escapeHtml(business.name)} shop front" onerror="this.src='https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1200&q=75'">
        <div class="profile-owner"><img src="${escapeHtml(business.sellerPhoto || business.image || "")}" alt="${escapeHtml(business.owner || "Seller")}"><div><span>SELLER</span><strong>${escapeHtml(business.owner || "Local seller")}</strong></div></div>
        <span class="profile-verification ${business.approved === false ? "pending" : ""}">${business.approved === false ? t("pending") : t("approved")}</span>
      </div>
      <div class="profile-heading"><div><span class="business-category">${escapeHtml(categoryLabel(business.category))}</span><h2>${escapeHtml(business.name)}</h2><p>⌖ ${escapeHtml([business.village, business.mandal, business.district].filter(Boolean).join(", ") || "Village details not provided")}</p></div><div class="profile-rating">★ ${Number(business.rating || 5).toFixed(1)} <span>${reviewList.length ? `${reviewList.length} reviews` : "Community rating"}</span></div></div>
      <div class="profile-actions">
        ${phone ? `<a class="button button-primary" href="tel:${escapeHtml(phone)}">${language === "te" ? "కాల్ చేయండి" : "Call seller"} <span aria-hidden="true">↗</span></a>` : ""}
        ${whatsapp ? `<a class="button button-outline" href="https://wa.me/${escapeHtml(whatsapp)}" target="_blank" rel="noopener noreferrer">WhatsApp <span aria-hidden="true">↗</span></a>` : ""}
        <a class="button button-outline" href="${escapeHtml(mapUrl)}" target="_blank" rel="noopener noreferrer">Maps <span aria-hidden="true">↗</span></a>
        <button class="button button-outline" data-favorite="${escapeHtml(business.id)}">${favorites.includes(business.id) ? "♥ Saved" : "♡ Save business"}</button>
        <button class="button button-outline" data-review-business="${escapeHtml(business.id)}">Write a review</button>
        ${currentUser && currentUser.role !== "admin" ? `<button class="button button-outline" data-report-profile="${escapeHtml(business.id)}">Report listing</button>` : ""}
      </div>
      <div class="profile-columns">
        <div class="profile-main">
          <section class="profile-panel"><div class="profile-panel-heading"><div><span class="eyebrow"><span class="eyebrow-line"></span> DELIVERY & PICKUP</span><h3>${language === "te" ? "డెలివరీ వివరాలు" : "Delivery & collection options"}</h3></div><span class="status-pill">${escapeHtml(deliveryBadgeText(business))}</span></div>
            <div class="service-tags">
              ${business.supportsHomeDelivery !== false ? `<span>✓ ${t("homeDelivery")}</span>` : ""}
              ${business.supportsSelfPickup !== false ? `<span>✓ ${t("selfPickup")}</span>` : ""}
              ${business.freeDelivery ? `<span>✓ ${t("freeDelivery")}</span>` : business.freeDeliveryAbove > 0 ? `<span>${t("freeAboveLabel")} ${currency(business.freeDeliveryAbove)}</span>` : ""}
            </div>
            <p class="profile-description">${escapeHtml(business.description || "A local business in your community.")}</p>
            ${business.services && business.services.length ? `<h4>Services and offerings</h4><div class="service-tags">${business.services.map(service => `<span>${escapeHtml(service)}</span>`).join("")}</div>` : ""}
          </section>
          <section class="profile-panel"><div class="profile-panel-heading"><div><span class="eyebrow"><span class="eyebrow-line"></span> FROM THE SHOP</span><h3>Products & services</h3></div><span class="result-count">${listing.length} available</span></div>
            ${listing.length ? `<div class="profile-products">${listing.map(product => `<button class="profile-product" data-open-product="${escapeHtml(product.id)}"><img src="${escapeHtml(product.image || business.image)}" alt="${escapeHtml(product.name)}" loading="lazy"><span>${escapeHtml(product.name)}</span><strong>${currency(product.price)}</strong></button>`).join("")}</div>` : `<div class="empty-state"><strong>Listings are on the way.</strong>Contact the seller to ask what is currently available.</div>`}
          </section>
          <section class="profile-panel"><div class="profile-panel-heading"><div><span class="eyebrow"><span class="eyebrow-line"></span> COMMUNITY VOICES</span><h3>Ratings & reviews</h3></div><button class="small-action" data-review-business="${escapeHtml(business.id)}">Add a review</button></div>
            ${reviewList.length ? reviewList.map(review => `<div class="profile-review"><div><strong>${escapeHtml(review.name)}</strong><span>${"★".repeat(Number(review.rating))}${"☆".repeat(5 - Number(review.rating))}</span></div><p>${escapeHtml(review.text)}</p></div>`).join("") : `<p class="form-hint">No customer reviews yet. Be the first to share a helpful review.</p>`}
          </section>
        </div>
        <aside class="profile-aside"><section class="profile-panel"><span class="eyebrow"><span class="eyebrow-line"></span> VISIT US</span><h3>Shop information</h3>
          <dl class="profile-facts">
            <div><dt>Address</dt><dd>${escapeHtml(place || "Address not provided")}</dd></div>
            <div><dt>Opening hours</dt><dd>${business.openingTime && business.closingTime ? `${escapeHtml(business.openingTime)} – ${escapeHtml(business.closingTime)}` : "Please contact the seller"}</dd></div>
            <div><dt>Mobile</dt><dd>${phone ? `<a href="tel:${escapeHtml(phone)}">${escapeHtml(business.phone)}</a>` : "Not provided"}</dd></div>
            ${business.email ? `<div><dt>Email</dt><dd><a href="mailto:${escapeHtml(business.email)}">${escapeHtml(business.email)}</a></dd></div>` : ""}
            ${business.experience ? `<div><dt>Experience</dt><dd>${escapeHtml(business.experience)} years</dd></div>` : ""}
          </dl><a class="map-preview" href="${escapeHtml(mapUrl)}" target="_blank" rel="noopener noreferrer">⌖ View shop location in Maps <span>↗</span></a>
        </section></aside>
      </div>
      <section class="profile-panel profile-gallery-panel"><div class="profile-panel-heading"><div><span class="eyebrow"><span class="eyebrow-line"></span> A CLOSER LOOK</span><h3>Shop gallery</h3></div><span class="result-count">${photos.length} photos</span></div>
        ${photos.length ? `<div class="profile-gallery">${photos.map((photo, index) => `<img src="${escapeHtml(photo)}" alt="${escapeHtml(business.name)} shop photo ${index + 1}" loading="lazy">`).join("")}</div>` : `<div class="empty-state"><strong>No shop photos yet.</strong></div>`}
      </section>`;
    profile.classList.remove("hidden");
    profile.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function validMapUrl(value) {
    if (!value) return "";
    try {
      const parsed = new URL(value);
      return parsed.protocol === "https:" && /(^|\.)google\.(com|co\.[a-z]{2})$|(^|\.)maps\.app\.goo\.gl$|(^|\.)goo\.gl$/.test(parsed.hostname) ? parsed.href : "";
    } catch {
      return "";
    }
  }

  function whatsappNumber(value) {
    let number = String(value || "").replace(/\D/g, "");
    if (number.length === 10) number = `91${number}`;
    return number.length >= 11 && number.length <= 15 ? number : "";
  }

  function renderNotificationBell() {
    const bell = $("#notificationButton");
    const badge = $("#notificationBadge");
    if (!bell || !badge) return;
    if (!currentUser) {
      bell.classList.add("hidden");
      badge.classList.add("hidden");
      return;
    }
    bell.classList.remove("hidden");
    const unread = notifications.filter(n => !n.isRead).length;
    badge.textContent = String(unread);
    badge.classList.toggle("hidden", unread === 0);
  }

  function renderHeader() {
    const chip = $("#userChip");
    const buyerBtn = $("#buyerLoginButton");
    const cartBtn = $("#cartHeaderButton");
    const cartBadge = $("#cartBadge");
    if (currentUser) {
      $("#signInButton")?.classList.add("hidden");
      buyerBtn?.classList.add("hidden");
      $("#listBusinessButton")?.classList.add("hidden");
      $("#navSellerLogin")?.classList.add("hidden");
      $("#navDeliveryPartner")?.classList.add("hidden");
      $("#demoModeButton")?.classList.add("hidden");
      $("#headerDashboardBtn")?.classList.remove("hidden");
      $("#headerSignOutButton")?.classList.remove("hidden");
      chip.classList.remove("hidden");
      if (currentUser.profilePhoto) {
        chip.innerHTML = `<img src="${escapeHtml(currentUser.profilePhoto)}" alt="">`;
      } else {
        chip.textContent = (currentUser.name || "U").trim().charAt(0).toUpperCase();
      }
      chip.title = `${currentUser.name} · ${currentUser.role}`;
      if (cartBtn && cartBadge) {
        const isCustomer = currentUser.role === "customer";
        cartBtn.classList.toggle("hidden", !isCustomer);
        const totalQty = cartItems.reduce((sum, i) => sum + Number(i.quantity || 0), 0);
        cartBadge.textContent = String(totalQty);
        cartBadge.classList.toggle("hidden", !isCustomer || totalQty === 0);
      }
    } else {
      $("#signInButton")?.classList.remove("hidden");
      buyerBtn?.classList.remove("hidden");
      $("#listBusinessButton")?.classList.remove("hidden");
      $("#navSellerLogin")?.classList.remove("hidden");
      $("#navDeliveryPartner")?.classList.remove("hidden");
      $("#demoModeButton")?.classList.remove("hidden");
      $("#headerDashboardBtn")?.classList.add("hidden");
      $("#headerSignOutButton")?.classList.add("hidden");
      chip.classList.add("hidden");
      cartBtn?.classList.add("hidden");
    }
    renderNotificationBell();
  }

  function renderAll() {
    renderCounts();
    renderCategories();
    renderProducts();
    renderBusinesses();
    renderHeader();
    if (currentUser && $("#dashboard") && !$("#dashboard").classList.contains("hidden")) {
      renderDashboard();
    }
  }

  function setupMarketLanyard() {
    const card = $("#marketIdCard");
    const assembly = $("#marketIdAssembly");
    const face = $("#marketIdFace");
    if (!card || !assembly || !face) return;

    let pointerId = null;
    let startX = 0;
    let dragged = false;
    let suppressNextClick = false;

    card.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      pointerId = event.pointerId;
      startX = event.clientX;
      dragged = false;
      assembly.classList.remove("is-settling");
      assembly.classList.add("is-dragging");
      assembly.style.transform = "rotate(0deg)";
      card.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    card.addEventListener("pointermove", event => {
      if (event.pointerId !== pointerId) return;
      const distance = event.clientX - startX;
      if (Math.abs(distance) > 4) dragged = true;
      if (dragged) assembly.style.transform = `rotate(${Math.max(-18, Math.min(18, distance * 0.35))}deg)`;
    });
    card.addEventListener("pointerup", event => {
      if (event.pointerId !== pointerId) return;
      pointerId = null;
      card.releasePointerCapture(event.pointerId);
      if (dragged) {
        suppressNextClick = true;
        window.setTimeout(() => { suppressNextClick = false; }, 0);
        assembly.classList.remove("is-dragging");
        assembly.classList.add("is-settling");
        assembly.style.transition = "transform 650ms cubic-bezier(.2,.8,.25,1)";
        assembly.style.transform = "rotate(0deg)";
        window.setTimeout(() => {
          assembly.classList.remove("is-settling");
          assembly.style.removeProperty("transition");
          assembly.style.removeProperty("transform");
        }, 700);
      } else {
        assembly.classList.remove("is-dragging");
        assembly.style.removeProperty("transform");
      }
    });
    card.addEventListener("pointercancel", () => {
      pointerId = null;
      assembly.classList.remove("is-dragging");
      assembly.style.removeProperty("transform");
    });
    card.addEventListener("click", event => {
      if (suppressNextClick && event.detail > 0) {
        suppressNextClick = false;
        event.preventDefault();
        return;
      }
      const flipped = face.classList.toggle("is-flipped");
      $(".market-id-lanyard").classList.toggle("is-flipped", flipped);
      card.setAttribute("aria-pressed", String(flipped));
    });
  }

  let productCameraStream = null;
  const productCapturedImages = new WeakMap();
  function stopProductCamera() {
    if (productCameraStream) {
      productCameraStream.getTracks().forEach(track => track.stop());
      productCameraStream = null;
    }
    const video = $("#productCameraVideo");
    if (video) video.srcObject = null;
    const panel = $("#productCameraPanel");
    if (panel) panel.classList.add("hidden");
  }
  async function startProductCamera() {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
      toast("Camera access is unavailable in this browser. Upload a photo instead.", true);
      return;
    }
    stopProductCamera();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      const video = $("#productCameraVideo");
      const panel = $("#productCameraPanel");
      if (!video || !panel) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      productCameraStream = stream;
      video.srcObject = stream;
      panel.classList.remove("hidden");
      await video.play();
    } catch (error) {
      stopProductCamera();
      toast(error && error.message ? error.message : "Could not start the camera.", true);
    }
  }
  async function captureProductPhoto() {
    const video = $("#productCameraVideo");
    const form = $("#productForm");
    const preview = $("#productPhotoPreview");
    if (!video || !form || !preview || !video.videoWidth || !video.videoHeight) {
      toast("The camera is still starting. Please try again in a moment.", true);
      return;
    }
    try {
      const maxBytes = 400 * 1024;
      let scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
      const canvas = document.createElement("canvas");
      for (let attempt = 0; attempt < 5; attempt++) {
        canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
        canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
        const context = canvas.getContext("2d");
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        for (const quality of [0.8, 0.65, 0.5, 0.35]) {
          const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
          if (blob && blob.size <= maxBytes) {
            const photo = await readImageFile(new File([blob], "product-camera.jpg", { type: "image/jpeg" }));
            productCapturedImages.set(form, photo);
            form.querySelector('[name="photo"]').value = "";
            preview.innerHTML = `<img src="${photo}" alt="Captured product photo">`;
            stopProductCamera();
            toast("Product photo captured.");
            return;
          }
        }
        scale *= 0.8;
      }
      throw new Error("The camera photo is too large. Move closer and try again.");
    } catch (error) {
      toast(error.message || "Could not capture the product photo.", true);
    }
  }

  function openModal(content) {
    stopProductCamera();
    $("#modalContent").innerHTML = content;
    $("#modal").classList.toggle("modal-wide", content.includes('id="businessForm"') || content.includes('class="auth-role-cards"') || content.includes('id="checkoutForm"'));
    $("#modalBackdrop").classList.remove("hidden");
    document.body.style.overflow = "hidden";
    setupMarketLanyard();
    $("#modalClose").focus();
  }
  function pinCurrentLocationToForm(latId, lngId, statusId) {
    const latInput = document.getElementById(latId);
    const lngInput = document.getElementById(lngId);
    const statusEl = document.getElementById(statusId);
    if (!navigator.geolocation) {
      if (statusEl) statusEl.textContent = "Geolocation is not supported in this browser.";
      toast("Geolocation is not supported in this browser.", true);
      return;
    }
    if (statusEl) statusEl.textContent = "Acquiring GPS location...";
    navigator.geolocation.getCurrentPosition(
      pos => {
        const lat = Math.round(pos.coords.latitude * 1e6) / 1e6;
        const lng = Math.round(pos.coords.longitude * 1e6) / 1e6;
        if (latInput) latInput.value = String(lat);
        if (lngInput) lngInput.value = String(lng);
        if (statusEl) statusEl.textContent = `Pinned GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        toast("Delivery destination GPS pinned.");
      },
      err => {
        const msg = err.code === 1
          ? "Location permission denied. Your address will still be used."
          : "Unable to get GPS coordinates right now. Your address will still be used.";
        if (statusEl) statusEl.textContent = msg;
        toast(msg, true);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 10000 }
    );
  }

  function closeModal() {
    stopProductCamera();
    activeChatOrderId = "";
    $("#modalBackdrop").classList.add("hidden");
    $("#modal").classList.remove("modal-wide");
    document.body.style.overflow = "";
  }

  function authModal(mode = "chooser", role = "customer", prefillIdentity = "") {
    if (mode === "chooser") {
      openModal(`<div class="auth-chooser-heading">
        <div class="auth-chooser-copy">
          <div class="eyebrow"><span class="eyebrow-line"></span> YOUR LOCAL MARKET</div>
          <h2 id="modalTitle">${t("chooseSpace")}</h2>
          <p class="modal-lead">${t("chooseSpaceLead")}</p>
        </div>
        <div class="market-id-lanyard" aria-label="Interactive Grama Market community card">
          <div class="market-id-assembly" id="marketIdAssembly">
            <span class="market-id-cord" aria-hidden="true"></span>
            <span class="market-id-clasp" aria-hidden="true"></span>
            <button class="market-id-card" id="marketIdCard" type="button" aria-label="Flip the Grama Market community card" aria-pressed="false">
              <span class="market-id-face" id="marketIdFace">
                <span class="market-id-side market-id-front">
                  <span class="market-id-hole" aria-hidden="true"></span>
                  <span class="market-id-brand"><b>✳ GRAMA MARKET</b><small>LOCAL DELIVERY</small></span>
                  <span class="market-id-photo"><img src="assets/farming.jpg" alt=""><i>COMMUNITY MARKET</i></span>
                  <strong>Your village</strong>
                  <span class="market-id-role">Shops · Farmers · Riders</span>
                  <span class="market-id-divider"></span>
                  <span class="market-id-values"><i>GROWN HERE</i><i>MADE HERE</i><i>DELIVERED</i></span>
                  <span class="market-id-footer">GRAMA CONNECT MARKETPLACE</span>
                </span>
                <span class="market-id-side market-id-back">
                  <span class="market-id-hole" aria-hidden="true"></span>
                  <span class="market-id-back-mark">✳</span>
                  <b>One village.<br>Fast local delivery.</b>
                  <span>Connect customers, local sellers & village delivery partners.</span>
                  <span class="market-id-back-rule"></span>
                  <small>HOME DELIVERY · SELF PICKUP<br>REAL-TIME TRACKING</small>
                </span>
              </span>
            </button>
          </div>
          <span class="market-id-hint">DRAG TO SWING · CLICK TO FLIP</span>
        </div>
      </div>
      <div class="auth-role-cards auth-role-cards-three">
        <article class="auth-role-card">
          <div class="auth-role-image"><img src="assets/farming.jpg" alt="Seller"><span class="auth-role-icon" aria-hidden="true">♧</span></div>
          <div class="auth-role-copy"><span class="auth-role-label">FOR LOCAL BUSINESSES</span><h3>${t("sellerAccount")}</h3><p>${t("sellerCardDesc")}</p>
            <button class="button button-primary" type="button" data-auth-action="login" data-role="seller">${t("sellerLogin")} <span aria-hidden="true">→</span></button>
            <button class="auth-register-link" type="button" data-auth-action="register" data-role="seller">${t("createSellerAccount")}</button>
          </div>
        </article>
        <article class="auth-role-card">
          <div class="auth-role-image customer-image"><img src="assets/farming.jpg" alt="Customer"><span class="auth-role-icon" aria-hidden="true">♡</span></div>
          <div class="auth-role-copy"><span class="auth-role-label">FOR SHOPPERS</span><h3>${t("customerAccount")}</h3><p>${t("customerCardDesc")}</p>
            <button class="button button-primary" type="button" data-auth-action="login" data-role="customer">${t("customerLogin")} <span aria-hidden="true">→</span></button>
            <button class="auth-register-link" type="button" data-auth-action="register" data-role="customer">${t("createCustomerAccount")}</button>
          </div>
        </article>
        <article class="auth-role-card">
          <div class="auth-role-image partner-image"><img src="assets/farming.jpg" alt="Delivery Partner"><span class="auth-role-icon" aria-hidden="true">⌖</span></div>
          <div class="auth-role-copy"><span class="auth-role-label">FOR LOCAL RIDERS</span><h3>${t("partnerAccount")}</h3><p>${t("partnerCardDesc")}</p>
            <button class="button button-primary" type="button" data-auth-action="login" data-role="delivery_partner">${t("partnerLogin")} <span aria-hidden="true">→</span></button>
            <button class="auth-register-link" type="button" data-auth-action="register" data-role="delivery_partner">${t("createPartnerAccount")}</button>
          </div>
        </article>
      </div>
      <div class="demo-access">
        <div><strong>${t("adminPortal")}</strong><span>${t("adminPortalDesc")}</span></div>
        <div class="demo-access-actions">
          <button class="small-action" type="button" data-auth-action="login" data-role="admin">${t("adminLogin")}</button>
          <button class="small-action primary-mini" type="button" data-demo-login="admin">${t("openAdminDemo")}</button>
        </div>
      </div>
      <div class="demo-access" style="margin-top:10px">
        <div><strong>${t("quickDemoLogins")}</strong><span>No OTP required · Opens dashboard immediately</span></div>
        <div class="demo-access-actions">
          <button class="small-action primary-mini" type="button" data-demo-login="customer">${t("demoCustomerBtn")}</button>
          <button class="small-action primary-mini" type="button" data-demo-login="seller">${t("demoSellerBtn")}</button>
          <button class="small-action primary-mini" type="button" data-demo-login="delivery_partner">${t("demoPartnerBtn")}</button>
        </div>
      </div>
      <div class="demo-credentials">
        <strong>${t("demoCredsTitle")}:</strong>
        <span>Customer: <code>buyer.demo</code> / <code>CustomerDemo123</code> · Seller: <code>seller.demo</code> / <code>SellerDemo123</code></span>
        <span>Delivery Partner: <code>partner.demo</code> / <code>PartnerDemo123</code> · Admin: <code>admin.demo</code> / <code>AdminDemo123</code></span>
      </div>`);
      return;
    }

    const signup = mode === "register";
    const forgot = mode === "forgot";
    if (!signup && !forgot) {
      activeOtpState = { otpId: "", phone: "", verified: false, purpose: "", preview: "" };
    }
    const roleLabelMap = {
      seller: t("sellerAccount"),
      customer: t("customerAccount"),
      delivery_partner: t("partnerAccount"),
      admin: "Admin"
    };
    const roleName = roleLabelMap[role] || "Customer";
    const isBuyer = role === "customer";

    const registerFields = `
      <div class="form-grid">
        <div class="form-field"><label for="authName">${language === "te" ? "పూర్తి పేరు *" : "Full name *"}</label><input id="authName" name="name" required autocomplete="name"></div>
        <div class="form-field"><label for="authPhone">${t("mobileNumber")} *</label>
          <div class="otp-input-row">
            <input id="authPhone" name="phone" required inputmode="tel" pattern="[0-9+\\(\\) \\-]{7,18}" autocomplete="tel">
            ${isBuyer ? `<button class="button button-outline button-small" type="button" id="sendRegOtpBtn">${t("sendOtpBtn")}</button>` : ""}
          </div>
        </div>
        ${isBuyer ? `
          <div class="form-field full otp-box ${activeOtpState.otpId && activeOtpState.purpose === "register" ? "" : "hidden"}" id="regOtpBox">
            <label for="regOtpInput">${t("otpCodeLabel")} *</label>
            <div class="otp-input-row">
              <input id="regOtpInput" name="otpCode" maxlength="6" inputmode="numeric" placeholder="6-digit OTP">
              <button class="button button-primary button-small" type="button" id="verifyRegOtpBtn">${t("verifyOtpBtn")}</button>
            </div>
            <div class="form-hint" id="regOtpHint"></div>
          </div>
        ` : ""}
        <div class="form-field full"><label for="authProfilePhoto">${language === "te" ? "ప్రొఫైల్ ఫోటో (ఐచ్ఛికం)" : "Profile photo (optional)"}</label><input id="authProfilePhoto" name="profilePhoto" type="file" accept="image/*" data-preview-target="authProfilePreview"><div class="image-preview" id="authProfilePreview"></div></div>
        <div class="form-field"><label for="authEmail">Email ${role === "seller" ? "*" : "(optional)"}</label><input id="authEmail" name="email" type="email" ${role === "seller" ? "required" : ""} autocomplete="email"></div>
        <div class="form-field"><label for="authVillage">${t("villageName")} ${isBuyer ? "(optional)" : "*"}</label><input id="authVillage" name="village" ${isBuyer ? "" : "required"} autocomplete="address-level2"></div>
        <div class="form-field"><label for="authDistrict">${language === "te" ? "జిల్లా" : "District"} ${isBuyer ? "(optional)" : "*"}</label><input id="authDistrict" name="district" ${isBuyer ? "" : "required"} autocomplete="address-level1"></div>
        <div class="form-field"><label for="authAddress">${language === "te" ? "చిరునామా" : "Address"} ${role === "seller" ? "*" : "(optional)"}</label><input id="authAddress" name="address" ${role === "seller" ? "required" : ""} autocomplete="street-address"></div>
        ${role === "seller" ? `
          <div class="form-field"><label for="authBusinessName">${language === "te" ? "దుకాణం పేరు *" : "Business / shop name *"}</label><input id="authBusinessName" name="businessName" required></div>
          <div class="form-field"><label for="authBusinessCategory">${language === "te" ? "వ్యాపార వర్గం *" : "Business category *"}</label><select id="authBusinessCategory" name="businessCategory" required>${categories.map(category => `<option value="${escapeHtml(category.name)}">${escapeHtml(category.label)}</option>`).join("")}</select></div>
        ` : ""}
        ${role === "delivery_partner" ? `
          <div class="form-field"><label for="authVehicleType">${t("vehicleType")} *</label>
            <select id="authVehicleType" name="vehicleType" required>
              <option value="Bike">Bike / Motorcycle</option>
              <option value="Scooter">Scooter</option>
              <option value="Bicycle">Bicycle</option>
              <option value="Auto">Auto</option>
              <option value="Van">Mini Van</option>
            </select>
          </div>
          <div class="form-field"><label for="authVehicleNumber">${t("vehicleNumber")}</label><input id="authVehicleNumber" name="vehicleNumber" placeholder="AP-05-XX-1234"></div>
          <div class="form-field full"><label for="authServiceArea">${t("serviceArea")} *</label><input id="authServiceArea" name="serviceArea" required placeholder="e.g., Kothapalli, Maddur, Chennur"></div>
        ` : ""}
        <div class="form-field full"><label for="authPassword">${language === "te" ? "పాస్‌వర్డ్ * (కనీసం 8 అక్షరాలు)" : "Password * (at least 8 characters)"}</label><input id="authPassword" name="password" type="password" required minlength="8" autocomplete="new-password"></div>
      </div>`;

    const fields = signup ? registerFields : forgot ? `
      <div class="form-field"><label for="authIdentity">${language === "te" ? "నమోదైన మొబైల్ నంబర్ *" : "Registered mobile number or email *"}</label>
        <div class="otp-input-row">
          <input id="authIdentity" name="identity" required autocomplete="username">
          <button class="button button-outline button-small" type="button" id="sendResetOtpBtn">${t("sendOtpBtn")}</button>
        </div>
      </div>
      <div class="form-field otp-box hidden" id="resetOtpBox">
        <label for="resetOtpInput">${t("otpCodeLabel")} *</label>
        <input id="resetOtpInput" name="otpCode" required maxlength="6" inputmode="numeric" placeholder="6-digit OTP">
        <div class="form-hint" id="resetOtpHint"></div>
      </div>
      <div class="form-field"><label for="authPassword">New password * (at least 8 characters)</label><input id="authPassword" name="password" type="password" required minlength="8" autocomplete="new-password"></div>` : `
      <div class="form-field"><label for="authIdentity">${language === "te" ? "యూజర్‌నేమ్ / ఇమెయిల్ / మొబైల్ *" : "Username, email, or mobile *"}</label><input id="authIdentity" name="identity" required autocomplete="username" placeholder="e.g., ${escapeHtml((SAMPLE_ACCOUNTS[role] && SAMPLE_ACCOUNTS[role].username) || "")} (or email / mobile)"></div>
      <div class="form-field"><label for="authPassword">${language === "te" ? "పాస్‌వర్డ్ *" : "Password *"}</label><input id="authPassword" name="password" type="password" required autocomplete="current-password"></div>
      ${role !== "admin" ? `<button class="auth-forgot-link" type="button" id="forgotPasswordButton">Forgot password?</button>` : ""}`;

    const roleDemo = DEMO_ACCOUNTS[role];
    const roleSample = SAMPLE_ACCOUNTS[role];
    const sampleBoxHtml = !signup && !forgot && roleDemo ? `
      <div class="demo-role-box">
        <div class="demo-role-head"><strong>${escapeHtml(t("demoCredsTitle"))} — ${escapeHtml(roleDemo.title)}</strong></div>
        <div class="demo-role-creds">
          <span>Username: <code>${escapeHtml(roleDemo.username)}</code> · Email: <code>${escapeHtml(roleDemo.email)}</code></span>
          <span>Password: <code>${escapeHtml(roleDemo.password)}</code></span>
          ${roleSample ? `<span>Sample Login: <code>${escapeHtml(roleSample.username)}</code> / <code>${escapeHtml(roleSample.password)}</code></span>` : ""}
        </div>
        <div class="demo-role-actions">
          <button class="button button-primary button-small" type="button" data-demo-login="${escapeHtml(role)}">⚡ ${escapeHtml(t("instantDemoLogin"))}</button>
          <button class="small-action" type="button" id="fillDemoCredsBtn" data-role="${escapeHtml(role)}">${escapeHtml(t("fillDemoCreds"))}</button>
          ${roleSample ? `<button class="small-action" type="button" id="fillSampleCredsBtn" data-role="${escapeHtml(role)}">Fill Sample Login</button>` : ""}
        </div>
      </div>` : "";

    const modeTabsHtml = !forgot && role !== "admin" ? `
      <div class="auth-mode-tabs" role="tablist" aria-label="Account Mode">
        <button type="button" class="auth-mode-tab ${!signup ? "active" : ""}" data-auth-action="login" data-role="${escapeHtml(role)}" role="tab" aria-selected="${!signup}">${escapeHtml(t("signIn"))}</button>
        <button type="button" class="auth-mode-tab ${signup ? "active" : ""}" data-auth-action="register" data-role="${escapeHtml(role)}" role="tab" aria-selected="${signup}">${language === "te" ? "కొత్త ఖాతా" : "Create Account"}</button>
      </div>` : "";

    openModal(`<div class="eyebrow"><span class="eyebrow-line"></span> ${escapeHtml(roleName.toUpperCase())}</div>
      <h2 id="modalTitle">${signup ? `${roleName}` : forgot ? "Reset password" : `${roleName} ${t("signIn")}`}</h2>
      ${modeTabsHtml}
      <p class="modal-lead">${signup ? (language === "te" ? "మీ వివరాలు నమోదు చేసి ఖాతాను సృష్టించండి." : "Register with your details to get started.") : forgot ? "Enter your identifier and choose a new password." : (language === "te" ? "మీ డ్యాష్‌బోర్డ్‌ను తెరవడానికి లాగిన్ అవ్వండి." : "Sign in to access your dashboard.")}</p>
      <div class="auth-error-banner hidden" id="authFormError" role="alert"></div>
      <form id="authForm" data-mode="${mode}" data-role="${role}">${fields}<button class="button button-primary form-submit" type="submit">${signup ? (language === "te" ? "ఖాతా సృష్టించండి" : "Create account") : forgot ? "Save new password" : t("signIn")} <span aria-hidden="true">→</span></button></form>
      ${sampleBoxHtml}
      <p class="form-switch"><button type="button" id="authSwitch" data-role="${role}">${signup ? "Already registered? Sign in" : forgot ? "Back to sign in" : "Switch Role (Buyer / Seller / Delivery Partner / Admin)"}</button>
      ${!signup && !forgot && role !== "admin" ? ` · <button type="button" id="authRegister" data-role="${role}">${language === "te" ? "కొత్త ఖాతా" : "Create account"}</button>` : ""}</p>`);

    if (signup && prefillIdentity) {
      const val = String(prefillIdentity).trim();
      if (val.includes("@") && $("#authEmail")) {
        $("#authEmail").value = val;
      } else if (/^[0-9+() \-]{6,18}$/.test(val) && $("#authPhone")) {
        $("#authPhone").value = val;
      }
    }
  }

  function requireRole(role, message) {
    if (!currentUser) {
      authModal("chooser");
      toast(message || "Sign in to continue.");
      return false;
    }
    if (currentUser.role !== role) {
      toast(message || `This action is for ${role.replace("_", " ")} accounts.`, true);
      return false;
    }
    return true;
  }

  function setAuthError(message, options = {}) {
    const errBox = $("#authFormError");
    if (!errBox) return;
    if (!message) {
      errBox.innerHTML = "";
      errBox.classList.add("hidden");
      return;
    }
    const showCreateTip = /no account found/i.test(message) && options.role && options.role !== "admin";
    const createTipHtml = showCreateTip
      ? `<div class="auth-error-tip">${language === "te" ? "కొత్తవారా? ఇంకా ఖాతా లేకపోతే కొత్త ఖాతా సృష్టించండి (మొబైల్ నంబర్ +91 లేకుండా కూడా పనిచేస్తుంది)." : "New user? Switch to Create Account if you haven't registered yet. Mobile login works with or without +91."}</div>
         <div class="auth-error-actions">
           <button class="button button-primary button-small" type="button" data-switch-register-role="${escapeHtml(options.role)}" data-prefill="${escapeHtml(options.identity || "")}">${language === "te" ? "కొత్త ఖాతా సృష్టించండి →" : "Create New Account →"}</button>
         </div>`
      : "";
    errBox.innerHTML = `<div>${escapeHtml(message)}</div>${createTipHtml}`;
    errBox.classList.remove("hidden");
  }

  async function performDemoLogin(role) {
    try {
      setAuthError("");
      stopGpsSharing();
      const res = await apiFetch("/api/auth/demo", {
        method: "POST",
        body: JSON.stringify({ role })
      });
      setToken(res.token);
      currentUser = res.user;
      buyerTab = "home";
      adminOrderFilter = "all";
      closeModal();
      await refreshState(true);
      showDashboard(true);
      toast(`Signed in as ${currentUser.name} (${currentUser.role.replace("_", " ")}).`);
    } catch (err) {
      setAuthError(err.message || "Demo sign-in failed.");
      toast(err.message, true);
    }
  }

  async function loginForm(form) {
    const data = new FormData(form);
    const identity = String(data.get("identity") || "").trim();
    const password = String(data.get("password") || "");
    const role = form.dataset.role;
    setAuthError("");
    try {
      const res = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ identity, password, role })
      });
      stopGpsSharing();
      setToken(res.token);
      currentUser = res.user;
      buyerTab = "home";
      adminOrderFilter = "all";
      closeModal();
      await refreshState(true);
      showDashboard(true);
      toast(`Welcome back, ${currentUser.name}.`);
    } catch (error) {
      setAuthError(error.message || "Login failed. Check your credentials.", { role, identity });
      toast(error.message, true);
    }
  }

  async function registerForm(form) {
    const data = new FormData(form);
    const role = form.dataset.role;
    const phone = String(data.get("phone") || "").trim();
    setAuthError("");
    if (role === "customer") {
      if (!activeOtpState.verified || activeOtpState.purpose !== "register" || activeOtpState.phone !== phone) {
        const msg = "Please send and verify your mobile OTP before registering.";
        setAuthError(msg);
        toast(msg, true);
        return;
      }
    }
    try {
      const photoFile = form.querySelector('[name="profilePhoto"]')?.files[0];
      const profilePhoto = photoFile ? await readImageFile(photoFile) : "";
      const payload = {
        role,
        otpId: activeOtpState.otpId || "",
        name: String(data.get("name") || "").trim(),
        phone,
        email: String(data.get("email") || "").trim(),
        village: String(data.get("village") || "").trim(),
        district: String(data.get("district") || "").trim(),
        address: String(data.get("address") || "").trim(),
        password: String(data.get("password") || ""),
        profilePhoto,
        businessName: String(data.get("businessName") || "").trim(),
        businessCategory: String(data.get("businessCategory") || "Grocery"),
        vehicleType: String(data.get("vehicleType") || "Bike"),
        vehicleNumber: String(data.get("vehicleNumber") || "").trim(),
        serviceArea: String(data.get("serviceArea") || "").trim()
      };
      const res = await apiFetch("/api/auth/register", {
        method: "POST",
        body: JSON.stringify(payload)
      });
      activeOtpState = { otpId: "", phone: "", verified: false, purpose: "", preview: "" };
      setToken(res.token);
      currentUser = res.user;
      closeModal();
      await refreshState(true);
      showDashboard();
      toast(role === "seller"
        ? "Seller account created. Your listing is pending admin approval."
        : role === "delivery_partner"
          ? "Delivery Partner account created and ready for deliveries!"
          : "Buyer account created and verified!");
    } catch (error) {
      setAuthError(error.message || "Could not create your account.");
      toast(error.message || "Could not create your account.", true);
    }
  }

  async function resetPasswordForm(form) {
    const data = new FormData(form);
    if (!activeOtpState.otpId || activeOtpState.purpose !== "reset") {
      toast("Please send OTP to your registered mobile first.", true);
      return;
    }
    try {
      await apiFetch("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({
          identity: String(data.get("identity") || "").trim(),
          otpId: activeOtpState.otpId,
          code: String(data.get("otpCode") || "").trim(),
          password: String(data.get("password") || ""),
          role: form.dataset.role
        })
      });
      activeOtpState = { otpId: "", phone: "", verified: false, purpose: "", preview: "" };
      authModal("login", form.dataset.role);
      toast("Password reset successful! Sign in with your new password.");
    } catch (error) {
      toast(error.message, true);
    }
  }

  function readImageFile(file) {
    if (!file) return Promise.resolve("");
    if (!file.type.startsWith("image/")) return Promise.reject(new Error("Please choose an image file."));
    if (file.size > 400 * 1024) return Promise.reject(new Error("Each uploaded image must be smaller than 400 KB."));
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("The selected image could not be read."));
      reader.readAsDataURL(file);
    });
  }

  function sellerBusiness() {
    if (!currentUser || currentUser.role !== "seller") return null;
    return businesses.find(business => business.userId === currentUser.id) ||
      businesses.find(business => business.id === currentUser.businessId) || null;
  }

  function openBusinessSetup(existing = null) {
    if (!requireRole("seller", "Only a signed-in seller can edit a business listing.")) return;
    if (existing && existing.userId !== currentUser.id) {
      toast("You can only edit your own business listing.", true);
      return;
    }
    const edit = Boolean(existing);
    const existingGallery = existing ? (existing.gallery || []).filter(photo => photo && photo !== existing.image) : [];
    const optionRows = categories.map(category => `<option value="${escapeHtml(category.name)}" ${existing && existing.category === category.name ? "selected" : ""}>${escapeHtml(category.label)}</option>`).join("");
    const preview = (src, alt) => src ? `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}">` : "";
    openModal(`<div class="eyebrow"><span class="eyebrow-line"></span> ${edit ? "YOUR BUSINESS PROFILE" : "JOIN YOUR VILLAGE MARKET"}</div><h2 id="modalTitle">${edit ? "Update your business details." : "Create your seller profile."}</h2>
      <form id="businessForm" data-business-id="${edit ? escapeHtml(existing.id) : ""}">
        <div class="form-grid seller-form-grid">
          <div class="form-field"><label for="businessOwner">Seller full name *</label><input id="businessOwner" name="owner" required value="${escapeHtml(existing ? existing.owner : currentUser.name)}"></div>
          <div class="form-field"><label for="businessName">Business / shop name *</label><input id="businessName" name="name" required value="${escapeHtml(existing ? existing.name : "")}"></div>
          <div class="form-field full"><label for="sellerPhotoUpload">Seller profile photo</label><input id="sellerPhotoUpload" name="sellerPhoto" type="file" accept="image/*" data-preview-target="sellerPhotoPreview"><div class="image-preview" id="sellerPhotoPreview">${preview(existing && existing.sellerPhoto || currentUser.profilePhoto, "Seller photo")}</div></div>
          <div class="form-field"><label for="businessCategory">Business category *</label><select id="businessCategory" name="category" required>${optionRows}</select></div>
          <div class="form-field"><label for="businessExperience">Years of experience</label><input id="businessExperience" name="experience" type="number" min="0" max="100" value="${escapeHtml(existing && existing.experience || "")}"></div>
          <div class="form-field full"><label for="businessDescription">Business description *</label><textarea id="businessDescription" name="description" required maxlength="700">${escapeHtml(existing && existing.description || "")}</textarea></div>
          <div class="form-field"><label for="shopFrontUpload">Shop front photo</label><input id="shopFrontUpload" name="shopFront" type="file" accept="image/*" data-preview-target="shopFrontPreview"><div class="image-preview" id="shopFrontPreview">${preview(existing && existing.image, "Shop front")}</div></div>
          <div class="form-field"><label for="shopGalleryUpload">Additional shop photos (up to 4)</label><input id="shopGalleryUpload" name="gallery" type="file" accept="image/*" multiple data-preview-target="shopGalleryPreview"><div class="image-preview image-preview-row" id="shopGalleryPreview">${existingGallery.map((src, index) => preview(src, `Shop photo ${index + 1}`)).join("")}</div></div>
          <div class="form-field"><label for="businessPhone">Mobile number *</label><input id="businessPhone" name="phone" required value="${escapeHtml(existing && existing.phone || currentUser.phone || "")}"></div>
          <div class="form-field"><label for="businessWhatsapp">WhatsApp number</label><input id="businessWhatsapp" name="whatsapp" value="${escapeHtml(existing && existing.whatsapp || currentUser.phone || "")}"></div>
          <div class="form-field full"><label for="businessEmail">Email address (optional)</label><input id="businessEmail" name="email" type="email" value="${escapeHtml(existing && existing.email || currentUser.email || "")}"></div>
          <div class="form-field"><label for="businessVillage">Village name *</label><input id="businessVillage" name="village" required value="${escapeHtml(existing && existing.village || currentUser.village || "")}"></div>
          <div class="form-field"><label for="businessMandal">Mandal *</label><input id="businessMandal" name="mandal" required value="${escapeHtml(existing && existing.mandal || "")}"></div>
          <div class="form-field"><label for="businessDistrict">District *</label><input id="businessDistrict" name="district" required value="${escapeHtml(existing && existing.district || "")}"></div>
          <div class="form-field full"><label for="businessAddress">Complete shop address *</label><textarea id="businessAddress" name="address" required maxlength="250">${escapeHtml(existing && existing.address || "")}</textarea></div>
          <div class="form-field full"><label for="businessMaps">Google Maps location link (optional)</label><input id="businessMaps" name="mapsUrl" type="url" value="${escapeHtml(existing && existing.mapsUrl || "")}" placeholder="https://maps.google.com/..."></div>
          <div class="form-field"><label for="businessOpening">Opening time</label><input id="businessOpening" name="openingTime" type="time" value="${escapeHtml(existing && existing.openingTime || "")}"></div>
          <div class="form-field"><label for="businessClosing">Closing time</label><input id="businessClosing" name="closingTime" type="time" value="${escapeHtml(existing && existing.closingTime || "")}"></div>
          <div class="form-field full"><label for="businessServices">Available services</label><textarea id="businessServices" name="services" maxlength="500">${escapeHtml(existing && existing.services ? existing.services.join(", ") : "")}</textarea></div>
        </div>
        <button class="button button-primary form-submit" type="submit">${edit ? "Save business profile" : "Submit seller registration"} <span aria-hidden="true">→</span></button>
      </form>`);
  }

  async function saveBusinessForm(form) {
    if (!requireRole("seller")) return;
    const data = new FormData(form);
    const existingId = form.dataset.businessId;
    const existing = existingId ? businessFor(existingId) : null;
    const galleryFiles = [...form.querySelector('[name="gallery"]').files];
    const existingGallery = existing ? (existing.gallery || []).filter(photo => photo && photo !== existing.image) : [];
    if (galleryFiles.length + existingGallery.length > 4) {
      toast("Up to four additional shop photos are allowed.", true);
      return;
    }
    try {
      const sellerPhoto = await readImageFile(form.querySelector('[name="sellerPhoto"]').files[0]);
      const shopFront = await readImageFile(form.querySelector('[name="shopFront"]').files[0]);
      const galleryUploads = await Promise.all(galleryFiles.map(readImageFile));
      const payload = {
        name: String(data.get("name")).trim(),
        category: String(data.get("category")),
        owner: String(data.get("owner")).trim(),
        sellerPhoto: sellerPhoto || (existing && existing.sellerPhoto) || undefined,
        image: shopFront || (existing && existing.image) || undefined,
        gallery: galleryUploads.length ? [...existingGallery, ...galleryUploads] : existingGallery,
        description: String(data.get("description")).trim(),
        phone: String(data.get("phone")).trim(),
        whatsapp: String(data.get("whatsapp") || "").trim(),
        email: String(data.get("email") || "").trim(),
        village: String(data.get("village")).trim(),
        mandal: String(data.get("mandal")).trim(),
        district: String(data.get("district")).trim(),
        address: String(data.get("address")).trim(),
        mapsUrl: String(data.get("mapsUrl") || "").trim(),
        openingTime: String(data.get("openingTime") || ""),
        closingTime: String(data.get("closingTime") || ""),
        experience: String(data.get("experience") || ""),
        services: String(data.get("services") || "").split(/[,\n]/).map(s => s.trim()).filter(Boolean)
      };
      if (existingId) {
        await apiFetch(`/api/businesses/${encodeURIComponent(existingId)}`, { method: "PUT", body: JSON.stringify(payload) });
      } else {
        await apiFetch("/api/businesses", { method: "POST", body: JSON.stringify(payload) });
      }
      closeModal();
      await refreshState(true);
      showDashboard();
      toast(existing ? "Business profile updated." : "Business submitted for admin approval.");
    } catch (error) {
      toast(error.message || "Could not save business profile.", true);
    }
  }

  function showDashboard(instantScroll = false) {
    if (!currentUser) {
      toast("Sign in to open your dashboard.", true);
      return;
    }
    closeCategoryPage(false);
    $("#sellerProfile")?.classList.add("hidden");
    $("#dashboard").classList.remove("hidden");
    renderHeader();
    renderDashboard();
    $("#dashboard").scrollIntoView({ behavior: instantScroll ? "auto" : "smooth", block: "start" });
  }
  function hideDashboard() {
    $("#dashboard").classList.add("hidden");
  }

  function beginSellerFlow() {
    if (currentUser && currentUser.role === "seller") {
      if (sellerBusiness()) showDashboard();
      else openBusinessSetup();
      return;
    }
    if (currentUser) {
      toast("Sign out of your current account before registering a seller account.", true);
      return;
    }
    authModal("register", "seller");
  }

  function beginPartnerFlow() {
    if (currentUser && currentUser.role === "delivery_partner") {
      showDashboard();
      return;
    }
    if (currentUser) {
      authModal("chooser");
      toast("Sign out first to switch to a Delivery Partner account.");
      return;
    }
    authModal("register", "delivery_partner");
  }

  function renderDashboard() {
    if (!currentUser) return;
    const role = currentUser.role;
    const titleMap = {
      admin: t("adminDashboard"),
      seller: `${t("sellerDashboard")} · ${currentUser.name.split(" ")[0]}`,
      delivery_partner: `${t("partnerDashboard")} · ${currentUser.name.split(" ")[0]}`,
      customer: `${t("customerDashboard")} · ${currentUser.name.split(" ")[0]}`
    };
    const subtitleMap = {
      admin: language === "te" ? "విక్రేతలు, డెలివరీ పార్ట్నర్లు, ఛార్జీలు & అన్ని ఆర్డర్లను నిర్వహించండి." : "Manage sellers, delivery partners, delivery charges, and all orders.",
      seller: language === "te" ? "ఉత్పత్తులు, డెలివరీ ఛార్జీలు మరియు కస్టమర్ ఆర్డర్లను నిర్వహించండి." : "Manage your products, delivery charges, and customer orders.",
      delivery_partner: language === "te" ? "కేటాయించిన డెలివరీలు, కస్టమర్ చిరునామా & స్టేటస్ అప్‌డేట్లు." : "View assigned deliveries, accept requests, and update live delivery status.",
      customer: language === "te" ? "మీ ఆర్డర్లను రియల్-టైమ్‌లో ట్రాక్ చేయండి." : "Track your orders in real time and manage saved shops."
    };
    $("#dashboardTitle").textContent = titleMap[role] || "Dashboard";
    $("#dashboardSubtitle").textContent = subtitleMap[role] || "";
    const content = $("#dashboardContent");
    if (role === "admin") renderAdmin(content);
    else if (role === "seller") renderSeller(content);
    else if (role === "delivery_partner") renderDeliveryPartner(content);
    else renderCustomer(content);

    if (currentUser.isDemo) {
      const demoBanner = document.createElement("div");
      demoBanner.className = "demo-mode-banner";
      demoBanner.innerHTML = `
        <div class="demo-banner-copy">
          <strong>🎭 ${t("demoModeBannerTitle")}${staticDemoMode ? " · Static / Netlify Mode" : ""}</strong>
          <span>${t("demoModeBannerDesc")}</span>
        </div>
        <div class="demo-banner-actions">
          <button type="button" class="small-action ${role === "customer" ? "primary-mini" : ""}" data-demo-login="customer">${t("demoCustomerBtn")}</button>
          <button type="button" class="small-action ${role === "seller" ? "primary-mini" : ""}" data-demo-login="seller">${t("demoSellerBtn")}</button>
          <button type="button" class="small-action ${role === "delivery_partner" ? "primary-mini" : ""}" data-demo-login="delivery_partner">${t("demoPartnerBtn")}</button>
          <button type="button" class="small-action ${role === "admin" ? "primary-mini" : ""}" data-demo-login="admin">${t("openAdminDemo")}</button>
          <button type="button" class="small-action" id="resetDemoDataBtn">↻ ${t("resetDemoData")}</button>
          <button type="button" class="small-action danger" id="demoBannerLogoutBtn">↪ ${t("headerLogout")}</button>
        </div>`;
      content.prepend(demoBanner);
    }
  }

  function dashboardIdentity(label, heading, detail, photo, action) {
    return `<div class="account-overview">
      <img class="account-avatar" src="${escapeHtml(photo || "assets/farming.jpg")}" alt="${escapeHtml(label)}">
      <div class="account-overview-copy"><span>${escapeHtml(label)}</span><strong>${escapeHtml(heading)}</strong><p>${escapeHtml(detail)}</p></div>
      ${action || ""}
    </div>`;
  }

  function statusBadgeClass(status) {
    if (isCompletedOrder(status)) return "status-pill status-delivered";
    if (status === "Rejected" || status === "Cancelled" || status === "Delivery Failed") return "status-pill status-danger";
    if (status === "Order Placed") return "status-pill pending";
    return "status-pill status-active";
  }

  function normalizeStepStatus(status) {
    if (status === "Order Confirmed" || status === "Seller Confirmed") return "Seller Confirmed";
    if (status === "Seller Accepted") return "Order Placed";
    if (status === "Delivery Partner Accepted" || status === "Delivery Accepted") return "Delivery Accepted";
    if (status === "Preparing" || status === "Preparing Order") return "Seller Preparing Order";
    if (status === "On the Way" || status === "Shipped / On the Way") return "Shipped / On the Way";
    if (status === "Arriving Soon") return "Out for Delivery";
    if (status === "Rejected") return "Cancelled";
    return status;
  }

  function formatAgo(iso) {
    if (!iso) return "";
    const sec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (sec < 60) return `${sec}s ago`;
    const min = Math.floor(sec / 60);
    if (min < 60) return `${min}m ago`;
    return `${Math.floor(min / 60)}h ago`;
  }

  function stopGpsSharing() {
    if (gpsWatchId !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(gpsWatchId);
    }
    gpsWatchId = null;
    gpsActiveOrderId = "";
    gpsErrorMsg = "";
  }

  function beginGpsWatch(orderId) {
    if (!navigator.geolocation) {
      gpsErrorMsg = "Geolocation is not supported by this browser.";
      toast(gpsErrorMsg, true);
      renderDashboard();
      return;
    }
    if (gpsWatchId !== null && gpsActiveOrderId === orderId) return;
    stopGpsSharing();
    gpsActiveOrderId = orderId;
    gpsErrorMsg = "";

    const sendCoords = async pos => {
      const { latitude: lat, longitude: lng, accuracy, heading, speed } = pos.coords;
      gpsLastCoords = { lat, lng, accuracy, updatedAt: new Date().toISOString() };
      const nowMs = Date.now();
      if (nowMs - gpsLastSentAt < 3500) return;
      gpsLastSentAt = nowMs;
      try {
        const res = await apiFetch(`/api/orders/${encodeURIComponent(orderId)}/location`, {
          method: "POST",
          body: JSON.stringify({ lat, lng, accuracy, heading, speed })
        });
        gpsErrorMsg = "";
        if (res.order) {
          orders = orders.map(o => o.id === orderId ? res.order : o);
        }
        if (currentUser && currentUser.role === "delivery_partner") renderDashboard();
      } catch (err) {
        gpsErrorMsg = err.message || "Network error sending GPS location. Will retry automatically.";
        if (String(err.message || "").includes("stopped")) {
          stopGpsSharing();
        }
        if (currentUser && currentUser.role === "delivery_partner") renderDashboard();
      }
    };

    gpsWatchId = navigator.geolocation.watchPosition(
      sendCoords,
      err => {
        if (err.code === 1) {
          gpsErrorMsg = "Location permission denied. Enable GPS/location permission in browser settings and retry.";
          stopGpsSharing();
          gpsErrorMsg = "Location permission denied. Enable GPS/location permission in browser settings and retry.";
        } else if (err.code === 2) {
          gpsErrorMsg = "GPS is disabled or unavailable on this device. Turn on device Location/GPS and retry.";
        } else {
          gpsErrorMsg = "GPS signal timed out. Move outdoors or retry.";
        }
        toast(gpsErrorMsg, true);
        if (currentUser && currentUser.role === "delivery_partner") renderDashboard();
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
    if (currentUser && currentUser.role === "delivery_partner") renderDashboard();
  }

  function requestGpsSharingWithExplanation(orderId) {
    if (gpsPermissionExplained) {
      beginGpsWatch(orderId);
      return;
    }
    openModal(`<div class="eyebrow"><span class="eyebrow-line"></span> LIVE GPS PERMISSION</div>
      <h2 id="modalTitle">${t("startGpsSharing")}</h2>
      <p class="modal-lead">${t("gpsPermissionWhy")}</p>
      <div class="action-row">
        <button class="button button-primary" type="button" id="confirmAllowGpsBtn" data-gps-order-id="${escapeHtml(orderId)}">Allow & Start GPS Sharing</button>
        <button class="button button-outline" type="button" id="cancelGpsModalBtn">Not now</button>
      </div>`);
  }

  async function fetchOsrmRoute(lat1, lng1, lat2, lng2) {
    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${lng1},${lat1};${lng2},${lat2}?overview=full&geometries=geojson`;
      const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
      if (!res.ok) return null;
      const data = await res.json();
      if (data.routes && data.routes[0]) {
        const route = data.routes[0];
        return {
          coords: route.geometry.coordinates.map(([lon, lat]) => [lat, lon]),
          distanceKm: Math.round((route.distance / 1000) * 100) / 100,
          etaMinutes: Math.max(1, Math.round(route.duration / 60))
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  async function initBuyerLiveMap(order) {
    const mapEl = document.getElementById("buyerLiveMap");
    if (!mapEl || typeof window.L === "undefined") return;
    if (buyerMapInstance) {
      buyerMapInstance.remove();
      buyerMapInstance = null;
      buyerPartnerMarker = null;
      buyerRouteLayer = null;
    }

    const hasPartner = order.partnerLat !== null && order.partnerLng !== null;
    const hasDest = order.customerLat !== null && order.customerLng !== null;
    const hasSeller = order.sellerLat !== null && order.sellerLng !== null;

    if (!hasPartner && !hasDest && !hasSeller) {
      mapEl.innerHTML = `<div class="map-empty-state"><strong>Waiting for live GPS signal.</strong><span>Destination coordinates or delivery partner GPS will appear here automatically once sharing starts.</span></div>`;
      return;
    }

    const center = hasPartner ? [order.partnerLat, order.partnerLng] : hasDest ? [order.customerLat, order.customerLng] : [order.sellerLat, order.sellerLng];
    buyerMapInstance = window.L.map(mapEl).setView(center, 14);
    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19
    }).addTo(buyerMapInstance);

    const bounds = [];
    if (hasDest) {
      const destMarker = window.L.marker([order.customerLat, order.customerLng]).addTo(buyerMapInstance);
      destMarker.bindPopup(`<b>📍 Delivery Destination</b><br>${escapeHtml(order.deliveryAddress)}, ${escapeHtml(order.villageName)}`);
      bounds.push([order.customerLat, order.customerLng]);
    }
    if (hasSeller) {
      const sellerMarker = window.L.marker([order.sellerLat, order.sellerLng]).addTo(buyerMapInstance);
      sellerMarker.bindPopup(`<b>🏪 ${escapeHtml(order.businessName)}</b><br>${escapeHtml(order.sellerVillage)}`);
      bounds.push([order.sellerLat, order.sellerLng]);
    }
    if (hasPartner) {
      const partnerIcon = window.L.divIcon({
        className: "gps-rider-pin",
        html: "🛵",
        iconSize: [34, 34],
        iconAnchor: [17, 17]
      });
      buyerPartnerMarker = window.L.marker([order.partnerLat, order.partnerLng], { icon: partnerIcon }).addTo(buyerMapInstance);
      buyerPartnerMarker.bindPopup(`<b>${escapeHtml(order.deliveryPartner ? order.deliveryPartner.name : "Delivery Partner")}</b><br>Updated ${formatAgo(order.partnerLocationUpdatedAt)}`).openPopup();
      bounds.push([order.partnerLat, order.partnerLng]);
    }

    if (hasPartner && hasDest) {
      const osrm = await fetchOsrmRoute(order.partnerLat, order.partnerLng, order.customerLat, order.customerLng);
      if (buyerMapInstance) {
        if (osrm) {
          buyerRouteLayer = window.L.polyline(osrm.coords, { color: "#183d2d", weight: 5, opacity: 0.85 }).addTo(buyerMapInstance);
          const distEl = $("#liveDistVal");
          const etaEl = $("#liveEtaVal");
          if (distEl) distEl.textContent = `${osrm.distanceKm} km`;
          if (etaEl) etaEl.textContent = `${osrm.etaMinutes} min`;
        } else {
          buyerRouteLayer = window.L.polyline([[order.partnerLat, order.partnerLng], [order.customerLat, order.customerLng]], { color: "#183d2d", weight: 4, dashArray: "8 8" }).addTo(buyerMapInstance);
        }
      }
    }

    if (bounds.length > 1 && buyerMapInstance) {
      buyerMapInstance.fitBounds(bounds, { padding: [36, 36] });
    }
  }

  async function updateLiveMapMarker(orderId, loc) {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    if (buyerTab === "track" && buyerMapInstance && (trackedOrderId === orderId || (!trackedOrderId && orders[0]?.id === orderId))) {
      if (buyerPartnerMarker) {
        buyerPartnerMarker.setLatLng([loc.lat, loc.lng]);
      } else {
        await initBuyerLiveMap(order);
        return;
      }
      const distEl = $("#liveDistVal");
      const etaEl = $("#liveEtaVal");
      const updEl = $("#liveUpdatedVal");
      if (distEl && loc.remainingDistanceKm !== null && loc.remainingDistanceKm !== undefined) distEl.textContent = `${loc.remainingDistanceKm} km`;
      if (etaEl && loc.etaMinutes !== null && loc.etaMinutes !== undefined) etaEl.textContent = `${loc.etaMinutes} min`;
      if (updEl) updEl.textContent = formatAgo(loc.updatedAt);
      if (order.customerLat !== null && order.customerLng !== null) {
        const osrm = await fetchOsrmRoute(loc.lat, loc.lng, order.customerLat, order.customerLng);
        if (osrm && buyerMapInstance) {
          if (buyerRouteLayer) buyerMapInstance.removeLayer(buyerRouteLayer);
          buyerRouteLayer = window.L.polyline(osrm.coords, { color: "#183d2d", weight: 5, opacity: 0.85 }).addTo(buyerMapInstance);
          if (distEl) distEl.textContent = `${osrm.distanceKm} km`;
          if (etaEl) etaEl.textContent = `${osrm.etaMinutes} min`;
        }
      }
    }
  }

  function initAdminLiveMap() {
    const mapEl = document.getElementById("adminLiveMap");
    if (!mapEl || typeof window.L === "undefined") return;
    if (adminMapInstance) {
      adminMapInstance.remove();
      adminMapInstance = null;
    }
    const activeWithGps = orders.filter(o =>
      !["Delivered", "Cancelled", "Delivery Failed", "Rejected"].includes(o.status) &&
      o.partnerLat !== null && o.partnerLng !== null
    );
    const activeWithDest = orders.filter(o =>
      !["Delivered", "Cancelled", "Delivery Failed", "Rejected"].includes(o.status) &&
      o.customerLat !== null && o.customerLng !== null
    );

    if (!activeWithGps.length && !activeWithDest.length) {
      mapEl.innerHTML = `<div class="map-empty-state"><strong>No live GPS coordinates broadcast yet.</strong><span>Active delivery partner locations will appear here automatically once a partner starts sharing GPS.</span></div>`;
      return;
    }

    const firstCoord = activeWithGps[0]
      ? [activeWithGps[0].partnerLat, activeWithGps[0].partnerLng]
      : [activeWithDest[0].customerLat, activeWithDest[0].customerLng];
    adminMapInstance = window.L.map(mapEl).setView(firstCoord, 12);
    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19
    }).addTo(adminMapInstance);

    const bounds = [];
    for (const o of activeWithGps) {
      const icon = window.L.divIcon({ className: "gps-rider-pin", html: "🛵", iconSize: [32, 32], iconAnchor: [16, 16] });
      const marker = window.L.marker([o.partnerLat, o.partnerLng], { icon }).addTo(adminMapInstance);
      marker.bindPopup(`<b>${escapeHtml(o.orderNumber)}</b> · ${escapeHtml(tStatus(o.status))}<br>Partner: ${escapeHtml(o.deliveryPartner ? o.deliveryPartner.name : "Rider")}<br>Updated: ${formatAgo(o.partnerLocationUpdatedAt)}`);
      bounds.push([o.partnerLat, o.partnerLng]);
      if (o.customerLat !== null && o.customerLng !== null) {
        window.L.marker([o.customerLat, o.customerLng]).addTo(adminMapInstance)
          .bindPopup(`<b>📍 ${escapeHtml(o.orderNumber)}</b><br>${escapeHtml(o.customerName)} · ${escapeHtml(o.villageName)}`);
        window.L.polyline([[o.partnerLat, o.partnerLng], [o.customerLat, o.customerLng]], { color: "#183d2d", weight: 3, dashArray: "6 6" }).addTo(adminMapInstance);
        bounds.push([o.customerLat, o.customerLng]);
      }
    }
    if (bounds.length > 1) {
      adminMapInstance.fitBounds(bounds, { padding: [36, 36] });
    }
  }

  async function loadChatMessages(orderId) {
    try {
      const res = await apiFetch(`/api/orders/${encodeURIComponent(orderId)}/messages`);
      const listEl = $("#orderChatMessages");
      if (!listEl) return;
      const msgs = res.messages || [];
      listEl.innerHTML = msgs.length
        ? msgs.map(m => `<div class="chat-bubble ${m.senderId === currentUser.id ? "mine" : ""}">
            <div class="chat-meta"><strong>${escapeHtml(m.senderName)}</strong> <span>${escapeHtml(m.senderRole.replace("_", " "))} · ${formatDateTime(m.createdAt)}</span></div>
            <p>${escapeHtml(m.message)}</p>
          </div>`).join("")
        : `<div class="empty-state"><strong>No messages yet.</strong>Start a conversation about this delivery.</div>`;
      listEl.scrollTop = listEl.scrollHeight;
    } catch (err) {
      toast(err.message, true);
    }
  }

  async function openOrderChatModal(orderId) {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    activeChatOrderId = orderId;
    openModal(`<div class="eyebrow"><span class="eyebrow-line"></span> ORDER CHAT · ${escapeHtml(order.orderNumber)}</div>
      <h2 id="modalTitle">${escapeHtml(order.productName)}</h2>
      <p class="modal-lead">${escapeHtml(order.businessName)} ↔ ${escapeHtml(order.customerName)}${order.deliveryPartner ? ` ↔ ${escapeHtml(order.deliveryPartner.name)}` : ""}</p>
      <div class="chat-messages-box" id="orderChatMessages"><p class="form-hint">Loading messages...</p></div>
      <form id="orderChatForm" data-order-id="${escapeHtml(orderId)}" class="chat-compose-row">
        <input id="orderChatInput" name="message" required maxlength="350" placeholder="Type a message...">
        <button class="button button-primary button-small" type="submit">Send</button>
      </form>`);
    await loadChatMessages(orderId);
  }

  function openDeliveryOtpModal(orderId) {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    openModal(`<div class="eyebrow"><span class="eyebrow-line"></span> COD DELIVERY COMPLETION</div>
      <h2 id="modalTitle">${t("markAsDeliveredBtn")}</h2>
      <p class="modal-lead">${escapeHtml(order.orderNumber)} · ${escapeHtml(order.customerName)} (${escapeHtml(order.customerPhone)})</p>
      <div class="cod-collect-callout">
        <span>${t("codAmountLabel")}</span>
        <strong>${currency(order.totalPrice)}</strong>
        <small>Collect this exact cash amount before completing delivery.</small>
      </div>
      <form id="deliveryOtpForm" data-order-id="${escapeHtml(orderId)}">
        <div class="form-field">
          <label class="checkbox-pill"><input type="checkbox" id="codCollectedCheck" name="codCollected" checked required> I have collected ${currency(order.totalPrice)} cash (COD) from the customer</label>
        </div>
        <div class="form-field">
          <label for="deliveryOtpInput">${t("enterDeliveryOtpPrompt")} (optional)</label>
          <input id="deliveryOtpInput" name="deliveryOtp" maxlength="6" inputmode="numeric" placeholder="Optional 4-digit OTP">
        </div>
        <button class="button button-primary form-submit" type="submit">${t("markAsDeliveredBtn")} & ${t("codCollectedBadge")} ✓</button>
      </form>`);
  }

  function buildMapsLink(explicitUrl, addressText) {
    const valid = validMapUrl(explicitUrl);
    if (valid) return valid;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressText || "")}`;
  }

  function renderOrderTimelineSteps(order) {
    if (order.orderType === "inquiry") return "";
    const steps = order.deliveryOption === "self_pickup" ? SELF_PICKUP_STEPS : HOME_DELIVERY_STEPS;
    let normalized = normalizeStepStatus(order.status);
    if (order.deliveryOption !== "self_pickup" && (normalized === "Seller Preparing Order" || normalized === "Ready for Pickup")) {
      normalized = order.deliveryPartnerId ? "Delivery Partner Assigned" : "Seller Confirmed";
    }
    const isStopped = normalized === "Cancelled" || normalized === "Delivery Failed";
    const currentIndex = steps.indexOf(normalized);

    return `<div class="tracking-stepper">
      ${steps.map((step, idx) => {
        const done = !isStopped && currentIndex >= idx;
        const active = !isStopped && currentIndex === idx;
        return `<div class="tracking-step ${done ? "done" : ""} ${active ? "active" : ""}">
          <span class="tracking-dot">${done ? "✓" : idx + 1}</span>
          <span class="tracking-label">${escapeHtml(tStatus(step))}</span>
        </div>`;
      }).join("")}
    </div>
    ${isStopped ? `<div class="notice error-notice"><strong>${escapeHtml(tStatus(normalized))}:</strong> ${escapeHtml(order.rejectionReason || order.deliveryFailureReason || "")}</div>` : ""}`;
  }

  function renderPriceSummaryLine(order) {
    if (order.orderType === "inquiry") return "";
    const feeLabel = Number(order.deliveryCharge) === 0 ? `${currency(0)} (${t("freeDelivery")})` : currency(order.deliveryCharge);
    return `<div class="order-price-formula">
      <span>${t("productPrice")}: <strong>${currency(order.productTotal)}</strong></span>
      <span>+</span>
      <span>${t("deliveryCharge")}: <strong>${feeLabel}</strong></span>
      <span>=</span>
      <span>${t("totalPrice")}: <strong class="total-highlight">${currency(order.totalPrice)}</strong></span>
    </div>`;
  }

  function renderSellerOrderCard(order) {
    const custPhoneClean = String(order.customerPhone || "").replace(/[^\d+]/g, "");
    const custWa = whatsappNumber(order.customerPhone);
    const isNewOrder = order.status === "Order Placed" || order.status === "Seller Accepted";
    const isAcceptedOnly = order.status === "Seller Accepted";
    const isClosed = isClosedOrder(order.status);
    const nextStatuses = order.deliveryOption === "self_pickup"
      ? ["Seller Confirmed", "Seller Preparing Order", "Ready for Pickup", "Picked Up", "Delivered", "COD Collected", "Cancelled"]
      : ["Seller Confirmed", "Seller Preparing Order", "Ready for Pickup", "Cancelled"];
    const codDone = order.paymentStatus === "cod_collected" || order.status === "COD Collected";

    return `<article class="order-manage-card">
      <div class="order-card-head">
        <div class="order-prod-summary">
          <img class="order-thumb" src="${escapeHtml(order.productImage || "assets/farming.jpg")}" alt="${escapeHtml(order.productName)}" onerror="this.src='assets/farming.jpg'">
          <div>
            <span class="order-id-tag">${escapeHtml(order.orderNumber)} · ${formatDateTime(order.createdAt)}</span>
            <h4>${escapeHtml(order.productName)} <small>(${escapeHtml(order.quantityLabel)})</small></h4>
          </div>
        </div>
        <div class="order-head-badges">
          <span class="status-pill ${order.paymentMethod === "online" ? "status-active" : codDone ? "status-delivered" : "pending"}">${order.paymentMethod === "online" ? "💳 Online Paid" : `💵 ${codDone ? t("codCollectedBadge") : t("codOption")}`}</span>
          <span class="delivery-mode-badge ${order.deliveryOption}">${order.deliveryOption === "home_delivery" ? t("homeDelivery") : t("selfPickup")}</span>
          <span class="${statusBadgeClass(order.status)}">${escapeHtml(tStatus(order.status))}</span>
        </div>
      </div>
      ${renderPriceSummaryLine(order)}
      <div class="order-detail-grid">
        <div class="order-detail-box">
          <strong>${t("customerDetails")}</strong>
          <p>${escapeHtml(order.customerName)} · <a href="tel:${escapeHtml(custPhoneClean)}">${escapeHtml(order.customerPhone)}</a></p>
          ${order.deliveryOption === "home_delivery" ? `
            <p><b>${t("villageName")}:</b> ${escapeHtml(order.villageName)}</p>
            <p><b>${t("fullDeliveryAddress")}:</b> ${escapeHtml(order.deliveryAddress)}</p>
            <p><b>${t("landmark")}:</b> ${escapeHtml(order.landmark)}</p>
            ${order.deliveryInstructions ? `<p><b>${t("deliveryInstructions")}:</b> ${escapeHtml(order.deliveryInstructions)}</p>` : ""}
          ` : `<p><em>${t("selfPickup")}</em></p>`}
          ${order.message ? `<p><b>Note:</b> ${escapeHtml(order.message)}</p>` : ""}
          <div class="inline-contact-actions">
            ${custPhoneClean ? `<a class="small-action" href="tel:${escapeHtml(custPhoneClean)}">📞 ${t("callCustomer")}</a>` : ""}
            ${custWa ? `<a class="small-action" href="https://wa.me/${escapeHtml(custWa)}" target="_blank" rel="noopener">💬 ${t("whatsappCustomer")}</a>` : ""}
          </div>
        </div>
        <div class="order-detail-box">
          <strong>${t("updateOrderStatus")} & Delivery</strong>
          ${order.deliveryPartner ? `
            <p class="partner-inline-pill">🚚 ${escapeHtml(order.deliveryPartner.name)} (${escapeHtml(order.deliveryPartner.phone)}) · ${escapeHtml(order.partnerAcceptance)}</p>
          ` : `<p class="form-hint">${order.deliveryOption === "home_delivery" ? (order.deliveryRequest ? `Delivery request status: ${order.deliveryRequest.requestStatus}` : t("awaitingPartnerAssignment")) : t("selfPickupDesc")}</p>`}
          <div class="seller-order-controls">
            <label class="inline-control-label">${t("switchDeliveryMode")}:
              <select class="inline-select" data-seller-delivery-mode="${escapeHtml(order.id)}" ${isClosed ? "disabled" : ""}>
                <option value="home_delivery" ${order.deliveryOption === "home_delivery" ? "selected" : ""}>${t("homeDelivery")}</option>
                <option value="self_pickup" ${order.deliveryOption === "self_pickup" ? "selected" : ""}>${t("selfPickup")}</option>
              </select>
            </label>
            ${isNewOrder ? `
              <div class="action-row">
                ${!isAcceptedOnly ? `<button class="button button-outline button-small" type="button" data-seller-accept-order="${escapeHtml(order.id)}">✓ ${t("acceptOrderBtn")}</button>` : `<span class="status-pill status-active">✓ ${t("status_Seller_Accepted")}</span>`}
                <button class="button button-primary button-small" type="button" data-seller-confirm="${escapeHtml(order.id)}">✓ ${t("confirmOrderBtn")}</button>
                <button class="small-action danger" type="button" data-seller-reject="${escapeHtml(order.id)}">✕ ${t("rejectOrder")}</button>
              </div>
            ` : !isClosed ? `
              <div class="action-row">
                <select class="inline-select" data-seller-status-select="${escapeHtml(order.id)}">
                  ${nextStatuses.map(st => `<option value="${escapeHtml(st)}" ${normalizeStepStatus(order.status) === st ? "selected" : ""}>${escapeHtml(tStatus(st))}</option>`).join("")}
                </select>
                <button class="button button-primary button-small" type="button" data-seller-status-save="${escapeHtml(order.id)}">${t("updateOrderStatus")}</button>
              </div>
              ${order.deliveryOption === "home_delivery" ? `
                <div class="action-row">
                  <button class="button button-outline button-small" type="button" data-seller-request-modal="${escapeHtml(order.id)}">🛵 ${t("requestDeliveryPartner")}</button>
                </div>
              ` : ""}
            ` : ""}
          </div>
        </div>
      </div>
    </article>`;
  }

  function openSellerPartnerModal(order) {
    const available = deliveryPartners || [];
    openModal(`<div class="eyebrow"><span class="eyebrow-line"></span> ${t("availableDeliveryPartners").toUpperCase()}</div>
      <h2 id="modalTitle">${t("requestDeliveryPartner")}</h2>
      <p class="modal-lead">${escapeHtml(order.orderNumber)} · ${escapeHtml(order.productName)} → ${escapeHtml(order.villageName || "Customer")}</p>
      <div class="orders-stack">
        ${available.length ? available.map(p => `<div class="partner-pick-row">
          <div>
            <strong>${escapeHtml(p.name)} <span class="status-pill ${p.isAvailable ? "" : "pending"}">${p.isAvailable ? t("availableOnline") : t("offlineStatus")}</span></strong>
            <span>${escapeHtml(p.vehicleType || "Bike")} ${p.vehicleNumber ? `(${escapeHtml(p.vehicleNumber)})` : ""} · ${escapeHtml(p.serviceArea || p.village)} · 📞 ${escapeHtml(p.phone)}</span>
          </div>
          <button class="button button-primary button-small" type="button" data-seller-assign-partner="${escapeHtml(order.id)}" data-partner-id="${escapeHtml(p.id)}">${t("assignSelectedPartner")}</button>
        </div>`).join("") : `<div class="empty-state"><strong>No delivery partners available yet.</strong></div>`}
      </div>
      <div style="margin-top:16px">
        <button class="button button-outline form-submit" type="button" data-seller-broadcast-request="${escapeHtml(order.id)}">${t("broadcastOpenRequest")}</button>
      </div>`);
  }

  function renderSeller(content) {
    const business = sellerBusiness();
    const sellerProducts = business ? products.filter(product => product.businessId === business.id) : [];
    const sellerOrders = business ? orders.filter(o => o.businessId === business.id) : [];
    const productOrders = sellerOrders.filter(o => o.orderType !== "inquiry");
    const newOrders = productOrders.filter(o => o.status === "Order Placed");
    const activeOrders = productOrders.filter(o => o.status !== "Order Placed" && !["Delivered", "Cancelled", "Rejected", "Delivery Failed"].includes(o.status));
    const closedOrders = productOrders.filter(o => ["Delivered", "Cancelled", "Rejected", "Delivery Failed"].includes(o.status));
    const inquiries = sellerOrders.filter(o => o.orderType === "inquiry");
    const sellerReviews = business ? reviews.filter(review => review.businessId === business.id) : [];

    const profile = dashboardIdentity(
      t("sellerDashboard").toUpperCase(),
      business ? business.name : currentUser.name,
      business ? `${business.owner} · ${business.village}, ${business.district}` : `${currentUser.village}, ${currentUser.district}`,
      business ? business.sellerPhoto : currentUser.profilePhoto,
      business ? '<button class="button button-outline button-small" id="editBusinessButton">Edit business details & photos</button>' : ""
    );

    if (!business) {
      content.innerHTML = `${profile}<div class="empty-state"><strong>Set up your business listing.</strong>Add your local business so you can manage products and deliveries.<br><br><button class="button button-primary button-small" id="setupBusinessButton">Set up my business</button></div>`;
      return;
    }

    content.innerHTML = `${profile}
      ${!business.approved ? '<div class="notice"><strong>Listing pending review.</strong> Your business is not visible publicly until an admin approves it.</div>' : ""}
      <div class="dashboard-stats admin-stats-grid">
        <div class="stat-card"><span>${t("newOrdersSection")}</span><strong>${newOrders.length}</strong></div>
        <div class="stat-card"><span>${t("activeOrdersSection")}</span><strong>${activeOrders.length}</strong></div>
        <div class="stat-card"><span>Your products</span><strong>${sellerProducts.length}</strong></div>
        <div class="stat-card"><span>${t("availableDeliveryPartners")}</span><strong>${deliveryPartners.filter(p => p.isAvailable).length}</strong></div>
      </div>

      <div class="panel-card">
        <div class="dashboard-toolbar" style="margin-bottom:12px"><h3>${t("sellerDeliverySettings")}</h3><span class="status-pill">${escapeHtml(deliveryBadgeText(business))}</span></div>
        <form id="sellerDeliverySettingsForm" data-business-id="${escapeHtml(business.id)}" class="delivery-settings-grid">
          <label class="checkbox-pill"><input type="checkbox" name="supportsHomeDelivery" ${business.supportsHomeDelivery !== false ? "checked" : ""}> ${t("offerHomeDelivery")}</label>
          <label class="checkbox-pill"><input type="checkbox" name="supportsSelfPickup" ${business.supportsSelfPickup !== false ? "checked" : ""}> ${t("offerSelfPickup")}</label>
          <label class="checkbox-pill"><input type="checkbox" name="freeDelivery" id="sellerFreeDeliveryToggle" ${business.freeDelivery ? "checked" : ""}> ${t("allowFreeDelivery")}</label>
          <div class="form-field"><label for="sellerDeliveryCharge">${t("deliveryChargeAmount")}</label><input id="sellerDeliveryCharge" name="deliveryCharge" type="number" min="0" step="1" value="${escapeHtml(business.deliveryCharge ?? 25)}" ${business.freeDelivery ? "disabled" : ""}></div>
          <div class="form-field"><label for="sellerFreeAbove">${t("freeAboveAmount")}</label><input id="sellerFreeAbove" name="freeDeliveryAbove" type="number" min="0" step="1" value="${escapeHtml(business.freeDeliveryAbove ?? 0)}"></div>
          <div class="form-field" style="display:flex;align-items:flex-end"><button class="button button-primary button-small" type="submit">${t("saveDeliverySettings")}</button></div>
        </form>
      </div>

      <div class="dashboard-toolbar" style="margin-top:28px"><h3>${t("newOrdersSection")}</h3><span class="status-pill ${newOrders.length ? "pending" : ""}">${newOrders.length}</span></div>
      <div class="orders-stack">${newOrders.length ? newOrders.map(renderSellerOrderCard).join("") : `<div class="empty-state"><strong>No new orders waiting.</strong>New customer orders will appear here automatically.</div>`}</div>

      <div class="dashboard-toolbar" style="margin-top:28px"><h3>${t("activeOrdersSection")}</h3><span class="result-count">${activeOrders.length} active</span></div>
      <div class="orders-stack">${activeOrders.length ? activeOrders.map(renderSellerOrderCard).join("") : `<div class="empty-state"><strong>No active orders right now.</strong></div>`}</div>

      ${closedOrders.length ? `<div class="dashboard-toolbar" style="margin-top:28px"><h3>${t("completedOrdersSection")}</h3><span class="result-count">${closedOrders.length}</span></div><div class="orders-stack">${closedOrders.map(renderSellerOrderCard).join("")}</div>` : ""}

      <div class="dashboard-toolbar" style="margin-top:30px"><h3>Your products</h3><button class="button button-primary button-small" id="addProductButton">＋ Add a product</button></div>
      ${sellerProducts.length ? `<table class="dashboard-table"><thead><tr><th>Product</th><th>Price &amp; Offers</th><th>Stock</th><th>Availability</th><th>Actions</th></tr></thead><tbody>${sellerProducts.map(product => `<tr><td><strong>${escapeHtml(product.name)}</strong>${product.isFeatured ? ' <span class="status-pill status-active">Featured</span>' : ""}<br><small>⌖ ${escapeHtml(product.village || business.village || "")}</small></td><td>${currency(product.price)} / ${escapeHtml(product.unit || "each")}${product.discountPercent > 0 ? `<br><small class="offer-mini-tag">${product.discountPercent}% OFF${product.offerLabel ? ` · ${escapeHtml(product.offerLabel)}` : ""}</small>` : (product.offerLabel ? `<br><small class="offer-mini-tag">${escapeHtml(product.offerLabel)}</small>` : "")}</td><td><strong>${Number(product.stockQty ?? 25)}</strong></td><td><span class="status-pill ${product.availability === false ? "pending" : ""}">${product.availability === false ? "Unavailable" : "Available"}</span></td><td><div class="table-actions"><button class="small-action" data-edit-product="${escapeHtml(product.id)}">Edit / Offer</button><button class="small-action" data-toggle-availability="${escapeHtml(product.id)}">${product.availability === false ? "Enable" : "Pause"}</button><button class="small-action danger" data-delete-product="${escapeHtml(product.id)}">Delete</button></div></td></tr>`).join("")}</tbody></table>` : `<div class="empty-state"><strong>No products listed yet.</strong></div>`}

      ${(() => {
        const matchingReqs = productRequests.filter(r => r.category === business.category || (r.village && business.village && r.village.toLowerCase() === business.village.toLowerCase()));
        return matchingReqs.length ? `<div class="dashboard-toolbar" style="margin-top:28px"><h3>${t("communityRequestsTitle")} (${matchingReqs.length})</h3></div>${matchingReqs.map(req => `<div class="request-card"><div><strong>${escapeHtml(req.productName)} ${req.quantityNeeded ? `(${escapeHtml(req.quantityNeeded)})` : ""}</strong><span>⌖ ${escapeHtml(req.village)} · ${escapeHtml(req.requesterName)}${req.requesterPhone ? ` (${escapeHtml(req.requesterPhone)})` : ""}${req.notes ? ` · ${escapeHtml(req.notes)}` : ""}</span></div><div class="table-actions"><span class="status-pill ${req.status === "Available Now" ? "status-delivered" : "pending"}">${escapeHtml(req.status)}</span>${req.status !== "Available Now" ? `<button class="small-action primary-mini" type="button" data-fulfill-request="${escapeHtml(req.id)}">✓ ${t("markAvailableNowBtn")}</button>` : ""}</div></div>`).join("")}` : "";
      })()}

      ${inquiries.length ? `<div class="dashboard-toolbar" style="margin-top:28px"><h3>Customer messages</h3></div>${inquiries.map(req => `<div class="request-card"><div><strong>${escapeHtml(req.customerName)} · ${escapeHtml(req.customerPhone)}</strong><span>${escapeHtml(req.message)}</span></div><span class="status-pill">${formatDateTime(req.createdAt)}</span></div>`).join("")}` : ""}

      <div class="dashboard-toolbar" style="margin-top:28px"><h3>Customer reviews</h3></div>
      ${sellerReviews.length ? sellerReviews.map(review => {
        const revProd = review.productId ? products.find(p => p.id === review.productId) : null;
        return `<div class="request-card"><div><strong>${escapeHtml(review.name)} · ${"★".repeat(Number(review.rating))}${revProd ? ` · <small>${escapeHtml(revProd.name)}</small>` : ""}</strong><span>${escapeHtml(review.text)}</span></div><span class="status-pill">${formatDateTime(review.createdAt)}</span></div>`;
      }).join("") : `<div class="empty-state"><strong>No customer reviews yet.</strong></div>`}`;
  }

  function renderPartnerOrderCard(order, mode) {
    const custPhoneClean = String(order.customerPhone || "").replace(/[^\d+]/g, "");
    const custWa = whatsappNumber(order.customerPhone);
    const sellerPhoneClean = String(order.sellerPhone || order.businessPhone || "").replace(/[^\d+]/g, "");
    const sellerWa = whatsappNumber(order.sellerPhone || order.businessPhone);
    const sellerMap = buildMapsLink(order.sellerMapsUrl, order.businessAddress || order.sellerVillage);
    const customerMap = buildMapsLink("", [order.deliveryAddress, order.landmark, order.villageName].filter(Boolean).join(", "));
    const isNewRequest = mode === "new";
    const isActive = mode === "active";

    return `<article class="order-manage-card partner-delivery-card">
      <div class="order-card-head">
        <div class="order-prod-summary">
          <img class="order-thumb" src="${escapeHtml(order.productImage || "assets/farming.jpg")}" alt="${escapeHtml(order.productName)}" onerror="this.src='assets/farming.jpg'">
          <div>
            <span class="order-id-tag">${escapeHtml(order.orderNumber)} · ${formatDateTime(order.createdAt)} · ${escapeHtml(t("estimatedDistanceLabel"))}: ${escapeHtml(order.estimatedDistance || "~2.0 km")}</span>
            <h4>${escapeHtml(order.productName)} <small>(${escapeHtml(order.quantityLabel)})</small></h4>
          </div>
        </div>
        <div class="order-head-badges">
          <span class="status-pill ${order.paymentMethod === "online" ? "status-active" : (order.paymentStatus === "cod_collected" || order.status === "COD Collected") ? "status-delivered" : "pending"}">${order.paymentMethod === "online" ? "💳 Online Paid" : `💵 ${t("codAmountLabel")}: ${currency(order.totalPrice)}`}</span>
          <span class="${statusBadgeClass(order.status)}">${escapeHtml(tStatus(order.status))}</span>
        </div>
      </div>
      ${renderPriceSummaryLine(order)}
      <div class="order-detail-grid">
        <div class="order-detail-box">
          <strong>${t("pickupFromSeller")}</strong>
          <p><b>${escapeHtml(order.businessName)}</b> (${escapeHtml(order.sellerName || "")})</p>
          <p><b>${t("villageName")}:</b> ${escapeHtml(order.sellerVillage || "")}</p>
          <p>${escapeHtml(order.businessAddress || "Village market shop")}</p>
          ${order.sellerPhone ? `<p>📞 <a href="tel:${escapeHtml(sellerPhoneClean)}">${escapeHtml(order.sellerPhone)}</a></p>` : ""}
          <div class="inline-contact-actions">
            ${sellerPhoneClean ? `<a class="small-action" href="tel:${escapeHtml(sellerPhoneClean)}">📞 ${t("callSeller")}</a>` : ""}
            ${sellerWa ? `<a class="small-action" href="https://wa.me/${escapeHtml(sellerWa)}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ""}
            <a class="small-action" href="${escapeHtml(sellerMap)}" target="_blank" rel="noopener">🧭 ${t("navigateSeller")}</a>
          </div>
        </div>
        <div class="order-detail-box">
          <strong>${t("deliverToCustomer")}</strong>
          <p><b>${escapeHtml(order.customerName)}</b> · <a href="tel:${escapeHtml(custPhoneClean)}">${escapeHtml(order.customerPhone)}</a></p>
          <p><b>${t("villageName")}:</b> ${escapeHtml(order.villageName)}</p>
          <p><b>${t("fullDeliveryAddress")}:</b> ${escapeHtml(order.deliveryAddress)}</p>
          <p><b>${t("landmark")}:</b> ${escapeHtml(order.landmark)}</p>
          ${order.deliveryInstructions ? `<p><b>${t("deliveryInstructions")}:</b> ${escapeHtml(order.deliveryInstructions)}</p>` : ""}
          <p><b>Payment:</b> ${order.paymentMethod === "online" ? `💳 Online Paid (${currency(order.totalPrice)})${order.paymentRef ? ` · Ref: ${escapeHtml(order.paymentRef)}` : ""}` : `Cash on Delivery (${currency(order.totalPrice)}) · ${order.paymentStatus === "cod_collected" || order.status === "COD Collected" ? `<strong>${t("codCollectedBadge")} ✓</strong>` : `<strong>Collect cash on delivery</strong>`}`}</p>
          <div class="inline-contact-actions">
            ${custPhoneClean ? `<a class="small-action" href="tel:${escapeHtml(custPhoneClean)}">📞 ${t("callCustomer")}</a>` : ""}
            ${custWa ? `<a class="small-action" href="https://wa.me/${escapeHtml(custWa)}" target="_blank" rel="noopener">💬 ${t("whatsappCustomer")}</a>` : ""}
            <a class="small-action" href="${escapeHtml(customerMap)}" target="_blank" rel="noopener">🧭 ${t("navigateCustomer")}</a>
          </div>
        </div>
      </div>
      ${isActive ? `<div class="gps-status-banner ${gpsActiveOrderId === order.id && !gpsErrorMsg ? "active" : gpsErrorMsg ? "error" : ""}">
        <div>
          <strong>${gpsActiveOrderId === order.id ? (gpsErrorMsg ? `⚠ ${escapeHtml(gpsErrorMsg)}` : `📡 ${t("gpsActiveStatus")}`) : `📍 ${t("startGpsSharing")}`}</strong>
          ${order.partnerLat !== null && order.partnerLng !== null ? `<span>${Number(order.partnerLat).toFixed(5)}, ${Number(order.partnerLng).toFixed(5)} · ${formatAgo(order.partnerLocationUpdatedAt)}${order.remainingDistanceKm !== null ? ` · ${order.remainingDistanceKm} km` : ""}${order.etaMinutes !== null ? ` · ~${order.etaMinutes} min` : ""}</span>` : `<span>${gpsActiveOrderId === order.id ? "Acquiring GPS coordinates from device..." : "Start GPS sharing so buyer & admin can track this delivery live."}</span>`}
        </div>
        <div class="gps-banner-actions">
          ${gpsActiveOrderId === order.id && !gpsErrorMsg
            ? `<button class="small-action danger" type="button" data-stop-gps="${escapeHtml(order.id)}">⏹ ${t("stopGpsSharing")}</button>`
            : `<button class="small-action primary-mini" type="button" data-start-gps="${escapeHtml(order.id)}">📡 ${gpsErrorMsg ? "Retry GPS" : t("startGpsSharing")}</button>`}
          <button class="small-action" type="button" data-open-chat="${escapeHtml(order.id)}">💬 ${t("chatWithPartner")}</button>
        </div>
      </div>` : ""}
      <div class="partner-action-bar">
        ${isNewRequest ? `
          <button class="button button-primary button-small" type="button" data-partner-accept="${escapeHtml(order.id)}">✓ ${t("acceptDelivery")}</button>
          <button class="small-action danger" type="button" data-partner-decline="${escapeHtml(order.id)}">✕ ${t("rejectDelivery")}</button>
        ` : isActive ? `
          <span class="partner-status-prompt">${t("updateOrderStatus")}:</span>
          <button class="button ${order.status === "Picked Up" ? "button-primary" : "button-outline"} button-small" type="button" data-partner-status="Picked Up" data-order-id="${escapeHtml(order.id)}">📦 ${t("markPickedUp")}</button>
          <button class="button ${order.status === "Shipped / On the Way" || order.status === "On the Way" ? "button-primary" : "button-outline"} button-small" type="button" data-partner-status="Shipped / On the Way" data-order-id="${escapeHtml(order.id)}">🚚 ${t("markShippedBtn")}</button>
          <button class="button ${order.status === "Out for Delivery" || order.status === "Arriving Soon" ? "button-primary" : "button-outline"} button-small" type="button" data-partner-status="Out for Delivery" data-order-id="${escapeHtml(order.id)}">🛵 ${t("markOutForDelivery")}</button>
          <button class="button button-primary button-small" type="button" data-partner-status="Delivered" data-order-id="${escapeHtml(order.id)}">✓ ${t("markAsDeliveredBtn")}</button>
          <button class="small-action danger" type="button" data-partner-fail="${escapeHtml(order.id)}">✕ ${t("markDeliveryFailed")}</button>
        ` : `<span class="form-hint">${order.deliveryFailureReason ? `${tStatus(order.status)}: ${escapeHtml(order.deliveryFailureReason)}` : tStatus(order.status)}</span>`}
      </div>
    </article>`;
  }

  function renderDeliveryPartner(content) {
    const newRequests = orders.filter(o =>
      !isClosedOrder(o.status) &&
      (
        (o.deliveryPartnerId === currentUser.id && o.partnerAcceptance === "pending") ||
        (!o.deliveryPartnerId && o.deliveryRequest && o.deliveryRequest.requestStatus === "open")
      )
    );
    const activeDeliveries = orders.filter(o =>
      o.deliveryPartnerId === currentUser.id &&
      o.partnerAcceptance === "accepted" &&
      !isClosedOrder(o.status)
    );
    const historyDeliveries = orders.filter(o =>
      o.deliveryPartnerId === currentUser.id &&
      isClosedOrder(o.status)
    );

    const profile = dashboardIdentity(
      t("partnerDashboard").toUpperCase(),
      currentUser.name,
      `${currentUser.vehicleType || "Rider"} ${currentUser.vehicleNumber ? `· ${currentUser.vehicleNumber}` : ""} · ${currentUser.serviceArea || currentUser.village}`,
      currentUser.profilePhoto,
      `<button class="button ${currentUser.isAvailable ? "button-primary" : "button-outline"} button-small" id="togglePartnerAvailability">${currentUser.isAvailable ? `● ${t("availableOnline")}` : `○ ${t("offlineStatus")}`}</button>`
    );

    content.innerHTML = `${profile}
      <div class="dashboard-stats">
        <div class="stat-card"><span>${t("newRequestsSection")}</span><strong>${newRequests.length}</strong></div>
        <div class="stat-card"><span>${t("activeDeliveriesSection")}</span><strong>${activeDeliveries.length}</strong></div>
        <div class="stat-card"><span>${t("completedDeliveries")}</span><strong>${historyDeliveries.filter(o => isCompletedOrder(o.status)).length}</strong></div>
      </div>

      <div class="dashboard-toolbar"><h3>${t("newRequestsSection")}</h3><span class="status-pill ${newRequests.length ? "pending" : ""}">${newRequests.length}</span></div>
      <div class="orders-stack">${newRequests.length ? newRequests.map(o => renderPartnerOrderCard(o, "new")).join("") : `<div class="empty-state"><strong>${t("noAssignedDeliveries")}</strong>Confirmed orders from nearby sellers will automatically appear here.</div>`}</div>

      <div class="dashboard-toolbar" style="margin-top:28px"><h3>${t("activeDeliveriesSection")}</h3><span class="result-count">${activeDeliveries.length}</span></div>
      <div class="orders-stack">${activeDeliveries.length ? activeDeliveries.map(o => renderPartnerOrderCard(o, "active")).join("") : `<div class="empty-state"><strong>No active deliveries right now.</strong></div>`}</div>

      ${historyDeliveries.length ? `<div class="dashboard-toolbar" style="margin-top:28px"><h3>${t("deliveryHistorySection")}</h3><span class="result-count">${historyDeliveries.length}</span></div><div class="orders-stack">${historyDeliveries.map(o => renderPartnerOrderCard(o, "history")).join("")}</div>` : ""}`;
  }

  function renderCustomerOrderCard(order, compact = false) {
    const partnerPhoneClean = order.deliveryPartner ? String(order.deliveryPartner.phone || "").replace(/[^\d+]/g, "") : "";
    const partnerWa = order.deliveryPartner ? whatsappNumber(order.deliveryPartner.phone) : "";
    const history = Array.isArray(order.statusHistory) ? order.statusHistory : [];
    const itemsList = Array.isArray(order.items) && order.items.length ? order.items : [];
    const codCollected = order.paymentStatus === "cod_collected" || order.status === "COD Collected";
    const paymentBadge = order.paymentMethod === "online"
      ? `<span class="status-pill status-active">💳 Online Paid${order.paymentRef ? ` (${escapeHtml(order.paymentRef)})` : ""}</span>`
      : codCollected
        ? `<span class="status-pill status-delivered">💵 ${t("codCollectedBadge")} (${currency(order.totalPrice)})</span>`
        : `<span class="status-pill pending">💵 ${t("codOption")} (${currency(order.totalPrice)})</span>`;

    return `<article class="order-manage-card customer-tracking-card">
      <div class="order-card-head">
        <div class="order-prod-summary">
          <img class="order-thumb" src="${escapeHtml(order.productImage || "assets/farming.jpg")}" alt="${escapeHtml(order.productName)}" onerror="this.src='assets/farming.jpg'">
          <div>
            <span class="order-id-tag">${escapeHtml(order.orderNumber)} · ${escapeHtml(order.businessName)} · ${formatDateTime(order.createdAt)}</span>
            <h4>${escapeHtml(order.productName)} <small>(${escapeHtml(order.quantityLabel)})</small></h4>
          </div>
        </div>
        <div class="order-head-badges">
          ${paymentBadge}
          <span class="delivery-mode-badge ${order.deliveryOption}">${order.deliveryOption === "home_delivery" ? t("homeDelivery") : t("selfPickup")}</span>
          <span class="${statusBadgeClass(order.status)}">${escapeHtml(tStatus(order.status))}</span>
        </div>
      </div>
      ${itemsList.length > 1 ? `<div class="order-items-mini">${itemsList.map(it => `<span>• ${escapeHtml(it.productName)} × ${it.quantity} = ${currency(it.lineTotal)}</span>`).join("")}</div>` : ""}
      ${renderPriceSummaryLine(order)}
      ${compact ? `<div class="action-row" style="margin-top:10px">
        <button class="button button-outline button-small" type="button" data-track-order="${escapeHtml(order.id)}">📍 ${t("buyerNavTrack")}</button>
        <button class="small-action primary-mini" type="button" data-reorder-order="${escapeHtml(order.id)}">↻ ${t("reorderBtn")}</button>
        ${order.deliveryOption === "home_delivery" && order.deliveryOtp && !isCompletedOrder(order.status) ? `<span class="otp-pill-inline">${t("deliveryOtpLabel")}: <strong>${escapeHtml(order.deliveryOtp)}</strong></span>` : ""}
      </div>` : `
        ${renderOrderTimelineSteps(order)}
        ${order.deliveryOption === "home_delivery" ? `
          <div class="live-tracking-panel">
            <div class="live-tracking-head">
              <div>
                <strong>🗺 ${t("liveTrackingTitle")}</strong>
                <div class="live-metrics-row">
                  <span class="live-metric-pill" id="liveEtaBadge">⏱ ${t("etaLabel")}: <strong id="liveEtaVal">${order.etaMinutes !== null ? `${order.etaMinutes} min` : (isCompletedOrder(order.status) ? "Delivered" : "Waiting for GPS")}</strong></span>
                  <span class="live-metric-pill" id="liveDistBadge">📏 ${t("remainingDistanceLabel")}: <strong id="liveDistVal">${order.remainingDistanceKm !== null ? `${order.remainingDistanceKm} km` : "—"}</strong></span>
                  <span class="live-metric-pill">📡 <span id="liveUpdatedVal">${order.partnerLocationUpdatedAt ? escapeHtml(formatAgo(order.partnerLocationUpdatedAt)) : "Live"}</span></span>
                </div>
              </div>
              ${order.deliveryOtp && !isCompletedOrder(order.status) ? `<div class="delivery-otp-box"><span>${t("deliveryOtpLabel")}</span><strong>${escapeHtml(order.deliveryOtp)}</strong><small>${t("deliveryOtpShareHint")}</small></div>` : ""}
            </div>
            <div id="buyerLiveMap" class="live-map-canvas"></div>
          </div>
        ` : ""}
        <div class="order-detail-grid" style="margin-top:14px">
          <div class="order-detail-box">
            <strong>${order.deliveryOption === "home_delivery" ? t("customerDetails") : t("pickupAddressLabel")}</strong>
            ${order.deliveryOption === "home_delivery" ? `
              <p>${escapeHtml(order.customerName)} · ${escapeHtml(order.customerPhone)}</p>
              <p>${escapeHtml(order.deliveryAddress)}, ${escapeHtml(order.villageName)}</p>
              <p><b>${t("landmark")}:</b> ${escapeHtml(order.landmark)}</p>
              ${order.deliveryInstructions ? `<p><b>${t("deliveryInstructions")}:</b> ${escapeHtml(order.deliveryInstructions)}</p>` : ""}
            ` : `
              <p><b>${escapeHtml(order.businessName)}</b></p>
              <p>${escapeHtml(order.businessAddress)}</p>
            `}
          </div>
          <div class="order-detail-box">
            <strong>${t("deliveryPartnerAssigned")}</strong>
            ${order.deliveryOption === "self_pickup" ? `<p>${t("selfPickupDesc")}</p>` : order.deliveryPartner ? `
              <p><b>${escapeHtml(order.deliveryPartner.name)}</b> (${escapeHtml(order.deliveryPartner.vehicleType || "Rider")}${order.deliveryPartner.vehicleNumber ? ` · ${escapeHtml(order.deliveryPartner.vehicleNumber)}` : ""})</p>
              <p>📞 <a href="tel:${escapeHtml(partnerPhoneClean)}">${escapeHtml(order.deliveryPartner.phone)}</a></p>
              <div class="inline-contact-actions">
                <a class="small-action" href="tel:${escapeHtml(partnerPhoneClean)}">📞 Call Partner</a>
                <button class="small-action primary-mini" type="button" data-open-chat="${escapeHtml(order.id)}">💬 ${t("chatWithPartner")}</button>
                ${partnerWa ? `<a class="small-action" href="https://wa.me/${escapeHtml(partnerWa)}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ""}
              </div>
            ` : `<p class="form-hint">${t("awaitingPartnerAssignment")}</p><div class="inline-contact-actions"><button class="small-action" type="button" data-open-chat="${escapeHtml(order.id)}">💬 ${t("chatWithPartner")}</button></div>`}
          </div>
        </div>
        ${history.length ? `<details class="order-history-details" open><summary>${t("orderTimeline")} (${history.length})</summary><ul class="order-history-list">${history.slice().reverse().map(item => `<li><strong>${escapeHtml(tStatus(item.status))}</strong> — ${escapeHtml(item.note)} <span>${formatDateTime(item.timestamp)}</span></li>`).join("")}</ul></details>` : ""}
      `}
    </article>`;
  }

  function renderBuyerProductCard(product) {
    return renderProductCard(product);
  }

  function renderCustomer(content) {
    const productOrders = orders.filter(o => o.orderType !== "inquiry");
    const activeOrders = productOrders.filter(o => !isClosedOrder(o.status));
    const deliveredOrders = productOrders.filter(o => isCompletedOrder(o.status));
    const savedBusinesses = businesses.filter(business => favorites.includes(business.id) && business.approved !== false);
    const savedItems = products.filter(product => savedProducts.includes(product.id));
    const totalCartCount = cartItems.reduce((sum, i) => sum + Number(i.quantity || 0), 0);

    const navItems = [
      { id: "home", icon: "🏠", label: t("buyerNavHome") },
      { id: "browse", icon: "🛍", label: t("buyerNavBrowse") },
      { id: "search", icon: "🔎", label: t("buyerNavSearch") },
      { id: "categories", icon: "▤", label: t("buyerNavCategories") },
      { id: "nearby", icon: "📍", label: t("buyerNavNearby") },
      { id: "cart", icon: "🛒", label: `${t("buyerNavCart")}${totalCartCount ? ` (${totalCartCount})` : ""}` },
      { id: "orders", icon: "📦", label: `${t("buyerNavOrders")} (${productOrders.length})` },
      { id: "track", icon: "🚚", label: t("buyerNavTrack") },
      { id: "wishlist", icon: "♥", label: t("buyerNavWishlist") },
      { id: "profile", icon: "👤", label: t("buyerNavProfile") },
      { id: "help", icon: "❓", label: t("buyerNavHelp") }
    ];

    const buyerNavHtml = `<nav class="buyer-subnav" aria-label="Buyer dashboard navigation">
      ${navItems.map(item => `<button type="button" class="buyer-nav-pill ${buyerTab === item.id ? "active" : ""}" data-buyer-tab="${item.id}"><span>${item.icon}</span> ${escapeHtml(item.label)}</button>`).join("")}
      <button type="button" class="buyer-nav-pill danger" id="buyerDashboardLogout"><span>↪</span> ${t("buyerNavLogout")}</button>
    </nav>`;

    const profileHeader = dashboardIdentity(
      t("customerDashboard").toUpperCase(),
      currentUser.name,
      `${currentUser.phone}${currentUser.village ? ` · ${currentUser.village}` : ""}${currentUser.district ? `, ${currentUser.district}` : ""}`,
      currentUser.profilePhoto,
      `<button class="button button-outline button-small" type="button" data-buyer-tab="cart">🛒 ${t("buyerNavCart")} (${totalCartCount})</button>`
    );

    let tabBody = "";

    if (buyerTab === "home") {
      const nearby = approvedBusinesses().filter(b => currentUser.village && (b.village || "").toLowerCase() === currentUser.village.toLowerCase());
      const featuredProds = products.filter(p => p.availability !== false && (!businessFor(p.businessId) || businessFor(p.businessId).approved !== false)).slice(0, 4);
      tabBody = `
        <div class="dashboard-stats admin-stats-grid">
          <div class="stat-card"><span>${t("buyerNavCart")}</span><strong>${totalCartCount}</strong></div>
          <div class="stat-card"><span>Active Orders</span><strong>${activeOrders.length}</strong></div>
          <div class="stat-card"><span>Delivered</span><strong>${deliveredOrders.length}</strong></div>
          <div class="stat-card"><span>${t("buyerNavWishlist")}</span><strong>${savedItems.length + savedBusinesses.length}</strong></div>
        </div>
        <div class="dashboard-toolbar"><h3>${t("myOrdersTracking")}</h3><button class="text-link" type="button" data-buyer-tab="orders">View all (${productOrders.length}) →</button></div>
        <div class="orders-stack">${productOrders.length ? renderCustomerOrderCard(productOrders[0], false) : `<div class="empty-state"><strong>${t("noOrdersYet")}</strong>Browse local products and place your first order.</div>`}</div>
        <div class="dashboard-toolbar" style="margin-top:26px"><h3>${t("buyerNavBrowse")}</h3><button class="text-link" type="button" data-buyer-tab="browse">Browse all →</button></div>
        <div class="product-grid">${featuredProds.map(renderBuyerProductCard).join("")}</div>
        ${nearby.length ? `<div class="dashboard-toolbar" style="margin-top:26px"><h3>${t("buyerNavNearby")} (${escapeHtml(currentUser.village)})</h3></div>
        <div class="business-grid">${nearby.slice(0, 3).map(business => `<article class="business-card" data-open-business="${escapeHtml(business.id)}"><div class="business-photo"><img src="${escapeHtml(business.image)}" alt="${escapeHtml(business.name)}"><img class="business-owner-thumb" src="${escapeHtml(business.sellerPhoto || business.image)}" alt="${escapeHtml(business.owner || "Seller")}"></div><div class="business-card-content"><span class="business-category">${escapeHtml(categoryLabel(business.category))}</span><h3>${escapeHtml(business.name)}</h3><p>${escapeHtml(business.village)}</p><div class="business-card-foot"><span>⌖ ${escapeHtml(business.village)}</span><span class="rating">★ ${Number(business.rating || 5).toFixed(1)}</span></div></div></article>`).join("")}</div>` : ""}`;
    } else if (buyerTab === "browse" || buyerTab === "search") {
      const term = buyerSearchQuery.trim().toLowerCase();
      const buyerVillages = [...new Set(products.map(p => (p.village || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
      let visible = products.filter(product => {
        const business = businessFor(product.businessId);
        const prodVillage = (product.village || (business && business.village) || "").trim();
        const searchable = `${product.name} ${product.category} ${prodVillage} ${business ? business.name : ""}`.toLowerCase();
        return product.availability !== false && (!business || business.approved !== false) &&
          (buyerCategoryFilter === "all" || product.category === buyerCategoryFilter) &&
          (buyerVillageFilter === "all" || prodVillage.toLowerCase() === buyerVillageFilter.toLowerCase()) &&
          (!term || searchable.includes(term));
      });
      if (buyerSortFilter === "featured") visible.sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0));
      if (buyerSortFilter === "deals") visible.sort((a, b) => Number(b.discountPercent || 0) - Number(a.discountPercent || 0));
      if (buyerSortFilter === "recent") visible.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      if (buyerSortFilter === "price-low") visible.sort((a, b) => Number(a.price) - Number(b.price));
      if (buyerSortFilter === "price-high") visible.sort((a, b) => Number(b.price) - Number(a.price));
      tabBody = `
        <div class="panel-card" style="margin-bottom:18px">
          <div class="toolbar-controls" style="flex-wrap:wrap">
            <div class="inline-search" style="flex:1;min-width:200px"><span aria-hidden="true">⌕</span><input id="buyerProductSearch" type="search" value="${escapeHtml(buyerSearchQuery)}" placeholder="${t("searchMarketPlaceholder")}"><button class="voice-search-btn mini" id="buyerVoiceBtn" type="button" aria-label="Voice search">🎙</button></div>
            <select id="buyerVillageSelect"><option value="all">${t("allVillagesOption")}</option>${buyerVillages.map(v => `<option value="${escapeHtml(v)}" ${buyerVillageFilter === v ? "selected" : ""}>${escapeHtml(v)}</option>`).join("")}</select>
            <select id="buyerCategorySelect"><option value="all">${t("allCategories")}</option>${categories.map(c => `<option value="${escapeHtml(c.name)}" ${buyerCategoryFilter === c.name ? "selected" : ""}>${escapeHtml(c.label)}</option>`).join("")}</select>
            <select id="buyerSortSelect"><option value="featured" ${buyerSortFilter === "featured" ? "selected" : ""}>${t("sortFeatured")}</option><option value="deals" ${buyerSortFilter === "deals" ? "selected" : ""}>${t("sortDeals")}</option><option value="recent" ${buyerSortFilter === "recent" ? "selected" : ""}>${t("sortRecent")}</option><option value="price-low" ${buyerSortFilter === "price-low" ? "selected" : ""}>${t("sortPriceLow")}</option><option value="price-high" ${buyerSortFilter === "price-high" ? "selected" : ""}>${t("sortPriceHigh")}</option></select>
          </div>
        </div>
        <div class="product-grid">${visible.length ? visible.map(renderBuyerProductCard).join("") : `<div class="empty-state"><strong>No products match your search.</strong><br><button class="button button-primary button-small" style="margin-top:10px" type="button" data-prefill-request="${escapeHtml(buyerSearchQuery)}">+ ${t("requestUnavailableBtn")}</button></div>`}</div>`;
    } else if (buyerTab === "categories") {
      tabBody = `
        <div class="dashboard-toolbar"><h3>${t("buyerNavCategories")}</h3></div>
        <div class="buyer-category-grid">
          ${categories.map(cat => {
            const count = products.filter(p => p.category === cat.name && p.availability !== false).length;
            return `<button type="button" class="buyer-cat-card" data-buyer-pick-category="${escapeHtml(cat.name)}">
              <span class="cat-icon">${cat.icon}</span>
              <strong>${escapeHtml(cat.label)}</strong>
              <small>${count} items</small>
            </button>`;
          }).join("")}
        </div>`;
    } else if (buyerTab === "nearby") {
      const list = approvedBusinesses().filter(b => !currentUser.village || (b.village || "").toLowerCase().includes(currentUser.village.toLowerCase()));
      const displayList = list.length ? list : approvedBusinesses();
      tabBody = `
        <div class="dashboard-toolbar"><h3>${t("buyerNavNearby")}</h3><span class="result-count">${displayList.length} shops</span></div>
        <div class="business-grid">${displayList.map(business => `<article class="business-card" data-open-business="${escapeHtml(business.id)}">
          <div class="business-photo"><img src="${escapeHtml(business.image)}" alt="${escapeHtml(business.name)}"><img class="business-owner-thumb" src="${escapeHtml(business.sellerPhoto || business.image)}" alt="${escapeHtml(business.owner || "Seller")}"></div>
          <div class="business-card-content"><span class="business-category">${escapeHtml(categoryLabel(business.category))}</span><h3>${escapeHtml(business.name)}</h3><p>${escapeHtml(business.village)} · ${escapeHtml(deliveryBadgeText(business))}</p><div class="business-card-foot"><span>⌖ ${escapeHtml(business.village)}</span><span class="rating">★ ${Number(business.rating || 5).toFixed(1)}</span></div></div>
        </article>`).join("")}</div>`;
    } else if (buyerTab === "cart") {
      if (!cartItems.length) {
        tabBody = `<div class="empty-state"><strong>${t("cartEmpty")}</strong><br><button class="button button-primary button-small" type="button" data-buyer-tab="browse">${t("buyerNavBrowse")}</button></div>`;
      } else {
        const grouped = new Map();
        for (const item of cartItems) {
          if (!grouped.has(item.businessId)) grouped.set(item.businessId, []);
          grouped.get(item.businessId).push(item);
        }
        let itemsSubtotal = 0;
        let totalDeliveryHome = 0;
        for (const [bizId, items] of grouped.entries()) {
          const biz = businessFor(bizId) || items[0];
          const sub = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
          itemsSubtotal += sub;
          totalDeliveryHome += computeDeliveryFee(biz, "home_delivery", sub);
        }
        const defaultAddr = addresses.find(a => a.isDefault) || addresses[0] || null;
        tabBody = `
          <div class="dashboard-toolbar"><h3>${t("myCartTitle")} (${totalCartCount})</h3><button class="small-action danger" type="button" id="clearCartBtn">${t("clearCart")}</button></div>
          <div class="orders-stack">
            ${cartItems.map(item => `<div class="cart-item-row">
              <img class="order-thumb" src="${escapeHtml(item.productImage)}" alt="${escapeHtml(item.productName)}" onerror="this.src='assets/farming.jpg'">
              <div class="cart-item-info">
                <strong>${escapeHtml(item.productName)}</strong>
                <span>${escapeHtml(item.businessName)} · ${currency(item.unitPrice)} / ${escapeHtml(item.unit)}</span>
              </div>
              <div class="cart-qty-controls">
                <button class="small-action" type="button" data-cart-qty="${escapeHtml(item.id)}" data-next-qty="${item.quantity - 1}">−</button>
                <span>${item.quantity}</span>
                <button class="small-action" type="button" data-cart-qty="${escapeHtml(item.id)}" data-next-qty="${item.quantity + 1}">+</button>
              </div>
              <strong class="cart-line-total">${currency(item.unitPrice * item.quantity)}</strong>
              <button class="small-action danger" type="button" data-cart-remove="${escapeHtml(item.id)}">✕</button>
            </div>`).join("")}
          </div>
          <form id="cartCheckoutForm" class="panel-card" style="margin-top:20px" data-idempotency-key="${escapeHtml(genIdempotencyKey())}">
            <h3 style="margin-top:0">${t("proceedToCheckout")}</h3>
            ${addresses.length ? `<div class="form-field"><label for="cartSavedAddrSelect">${t("savedAddressesTitle")}</label>
              <select id="cartSavedAddrSelect">${addresses.map(a => `<option value="${escapeHtml(a.id)}" ${defaultAddr && defaultAddr.id === a.id ? "selected" : ""}>${escapeHtml(a.label)}: ${escapeHtml(a.address)}, ${escapeHtml(a.village)}</option>`).join("")}</select>
            </div>` : ""}
            <div class="form-field"><label>${t("deliveryOptionLabel")} *</label>
              <div class="delivery-option-cards">
                <label class="delivery-option-card selected"><input type="radio" name="deliveryOption" value="home_delivery" checked><div><strong>🚚 ${t("homeDelivery")}</strong><span>${t("homeDeliveryDesc")}</span></div></label>
                <label class="delivery-option-card"><input type="radio" name="deliveryOption" value="self_pickup"><div><strong>🏪 ${t("selfPickup")}</strong><span>${t("selfPickupDesc")}</span></div></label>
              </div>
            </div>
            <div class="form-grid">
              <div class="form-field"><label>${t("customerName")} *</label><input id="cartCustName" name="customerName" required value="${escapeHtml(defaultAddr ? defaultAddr.recipientName : currentUser.name)}"></div>
              <div class="form-field"><label>${t("mobileNumber")} *</label><input id="cartCustPhone" name="customerPhone" required value="${escapeHtml(defaultAddr ? defaultAddr.phone : currentUser.phone)}"></div>
              <div class="form-field"><label>${t("villageName")} *</label><input id="cartVillage" name="villageName" required value="${escapeHtml(defaultAddr ? defaultAddr.village : currentUser.village)}"></div>
              <div class="form-field"><label>${t("landmark")} *</label><input id="cartLandmark" name="landmark" required value="${escapeHtml(defaultAddr ? defaultAddr.landmark : "")}"></div>
              <div class="form-field full"><label>${t("fullDeliveryAddress")} *</label><textarea id="cartAddress" name="deliveryAddress" required>${escapeHtml(defaultAddr ? defaultAddr.address : currentUser.address)}</textarea></div>
              <div class="form-field full"><label>${t("deliveryInstructions")}</label><input id="cartInstructions" name="deliveryInstructions" value="${escapeHtml(defaultAddr ? defaultAddr.instructions : "")}" placeholder="${t("deliveryInstructionsPlaceholder")}"></div>
              <div class="form-field full gps-pin-row">
                <input type="hidden" id="cartCustomerLat" name="customerLat">
                <input type="hidden" id="cartCustomerLng" name="customerLng">
                <button class="small-action" type="button" id="pinCartGpsBtn">📍 ${t("pinMyGpsBtn")}</button>
                <span class="form-hint" id="cartGpsStatus">Optional: improves live map routing accuracy.</span>
              </div>
            </div>
            ${renderPaymentMethodSelectorHtml("cartOnlinePaymentFields", "cartUpiId")}
            <div class="checkout-price-box" id="cartPriceSummary" data-subtotal="${itemsSubtotal}" data-home-fee="${totalDeliveryHome}">
              <div class="checkout-price-row"><span>${t("productPrice")}</span><strong>${currency(itemsSubtotal)}</strong></div>
              <div class="checkout-price-row"><span>${t("deliveryCharge")}</span><strong id="cartFeeDisplay">${currency(totalDeliveryHome)}</strong></div>
              <div class="checkout-price-row total"><span>${t("totalPrice")}</span><strong id="cartTotalDisplay">${currency(itemsSubtotal + totalDeliveryHome)}</strong></div>
            </div>
            ${renderBuySubmitButtonHtml(t("placeOrder"))}
          </form>`;
      }
    } else if (buyerTab === "orders") {
      tabBody = `
        <div class="dashboard-toolbar"><h3>${t("buyerNavOrders")}</h3><span class="result-count">${productOrders.length}</span></div>
        <div class="orders-stack">${productOrders.length ? productOrders.map(o => renderCustomerOrderCard(o, true)).join("") : `<div class="empty-state"><strong>${t("noOrdersYet")}</strong></div>`}</div>`;
    } else if (buyerTab === "track") {
      const selected = productOrders.find(o => o.id === trackedOrderId) || productOrders[0] || null;
      tabBody = `
        <div class="dashboard-toolbar"><h3>${t("buyerNavTrack")}</h3>
          ${productOrders.length ? `<select id="trackOrderSelect" class="inline-select">${productOrders.map(o => `<option value="${escapeHtml(o.id)}" ${selected && selected.id === o.id ? "selected" : ""}>${escapeHtml(o.orderNumber)} · ${escapeHtml(o.productName)} (${escapeHtml(tStatus(o.status))})</option>`).join("")}</select>` : ""}
        </div>
        ${selected ? renderCustomerOrderCard(selected, false) : `<div class="empty-state"><strong>${t("noOrdersYet")}</strong></div>`}`;
    } else if (buyerTab === "wishlist") {
      tabBody = `
        <div class="dashboard-toolbar"><h3>Saved Products (${savedItems.length})</h3></div>
        ${savedItems.length ? `<div class="product-grid">${savedItems.map(renderBuyerProductCard).join("")}</div>` : `<div class="empty-state"><strong>No saved products yet.</strong></div>`}
        <div class="dashboard-toolbar" style="margin-top:26px"><h3>Favourite Shops (${savedBusinesses.length})</h3></div>
        ${savedBusinesses.length ? `<div class="business-grid">${savedBusinesses.map(business => `<article class="business-card" data-open-business="${escapeHtml(business.id)}"><div class="business-photo"><img src="${escapeHtml(business.image)}" alt="${escapeHtml(business.name)}"><img class="business-owner-thumb" src="${escapeHtml(business.sellerPhoto || business.image)}" alt="${escapeHtml(business.owner || "Seller")}"></div><div class="business-card-content"><span class="business-category">${escapeHtml(categoryLabel(business.category))}</span><h3>${escapeHtml(business.name)}</h3><p>${escapeHtml(business.village)}</p><div class="business-card-foot"><button class="small-action danger" data-favorite="${escapeHtml(business.id)}">Remove</button></div></div></article>`).join("")}</div>` : `<div class="empty-state"><strong>No favourite shops yet.</strong></div>`}`;
    } else if (buyerTab === "profile") {
      tabBody = `
        <div class="panel-card" style="margin-bottom:20px">
          <div class="dashboard-toolbar" style="margin-bottom:10px"><h3>${t("buyerNavProfile")}</h3><button class="button button-outline button-small" id="editProfileButton">Edit photo & details</button></div>
          <p><strong>${escapeHtml(currentUser.name)}</strong> · 📞 ${escapeHtml(currentUser.phone)} ${currentUser.email ? `· ${escapeHtml(currentUser.email)}` : ""}</p>
          <p>${escapeHtml([currentUser.address, currentUser.village, currentUser.district].filter(Boolean).join(", ") || "No default address set yet.")}</p>
        </div>
        <div class="panel-card">
          <div class="dashboard-toolbar" style="margin-bottom:12px"><h3>${t("savedAddressesTitle")} (${addresses.length})</h3></div>
          <div class="orders-stack" style="margin-bottom:16px">
            ${addresses.length ? addresses.map(a => `<div class="request-card">
              <div>
                <strong>${escapeHtml(a.label)} ${a.isDefault ? '<span class="status-pill">Default</span>' : ""}</strong>
                <span>${escapeHtml(a.recipientName)} (${escapeHtml(a.phone)}) · ${escapeHtml(a.address)}, ${escapeHtml(a.village)} ${a.landmark ? `(${escapeHtml(a.landmark)})` : ""}</span>
              </div>
              <div class="table-actions">
                ${!a.isDefault ? `<button class="small-action" type="button" data-default-address="${escapeHtml(a.id)}">Set Default</button>` : ""}
                <button class="small-action danger" type="button" data-delete-address="${escapeHtml(a.id)}">Delete</button>
              </div>
            </div>`).join("") : `<div class="empty-state"><strong>No saved addresses yet.</strong></div>`}
          </div>
          <form id="addAddressForm" class="form-grid">
            <div class="form-field"><label>Label (e.g. Home, Farm) *</label><input name="label" required value="Home"></div>
            <div class="form-field"><label>${t("customerName")} *</label><input name="recipientName" required value="${escapeHtml(currentUser.name)}"></div>
            <div class="form-field"><label>${t("mobileNumber")} *</label><input name="phone" required value="${escapeHtml(currentUser.phone)}"></div>
            <div class="form-field"><label>${t("villageName")} *</label><input name="village" required value="${escapeHtml(currentUser.village)}"></div>
            <div class="form-field full"><label>${t("fullDeliveryAddress")} *</label><input name="address" required placeholder="House no, street, locality"></div>
            <div class="form-field"><label>${t("landmark")}</label><input name="landmark" placeholder="Near temple, school..."></div>
            <div class="form-field"><label>${t("deliveryInstructions")}</label><input name="instructions" placeholder="${t("deliveryInstructionsPlaceholder")}"></div>
            <div class="form-field full"><label class="checkbox-pill"><input type="checkbox" name="isDefault" checked> Set as default address</label></div>
            <div class="form-field full"><button class="button button-primary button-small" type="submit">${t("addNewAddress")}</button></div>
          </form>
        </div>`;
    } else if (buyerTab === "help") {
      tabBody = `
        <div class="panel-card" style="margin-bottom:20px">
          <h3>${t("buyerNavHelp")}</h3>
          <p class="form-hint">Need help with an order, delivery partner, or payment? Reach us directly at <a href="mailto:connectmarket@gmail.com"><strong>connectmarket@gmail.com</strong></a> or <a href="tel:+916304760018"><strong>6304760018</strong></a>, or submit a support request below.</p>
          <form id="buyerSupportForm" class="form-grid" style="margin-top:12px">
            <div class="form-field full"><label>Subject *</label><input name="subject" required placeholder="e.g., Order delivery time, Payment question"></div>
            <div class="form-field full"><label>Message *</label><textarea name="message" required placeholder="Describe your issue or order number..."></textarea></div>
            <div class="form-field full"><button class="button button-primary button-small" type="submit">Submit Support Request</button></div>
          </form>
        </div>
        <div class="dashboard-toolbar"><h3>${t("myProductRequestsTitle")}</h3><button class="small-action primary-mini" type="button" data-prefill-request="">+ ${t("requestUnavailableBtn")}</button></div>
        ${(() => {
          const mine = productRequests.filter(r => r.userId === currentUser.id);
          return mine.length ? mine.map(req => `<div class="request-card"><div><strong>${escapeHtml(req.productName)} ${req.quantityNeeded ? `(${escapeHtml(req.quantityNeeded)})` : ""}</strong><span>⌖ ${escapeHtml(req.village)} · ${escapeHtml(categoryLabel(req.category))}${req.fulfilledByBusinessName ? ` · ✓ ${escapeHtml(req.fulfilledByBusinessName)}` : ""}</span></div><span class="status-pill ${req.status === "Available Now" ? "status-delivered" : "pending"}">${escapeHtml(req.status)}</span></div>`).join("") : `<div class="empty-state" style="margin-bottom:18px"><strong>${t("noProductRequestsYet")}</strong></div>`;
        })()}
        ${supportTickets.length ? `<div class="dashboard-toolbar" style="margin-top:18px"><h3>Your Support Requests</h3></div>${supportTickets.map(tk => `<div class="request-card"><div><strong>${escapeHtml(tk.subject)}</strong><span>${escapeHtml(tk.message)} · ${formatDateTime(tk.createdAt)}</span></div><span class="status-pill">${escapeHtml(tk.status)}</span></div>`).join("")}` : ""}`;
    }

    content.innerHTML = `${profileHeader}${buyerNavHtml}<div class="buyer-tab-panel">${tabBody}</div>`;
    if (buyerTab === "track") {
      const selected = productOrders.find(o => o.id === trackedOrderId) || productOrders[0] || null;
      if (selected && selected.deliveryOption === "home_delivery") {
        setTimeout(() => initBuyerLiveMap(selected), 0);
      }
    }
  }

  function renderAdmin(content) {
    const productOrders = orders.filter(o => o.orderType !== "inquiry");
    const pendingDeliveries = productOrders.filter(o => !isClosedOrder(o.status));
    const delayedDeliveries = pendingDeliveries.filter(o => {
      const ageMinutes = (Date.now() - new Date(o.createdAt).getTime()) / 60000;
      return ageMinutes > 45 || (o.etaMinutes !== null && o.etaMinutes !== undefined && Number(o.etaMinutes) > 45);
    });
    const completedDeliveries = productOrders.filter(o => isCompletedOrder(o.status));
    const failedRejected = productOrders.filter(o => ["Delivery Failed", "Cancelled", "Rejected"].includes(o.status));
    const activeGpsOrders = pendingDeliveries.filter(o => o.partnerLat !== null && o.partnerLng !== null);
    const codCollectedTotal = productOrders
      .filter(o => o.paymentMethod !== "online" && (o.paymentStatus === "cod_collected" || o.status === "COD Collected"))
      .reduce((sum, o) => sum + Number(o.totalPrice || 0), 0);
    const codPendingTotal = productOrders
      .filter(o => o.paymentMethod !== "online" && !isClosedOrder(o.status) && o.paymentStatus !== "cod_collected")
      .reduce((sum, o) => sum + Number(o.totalPrice || 0), 0);

    const filteredOrders = adminOrderFilter === "pending"
      ? pendingDeliveries
      : adminOrderFilter === "delayed"
        ? delayedDeliveries
        : adminOrderFilter === "completed"
          ? completedDeliveries
          : adminOrderFilter === "failed"
            ? failedRejected
            : productOrders;

    const sellersCount = users.filter(u => u.role === "seller").length;
    const partners = users.filter(u => u.role === "delivery_partner");
    const activePartners = partners.filter(p => p.active !== false);
    const pendingBusinesses = businesses.filter(b => b.approved === false);

    const orderRows = filteredOrders.length ? filteredOrders.map(order => {
      return `<article class="order-manage-card">
        <div class="order-card-head">
          <div class="order-prod-summary">
            <img class="order-thumb" src="${escapeHtml(order.productImage || "assets/farming.jpg")}" alt="${escapeHtml(order.productName)}" onerror="this.src='assets/farming.jpg'">
            <div>
              <span class="order-id-tag">${escapeHtml(order.orderNumber)} · ${escapeHtml(order.businessName)} (${escapeHtml(order.sellerVillage || "")}) · ${formatDateTime(order.createdAt)}</span>
              <h4>${escapeHtml(order.productName)} (${escapeHtml(order.quantityLabel)})</h4>
            </div>
          </div>
          <div class="order-head-badges">
            <span class="delivery-mode-badge ${order.deliveryOption}">${order.deliveryOption === "home_delivery" ? t("homeDelivery") : t("selfPickup")}</span>
            <span class="${statusBadgeClass(order.status)}">${escapeHtml(tStatus(order.status))}</span>
          </div>
        </div>
        ${renderPriceSummaryLine(order)}
        <div class="order-detail-grid">
          <div class="order-detail-box">
            <strong>${t("customerDetails")}</strong>
            <p>${escapeHtml(order.customerName)} · ${escapeHtml(order.customerPhone)}</p>
            ${order.deliveryOption === "home_delivery"
              ? `<p>${escapeHtml(order.deliveryAddress)}, ${escapeHtml(order.villageName)} (${escapeHtml(order.landmark)})</p>`
              : `<p><em>${t("selfPickup")}</em></p>`}
            ${order.deliveryPartner ? `<p class="partner-inline-pill" style="margin-top:6px">🚚 ${escapeHtml(order.deliveryPartner.name)} (${escapeHtml(order.deliveryPartner.phone)}) · ${escapeHtml(order.partnerAcceptance)}</p>` : ""}
            ${order.partnerLat !== null && order.partnerLng !== null ? `<p class="table-subtext">📡 GPS: ${Number(order.partnerLat).toFixed(4)}, ${Number(order.partnerLng).toFixed(4)} (${formatAgo(order.partnerLocationUpdatedAt)})${order.remainingDistanceKm !== null ? ` · ${order.remainingDistanceKm} km` : ""}${order.etaMinutes !== null ? ` · ~${order.etaMinutes} min` : ""}</p>` : ""}
          </div>
          <div class="order-detail-box">
            <strong>${t("assignPartner")} & Status</strong>
            <div class="admin-order-controls">
              <div class="action-row">
                <select class="inline-select" data-admin-partner-select="${escapeHtml(order.id)}">
                  <option value="">${t("selectPartner")}</option>
                  ${activePartners.map(p => `<option value="${escapeHtml(p.id)}" ${order.deliveryPartnerId === p.id ? "selected" : ""}>${escapeHtml(p.name)} (${escapeHtml(p.village)} · ${escapeHtml(p.vehicleType || "Rider")}${p.isAvailable ? "" : " - Offline"})</option>`).join("")}
                </select>
                <button class="button button-primary button-small" type="button" data-admin-assign-partner="${escapeHtml(order.id)}">${t("assignBtn")}</button>
              </div>
              <div class="action-row">
                <input class="inline-number" type="number" min="0" step="1" data-admin-charge-input="${escapeHtml(order.id)}" value="${escapeHtml(order.deliveryCharge)}" aria-label="Order delivery charge">
                <button class="small-action" type="button" data-admin-charge-save="${escapeHtml(order.id)}">${t("updateChargeBtn")}</button>
                <select class="inline-select" data-admin-status-select="${escapeHtml(order.id)}">
                  ${["Order Placed", "Seller Confirmed", "Delivery Partner Assigned", "Delivery Accepted", "Picked Up", "Shipped / On the Way", "Out for Delivery", "Delivered", "COD Collected", "Cancelled", "Delivery Failed"].map(st => `<option value="${escapeHtml(st)}" ${normalizeStepStatus(order.status) === st ? "selected" : ""}>${escapeHtml(tStatus(st))}</option>`).join("")}
                </select>
                <button class="small-action" type="button" data-admin-status-save="${escapeHtml(order.id)}">Save</button>
                ${!isClosedOrder(order.status) ? `<button class="small-action danger" type="button" data-admin-cancel="${escapeHtml(order.id)}">Cancel</button>` : ""}
              </div>
            </div>
          </div>
        </div>
      </article>`;
    }).join("") : `<div class="empty-state"><strong>${t("noOrdersYet")}</strong></div>`;

    const historyRows = productOrders.map(o => `<tr>
      <td><strong>${escapeHtml(o.orderNumber)}</strong><br><span class="table-subtext">${formatDateTime(o.updatedAt)}</span></td>
      <td>${escapeHtml(o.productName)} (${escapeHtml(o.quantityLabel)})</td>
      <td>${escapeHtml(o.businessName)}</td>
      <td>${escapeHtml(o.customerName)}<br><span class="table-subtext">${escapeHtml(o.villageName || "Self Pickup")}</span></td>
      <td>${o.deliveryPartner ? `${escapeHtml(o.deliveryPartner.name)}<br><span class="table-subtext">${escapeHtml(o.deliveryPartner.phone)}</span>` : "—"}</td>
      <td>${currency(o.totalPrice)}</td>
      <td><span class="${statusBadgeClass(o.status)}">${escapeHtml(tStatus(o.status))}</span></td>
    </tr>`).join("");

    const partnerRows = partners.length ? partners.map(p => `<tr>
      <td>${escapeHtml(p.name)}<br><span class="table-subtext">${escapeHtml(p.phone)} · ${escapeHtml(p.email || "")}</span></td>
      <td>${escapeHtml(p.vehicleType || "Bike")} ${p.vehicleNumber ? `(${escapeHtml(p.vehicleNumber)})` : ""}<br><span class="table-subtext">${escapeHtml(p.serviceArea || p.village)}</span></td>
      <td><span class="status-pill ${p.isAvailable ? "" : "pending"}">${p.isAvailable ? t("availableOnline") : t("offlineStatus")}</span></td>
      <td><span class="status-pill ${p.active === false ? "pending" : ""}">${p.active === false ? t("suspended") : t("active")}</span></td>
      <td><div class="table-actions"><button class="small-action ${p.active === false ? "" : "danger"}" data-toggle-user="${escapeHtml(p.id)}">${p.active === false ? t("reactivate") : t("suspend")}</button></div></td>
    </tr>`).join("") : `<tr><td colspan="5">No delivery partners registered yet.</td></tr>`;

    const sellerDeliveryRows = businesses.map(biz => `<tr>
      <td>${escapeHtml(biz.name)}<br><span class="table-subtext">${escapeHtml(biz.owner)} · ${escapeHtml(biz.village)}</span></td>
      <td><input class="inline-number" type="number" min="0" step="1" data-admin-biz-charge="${escapeHtml(biz.id)}" value="${escapeHtml(biz.deliveryCharge ?? 25)}" ${biz.freeDelivery ? "disabled" : ""}></td>
      <td><label><input type="checkbox" data-admin-biz-free="${escapeHtml(biz.id)}" ${biz.freeDelivery ? "checked" : ""}> ${t("freeDelivery")}</label></td>
      <td><button class="small-action" type="button" data-admin-biz-charge-save="${escapeHtml(biz.id)}">${t("updateChargeBtn")}</button></td>
    </tr>`).join("");

    const userRows = users.map(user => `<tr>
      <td>${escapeHtml(user.name)}<br><span class="table-subtext">${escapeHtml(user.email || user.phone || "")}</span></td>
      <td>${escapeHtml(user.role.replace("_", " "))}</td>
      <td><span class="status-pill ${user.active === false ? "pending" : ""}">${user.active === false ? t("suspended") : t("active")}</span></td>
      <td>${user.id === currentUser.id ? "Current admin" : `<button class="small-action ${user.active === false ? "" : "danger"}" data-toggle-user="${escapeHtml(user.id)}">${user.active === false ? t("reactivate") : t("suspend")}</button>`}</td>
    </tr>`).join("");

    const productRows = products.map(product => {
      const business = businessFor(product.businessId);
      return `<tr><td>${escapeHtml(product.name)}</td><td>${escapeHtml(business ? business.name : "Unknown")}</td><td>${currency(product.price)}</td><td><button class="small-action danger" data-admin-delete-product="${escapeHtml(product.id)}">Remove</button></td></tr>`;
    }).join("");

    content.innerHTML = `
      <div class="dashboard-stats admin-stats-grid">
        <div class="stat-card"><span>Registered Sellers</span><strong>${sellersCount}</strong></div>
        <div class="stat-card"><span>Delivery Partners</span><strong>${partners.length}</strong></div>
        <div class="stat-card"><span>${t("pendingDeliveriesTab")}</span><strong>${pendingDeliveries.length}</strong></div>
        <div class="stat-card"><span>${t("delayedDeliveriesTab")}</span><strong>${delayedDeliveries.length}</strong></div>
        <div class="stat-card"><span>${t("completedDeliveriesTab")}</span><strong>${completedDeliveries.length}</strong></div>
      </div>

      <div class="panel-card" style="margin-bottom:24px">
        <div class="dashboard-toolbar" style="margin-bottom:10px">
          <h3>🗺 ${t("adminLiveMapTitle")}</h3>
          <span class="status-pill status-active">📡 ${activeGpsOrders.length} active GPS feed(s)</span>
        </div>
        <div id="adminLiveMap" class="live-map-canvas"></div>
        ${activeGpsOrders.length ? `<table class="dashboard-table" style="margin-top:12px"><thead><tr><th>Order</th><th>Partner</th><th>Live Coordinates</th><th>Distance / ETA</th><th>Updated</th></tr></thead><tbody>${activeGpsOrders.map(o => `<tr><td><strong>${escapeHtml(o.orderNumber)}</strong><br><span class="table-subtext">${escapeHtml(tStatus(o.status))}</span></td><td>${escapeHtml(o.deliveryPartner ? o.deliveryPartner.name : "Rider")}</td><td>${Number(o.partnerLat).toFixed(5)}, ${Number(o.partnerLng).toFixed(5)}</td><td>${o.remainingDistanceKm !== null ? `${o.remainingDistanceKm} km` : "—"}${o.etaMinutes !== null ? ` · ~${o.etaMinutes} min` : ""}</td><td>${escapeHtml(formatAgo(o.partnerLocationUpdatedAt))}</td></tr>`).join("")}</tbody></table>` : ""}
      </div>

      <div class="dashboard-toolbar"><h3>${t("ordersMonitoring")}</h3>
        <div class="tab-pills">
          <button class="category-pill ${adminOrderFilter === "all" ? "active" : ""}" data-admin-order-filter="all">${t("allOrders")} (${productOrders.length})</button>
          <button class="category-pill ${adminOrderFilter === "pending" ? "active" : ""}" data-admin-order-filter="pending">${t("pendingDeliveriesTab")} (${pendingDeliveries.length})</button>
          <button class="category-pill ${adminOrderFilter === "delayed" ? "active" : ""}" data-admin-order-filter="delayed">${t("delayedDeliveriesTab")} (${delayedDeliveries.length})</button>
          <button class="category-pill ${adminOrderFilter === "completed" ? "active" : ""}" data-admin-order-filter="completed">${t("completedDeliveriesTab")} (${completedDeliveries.length})</button>
          <button class="category-pill ${adminOrderFilter === "failed" ? "active" : ""}" data-admin-order-filter="failed">${t("failedRejectedTab")} (${failedRejected.length})</button>
        </div>
      </div>
      <div class="orders-stack">${orderRows}</div>

      <div class="panel-card" style="margin-top:28px">
        <div class="dashboard-toolbar" style="margin-bottom:12px"><h3>${t("manageDeliveryCharges")}</h3></div>
        <form id="adminDeliveryConfigForm" class="delivery-settings-grid">
          <div class="form-field"><label for="globalDefaultCharge">${t("globalDefaultCharge")}</label><input id="globalDefaultCharge" name="defaultDeliveryCharge" type="number" min="0" step="1" value="${escapeHtml(deliveryConfig.defaultDeliveryCharge ?? 25)}"></div>
          <div class="form-field"><label for="globalFreeAbove">${t("globalFreeAbove")}</label><input id="globalFreeAbove" name="globalFreeDeliveryAbove" type="number" min="0" step="1" value="${escapeHtml(deliveryConfig.globalFreeDeliveryAbove ?? 0)}"></div>
          <div class="form-field" style="display:flex;align-items:flex-end"><button class="button button-primary button-small" type="submit">${t("saveGlobalSettings")}</button></div>
        </form>
        <div class="dashboard-toolbar" style="margin-top:16px"><h3>${t("sellerDeliveryCharges")}</h3></div>
        <table class="dashboard-table"><thead><tr><th>Business</th><th>Fee (₹)</th><th>Free Delivery</th><th>Action</th></tr></thead><tbody>${sellerDeliveryRows}</tbody></table>
      </div>

      <div class="dashboard-toolbar" style="margin-top:28px"><h3>${t("manageDeliveryPartners")}</h3></div>
      <table class="dashboard-table"><thead><tr><th>Partner / Contact</th><th>Vehicle & Area</th><th>Availability</th><th>Status</th><th>Action</th></tr></thead><tbody>${partnerRows}</tbody></table>

      <div class="dashboard-toolbar" style="margin-top:28px"><h3>${t("codPaymentsTab")}</h3><span class="status-pill status-delivered">Collected: ${currency(codCollectedTotal)} · Pending: ${currency(codPendingTotal)}</span></div>
      <table class="dashboard-table"><thead><tr><th>Order</th><th>Customer</th><th>Partner</th><th>Amount</th><th>Payment Status</th><th>Timestamp</th></tr></thead><tbody>${productOrders.length ? productOrders.map(o => {
        const isOnline = o.paymentMethod === "online";
        const cStatus = isOnline
          ? "paid_online"
          : (o.paymentStatus === "cod_collected" || o.status === "COD Collected")
            ? "collected"
            : ["Cancelled", "Rejected", "Delivery Failed"].includes(o.status)
              ? "cancelled"
              : "pending";
        return `<tr><td><strong>${escapeHtml(o.orderNumber)}</strong></td><td>${escapeHtml(o.customerName)}</td><td>${o.deliveryPartner ? escapeHtml(o.deliveryPartner.name) : "—"}</td><td><strong>${currency(o.totalPrice)}</strong></td><td><span class="status-pill ${cStatus === "collected" ? "status-delivered" : cStatus === "paid_online" ? "status-active" : cStatus === "cancelled" ? "status-danger" : "pending"}">${cStatus === "paid_online" ? "💳 Online Paid" : cStatus === "collected" ? t("codCollectedBadge") : cStatus === "cancelled" ? "Cancelled" : t("codPendingBadge")}</span></td><td>${escapeHtml(formatDateTime(o.codCollectedAt || o.updatedAt))}</td></tr>`;
      }).join("") : '<tr><td colspan="6">No transactions yet.</td></tr>'}</tbody></table>

      <div class="dashboard-toolbar" style="margin-top:28px"><h3>${t("deliveryHistoryTab")}</h3></div>
      <table class="dashboard-table"><thead><tr><th>Order</th><th>Product</th><th>Seller</th><th>Customer</th><th>Partner</th><th>Total</th><th>Status</th></tr></thead><tbody>${historyRows || '<tr><td colspan="7">No deliveries yet.</td></tr>'}</tbody></table>

      <div class="dashboard-toolbar" style="margin-top:28px"><h3>${t("manageSellers")} ${pendingBusinesses.length ? `<span class="status-pill pending">${pendingBusinesses.length} pending</span>` : ""}</h3></div>
      <table class="dashboard-table"><thead><tr><th>Business / seller</th><th>Category</th><th>Village</th><th>Status</th><th>Actions</th></tr></thead><tbody>${businesses.map(business => `<tr><td>${escapeHtml(business.name)}<br><span class="table-subtext">${escapeHtml(business.owner || "")}</span></td><td>${escapeHtml(categoryLabel(business.category))}</td><td>${escapeHtml(business.village || "")}</td><td><span class="status-pill ${business.approved === false ? "pending" : ""}">${business.approved === false ? t("pending") : t("approved")}</span></td><td><div class="table-actions"><button class="small-action" data-open-business="${escapeHtml(business.id)}">View</button>${business.approved === false ? `<button class="small-action" data-approve-business="${escapeHtml(business.id)}">${t("approve")}</button><button class="small-action danger" data-reject-business="${escapeHtml(business.id)}">Reject</button>` : ""}<button class="small-action danger" data-report-business="${escapeHtml(business.id)}">${reports.includes(business.id) ? "Reported" : "Report"}</button></div></td></tr>`).join("")}</tbody></table>

      <div class="dashboard-toolbar" style="margin-top:28px"><h3>All Accounts</h3></div>
      <table class="dashboard-table"><thead><tr><th>Name / contact</th><th>Role</th><th>Status</th><th>Action</th></tr></thead><tbody>${userRows}</tbody></table>

      <div class="dashboard-toolbar" style="margin-top:28px"><h3>Manage products</h3></div>
      <table class="dashboard-table"><thead><tr><th>Product</th><th>Business</th><th>Price</th><th>Action</th></tr></thead><tbody>${productRows}</tbody></table>

      <div class="dashboard-toolbar" style="margin-top:28px"><h3>Reported listings</h3></div>
      ${reports.length ? reports.map(id => { const business = businessFor(id); return `<div class="request-card"><div><strong>${escapeHtml(business ? business.name : "Listing removed")}</strong><span>Flagged for admin review</span></div><button class="small-action" data-clear-report="${escapeHtml(id)}">Clear report</button></div>`; }).join("") : `<div class="empty-state"><strong>No reported listings.</strong></div>`}`;
    setTimeout(() => initAdminLiveMap(), 0);
  }

  function editProfileForm() {
    if (!requireRole("customer", "Only customers can edit customer profiles.")) return;
    openModal(`<div class="eyebrow"><span class="eyebrow-line"></span> YOUR CUSTOMER PROFILE</div><h2 id="modalTitle">Edit your profile.</h2>
      <form id="profileForm">
        <div class="form-grid">
          <div class="form-field"><label for="profileName">Full name *</label><input id="profileName" name="name" required value="${escapeHtml(currentUser.name)}"></div>
          <div class="form-field"><label for="profilePhone">Mobile number *</label><input id="profilePhone" name="phone" required value="${escapeHtml(currentUser.phone)}"></div>
          <div class="form-field"><label for="profileEmail">Email (optional)</label><input id="profileEmail" name="email" type="email" value="${escapeHtml(currentUser.email)}"></div>
          <div class="form-field"><label for="profileVillage">Village name *</label><input id="profileVillage" name="village" required value="${escapeHtml(currentUser.village)}"></div>
          <div class="form-field"><label for="profileDistrict">District *</label><input id="profileDistrict" name="district" required value="${escapeHtml(currentUser.district)}"></div>
          <div class="form-field"><label for="profileAddress">Default delivery address</label><input id="profileAddress" name="address" value="${escapeHtml(currentUser.address)}"></div>
          <div class="form-field full"><label for="profilePhoto">Profile photo (optional)</label><input id="profilePhoto" name="profilePhoto" type="file" accept="image/*" data-preview-target="profilePhotoPreview"><div class="image-preview" id="profilePhotoPreview">${currentUser.profilePhoto ? `<img src="${escapeHtml(currentUser.profilePhoto)}" alt="Current profile photo">` : ""}</div></div>
        </div>
        <button class="button button-primary form-submit" type="submit">Save profile</button>
      </form>`);
  }

  async function saveProfileForm(form) {
    const data = new FormData(form);
    try {
      const upload = form.querySelector('[name="profilePhoto"]')?.files[0];
      const profilePhoto = upload ? await readImageFile(upload) : currentUser.profilePhoto;
      const res = await apiFetch("/api/profile", {
        method: "PUT",
        body: JSON.stringify({
          name: String(data.get("name")).trim(),
          phone: String(data.get("phone")).trim(),
          email: String(data.get("email") || "").trim(),
          village: String(data.get("village")).trim(),
          district: String(data.get("district")).trim(),
          address: String(data.get("address") || "").trim(),
          profilePhoto
        })
      });
      currentUser = res.user;
      closeModal();
      await refreshState(true);
      toast("Profile updated.");
    } catch (error) {
      toast(error.message || "Could not update profile.", true);
    }
  }

  function renderBuySubmitButtonHtml(label) {
    if (window.GramaDepotButton) {
      const doneLabel = language === "te" ? "ఆర్డర్ చేయబడింది" : "Order Placed";
      return window.GramaDepotButton.renderHtml({ label, doneLabel });
    }
    return `<button class="button button-primary form-submit" type="submit">${escapeHtml(label)} <span aria-hidden="true">→</span></button>`;
  }

  async function runDepotOrderSubmit(form, requestFn) {
    const depotRoot = form.querySelector("[data-depot-root]");
    const controller = depotRoot && window.GramaDepotButton ? window.GramaDepotButton.createController(depotRoot) : null;
    if (controller && controller.isBusy()) return null;
    const animPromise = controller ? controller.start() : Promise.resolve();
    try {
      const [result] = await Promise.all([requestFn(), animPromise]);
      return result;
    } catch (err) {
      if (controller) controller.reset();
      throw err;
    }
  }

  function productModal(product) {
    const business = businessFor(product.businessId);
    if (!business) return;
    const favorite = favorites.includes(business.id);
    const saved = savedProducts.includes(product.id);
    const sellerProducts = products.filter(item => item.businessId === business.id && item.availability !== false);
    const prodReviews = reviews.filter(r => r.productId === product.id);
    const shopReviews = reviews.filter(r => r.businessId === business.id && !r.productId);
    const stockQty = product.stockQty === undefined || product.stockQty === null ? 25 : Number(product.stockQty);
    const inStock = product.availability !== false && stockQty > 0;
    const ratingInfo = productRatingSummary(product.id);
    openModal(`<div class="eyebrow"><span class="eyebrow-line"></span> ${escapeHtml(categoryLabel(product.category))}</div><h2 id="modalTitle">${escapeHtml(product.name)}</h2>
      <img class="detail-image" src="${escapeHtml(product.image || business.image)}" alt="${escapeHtml(product.name)}">
      <div class="detail-meta">
        <span><strong>${currency(product.price)}</strong>${product.originalPrice > product.price ? ` <del class="mrp-price">${currency(product.originalPrice)}</del>` : ""} / ${escapeHtml(product.unit || "each")}</span>
        ${product.discountPercent > 0 ? `<span class="status-pill status-delivered">${product.discountPercent}% OFF</span>` : ""}
        <span>${escapeHtml(business.name)} ✓</span>
        <span>⌖ ${escapeHtml(product.village || business.village)}</span>
        <span class="status-pill">${inStock ? `${t("inStockLabel")} (${stockQty})` : t("outOfStockLabel")}</span>
        <span class="status-pill">${escapeHtml(deliveryBadgeText(business))}</span>
      </div>
      <p class="detail-description">${escapeHtml(product.description || business.description)}</p>
      <div class="detail-actions">
        <button class="button button-primary" data-order-product="${escapeHtml(product.id)}" ${!inStock ? "disabled" : ""}>${inStock ? t("placeOrder") : t("outOfStockLabel")} <span aria-hidden="true">→</span></button>
        <button class="button button-outline" data-add-to-cart="${escapeHtml(product.id)}" ${!inStock ? "disabled" : ""}>🛒 ${t("addToCart")}</button>
        <button class="button button-outline" data-contact-business="${escapeHtml(business.id)}">Message seller</button>
        <button class="button button-outline" data-save-product="${escapeHtml(product.id)}">${saved ? "♥ Wishlist saved" : "♡ Add to Wishlist"}</button>
        <button class="button button-outline" data-favorite="${escapeHtml(business.id)}">${favorite ? "♥ Shop saved" : "♡ Save shop"}</button>
      </div>
      <div class="detail-list">
        <h3>Product reviews ${ratingInfo.count ? `(★ ${ratingInfo.avg.toFixed(1)} · ${ratingInfo.count})` : ""}</h3>
        ${prodReviews.length ? prodReviews.map(review => `<div class="detail-list-item"><span><strong>${escapeHtml(review.name)}</strong> · ${"★".repeat(Number(review.rating))}<br>${escapeHtml(review.text)}</span></div>`).join("") : `<p class="form-hint">No reviews for this product yet. Be the first to review it!</p>`}
        <div class="action-row" style="margin-top:10px;margin-bottom:14px">
          <button class="small-action primary-mini" type="button" data-review-product="${escapeHtml(product.id)}">★ Review this product</button>
          <button class="small-action" type="button" data-review-business="${escapeHtml(business.id)}">Review seller shop</button>
        </div>
        <h3>More from ${escapeHtml(business.name)}</h3>${sellerProducts.slice(0, 4).map(item => `<div class="detail-list-item"><span>${escapeHtml(item.name)}</span><strong>${currency(item.price)}</strong></div>`).join("")}
        ${shopReviews.length ? `<h3 style="margin-top:18px">Seller shop reviews</h3>${shopReviews.slice(0, 3).map(review => `<div class="detail-list-item"><span>${escapeHtml(review.name)} · ${"★".repeat(Number(review.rating))}<br>${escapeHtml(review.text)}</span></div>`).join("")}` : ""}
      </div>`);
  }

  function checkoutModal(product, business) {
    if (!requireRole("customer", "Sign in as a customer to place an order.")) return;
    const supportsHome = business.supportsHomeDelivery !== false;
    const supportsPickup = business.supportsSelfPickup !== false;
    const defaultOption = supportsHome ? "home_delivery" : "self_pickup";
    const pickupAddr = [business.address, business.village, business.district].filter(Boolean).join(", ");
    const defaultAddr = addresses.find(a => a.isDefault) || addresses[0] || null;

    openModal(`<div class="eyebrow"><span class="eyebrow-line"></span> ${t("checkoutEyebrow")}</div>
      <h2 id="modalTitle">${t("checkoutTitle")}</h2>
      <p class="modal-lead"><strong>${escapeHtml(product.name)}</strong> (${currency(product.price)} / ${escapeHtml(product.unit || "each")}) · ${escapeHtml(business.name)}</p>
      <form id="checkoutForm" data-product-id="${escapeHtml(product.id)}" data-business-id="${escapeHtml(business.id)}" data-idempotency-key="${escapeHtml(genIdempotencyKey())}">
        ${addresses.length ? `<div class="form-field"><label for="checkoutSavedAddr">${t("savedAddressesTitle")}</label>
          <select id="checkoutSavedAddr">${addresses.map(a => `<option value="${escapeHtml(a.id)}" ${defaultAddr && defaultAddr.id === a.id ? "selected" : ""}>${escapeHtml(a.label)}: ${escapeHtml(a.address)}, ${escapeHtml(a.village)}</option>`).join("")}</select>
        </div>` : ""}
        <div class="form-field">
          <label>${t("deliveryOptionLabel")} *</label>
          <div class="delivery-option-cards">
            ${supportsHome ? `<label class="delivery-option-card ${defaultOption === "home_delivery" ? "selected" : ""}">
              <input type="radio" name="deliveryOption" value="home_delivery" ${defaultOption === "home_delivery" ? "checked" : ""}>
              <div><strong>🚚 ${t("homeDelivery")}</strong><span>${t("homeDeliveryDesc")}</span></div>
            </label>` : ""}
            ${supportsPickup ? `<label class="delivery-option-card ${defaultOption === "self_pickup" ? "selected" : ""}">
              <input type="radio" name="deliveryOption" value="self_pickup" ${defaultOption === "self_pickup" ? "checked" : ""}>
              <div><strong>🏪 ${t("selfPickup")}</strong><span>${t("selfPickupDesc")}</span></div>
            </label>` : ""}
          </div>
        </div>

        <div class="form-grid">
          <div class="form-field"><label for="checkoutQuantity">${t("quantity")} *</label><input id="checkoutQuantity" name="quantity" type="number" min="1" max="999" step="1" required value="1"></div>
          <div class="form-field"><label for="checkoutCustomerName">${t("customerName")} *</label><input id="checkoutCustomerName" name="customerName" required value="${escapeHtml(defaultAddr ? defaultAddr.recipientName : (currentUser.name || ""))}"></div>
          <div class="form-field"><label for="checkoutPhone">${t("mobileNumber")} *</label><input id="checkoutPhone" name="customerPhone" required inputmode="tel" value="${escapeHtml(defaultAddr ? defaultAddr.phone : (currentUser.phone || ""))}"></div>
          <div class="form-field"><label for="checkoutVillage">${t("villageName")} <span class="home-req">*</span></label><input id="checkoutVillage" name="villageName" value="${escapeHtml(defaultAddr ? defaultAddr.village : (currentUser.village || ""))}" ${defaultOption === "home_delivery" ? "required" : ""}></div>
        </div>

        <div id="homeDeliveryFields" class="${defaultOption === "self_pickup" ? "hidden" : ""}">
          <div class="form-field"><label for="checkoutAddress">${t("fullDeliveryAddress")} *</label><textarea id="checkoutAddress" name="deliveryAddress" maxlength="300" placeholder="House no, street, locality..." ${defaultOption === "home_delivery" ? "required" : ""}>${escapeHtml(defaultAddr ? defaultAddr.address : (currentUser.address || ""))}</textarea></div>
          <div class="form-grid">
            <div class="form-field"><label for="checkoutLandmark">${t("landmark")} *</label><input id="checkoutLandmark" name="landmark" maxlength="120" value="${escapeHtml(defaultAddr ? defaultAddr.landmark : "")}" placeholder="Near temple, school, bus stop..." ${defaultOption === "home_delivery" ? "required" : ""}></div>
            <div class="form-field"><label for="checkoutInstructions">${t("deliveryInstructions")}</label><input id="checkoutInstructions" name="deliveryInstructions" maxlength="200" value="${escapeHtml(defaultAddr ? defaultAddr.instructions : "")}" placeholder="${t("deliveryInstructionsPlaceholder")}"></div>
          </div>
          <div class="form-field gps-pin-row">
            <input type="hidden" id="checkoutCustomerLat" name="customerLat">
            <input type="hidden" id="checkoutCustomerLng" name="customerLng">
            <button class="small-action" type="button" id="pinCheckoutGpsBtn">📍 ${t("pinMyGpsBtn")}</button>
            <span class="form-hint" id="checkoutGpsStatus">Optional: helps calculate live route & ETA.</span>
          </div>
        </div>

        <div id="selfPickupInfo" class="notice ${defaultOption === "home_delivery" ? "hidden" : ""}">
          <strong>${t("pickupAddressLabel")}:</strong> ${escapeHtml(pickupAddr)}
          ${business.openingTime && business.closingTime ? `<br><span>Hours: ${escapeHtml(business.openingTime)} – ${escapeHtml(business.closingTime)}</span>` : ""}
        </div>

        ${renderPaymentMethodSelectorHtml("onlinePaymentFields", "checkoutUpiId")}

        <div class="form-field"><label for="checkoutMessage">${t("messageToSeller")}</label><input id="checkoutMessage" name="message" maxlength="250"></div>

        <div class="checkout-price-box" id="checkoutPriceBox"></div>

        ${renderBuySubmitButtonHtml(t("placeOrder"))}
      </form>`);

    updateCheckoutPriceBox(product, business);
  }

  function updateCheckoutPriceBox(product, business) {
    const form = $("#checkoutForm");
    const box = $("#checkoutPriceBox");
    if (!form || !box) return;
    const option = form.querySelector('input[name="deliveryOption"]:checked')?.value || "home_delivery";
    const payMethod = form.querySelector('input[name="paymentMethod"]:checked')?.value || "cod";
    const qty = Math.max(1, Math.floor(Number(form.querySelector('[name="quantity"]').value || 1)));
    const productSubtotal = Math.round(Number(product.price) * qty * 100) / 100;
    const deliveryFee = computeDeliveryFee(business, option, productSubtotal);
    const total = Math.round((productSubtotal + deliveryFee) * 100) / 100;

    const isHome = option === "home_delivery";
    $("#homeDeliveryFields")?.classList.toggle("hidden", !isHome);
    $("#selfPickupInfo")?.classList.toggle("hidden", isHome);
    $("#onlinePaymentFields")?.classList.toggle("hidden", payMethod !== "online");
    form.querySelectorAll(".delivery-option-card, .online-provider-card").forEach(card => {
      const radio = card.querySelector("input[type=radio]");
      card.classList.toggle("selected", Boolean(radio && radio.checked));
    });
    ["checkoutVillage", "checkoutAddress", "checkoutLandmark"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.required = isHome;
    });

    const feeText = deliveryFee === 0 ? `${currency(0)} (${t("freeDelivery")})` : currency(deliveryFee);
    box.innerHTML = `<div class="checkout-price-title">${t("priceBreakdown")}</div>
      <div class="checkout-price-row"><span>${t("productPrice")} (${currency(product.price)} × ${qty})</span><strong>${currency(productSubtotal)}</strong></div>
      <div class="checkout-price-row"><span>${t("deliveryCharge")}</span><strong>${feeText}</strong></div>
      <div class="checkout-price-row total"><span>${t("totalPrice")}</span><strong>${currency(total)}</strong></div>
      <div class="checkout-formula">${t("productPrice")} (${currency(productSubtotal)}) + ${t("deliveryCharge")} (${currency(deliveryFee)}) = <strong>${currency(total)}</strong></div>`;
  }

  function contactSeller(business) {
    if (!requireRole("customer", "Sign in as a customer to contact a seller.")) return;
    openModal(`<div class="eyebrow"><span class="eyebrow-line"></span> A LOCAL CONNECTION</div><h2 id="modalTitle">Contact ${escapeHtml(business.name)}.</h2>
      <form id="contactForm" data-business-id="${escapeHtml(business.id)}">
        <div class="form-field"><label for="contactMessage">Your message *</label><textarea id="contactMessage" name="message" required maxlength="400"></textarea></div>
        <button class="button button-primary form-submit" type="submit">Send message <span aria-hidden="true">→</span></button>
      </form>`);
  }

  function reviewModal(business, product = null) {
    if (!requireRole("customer", "Sign in as a customer to leave a review.")) return;
    openModal(`<div class="eyebrow"><span class="eyebrow-line"></span> SHARE YOUR EXPERIENCE</div><h2 id="modalTitle">${product ? `Review ${escapeHtml(product.name)}` : `Review ${escapeHtml(business.name)}.`}</h2>
      <form id="reviewForm" data-business-id="${escapeHtml(business.id)}" data-product-id="${product ? escapeHtml(product.id) : ""}">
        <div class="form-field"><label for="reviewRating">Rating *</label><select id="reviewRating" name="rating" required><option value="5">★★★★★ — Loved it</option><option value="4">★★★★ — Great</option><option value="3">★★★ — Good</option><option value="2">★★ — Could be better</option><option value="1">★ — Poor</option></select></div>
        <div class="form-field"><label for="reviewText">Your review *</label><textarea id="reviewText" name="text" required maxlength="400"></textarea></div>
        <button class="button button-primary form-submit" type="submit">Submit review</button>
      </form>`);
  }

  function productForm(product = null) {
    if (!requireRole("seller", "Only sellers can manage products.")) return;
    const business = sellerBusiness();
    if (!business) {
      toast("Set up your business before managing products.", true);
      return;
    }
    const edit = Boolean(product);
    openModal(`<div class="eyebrow"><span class="eyebrow-line"></span> YOUR SHOP, YOUR STORY</div><h2 id="modalTitle">${edit ? "Edit product & offers." : "Add a product."}</h2>
      <form id="productForm" data-product-id="${edit ? escapeHtml(product.id) : ""}">
        <div class="form-grid">
          <div class="form-field full"><label for="productName">Product name *</label><input id="productName" name="name" required maxlength="70" value="${edit ? escapeHtml(product.name) : ""}"></div>
          <div class="form-field"><label for="productCategory">Category *</label><select id="productCategory" name="category" required>${categories.map(cat => `<option value="${escapeHtml(cat.name)}" ${edit && product.category === cat.name ? "selected" : ""}>${escapeHtml(cat.label)}</option>`).join("")}</select></div>
          <div class="form-field"><label for="productPrice">Selling price in ₹ *</label><input id="productPrice" name="price" type="number" min="0.01" step="0.01" required value="${edit ? escapeHtml(product.price) : ""}"></div>
          <div class="form-field"><label for="productOriginalPrice">Original MRP in ₹ (for deal badge)</label><input id="productOriginalPrice" name="originalPrice" type="number" min="0" step="0.01" placeholder="Optional, higher than selling price" value="${edit && product.originalPrice ? escapeHtml(product.originalPrice) : ""}"></div>
          <div class="form-field"><label for="productDiscount">Discount % (optional)</label><input id="productDiscount" name="discountPercent" type="number" min="0" max="90" step="1" placeholder="0 – 90" value="${edit && product.discountPercent ? escapeHtml(product.discountPercent) : ""}"></div>
          <div class="form-field"><label for="productStock">Available stock qty *</label><input id="productStock" name="stockQty" type="number" min="0" max="99999" step="1" required value="${edit && product.stockQty !== undefined ? escapeHtml(product.stockQty) : 25}"></div>
          <div class="form-field"><label for="productUnit">Unit *</label><input id="productUnit" name="unit" required maxlength="30" value="${edit ? escapeHtml(product.unit || "each") : "each"}"></div>
          <div class="form-field"><label for="productVillage">Village *</label><input id="productVillage" name="village" required value="${edit ? escapeHtml(product.village || "") : escapeHtml(business.village || "")}"></div>
          <div class="form-field"><label for="productOfferLabel">Special offer badge (optional)</label><input id="productOfferLabel" name="offerLabel" maxlength="60" placeholder="e.g., Harvest Deal, Combo Offer" value="${edit ? escapeHtml(product.offerLabel || "") : ""}"></div>
          <div class="form-field full"><label class="checkbox-pill"><input type="checkbox" name="isFeatured" ${edit && product.isFeatured ? "checked" : ""}> Feature this product on Homepage Best Deals &amp; Featured</label></div>
          <div class="form-field full"><label for="productDescription">Product description *</label><textarea id="productDescription" name="description" required maxlength="400">${edit ? escapeHtml(product.description || "") : ""}</textarea></div>
          <div class="form-field full product-photo-field">
            <label>Product photo (optional)</label>
            <button class="button button-outline button-small" type="button" data-product-camera-start>📷 Take a photo</button>
            <div class="product-camera-panel hidden" id="productCameraPanel">
              <video id="productCameraVideo" autoplay playsinline muted></video>
              <div class="product-camera-actions">
                <button class="button button-primary button-small" type="button" data-product-camera-capture>Capture photo</button>
                <button class="small-action" type="button" data-product-camera-stop>Close camera</button>
              </div>
            </div>
            <label for="productUpload" class="product-upload-label">Or upload a photo</label>
            <input id="productUpload" name="photo" type="file" accept="image/*" data-preview-target="productPhotoPreview">
            <div class="image-preview" id="productPhotoPreview">${edit && product.image ? `<img src="${escapeHtml(product.image)}" alt="Current product photo">` : ""}</div>
          </div>
        </div>
        <button class="button button-primary form-submit" type="submit">${edit ? "Save changes" : "Add product"} <span aria-hidden="true">→</span></button>
      </form>`);
  }

  async function saveProductForm(form) {
    const data = new FormData(form);
    const capturedImage = productCapturedImages.get(form) || "";
    const existingId = form.dataset.productId;
    const existing = existingId ? products.find(p => p.id === existingId) : null;
    const file = form.querySelector('[name="photo"]').files[0];
    try {
      const uploaded = file ? await readImageFile(file) : "";
      const payload = {
        name: String(data.get("name")).trim(),
        category: String(data.get("category")),
        price: Number(data.get("price")),
        originalPrice: Number(data.get("originalPrice") || 0),
        discountPercent: Number(data.get("discountPercent") || 0),
        stockQty: Number(data.get("stockQty") ?? 25),
        offerLabel: String(data.get("offerLabel") || "").trim(),
        isFeatured: Boolean(form.querySelector('[name="isFeatured"]')?.checked),
        unit: String(data.get("unit")).trim(),
        village: String(data.get("village") || "").trim(),
        description: String(data.get("description") || "").trim(),
        image: uploaded || capturedImage || (existing && existing.image) || ""
      };
      if (existingId) {
        await apiFetch(`/api/products/${encodeURIComponent(existingId)}`, { method: "PUT", body: JSON.stringify(payload) });
      } else {
        await apiFetch("/api/products", { method: "POST", body: JSON.stringify(payload) });
      }
      closeModal();
      await refreshState(true);
      toast(existing ? "Product updated." : "Product added.");
    } catch (error) {
      toast(error.message || "Could not save product.", true);
    }
  }

  function openNotificationsModal() {
    if (!currentUser) return;
    openModal(`<div class="eyebrow"><span class="eyebrow-line"></span> ${t("notifications").toUpperCase()}</div>
      <div class="dashboard-toolbar" style="margin-bottom:10px">
        <h2 id="modalTitle" style="margin:0">${t("notifications")}</h2>
        ${notifications.some(n => !n.isRead) ? `<button class="small-action" type="button" id="markAllNotificationsRead">${t("markAllRead")}</button>` : ""}
      </div>
      <div class="notifications-list">
        ${notifications.length ? notifications.map(n => `<div class="notif-item ${n.isRead ? "read" : "unread"}" data-notif-id="${escapeHtml(n.id)}">
          <div>
            <strong>${escapeHtml(language === "te" ? n.titleTe : n.title)}</strong>
            <p>${escapeHtml(language === "te" ? n.messageTe : n.message)}</p>
            <span>${formatDateTime(n.createdAt)}</span>
          </div>
          ${!n.isRead ? `<button class="small-action" type="button" data-mark-notif-read="${escapeHtml(n.id)}">✓</button>` : ""}
        </div>`).join("") : `<div class="empty-state"><strong>${t("noNotifications")}</strong></div>`}
      </div>`);
  }

  function setLanguage(next) {
    language = next;
    localStorage.setItem(LANG_KEY, language);
    const htmlMap = [
      ["#announcementText", "announcement"],
      [".main-nav a:nth-child(1) .rail-label", "navExplore"],
      [".main-nav a:nth-child(2) .rail-label", "navBusinesses"],
      [".main-nav a:nth-child(3) .rail-label", "navHow"],
      ["#navSellerLogin .rail-label", "sellerLoginNav"],
      ["#navDeliveryPartner .rail-label", "deliveryPartnerPortal"],
      ["#buyerLoginButton .rail-label", "buyerLoginBtn"],
      ["#demoModeButton .rail-label", "demoModeBtn"],
      ["#headerDashboardBtn .rail-label", "headerDashboard"],
      ["#headerSignOutButton .rail-label", "headerLogout"],
      ["#footerBuyerLogin", "footerBuyerLogin"],
      ["#heroTitle", "heroTitle"],
      ["#heroSubtitle", "heroSubtitle"],
      ["#heroSearchForm .button", "heroSearchButton"],
      [".discover-section .eyebrow", "discoverEyebrow"],
      [".discover-section .section-heading h2", "discoverTitle"],
      [".discover-section .text-link", "seeEverything"],
      ["#marketplace h3", "popularAroundYou"],
      [".business-section .eyebrow", "businessEyebrow"],
      [".business-section .section-heading h2", "businessTitle"],
      [".business-section .text-link", "discoverShops"],
      [".how-intro .eyebrow", "howEyebrow"],
      [".how-intro h2", "howTitle"],
      [".how-intro p", "howDescription"],
      [".how-intro .button", "exploreMarket"],
      [".step:nth-child(1) h3", "stepFind"],
      [".step:nth-child(1) p", "stepFindDescription"],
      [".step:nth-child(2) h3", "stepConnect"],
      [".step:nth-child(2) p", "stepConnectDescription"],
      [".step:nth-child(3) h3", "stepLocal"],
      [".step:nth-child(3) p", "stepLocalDescription"],
      [".footer-brand p", "footerTagline"],
      [".footer-links a:nth-child(1)", "footerExplore"],
      [".footer-links a:nth-child(2)", "footerBusinesses"],
      [".footer-links a:nth-child(3)", "footerHow"],
      ["#footerListBusiness", "footerListBusiness"],
      ["#footerDeliveryPartner", "footerPartner"],
      ["#footerBottomLeft", "footerBottomLeft"],
      ["#footerBottomRight", "footerBottomRight"],
      ["#signOutButton", "signOut"],
      ["#statBusinessesLabel", "trustBusinesses"],
      ["#statProductsLabel", "trustProducts"],
      ["#statVillagesLabel", "statVillagesLabel"],
      ["#statDeliveredLabel", "statDeliveredLabel"],
      ["#shopByCategoryTitle", "shopByCategoryTitle"],
      ["#shopByCategorySub", "shopByCategorySub"],
      ["#bestDealsTitle", "bestDealsTitle"],
      ["#bestDealsSub", "bestDealsSub"],
      ["#nearbyProductsTitle", "nearbyProductsTitle"],
      ["#villagePickerLabel", "villagePickerLabel"],
      ["#recentProductsTitle", "recentProductsTitle"],
      ["#recentProductsSub", "recentProductsSub"],
      ["#requestProductHeading", "requestProductHeading"],
      ["#requestProductDesc", "requestProductDesc"],
      ["#communityRequestsTitle", "communityRequestsTitle"],
      ["#viewAllProductsBtn", "viewAllProductsBtn"]
    ];
    for (const [selector, key] of htmlMap) {
      const el = $(selector);
      if (!el) continue;
      if (key === "heroSearchButton" || key === "seeEverything" || key === "discoverShops" || key === "exploreMarket") {
        el.innerHTML = `${t(key)} <span aria-hidden="true">→</span>`;
      } else {
        el.innerHTML = t(key);
      }
    }
    const heroInput = $("#heroSearchInput");
    if (heroInput) heroInput.placeholder = t("heroSearchPlaceholder");
    const prodSearch = $("#productSearch");
    if (prodSearch) prodSearch.placeholder = t("searchMarketPlaceholder");
    const bizSearch = $("#businessSearch");
    if (bizSearch) bizSearch.placeholder = t("searchBusinessPlaceholder");

    if ($("#signInButton")) $("#signInButton").textContent = t("signIn");
    if ($("#listBusinessButton")) $("#listBusinessButton").innerHTML = `${t("listBusiness")} <span aria-hidden="true">↗</span>`;
    const langBtnLabel = $("#languageToggle .rail-label");
    if (langBtnLabel) langBtnLabel.textContent = language === "en" ? "తెలుగు" : "English";
    else if ($("#languageToggle")) $("#languageToggle").textContent = language === "en" ? "తెలుగు" : "English";
    $$(".side-rail .rail-item").forEach(item => {
      const lbl = item.querySelector(".rail-label")?.textContent?.trim();
      if (lbl) item.title = lbl;
    });
    document.documentElement.lang = language === "te" ? "te" : "en";
    renderAll();
    if (categoryPageState.openCategory) renderCategoryPage();
  }

  async function addToCart(productId, quantity = 1) {
    if (!requireRole("customer", "Sign in as a Buyer / Customer to add products to your cart.")) return;
    try {
      const res = await apiFetch("/api/cart", {
        method: "POST",
        body: JSON.stringify({ productId, quantity })
      });
      cartItems = res.cartItems || [];
      renderHeader();
      if (currentUser.role === "customer" && !$("#dashboard").classList.contains("hidden")) renderDashboard();
      toast(t("addedToCart"));
    } catch (err) {
      toast(err.message, true);
    }
  }

  async function performSignOut() {
    try {
      if (authToken) await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {}
    setToken("");
    currentUser = null;
    favorites = [];
    savedProducts = [];
    cartItems = [];
    addresses = [];
    supportTickets = [];
    orders = [];
    notifications = [];
    users = [];
    buyerTab = "home";
    stopGpsSharing();
    disconnectRealtime();
    hideDashboard();
    renderHeader();
    toast("You have signed out.");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startVoiceSearch(onTranscript, triggerBtn) {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      toast(t("voiceUnsupported"), true);
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = language === "te" ? "te-IN" : "en-IN";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      if (triggerBtn) triggerBtn.classList.add("listening");
      toast(t("voiceListening"));
      rec.onresult = event => {
        const transcript = (event.results && event.results[0] && event.results[0][0] && event.results[0][0].transcript) || "";
        if (transcript) onTranscript(transcript.trim());
      };
      rec.onerror = () => {
        if (triggerBtn) triggerBtn.classList.remove("listening");
        toast(t("voiceUnsupported"), true);
      };
      rec.onend = () => {
        if (triggerBtn) triggerBtn.classList.remove("listening");
      };
      rec.start();
    } catch {
      if (triggerBtn) triggerBtn.classList.remove("listening");
      toast(t("voiceUnsupported"), true);
    }
  }

  // Event bindings
  $("#heroSearchForm").addEventListener("submit", event => {
    event.preventDefault();
    $("#productSearch").value = $("#heroSearchInput").value;
    activeCategory = "all";
    $("#categoryFilter").value = "all";
    renderProducts();
    $("#marketplace").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  $("#heroVoiceBtn")?.addEventListener("click", () => {
    startVoiceSearch(text => {
      $("#heroSearchInput").value = text;
      $("#productSearch").value = text;
      activeCategory = "all";
      $("#categoryFilter").value = "all";
      renderProducts();
      $("#marketplace").scrollIntoView({ behavior: "smooth", block: "start" });
    }, $("#heroVoiceBtn"));
  });
  $("#marketVoiceBtn")?.addEventListener("click", () => {
    startVoiceSearch(text => {
      $("#productSearch").value = text;
      renderProducts();
    }, $("#marketVoiceBtn"));
  });
  $("#villageFilter")?.addEventListener("change", event => {
    activeVillage = event.target.value;
    renderProducts();
  });
  $("#productSearch").addEventListener("input", renderProducts);
  $("#businessSearch").addEventListener("input", renderBusinesses);
  $("#businessCategoryFilter").addEventListener("change", event => {
    activeBusinessCategory = event.target.value;
    renderBusinesses();
  });
  $("#categoryFilter").addEventListener("change", event => {
    activeCategory = event.target.value;
    renderCategories();
    renderProducts();
  });
  $("#sortFilter").addEventListener("change", renderProducts);
  $("#categoryList").addEventListener("click", event => {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    const cat = button.dataset.category;
    if (cat === "all") {
      activeCategory = "all";
      $("#categoryFilter").value = "all";
      renderCategories();
      renderProducts();
      $("#marketplace").scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    openCategoryPage(cat);
  });
  $("#explore").addEventListener("click", async event => {
    const showcaseBtn = event.target.closest("[data-showcase-category]");
    if (showcaseBtn) {
      openCategoryPage(showcaseBtn.dataset.showcaseCategory);
      return;
    }
    const prefillReq = event.target.closest("[data-prefill-request]");
    if (prefillReq) {
      if ($("#reqProductName")) $("#reqProductName").value = prefillReq.dataset.prefillRequest || "";
      $("#request-product")?.scrollIntoView({ behavior: "smooth", block: "start" });
      $("#reqProductName")?.focus();
      return;
    }
    const addCartBtn = event.target.closest("[data-add-to-cart]");
    if (addCartBtn) {
      event.stopPropagation();
      await addToCart(addCartBtn.dataset.addToCart, 1);
      return;
    }
    const orderDirectBtn = event.target.closest("[data-order-product]");
    if (orderDirectBtn) {
      event.stopPropagation();
      const product = products.find(item => item.id === orderDirectBtn.dataset.orderProduct);
      const business = product && businessFor(product.businessId);
      if (product && business) checkoutModal(product, business);
      return;
    }
    const saveButton = event.target.closest("[data-save-product]");
    if (saveButton) {
      event.stopPropagation();
      await toggleSavedProduct(saveButton.dataset.saveProduct);
      return;
    }
    const opener = event.target.closest("[data-open-product]");
    if (opener) {
      const product = products.find(item => item.id === opener.dataset.openProduct);
      if (product) productModal(product);
    }
  });
  $("#productRequestForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.target;
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const btn = $("#reqSubmitBtn");
    if (btn) btn.disabled = true;
    try {
      await apiFetch("/api/product-requests", {
        method: "POST",
        body: JSON.stringify({
          productName: String(data.get("productName") || "").trim(),
          category: String(data.get("category") || "Other Local Businesses").trim(),
          village: String(data.get("village") || "").trim(),
          quantityNeeded: String(data.get("quantityNeeded") || "").trim(),
          requesterName: String(data.get("requesterName") || "").trim(),
          requesterPhone: String(data.get("requesterPhone") || "").trim(),
          notes: String(data.get("notes") || "").trim()
        })
      });
      form.reset();
      await refreshState(true);
      toast("Product request submitted! Nearby sellers have been notified.");
    } catch (err) {
      toast(err.message || "Could not submit request.", true);
    } finally {
      if (btn) btn.disabled = false;
    }
  });
  $("#businessGrid").addEventListener("click", event => {
    const businessCard = event.target.closest("[data-open-business]");
    if (businessCard) {
      const business = businessFor(businessCard.dataset.openBusiness);
      if (business) showBusinessProfile(business);
    }
  });
  $("#businessGrid").addEventListener("keydown", event => {
    if ((event.key === "Enter" || event.key === " ") && event.target.matches("[data-open-business]")) {
      event.preventDefault();
      const business = businessFor(event.target.dataset.openBusiness);
      if (business) showBusinessProfile(business);
    }
  });
  $("#sellerProfile").addEventListener("click", async event => {
    const target = event.target;
    if (target.closest("#profileBack")) {
      $("#sellerProfile").classList.add("hidden");
      $("#businesses").scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const productLink = target.closest("[data-open-product]");
    if (productLink) {
      const product = products.find(item => item.id === productLink.dataset.openProduct);
      if (product) productModal(product);
      return;
    }
    const reviewButton = target.closest("[data-review-business]");
    if (reviewButton) {
      const business = businessFor(reviewButton.dataset.reviewBusiness);
      if (business) reviewModal(business);
      return;
    }
    const favoriteButton = target.closest("[data-favorite]");
    if (favoriteButton) {
      const id = favoriteButton.dataset.favorite;
      if (await toggleFavorite(id)) showBusinessProfile(businessFor(id));
      return;
    }
    const reportButton = target.closest("[data-report-profile]");
    if (reportButton) {
      if (!requireRole("customer", "Only customers can report a business profile.")) return;
      try {
        await apiFetch(`/api/reports/${encodeURIComponent(reportButton.dataset.reportProfile)}`, { method: "POST" });
        await refreshState(true);
        toast("Business flagged for admin review.");
      } catch (err) {
        toast(err.message, true);
      }
    }
  });

  async function toggleFavorite(id) {
    if (!requireRole("customer", "Sign in as a customer to save local businesses.")) return false;
    try {
      const res = await apiFetch(`/api/favorites/${encodeURIComponent(id)}`, { method: "POST" });
      favorites = res.favorites;
      renderAll();
      toast(res.added ? "Business saved to favourites." : "Business removed from favourites.");
      return true;
    } catch (err) {
      toast(err.message, true);
      return false;
    }
  }

  async function toggleSavedProduct(id) {
    if (!requireRole("customer", "Sign in as a customer to save products.")) return false;
    try {
      const res = await apiFetch(`/api/saved-products/${encodeURIComponent(id)}`, { method: "POST" });
      savedProducts = res.savedProducts;
      renderAll();
      toast(res.added ? "Product saved." : "Product removed from saved.");
      return true;
    } catch (err) {
      toast(err.message, true);
      return false;
    }
  }

  $("#modalClose").addEventListener("click", closeModal);
  $("#modalBackdrop").addEventListener("click", event => {
    if (event.target === $("#modalBackdrop")) closeModal();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !$("#modalBackdrop").classList.contains("hidden")) closeModal();
  });

  $("#modalContent").addEventListener("input", event => {
    if ($("#authForm") && $("#authForm").contains(event.target)) {
      setAuthError("");
    }
    const form = $("#checkoutForm");
    if (event.target.id === "checkoutSavedAddr") {
      const addr = addresses.find(a => a.id === event.target.value);
      if (addr && form) {
        form.querySelector('[name="customerName"]').value = addr.recipientName || "";
        form.querySelector('[name="customerPhone"]').value = addr.phone || "";
        form.querySelector('[name="villageName"]').value = addr.village || "";
        form.querySelector('[name="deliveryAddress"]').value = addr.address || "";
        form.querySelector('[name="landmark"]').value = addr.landmark || "";
        form.querySelector('[name="deliveryInstructions"]').value = addr.instructions || "";
      }
      return;
    }
    if (form && form.contains(event.target)) {
      const product = products.find(p => p.id === form.dataset.productId);
      const business = businessFor(form.dataset.businessId);
      if (product && business) updateCheckoutPriceBox(product, business);
    }
  });

  $("#modalContent").addEventListener("change", async event => {
    const form = $("#checkoutForm");
    if (event.target.id === "checkoutSavedAddr") {
      const addr = addresses.find(a => a.id === event.target.value);
      if (addr && form) {
        form.querySelector('[name="customerName"]').value = addr.recipientName || "";
        form.querySelector('[name="customerPhone"]').value = addr.phone || "";
        form.querySelector('[name="villageName"]').value = addr.village || "";
        form.querySelector('[name="deliveryAddress"]').value = addr.address || "";
        form.querySelector('[name="landmark"]').value = addr.landmark || "";
        form.querySelector('[name="deliveryInstructions"]').value = addr.instructions || "";
      }
      return;
    }
    if (form && form.contains(event.target)) {
      const product = products.find(p => p.id === form.dataset.productId);
      const business = businessFor(form.dataset.businessId);
      if (product && business) updateCheckoutPriceBox(product, business);
      return;
    }
    const input = event.target.closest("[data-preview-target]");
    if (!input) return;
    if (input.id === "productUpload") stopProductCamera();
    const preview = document.getElementById(input.dataset.previewTarget);
    if (!preview) return;
    const files = [...input.files];
    if (!files.length) return;
    if (input.multiple && files.length > 4) {
      input.value = "";
      toast("Choose up to four additional shop photos.", true);
      return;
    }
    try {
      const images = await Promise.all(files.map(readImageFile));
      if (input.id === "productUpload") productCapturedImages.delete(input.form);
      preview.innerHTML = images.map((src, index) => `<img src="${src}" alt="Selected photo ${index + 1}">`).join("");
    } catch (error) {
      input.value = "";
      toast(error.message, true);
    }
  });

  $("#modalContent").addEventListener("click", async event => {
    if (event.target.closest("#sendRegOtpBtn")) {
      const phone = String($("#authPhone")?.value || "").trim();
      if (!phone) { toast("Enter your mobile number first.", true); return; }
      try {
        const res = await apiFetch("/api/auth/send-otp", {
          method: "POST",
          body: JSON.stringify({ phone, purpose: "register", role: "customer" })
        });
        activeOtpState = { otpId: res.otpId, phone: res.phone, verified: false, purpose: "register", preview: res.otpPreview };
        $("#regOtpBox")?.classList.remove("hidden");
        const hint = $("#regOtpHint");
        if (hint) hint.innerHTML = `OTP sent to ${escapeHtml(res.phone)}. <strong>Verification code: ${escapeHtml(res.otpPreview)}</strong> (valid 5 min)`;
        toast("OTP sent! Enter the 6-digit code to verify.");
      } catch (err) { toast(err.message, true); }
      return;
    }
    if (event.target.closest("#verifyRegOtpBtn")) {
      const code = String($("#regOtpInput")?.value || "").trim();
      const phone = String($("#authPhone")?.value || "").trim();
      if (!activeOtpState.otpId || !code) { toast("Enter the 6-digit OTP.", true); return; }
      try {
        await apiFetch("/api/auth/verify-otp", {
          method: "POST",
          body: JSON.stringify({ otpId: activeOtpState.otpId, phone, code, purpose: "register" })
        });
        activeOtpState.verified = true;
        activeOtpState.phone = phone;
        const hint = $("#regOtpHint");
        if (hint) hint.innerHTML = `<span class="status-pill status-delivered">${t("otpVerifiedBadge")}</span>`;
        toast("Mobile number verified!");
      } catch (err) { toast(err.message, true); }
      return;
    }
    const catReqItemBtn = event.target.closest("[data-cat-request-item]");
    if (catReqItemBtn) {
      closeModal();
      closeCategoryPage(false);
      if ($("#reqProductName")) $("#reqProductName").value = catReqItemBtn.dataset.catRequestItem || "";
      if ($("#reqCategory") && catReqItemBtn.dataset.catRequestCat) $("#reqCategory").value = catReqItemBtn.dataset.catRequestCat;
      $("#request-product")?.scrollIntoView({ behavior: "smooth", block: "start" });
      $("#reqProductName")?.focus();
      return;
    }
    const catOpenBizBtn = event.target.closest("[data-cat-open-biz]");
    if (catOpenBizBtn) {
      closeModal();
      closeCategoryPage(false);
      const biz = businessFor(catOpenBizBtn.dataset.catOpenBiz);
      if (biz) showBusinessProfile(biz);
      return;
    }
    if (event.target.closest("#sendResetOtpBtn")) {
      const identity = String($("#authIdentity")?.value || "").trim();
      const role = $("#authForm")?.dataset.role || "customer";
      if (!identity) { toast("Enter your registered mobile number or email first.", true); return; }
      try {
        const res = await apiFetch("/api/auth/send-otp", {
          method: "POST",
          body: JSON.stringify({ phone: identity, identity, purpose: "reset", role })
        });
        activeOtpState = { otpId: res.otpId, phone: res.phone, verified: false, purpose: "reset", preview: res.otpPreview };
        $("#resetOtpBox")?.classList.remove("hidden");
        const hint = $("#resetOtpHint");
        if (hint) hint.innerHTML = `Reset OTP sent to ${escapeHtml(res.phone)}. <strong>Code: ${escapeHtml(res.otpPreview)}</strong>`;
        toast("Password reset OTP sent!");
      } catch (err) { toast(err.message, true); }
      return;
    }
    if (event.target.closest("#confirmAllowGpsBtn")) {
      const btn = event.target.closest("#confirmAllowGpsBtn");
      const orderId = btn.dataset.gpsOrderId;
      gpsPermissionExplained = true;
      closeModal();
      if (orderId) beginGpsWatch(orderId);
      return;
    }
    if (event.target.closest("#cancelGpsModalBtn")) {
      closeModal();
      return;
    }
    if (event.target.closest("#pinCheckoutGpsBtn")) {
      pinCurrentLocationToForm("checkoutCustomerLat", "checkoutCustomerLng", "checkoutGpsStatus");
      return;
    }
    if (event.target.closest("[data-product-camera-start]")) { startProductCamera(); return; }
    if (event.target.closest("[data-product-camera-capture]")) { captureProductPhoto(); return; }
    if (event.target.closest("[data-product-camera-stop]")) { stopProductCamera(); return; }
    if (event.target.closest("#markAllNotificationsRead")) {
      await apiFetch("/api/notifications/read", { method: "PATCH", body: JSON.stringify({ all: true }) });
      await refreshState(true);
      openNotificationsModal();
      return;
    }
    const markOne = event.target.closest("[data-mark-notif-read]");
    if (markOne) {
      await apiFetch("/api/notifications/read", { method: "PATCH", body: JSON.stringify({ notificationId: markOne.dataset.markNotifRead }) });
      await refreshState(true);
      openNotificationsModal();
      return;
    }
    const switcher = event.target.closest("#authSwitch");
    if (switcher) {
      const form = $("#authForm");
      const role = switcher.dataset.role || (form && form.dataset.role) || "customer";
      authModal(form.dataset.mode === "register" || form.dataset.mode === "forgot" ? "login" : "chooser", role);
      return;
    }
    const registerLink = event.target.closest("#authRegister");
    if (registerLink) { authModal("register", registerLink.dataset.role); return; }
    const switchRegBtn = event.target.closest("[data-switch-register-role]");
    if (switchRegBtn) {
      authModal("register", switchRegBtn.dataset.switchRegisterRole, switchRegBtn.dataset.prefill || "");
      return;
    }
    const forgotButton = event.target.closest("#forgotPasswordButton");
    if (forgotButton) { authModal("forgot", $("#authForm").dataset.role); return; }
    const authAction = event.target.closest("[data-auth-action]");
    if (authAction) { authModal(authAction.dataset.authAction, authAction.dataset.role); return; }

    const fillDemoBtn = event.target.closest("#fillDemoCredsBtn");
    if (fillDemoBtn) {
      const demo = DEMO_ACCOUNTS[fillDemoBtn.dataset.role];
      if (demo && $("#authIdentity") && $("#authPassword")) {
        $("#authIdentity").value = demo.username;
        $("#authPassword").value = demo.password;
        setAuthError("");
      }
      return;
    }

    const fillSampleBtn = event.target.closest("#fillSampleCredsBtn");
    if (fillSampleBtn) {
      const sample = SAMPLE_ACCOUNTS[fillSampleBtn.dataset.role];
      if (sample && $("#authIdentity") && $("#authPassword")) {
        $("#authIdentity").value = sample.username;
        $("#authPassword").value = sample.password;
        setAuthError("");
      }
      return;
    }

    const demoLogin = event.target.closest("[data-demo-login]");
    if (demoLogin) {
      await performDemoLogin(demoLogin.dataset.demoLogin);
      return;
    }
    const saveProductButton = event.target.closest("[data-save-product]");
    if (saveProductButton) {
      const productId = saveProductButton.dataset.saveProduct;
      if (await toggleSavedProduct(productId)) {
        const product = products.find(item => item.id === productId);
        if (product) productModal(product);
      }
      return;
    }
    const addToCartBtn = event.target.closest("[data-add-to-cart]");
    if (addToCartBtn) {
      await addToCart(addToCartBtn.dataset.addToCart, 1);
      return;
    }
    const orderButton = event.target.closest("[data-order-product]");
    if (orderButton) {
      const product = products.find(item => item.id === orderButton.dataset.orderProduct);
      const business = product && businessFor(product.businessId);
      if (product && business) checkoutModal(product, business);
      return;
    }
    const contactButton = event.target.closest("[data-contact-business]");
    if (contactButton) {
      const business = businessFor(contactButton.dataset.contactBusiness);
      if (business) contactSeller(business);
      return;
    }
    const reviewProdButton = event.target.closest("[data-review-product]");
    if (reviewProdButton) {
      const prod = products.find(p => p.id === reviewProdButton.dataset.reviewProduct);
      const business = prod && businessFor(prod.businessId);
      if (business && prod) reviewModal(business, prod);
      return;
    }
    const reviewButton = event.target.closest("[data-review-business]");
    if (reviewButton) {
      const business = businessFor(reviewButton.dataset.reviewBusiness);
      if (business) reviewModal(business);
      return;
    }
    const favoriteButton = event.target.closest("[data-favorite]");
    if (favoriteButton) {
      if (await toggleFavorite(favoriteButton.dataset.favorite)) {
        const business = businessFor(favoriteButton.dataset.favorite);
        if (business) showBusinessProfile(business);
      }
      return;
    }
    const productLink = event.target.closest("[data-open-product]");
    if (productLink) {
      const product = products.find(item => item.id === productLink.dataset.openProduct);
      if (product) productModal(product);
      return;
    }
    const assignSellerBtn = event.target.closest("[data-seller-assign-partner]");
    if (assignSellerBtn) {
      const orderId = assignSellerBtn.dataset.sellerAssignPartner;
      const partnerId = assignSellerBtn.dataset.partnerId;
      try {
        await apiFetch(`/api/orders/${encodeURIComponent(orderId)}/seller-action`, {
          method: "PATCH",
          body: JSON.stringify({ action: "assign_partner", deliveryPartnerId: partnerId })
        });
        closeModal();
        await refreshState(true);
        toast("Delivery partner assigned and notified!");
      } catch (err) { toast(err.message, true); }
      return;
    }
    const broadcastBtn = event.target.closest("[data-seller-broadcast-request]");
    if (broadcastBtn) {
      const orderId = broadcastBtn.dataset.sellerBroadcastRequest;
      try {
        await apiFetch(`/api/orders/${encodeURIComponent(orderId)}/seller-action`, {
          method: "PATCH",
          body: JSON.stringify({ action: "request_delivery" })
        });
        closeModal();
        await refreshState(true);
        toast("Delivery request sent to all available partners.");
      } catch (err) { toast(err.message, true); }
    }
  });

  $("#modalContent").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.target;
    if (!form.reportValidity()) return;
    if (form.id === "authForm") {
      if (form.dataset.mode === "register") await registerForm(form);
      else if (form.dataset.mode === "forgot") await resetPasswordForm(form);
      else await loginForm(form);
    } else if (form.id === "businessForm") {
      await saveBusinessForm(form);
    } else if (form.id === "productForm") {
      await saveProductForm(form);
    } else if (form.id === "profileForm") {
      await saveProfileForm(form);
    } else if (form.id === "checkoutForm") {
      if (!requireRole("customer", "Only customers can place orders.")) return;
      if (form.dataset.submitting === "1") return;
      const submitBtn = form.querySelector('button[type="submit"]');
      form.dataset.submitting = "1";
      if (submitBtn) submitBtn.disabled = true;
      const data = new FormData(form);
      const selectedPaymentMethod = String(data.get("paymentMethod") || "cod");
      const paymentRef = selectedPaymentMethod === "online" ? formatOnlinePaymentRef(data) : "";
      try {
        const res = await runDepotOrderSubmit(form, () => apiFetch("/api/orders", {
          method: "POST",
          body: JSON.stringify({
            orderType: "product_order",
            businessId: form.dataset.businessId,
            productId: form.dataset.productId,
            deliveryOption: String(data.get("deliveryOption") || "home_delivery"),
            quantity: Number(data.get("quantity") || 1),
            customerName: String(data.get("customerName") || "").trim(),
            customerPhone: String(data.get("customerPhone") || "").trim(),
            villageName: String(data.get("villageName") || "").trim(),
            deliveryAddress: String(data.get("deliveryAddress") || "").trim(),
            landmark: String(data.get("landmark") || "").trim(),
            deliveryInstructions: String(data.get("deliveryInstructions") || "").trim(),
            message: String(data.get("message") || "").trim(),
            paymentMethod: selectedPaymentMethod,
            paymentRef,
            idempotencyKey: form.dataset.idempotencyKey || "",
            customerLat: data.get("customerLat") ? Number(data.get("customerLat")) : null,
            customerLng: data.get("customerLng") ? Number(data.get("customerLng")) : null
          })
        }));
        if (!res) return;
        closeModal();
        buyerTab = "track";
        trackedOrderId = res.order.id;
        await refreshState(true);
        showDashboard();
        toast(res.order.paymentMethod === "online"
          ? `Order Placed & Online Paid (${res.order.paymentRef})! Order ID: ${res.order.orderNumber} · Total: ${currency(res.order.totalPrice)}.`
          : `Order Placed Successfully! Order ID: ${res.order.orderNumber} · COD Total: ${currency(res.order.totalPrice)}.`);
      } catch (err) {
        form.dataset.submitting = "0";
        if (submitBtn) submitBtn.disabled = false;
        toast(err.message, true);
      }
    } else if (form.id === "orderChatForm") {
      const orderId = form.dataset.orderId;
      const data = new FormData(form);
      const message = String(data.get("message") || "").trim();
      if (!message) return;
      try {
        await apiFetch(`/api/orders/${encodeURIComponent(orderId)}/messages`, {
          method: "POST",
          body: JSON.stringify({ message })
        });
        form.reset();
        await loadChatMessages(orderId);
      } catch (err) {
        toast(err.message, true);
      }
    } else if (form.id === "deliveryOtpForm") {
      const orderId = form.dataset.orderId;
      const data = new FormData(form);
      const deliveryOtp = String(data.get("deliveryOtp") || "").trim();
      const codCollected = form.querySelector('[name="codCollected"]')?.checked !== false;
      try {
        await apiFetch(`/api/orders/${encodeURIComponent(orderId)}/partner-action`, {
          method: "PATCH",
          body: JSON.stringify({ action: "update_status", status: "Delivered", codCollected, deliveryOtp })
        });
        if (gpsActiveOrderId === orderId) stopGpsSharing();
        closeModal();
        await refreshState(true);
        toast("Order marked Delivered & COD Collected!");
      } catch (err) {
        toast(err.message, true);
      }
    } else if (form.id === "contactForm") {
      if (!requireRole("customer", "Only customers can send seller messages.")) return;
      const data = new FormData(form);
      try {
        await apiFetch("/api/orders", {
          method: "POST",
          body: JSON.stringify({
            orderType: "inquiry",
            businessId: form.dataset.businessId,
            message: String(data.get("message") || "").trim()
          })
        });
        closeModal();
        await refreshState(true);
        toast("Message sent to the seller.");
      } catch (err) {
        toast(err.message, true);
      }
    } else if (form.id === "reviewForm") {
      if (!requireRole("customer", "Only customers can submit reviews.")) return;
      const data = new FormData(form);
      try {
        await apiFetch("/api/reviews", {
          method: "POST",
          body: JSON.stringify({
            businessId: form.dataset.businessId,
            productId: form.dataset.productId || "",
            rating: Number(data.get("rating")),
            text: String(data.get("text") || "").trim()
          })
        });
        const revProd = form.dataset.productId ? products.find(p => p.id === form.dataset.productId) : null;
        closeModal();
        await refreshState(true);
        if (revProd) productModal(revProd);
        else if (!$("#sellerProfile").classList.contains("hidden")) showBusinessProfile(businessFor(form.dataset.businessId));
        toast("Thank you — your review has been added.");
      } catch (err) {
        toast(err.message, true);
      }
    }
  });

  function openRoleLoginOrDashboard(role) {
    if (currentUser && currentUser.role === role) {
      showDashboard();
      return;
    }
    if (currentUser) {
      authModal("chooser");
      return;
    }
    authModal("login", role);
  }

  $("#buyerLoginButton")?.addEventListener("click", () => openRoleLoginOrDashboard("customer"));
  $("#footerBuyerLogin")?.addEventListener("click", () => openRoleLoginOrDashboard("customer"));
  $("#navSellerLogin")?.addEventListener("click", () => openRoleLoginOrDashboard("seller"));
  $("#demoModeButton")?.addEventListener("click", () => authModal("chooser"));
  $("#footerDemoMode")?.addEventListener("click", () => authModal("chooser"));
  $("#headerDashboardBtn")?.addEventListener("click", () => showDashboard());
  $("#headerSignOutButton")?.addEventListener("click", performSignOut);
  $("#signInButton")?.addEventListener("click", () => authModal("chooser"));
  $("#listBusinessButton")?.addEventListener("click", beginSellerFlow);
  $("#footerListBusiness")?.addEventListener("click", beginSellerFlow);
  $("#navDeliveryPartner")?.addEventListener("click", () => openRoleLoginOrDashboard("delivery_partner"));
  $("#footerDeliveryPartner")?.addEventListener("click", () => openRoleLoginOrDashboard("delivery_partner"));
  $("#notificationButton")?.addEventListener("click", openNotificationsModal);
  $("#cartHeaderButton")?.addEventListener("click", () => {
    if (!requireRole("customer")) return;
    buyerTab = "cart";
    showDashboard();
  });

  $("#userChip").addEventListener("click", () => {
    if (currentUser) {
      if ($("#dashboard").classList.contains("hidden")) showDashboard();
      else $("#dashboard").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  $("#signOutButton").addEventListener("click", performSignOut);

  $("#dashboardContent").addEventListener("input", event => {
    if (event.target.id === "buyerProductSearch") {
      buyerSearchQuery = event.target.value;
      renderDashboard();
      const input = $("#buyerProductSearch");
      if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
    }
  });

  $("#dashboardContent").addEventListener("change", async event => {
    if (event.target.id === "buyerCategorySelect") {
      buyerCategoryFilter = event.target.value;
      renderDashboard();
      return;
    }
    if (event.target.id === "buyerVillageSelect") {
      buyerVillageFilter = event.target.value;
      renderDashboard();
      return;
    }
    if (event.target.id === "buyerSortSelect") {
      buyerSortFilter = event.target.value;
      renderDashboard();
      return;
    }
    if (event.target.id === "trackOrderSelect") {
      trackedOrderId = event.target.value;
      renderDashboard();
      return;
    }
    if (event.target.id === "cartSavedAddrSelect") {
      const addr = addresses.find(a => a.id === event.target.value);
      if (addr) {
        $("#cartCustName").value = addr.recipientName || "";
        $("#cartCustPhone").value = addr.phone || "";
        $("#cartVillage").value = addr.village || "";
        $("#cartAddress").value = addr.address || "";
        $("#cartLandmark").value = addr.landmark || "";
        $("#cartInstructions").value = addr.instructions || "";
      }
      return;
    }
    const cartForm = $("#cartCheckoutForm");
    if (cartForm && cartForm.contains(event.target)) {
      const opt = cartForm.querySelector('input[name="deliveryOption"]:checked')?.value || "home_delivery";
      const cartPay = cartForm.querySelector('input[name="paymentMethod"]:checked')?.value || "cod";
      $("#cartOnlinePaymentFields")?.classList.toggle("hidden", cartPay !== "online");
      const box = $("#cartPriceSummary");
      if (box) {
        const sub = Number(box.dataset.subtotal || 0);
        const homeFee = Number(box.dataset.homeFee || 0);
        const fee = opt === "self_pickup" ? 0 : homeFee;
        $("#cartFeeDisplay").textContent = fee === 0 ? `${currency(0)} (${t("freeDelivery")})` : currency(fee);
        $("#cartTotalDisplay").textContent = currency(sub + fee);
      }
      cartForm.querySelectorAll(".delivery-option-card, .online-provider-card").forEach(card => {
        const r = card.querySelector("input[type=radio]");
        card.classList.toggle("selected", Boolean(r && r.checked));
      });
      return;
    }
    if (event.target.id === "sellerFreeDeliveryToggle") {
      const chargeInput = $("#sellerDeliveryCharge");
      if (chargeInput) chargeInput.disabled = event.target.checked;
      return;
    }
    const modeSelect = event.target.closest("[data-seller-delivery-mode]");
    if (modeSelect) {
      try {
        await apiFetch(`/api/orders/${encodeURIComponent(modeSelect.dataset.sellerDeliveryMode)}/seller-action`, {
          method: "PATCH",
          body: JSON.stringify({ action: "set_delivery_option", deliveryOption: modeSelect.value })
        });
        await refreshState(true);
        toast("Delivery mode updated & total recalculated.");
      } catch (err) {
        toast(err.message, true);
      }
    }
  });

  $("#dashboardContent").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.target;
    if (form.id === "customerSearchForm") {
      $("#businessSearch").value = $("#customerSearchInput").value.trim();
      activeBusinessCategory = "all";
      $("#businessCategoryFilter").value = "all";
      renderBusinesses();
      $("#businesses").scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (form.id === "cartCheckoutForm") {
      if (form.dataset.submitting === "1") return;
      const submitBtn = form.querySelector('button[type="submit"]');
      form.dataset.submitting = "1";
      if (submitBtn) submitBtn.disabled = true;
      const data = new FormData(form);
      const selectedCartPay = String(data.get("paymentMethod") || "cod");
      const cartPaymentRef = selectedCartPay === "online" ? formatOnlinePaymentRef(data) : "";
      try {
        const res = await runDepotOrderSubmit(form, () => apiFetch("/api/orders/from-cart", {
          method: "POST",
          body: JSON.stringify({
            deliveryOption: String(data.get("deliveryOption") || "home_delivery"),
            paymentMethod: selectedCartPay,
            paymentRef: cartPaymentRef,
            idempotencyKey: form.dataset.idempotencyKey || "",
            customerName: String(data.get("customerName") || "").trim(),
            customerPhone: String(data.get("customerPhone") || "").trim(),
            villageName: String(data.get("villageName") || "").trim(),
            deliveryAddress: String(data.get("deliveryAddress") || "").trim(),
            landmark: String(data.get("landmark") || "").trim(),
            deliveryInstructions: String(data.get("deliveryInstructions") || "").trim(),
            customerLat: data.get("customerLat") ? Number(data.get("customerLat")) : null,
            customerLng: data.get("customerLng") ? Number(data.get("customerLng")) : null
          })
        }));
        if (!res) return;
        buyerTab = "track";
        if (res.orders && res.orders.length) trackedOrderId = res.orders[0].id;
        await refreshState(true);
        const ids = (res.orders || []).map(o => o.orderNumber).join(", ");
        toast(selectedCartPay === "online"
          ? `Order Placed & Online Paid via ${cartPaymentRef}! (${ids})`
          : `Order Placed Successfully! (${ids})`);
      } catch (err) {
        form.dataset.submitting = "0";
        if (submitBtn) submitBtn.disabled = false;
        toast(err.message, true);
      }
      return;
    }
    if (form.id === "addAddressForm") {
      const data = new FormData(form);
      try {
        const res = await apiFetch("/api/addresses", {
          method: "POST",
          body: JSON.stringify({
            label: String(data.get("label") || "Home").trim(),
            recipientName: String(data.get("recipientName") || "").trim(),
            phone: String(data.get("phone") || "").trim(),
            village: String(data.get("village") || "").trim(),
            address: String(data.get("address") || "").trim(),
            landmark: String(data.get("landmark") || "").trim(),
            instructions: String(data.get("instructions") || "").trim(),
            isDefault: form.querySelector('[name="isDefault"]').checked
          })
        });
        addresses = res.addresses || [];
        renderDashboard();
        toast("Delivery address saved.");
      } catch (err) { toast(err.message, true); }
      return;
    }
    if (form.id === "buyerSupportForm") {
      const data = new FormData(form);
      try {
        const res = await apiFetch("/api/support", {
          method: "POST",
          body: JSON.stringify({
            subject: String(data.get("subject") || "").trim(),
            message: String(data.get("message") || "").trim()
          })
        });
        supportTickets = res.supportTickets || [];
        renderDashboard();
        toast("Support request submitted.");
      } catch (err) { toast(err.message, true); }
      return;
    }
    if (form.id === "sellerDeliverySettingsForm") {
      const data = new FormData(form);
      try {
        await apiFetch(`/api/businesses/${encodeURIComponent(form.dataset.businessId)}/delivery-settings`, {
          method: "PATCH",
          body: JSON.stringify({
            supportsHomeDelivery: form.querySelector('[name="supportsHomeDelivery"]').checked,
            supportsSelfPickup: form.querySelector('[name="supportsSelfPickup"]').checked,
            freeDelivery: form.querySelector('[name="freeDelivery"]').checked,
            deliveryCharge: Number(data.get("deliveryCharge") || 0),
            freeDeliveryAbove: Number(data.get("freeDeliveryAbove") || 0)
          })
        });
        await refreshState(true);
        toast("Delivery settings saved.");
      } catch (err) {
        toast(err.message, true);
      }
      return;
    }
    if (form.id === "adminDeliveryConfigForm") {
      const data = new FormData(form);
      try {
        await apiFetch("/api/admin/delivery-config", {
          method: "PUT",
          body: JSON.stringify({
            defaultDeliveryCharge: Number(data.get("defaultDeliveryCharge") || 0),
            globalFreeDeliveryAbove: Number(data.get("globalFreeDeliveryAbove") || 0),
            allowFreeDelivery: true
          })
        });
        await refreshState(true);
        toast("Global delivery settings updated.");
      } catch (err) {
        toast(err.message, true);
      }
    }
  });

  $("#dashboardContent").addEventListener("click", async event => {
    const target = event.target;
    if (target.closest("#buyerDashboardLogout") || target.closest("#demoBannerLogoutBtn")) { await performSignOut(); return; }
    const dashDemoBtn = target.closest("[data-demo-login]");
    if (dashDemoBtn) {
      await performDemoLogin(dashDemoBtn.dataset.demoLogin);
      return;
    }
    if (target.closest("#resetDemoDataBtn")) {
      try {
        await apiFetch("/api/auth/demo-reset", { method: "POST" });
        await refreshState(true);
        toast("Demo data reset cleanly (real customer data untouched).");
      } catch (err) {
        toast(err.message, true);
      }
      return;
    }
    if (target.closest("#buyerVoiceBtn")) {
      startVoiceSearch(text => {
        buyerSearchQuery = text;
        renderDashboard();
      }, target.closest("#buyerVoiceBtn"));
      return;
    }
    const prefillDashReq = target.closest("[data-prefill-request]");
    if (prefillDashReq) {
      if ($("#reqProductName")) $("#reqProductName").value = prefillDashReq.dataset.prefillRequest || "";
      $("#request-product")?.scrollIntoView({ behavior: "smooth", block: "start" });
      $("#reqProductName")?.focus();
      return;
    }
    const reorderBtn = target.closest("[data-reorder-order]");
    if (reorderBtn) {
      try {
        const res = await apiFetch(`/api/orders/${encodeURIComponent(reorderBtn.dataset.reorderOrder)}/reorder`, { method: "POST" });
        cartItems = res.cartItems || [];
        buyerTab = "cart";
        renderHeader();
        renderDashboard();
        const skipMsg = res.skipped && res.skipped.length ? ` (Skipped unavailable: ${res.skipped.join(", ")})` : "";
        toast(`Added ${res.addedCount} item${res.addedCount > 1 ? "s" : ""} to cart for quick reorder!${skipMsg}`);
      } catch (err) { toast(err.message, true); }
      return;
    }
    const fulfillReqBtn = target.closest("[data-fulfill-request]");
    if (fulfillReqBtn) {
      try {
        await apiFetch(`/api/product-requests/${encodeURIComponent(fulfillReqBtn.dataset.fulfillRequest)}`, {
          method: "PATCH",
          body: JSON.stringify({ status: "Available Now" })
        });
        await refreshState(true);
        toast("Marked Available Now & buyer notified!");
      } catch (err) { toast(err.message, true); }
      return;
    }
    const tabBtn = target.closest("[data-buyer-tab]");
    if (tabBtn) {
      buyerTab = tabBtn.dataset.buyerTab;
      renderDashboard();
      return;
    }
    const pickCat = target.closest("[data-buyer-pick-category]");
    if (pickCat) {
      buyerCategoryFilter = pickCat.dataset.buyerPickCategory;
      buyerTab = "browse";
      renderDashboard();
      return;
    }
    const trackBtn = target.closest("[data-track-order]");
    if (trackBtn) {
      trackedOrderId = trackBtn.dataset.trackOrder;
      buyerTab = "track";
      renderDashboard();
      return;
    }
    const addCartDash = target.closest("[data-add-to-cart]");
    if (addCartDash) {
      await addToCart(addCartDash.dataset.addToCart, 1);
      return;
    }
    const orderDash = target.closest("[data-order-product]");
    if (orderDash) {
      const product = products.find(p => p.id === orderDash.dataset.orderProduct);
      const business = product && businessFor(product.businessId);
      if (product && business) checkoutModal(product, business);
      return;
    }
    const qtyBtn = target.closest("[data-cart-qty]");
    if (qtyBtn) {
      try {
        const res = await apiFetch(`/api/cart/${encodeURIComponent(qtyBtn.dataset.cartQty)}`, {
          method: "PATCH",
          body: JSON.stringify({ quantity: Number(qtyBtn.dataset.nextQty) })
        });
        cartItems = res.cartItems || [];
        renderHeader();
        renderDashboard();
      } catch (err) { toast(err.message, true); }
      return;
    }
    const remCartBtn = target.closest("[data-cart-remove]");
    if (remCartBtn) {
      try {
        const res = await apiFetch(`/api/cart/${encodeURIComponent(remCartBtn.dataset.cartRemove)}`, { method: "DELETE" });
        cartItems = res.cartItems || [];
        renderHeader();
        renderDashboard();
        toast("Removed from cart.");
      } catch (err) { toast(err.message, true); }
      return;
    }
    if (target.closest("#clearCartBtn")) {
      try {
        await apiFetch("/api/cart", { method: "DELETE" });
        cartItems = [];
        renderHeader();
        renderDashboard();
        toast("Cart cleared.");
      } catch (err) { toast(err.message, true); }
      return;
    }
    const defAddrBtn = target.closest("[data-default-address]");
    if (defAddrBtn) {
      try {
        const res = await apiFetch(`/api/addresses/${encodeURIComponent(defAddrBtn.dataset.defaultAddress)}/default`, { method: "PATCH" });
        addresses = res.addresses || [];
        renderDashboard();
        toast("Default address updated.");
      } catch (err) { toast(err.message, true); }
      return;
    }
    const delAddrBtn = target.closest("[data-delete-address]");
    if (delAddrBtn) {
      try {
        const res = await apiFetch(`/api/addresses/${encodeURIComponent(delAddrBtn.dataset.deleteAddress)}`, { method: "DELETE" });
        addresses = res.addresses || [];
        renderDashboard();
        toast("Address deleted.");
      } catch (err) { toast(err.message, true); }
      return;
    }
    if (target.closest("#editProfileButton")) { editProfileForm(); return; }
    if (target.closest("#addProductButton")) { productForm(); return; }
    if (target.closest("#setupBusinessButton")) { openBusinessSetup(); return; }
    if (target.closest("#editBusinessButton")) {
      const business = sellerBusiness();
      if (business) openBusinessSetup(business);
      return;
    }

    const adminTab = target.closest("[data-admin-order-filter]");
    if (adminTab) {
      adminOrderFilter = adminTab.dataset.adminOrderFilter;
      renderDashboard();
      return;
    }

    // Seller Order Actions
    const reqPartnerModalBtn = target.closest("[data-seller-request-modal]");
    if (reqPartnerModalBtn) {
      const order = orders.find(o => o.id === reqPartnerModalBtn.dataset.sellerRequestModal);
      if (order) openSellerPartnerModal(order);
      return;
    }
    const acceptOrderOnlyBtn = target.closest("[data-seller-accept-order]");
    if (acceptOrderOnlyBtn) {
      try {
        await apiFetch(`/api/orders/${encodeURIComponent(acceptOrderOnlyBtn.dataset.sellerAcceptOrder)}/seller-action`, {
          method: "PATCH",
          body: JSON.stringify({ action: "accept_order" })
        });
        await refreshState(true);
        toast("Order accepted. Click Confirm Order when ready to send to delivery partners.");
      } catch (err) { toast(err.message, true); }
      return;
    }
    const confirmOrderBtn = target.closest("[data-seller-confirm], [data-seller-accept]");
    if (confirmOrderBtn) {
      const oid = confirmOrderBtn.dataset.sellerConfirm || confirmOrderBtn.dataset.sellerAccept;
      try {
        await apiFetch(`/api/orders/${encodeURIComponent(oid)}/seller-action`, {
          method: "PATCH",
          body: JSON.stringify({ action: "confirm_order" })
        });
        await refreshState(true);
        toast("Order confirmed & delivery request sent to Delivery Partners.");
      } catch (err) { toast(err.message, true); }
      return;
    }
    const rejectOrderBtn = target.closest("[data-seller-reject]");
    if (rejectOrderBtn) {
      const reason = window.prompt("Reason for rejecting this order (optional):", "Out of stock") || "Out of stock";
      try {
        await apiFetch(`/api/orders/${encodeURIComponent(rejectOrderBtn.dataset.sellerReject)}/seller-action`, {
          method: "PATCH",
          body: JSON.stringify({ action: "reject", reason })
        });
        await refreshState(true);
        toast("Order rejected.");
      } catch (err) { toast(err.message, true); }
      return;
    }
    const sellerStatusSave = target.closest("[data-seller-status-save]");
    if (sellerStatusSave) {
      const id = sellerStatusSave.dataset.sellerStatusSave;
      const select = $(`[data-seller-status-select="${id}"]`);
      if (!select) return;
      try {
        await apiFetch(`/api/orders/${encodeURIComponent(id)}/seller-action`, {
          method: "PATCH",
          body: JSON.stringify({ action: "update_status", status: select.value })
        });
        await refreshState(true);
        toast(`Order updated to ${select.value}.`);
      } catch (err) { toast(err.message, true); }
      return;
    }

    // Live Tracking Chat & GPS Controls
    if (target.closest("#pinCartGpsBtn")) {
      pinCurrentLocationToForm("cartCustomerLat", "cartCustomerLng", "cartGpsStatus");
      return;
    }
    const openChatBtn = target.closest("[data-open-chat]");
    if (openChatBtn) {
      await openOrderChatModal(openChatBtn.dataset.openChat);
      return;
    }
    const startGpsBtn = target.closest("[data-start-gps]");
    if (startGpsBtn) {
      requestGpsSharingWithExplanation(startGpsBtn.dataset.startGps);
      return;
    }
    const stopGpsBtn = target.closest("[data-stop-gps]");
    if (stopGpsBtn) {
      stopGpsSharing();
      renderDashboard();
      toast("GPS location sharing stopped.");
      return;
    }

    // Delivery Partner Actions
    if (target.closest("#togglePartnerAvailability")) {
      try {
        const res = await apiFetch("/api/profile", {
          method: "PUT",
          body: JSON.stringify({ isAvailable: !currentUser.isAvailable })
        });
        currentUser = res.user;
        await refreshState(true);
        toast(currentUser.isAvailable ? "You are now available for deliveries." : "You are now offline.");
      } catch (err) { toast(err.message, true); }
      return;
    }
    const partnerAccept = target.closest("[data-partner-accept]");
    if (partnerAccept) {
      const orderId = partnerAccept.dataset.partnerAccept;
      try {
        await apiFetch(`/api/orders/${encodeURIComponent(orderId)}/partner-action`, {
          method: "PATCH",
          body: JSON.stringify({ action: "accept" })
        });
        await refreshState(true);
        toast("Delivery accepted!");
        requestGpsSharingWithExplanation(orderId);
      } catch (err) { toast(err.message, true); }
      return;
    }
    const partnerDecline = target.closest("[data-partner-decline]");
    if (partnerDecline) {
      try {
        await apiFetch(`/api/orders/${encodeURIComponent(partnerDecline.dataset.partnerDecline)}/partner-action`, {
          method: "PATCH",
          body: JSON.stringify({ action: "decline" })
        });
        await refreshState(true);
        toast("Delivery request declined.");
      } catch (err) { toast(err.message, true); }
      return;
    }
    const partnerStatusBtn = target.closest("[data-partner-status]");
    if (partnerStatusBtn) {
      const orderId = partnerStatusBtn.dataset.orderId;
      const targetStatus = partnerStatusBtn.dataset.partnerStatus;
      const ord = orders.find(o => o.id === orderId);
      if (targetStatus === "Delivered" && ord) {
        openDeliveryOtpModal(orderId);
        return;
      }
      try {
        await apiFetch(`/api/orders/${encodeURIComponent(orderId)}/partner-action`, {
          method: "PATCH",
          body: JSON.stringify({ action: "update_status", status: targetStatus })
        });
        if (isCompletedOrder(targetStatus) && gpsActiveOrderId === orderId) stopGpsSharing();
        await refreshState(true);
        toast(`Delivery marked as ${targetStatus}.`);
      } catch (err) { toast(err.message, true); }
      return;
    }
    const partnerFailBtn = target.closest("[data-partner-fail]");
    if (partnerFailBtn) {
      const orderId = partnerFailBtn.dataset.partnerFail;
      const reason = window.prompt(t("failureReasonPrompt"), "Customer unreachable");
      if (reason === null) return;
      try {
        await apiFetch(`/api/orders/${encodeURIComponent(orderId)}/partner-action`, {
          method: "PATCH",
          body: JSON.stringify({ action: "update_status", status: "Delivery Failed", reason })
        });
        if (gpsActiveOrderId === orderId) stopGpsSharing();
        await refreshState(true);
        toast("Marked as Delivery Failed.");
      } catch (err) { toast(err.message, true); }
      return;
    }

    // Admin Order & Delivery Actions
    const adminAssignBtn = target.closest("[data-admin-assign-partner]");
    if (adminAssignBtn) {
      const id = adminAssignBtn.dataset.adminAssignPartner;
      const select = $(`[data-admin-partner-select="${id}"]`);
      if (!select || !select.value) {
        toast("Please select a delivery partner first.", true);
        return;
      }
      try {
        await apiFetch(`/api/orders/${encodeURIComponent(id)}/admin-action`, {
          method: "PATCH",
          body: JSON.stringify({ deliveryPartnerId: select.value })
        });
        await refreshState(true);
        toast("Delivery partner assigned & notified.");
      } catch (err) { toast(err.message, true); }
      return;
    }
    const adminChargeSave = target.closest("[data-admin-charge-save]");
    if (adminChargeSave) {
      const id = adminChargeSave.dataset.adminChargeSave;
      const input = $(`[data-admin-charge-input="${id}"]`);
      if (!input) return;
      try {
        await apiFetch(`/api/orders/${encodeURIComponent(id)}/admin-action`, {
          method: "PATCH",
          body: JSON.stringify({ deliveryCharge: Number(input.value || 0) })
        });
        await refreshState(true);
        toast("Order delivery charge updated.");
      } catch (err) { toast(err.message, true); }
      return;
    }
    const adminStatusSave = target.closest("[data-admin-status-save]");
    if (adminStatusSave) {
      const id = adminStatusSave.dataset.adminStatusSave;
      const select = $(`[data-admin-status-select="${id}"]`);
      if (!select) return;
      try {
        await apiFetch(`/api/orders/${encodeURIComponent(id)}/admin-action`, {
          method: "PATCH",
          body: JSON.stringify({ status: select.value })
        });
        await refreshState(true);
        toast("Order status updated.");
      } catch (err) { toast(err.message, true); }
      return;
    }
    const adminCancelBtn = target.closest("[data-admin-cancel]");
    if (adminCancelBtn) {
      const id = adminCancelBtn.dataset.adminCancel;
      try {
        await apiFetch(`/api/orders/${encodeURIComponent(id)}/admin-action`, {
          method: "PATCH",
          body: JSON.stringify({ status: "Cancelled" })
        });
        await refreshState(true);
        toast("Order cancelled.");
      } catch (err) { toast(err.message, true); }
      return;
    }
    const adminBizChargeSave = target.closest("[data-admin-biz-charge-save]");
    if (adminBizChargeSave) {
      const bizId = adminBizChargeSave.dataset.adminBizChargeSave;
      const chargeInput = $(`[data-admin-biz-charge="${bizId}"]`);
      const freeCheck = $(`[data-admin-biz-free="${bizId}"]`);
      try {
        await apiFetch(`/api/businesses/${encodeURIComponent(bizId)}/delivery-settings`, {
          method: "PATCH",
          body: JSON.stringify({
            deliveryCharge: Number(chargeInput?.value || 0),
            freeDelivery: Boolean(freeCheck?.checked)
          })
        });
        await refreshState(true);
        toast("Seller delivery charge updated.");
      } catch (err) { toast(err.message, true); }
      return;
    }

    // Existing Dashboard Actions
    const categoryButton = target.closest("[data-customer-category]");
    if (categoryButton) {
      activeBusinessCategory = categoryButton.dataset.customerCategory;
      $("#businessCategoryFilter").value = activeBusinessCategory;
      $("#businessSearch").value = "";
      renderBusinesses();
      $("#businesses").scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (target.closest("[data-customer-village]")) {
      $("#businessSearch").value = currentUser.village || "";
      activeBusinessCategory = "all";
      $("#businessCategoryFilter").value = "all";
      renderBusinesses();
      $("#businesses").scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const toggleUser = target.closest("[data-toggle-user]");
    if (toggleUser) {
      const id = toggleUser.dataset.toggleUser;
      const u = users.find(item => item.id === id);
      if (!u) return;
      try {
        await apiFetch(`/api/admin/users/${encodeURIComponent(id)}`, {
          method: "PATCH",
          body: JSON.stringify({ active: u.active === false })
        });
        await refreshState(true);
        toast("Account status updated.");
      } catch (err) { toast(err.message, true); }
      return;
    }
    const editProduct = target.closest("[data-edit-product]");
    if (editProduct) {
      const product = products.find(item => item.id === editProduct.dataset.editProduct);
      if (product) productForm(product);
      return;
    }
    const toggle = target.closest("[data-toggle-availability]");
    if (toggle) {
      try {
        await apiFetch(`/api/products/${encodeURIComponent(toggle.dataset.toggleAvailability)}/availability`, { method: "PATCH" });
        await refreshState(true);
        toast("Product availability updated.");
      } catch (err) { toast(err.message, true); }
      return;
    }
    const deleteProduct = target.closest("[data-delete-product], [data-admin-delete-product]");
    if (deleteProduct) {
      const id = deleteProduct.dataset.deleteProduct || deleteProduct.dataset.adminDeleteProduct;
      const product = products.find(item => item.id === id);
      if (!product || !window.confirm(`Remove "${product.name}"?`)) return;
      try {
        await apiFetch(`/api/products/${encodeURIComponent(id)}`, { method: "DELETE" });
        await refreshState(true);
        toast("Product removed.");
      } catch (err) { toast(err.message, true); }
      return;
    }
    const approve = target.closest("[data-approve-business]");
    if (approve) {
      try {
        await apiFetch(`/api/admin/businesses/${encodeURIComponent(approve.dataset.approveBusiness)}/approve`, { method: "PATCH" });
        await refreshState(true);
        toast("Business listing approved.");
      } catch (err) { toast(err.message, true); }
      return;
    }
    const reject = target.closest("[data-reject-business]");
    if (reject) {
      const id = reject.dataset.rejectBusiness;
      const business = businessFor(id);
      if (!business || !window.confirm(`Reject and remove "${business.name}"?`)) return;
      try {
        await apiFetch(`/api/admin/businesses/${encodeURIComponent(id)}`, { method: "DELETE" });
        await refreshState(true);
        toast("Business removed.");
      } catch (err) { toast(err.message, true); }
      return;
    }
    const report = target.closest("[data-report-business]");
    if (report) {
      try {
        await apiFetch(`/api/reports/${encodeURIComponent(report.dataset.reportBusiness)}`, { method: "POST" });
        await refreshState(true);
        toast("Listing flagged for review.");
      } catch (err) { toast(err.message, true); }
      return;
    }
    const clear = target.closest("[data-clear-report]");
    if (clear) {
      try {
        await apiFetch(`/api/reports/${encodeURIComponent(clear.dataset.clearReport)}`, { method: "DELETE" });
        await refreshState(true);
        toast("Report cleared.");
      } catch (err) { toast(err.message, true); }
      return;
    }
    const fav = target.closest("[data-favorite]");
    if (fav) { await toggleFavorite(fav.dataset.favorite); return; }
    const savedProduct = target.closest("[data-save-product]");
    if (savedProduct) { await toggleSavedProduct(savedProduct.dataset.saveProduct); return; }
    const businessCard = target.closest("[data-open-business]");
    if (businessCard) {
      const business = businessFor(businessCard.dataset.openBusiness);
      if (business) showBusinessProfile(business);
      return;
    }
    const openProd = target.closest("[data-open-product]");
    if (openProd) {
      const product = products.find(item => item.id === openProd.dataset.openProduct);
      if (product) productModal(product);
    }
  });

  $("#languageToggle").addEventListener("click", () => setLanguage(language === "en" ? "te" : "en"));
  const setMobileSidebarOpen = (open) => {
    const rail = $("#sideRail");
    const backdrop = $("#sideRailBackdrop");
    const toggle = $("#mobileMenuToggle");
    if (!rail || !toggle) return;
    rail.classList.toggle("open", open);
    backdrop?.classList.toggle("visible", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = open ? "×" : "☰";
  };
  $("#mobileMenuToggle")?.addEventListener("click", () => {
    setMobileSidebarOpen(!$("#sideRail")?.classList.contains("open"));
  });
  $("#sideRailBackdrop")?.addEventListener("click", () => setMobileSidebarOpen(false));
  $("#railToggleBtn")?.addEventListener("click", () => {
    const rail = $("#sideRail");
    if (!rail) return;
    if (window.matchMedia("(max-width: 768px)").matches) {
      setMobileSidebarOpen(false);
      return;
    }
    const pinned = rail.classList.toggle("pinned");
    document.body.classList.toggle("rail-pinned", pinned);
    $("#railToggleBtn").setAttribute("aria-expanded", String(pinned));
  });
  $("#sideRail")?.addEventListener("click", event => {
    const item = event.target.closest("a.rail-item, button.rail-item");
    if (!item) return;
    if (item.matches("a.rail-item")) {
      closeCategoryPage(false);
      $$("#sideRail .main-nav a.rail-item").forEach(a => a.classList.toggle("active", a === item));
    }
    if (window.matchMedia("(max-width: 768px)").matches) {
      setMobileSidebarOpen(false);
    }
  });
  $(".site-header .brand")?.addEventListener("click", () => {
    closeCategoryPage(false);
  });

  $("#categoryPage")?.addEventListener("click", async event => {
    const target = event.target;
    if (target.closest("#catBackBtn")) {
      closeCategoryPage(true);
      return;
    }
    const sw = target.closest("[data-cat-switch]");
    if (sw) {
      openCategoryPage(sw.dataset.catSwitch);
      return;
    }
    const addCartCat = target.closest("[data-add-to-cart]");
    if (addCartCat) {
      event.stopPropagation();
      await addToCart(addCartCat.dataset.addToCart, 1);
      return;
    }
    if (target.closest("#catPageVoiceBtn")) {
      startVoiceSearch(text => {
        categoryPageState.search = text;
        categoryPageState.limit = 9;
        renderCategoryPage();
      }, target.closest("#catPageVoiceBtn"));
      return;
    }
    if (target.closest("#catLoadMoreBtn")) {
      categoryPageState.limit += 9;
      renderCategoryPage();
      return;
    }
    const viewBtn = target.closest("[data-cat-view]");
    if (viewBtn) {
      openCategoryProductModal(categoryPageState.openCategory, viewBtn.dataset.catView);
    }
  });
  $("#viewAllProductsBtn")?.addEventListener("click", () => openCategoryPage("all"));
  $("#explore")?.addEventListener("click", event => {
    if (event.target.closest("#homeLoadMoreBtn")) {
      homeProductsLimit += 12;
      renderProducts();
    } else if (event.target.closest("#homeViewAllBtn")) {
      openCategoryPage("all");
    }
  });
  $("#categoryPage")?.addEventListener("input", event => {
    if (event.target.id === "catPageSearchInput") {
      categoryPageState.search = event.target.value;
      categoryPageState.limit = 9;
      renderCategoryPage();
      const inp = $("#catPageSearchInput");
      if (inp) {
        inp.focus();
        inp.setSelectionRange(inp.value.length, inp.value.length);
      }
    }
  });
  $("#categoryPage")?.addEventListener("change", event => {
    if (event.target.id === "catPageCategoryFilter") {
      categoryPageState.subCategory = event.target.value;
      categoryPageState.limit = 9;
      renderCategoryPage();
    } else if (event.target.id === "catPriceFilter") {
      categoryPageState.priceRange = event.target.value;
      categoryPageState.limit = 9;
      renderCategoryPage();
    } else if (event.target.id === "catPopularityFilter") {
      categoryPageState.popularity = event.target.value;
      categoryPageState.limit = 9;
      renderCategoryPage();
    } else if (event.target.id === "catSortFilter") {
      categoryPageState.sort = event.target.value;
      renderCategoryPage();
    }
  });

  // Boot app
  setLanguage(language);
  refreshState(false).then(() => {
    if (currentUser) showDashboard(true);
  });
})();
