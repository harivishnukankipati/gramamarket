"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { URL } = require("node:url");
const {
  initDatabase,
  hashPassword,
  verifyPassword,
  createId,
  safeJsonParse,
  storeImageSafely,
  serializeUser,
  serializeBusiness,
  serializeProduct,
  serializeOrder,
  serializeNotification
} = require("./db");

const VALID_ORDER_STATUSES = [
  "Order Placed",
  "Seller Accepted",
  "Order Confirmed",
  "Seller Confirmed",
  "Delivery Partner Assigned",
  "Delivery Accepted",
  "Delivery Partner Accepted",
  "Seller Preparing Order",
  "Preparing Order",
  "Ready for Pickup",
  "Picked Up",
  "Shipped / On the Way",
  "On the Way",
  "Out for Delivery",
  "Arriving Soon",
  "Delivered",
  "COD Collected",
  "Cancelled",
  "Delivery Failed"
];

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = deg => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 100) / 100;
}

function computeEtaMinutes(distanceKm, speedMps) {
  if (distanceKm === null || distanceKm === undefined) return null;
  if (distanceKm <= 0.05) return 1;
  const speedKmh = (speedMps && Number(speedMps) > 2) ? Number(speedMps) * 3.6 : 25;
  return Math.max(1, Math.round((distanceKm / speedKmh) * 60));
}

function normalizePhoneKey(value) {
  const raw = String(value || "").trim();
  if (!raw || raw.includes("@") || /[a-z]/i.test(raw)) return "";
  const digits = raw.replace(/\D+/g, "");
  if (digits.length < 6) return "";
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

function findUsersByIdentity(db, rawIdentity, role = "") {
  let identity = String(rawIdentity || "").trim().toLowerCase();
  if (!identity) return [];
  if (identity === "buyer.demo@gramamarket.local" || identity === "customer.demo") {
    identity = "customer.demo@gramamarket.local";
  }
  const aliasMap = {
    delivery: "partner",
    customer: "buyer",
    "demo.customer": "buyer.demo",
    demo_customer: "buyer.demo",
    customer_demo: "buyer.demo",
    "demo.seller": "seller.demo",
    demo_seller: "seller.demo",
    seller_demo: "seller.demo",
    "delivery.demo": "partner.demo",
    "demo.partner": "partner.demo",
    demo_partner: "partner.demo",
    partner_demo: "partner.demo",
    demo_delivery: "partner.demo",
    "demo.admin": "admin.demo",
    demo_admin: "admin.demo",
    admin_demo: "admin.demo"
  };
  const lookupList = aliasMap[identity] ? [identity, aliasMap[identity]] : [identity];

  for (const term of lookupList) {
    const exactRows = role
      ? db.prepare("SELECT * FROM users WHERE role = ? AND (LOWER(email) = ? OR LOWER(username) = ? OR LOWER(phone) = ?)").all(role, term, term, term)
      : db.prepare("SELECT * FROM users WHERE LOWER(email) = ? OR LOWER(username) = ? OR LOWER(phone) = ?").all(term, term, term);
    if (exactRows.length) return exactRows;
  }

  const phoneKey = normalizePhoneKey(identity);
  if (phoneKey) {
    const candidates = role
      ? db.prepare("SELECT * FROM users WHERE role = ?").all(role)
      : db.prepare("SELECT * FROM users").all();
    const phoneMatches = candidates.filter(u => normalizePhoneKey(u.phone) === phoneKey);
    if (phoneMatches.length) return phoneMatches;
  }

  return role
    ? db.prepare("SELECT * FROM users WHERE role = ? AND LOWER(TRIM(name)) = ?").all(role, identity)
    : db.prepare("SELECT * FROM users WHERE LOWER(TRIM(name)) = ?").all(identity);
}

async function geocodeAddress(query) {
  const q = String(query || "").trim();
  if (!q || process.env.GRAMA_SKIP_GEOCODE === "1") return null;
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`, {
      headers: { "User-Agent": "GramaConnectMarketplace/1.0" },
      signal: AbortSignal.timeout(1800)
    });
    if (!res.ok) return null;
    const rows = await res.json();
    if (Array.isArray(rows) && rows[0]) {
      const lat = Number(rows[0].lat);
      const lng = Number(rows[0].lon);
      if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
    }
    return null;
  } catch {
    return null;
  }
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon"
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization"
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 6 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", chunk => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(Object.assign(new Error("Request payload too large."), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (!chunks.length) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(Object.assign(new Error("Invalid JSON request body."), { statusCode: 400 }));
      }
    });
    req.on("error", err => reject(err));
  });
}

function getDeliveryConfig(db) {
  const row = db.prepare("SELECT value_json FROM settings WHERE key = ?").get("delivery_config");
  return safeJsonParse(row && row.value_json, {
    defaultDeliveryCharge: 25,
    allowFreeDelivery: true,
    globalFreeDeliveryAbove: 0,
    platformDeliveryNote: "Local village delivery"
  });
}

function computeOrderDeliveryCharge(business, deliveryOption, productTotal, config) {
  if (deliveryOption === "self_pickup") return 0;
  if (business && business.free_delivery === 1) return 0;
  const freeAbove = Number((business && business.free_delivery_above) || 0);
  if (freeAbove > 0 && productTotal >= freeAbove) return 0;
  const globalFreeAbove = Number(config.globalFreeDeliveryAbove || 0);
  if (globalFreeAbove > 0 && productTotal >= globalFreeAbove) return 0;
  const charge = business && business.delivery_charge !== null && business.delivery_charge !== undefined
    ? Number(business.delivery_charge)
    : Number(config.defaultDeliveryCharge || 0);
  return Math.max(0, Math.round(charge * 100) / 100);
}

function estimateDeliveryDistance(sellerVillage, customerVillage, deliveryOption) {
  if (deliveryOption === "self_pickup") return "0 km (Self Pickup)";
  const s = String(sellerVillage || "").trim().toLowerCase();
  const c = String(customerVillage || "").trim().toLowerCase();
  if (!s || !c) return "~2.5 km";
  if (s === c) return "~1.2 km (Same village)";
  return "~4.5 km (Nearby village)";
}

function seedSampleOrders(db) {
  const count = db.prepare("SELECT COUNT(*) AS count FROM orders").get().count;
  if (count > 0) return;
  const now = new Date();
  const earlier = new Date(now.getTime() - 45 * 60000).toISOString();
  const mid = new Date(now.getTime() - 20 * 60000).toISOString();
  const recent = now.toISOString();

  const insertOrder = db.prepare(`
    INSERT INTO orders (
      id, order_number, order_type, customer_id, business_id, product_id, product_name,
      product_image, seller_name, seller_phone, seller_village, seller_address, seller_maps_url,
      unit_price, quantity, quantity_label, product_total, delivery_charge, total_price,
      delivery_option, estimated_distance, customer_name, customer_phone, village_name, delivery_address,
      landmark, delivery_instructions, message, status, seller_decision, rejection_reason,
      delivery_partner_id, partner_acceptance, delivery_failure_reason, status_history_json,
      is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertOrder.run(
    "ord-seed-1001", "GM-1001", "product_order", "demo-customer", "b-demo-seller",
    "p-demo-seller", "Demo Seasonal Vegetables", "assets/farming.jpg",
    "Demo Seller", "0000000002", "Sample Village", "Demo Market Road, Sample Village", "",
    45, 2, "2 per kg", 90, 25, 115,
    "home_delivery", "~1.2 km (Same village)", "Demo Customer", "0000000003", "Sample Village",
    "House 14, Main Street, Sample Village", "Near Ramalayam Temple",
    "Call when reaching the main gate", "Morning fresh batch please",
    "Out for Delivery", "accepted", "", "demo-partner", "accepted", "",
    JSON.stringify([
      { status: "Order Placed", note: "Customer placed a home delivery order.", actorRole: "customer", actorName: "Demo Customer", timestamp: earlier },
      { status: "Seller Confirmed", note: "Seller confirmed the order.", actorRole: "seller", actorName: "Demo Seller", timestamp: mid },
      { status: "Delivery Partner Assigned", note: "Assigned to Raju Delivery Partner.", actorRole: "seller", actorName: "Demo Seller", timestamp: mid },
      { status: "Delivery Partner Accepted", note: "Raju Delivery Partner accepted the delivery.", actorRole: "delivery_partner", actorName: "Raju Delivery Partner", timestamp: mid },
      { status: "Preparing Order", note: "Packing fresh produce.", actorRole: "seller", actorName: "Demo Seller", timestamp: mid },
      { status: "Ready for Pickup", note: "Ready at shop counter.", actorRole: "seller", actorName: "Demo Seller", timestamp: mid },
      { status: "Picked Up", note: "Picked up by Raju Delivery Partner.", actorRole: "delivery_partner", actorName: "Raju Delivery Partner", timestamp: recent },
      { status: "Out for Delivery", note: "On the way to Sample Village.", actorRole: "delivery_partner", actorName: "Raju Delivery Partner", timestamp: recent }
    ]),
    1, earlier, recent
  );

  db.prepare(`
    INSERT OR IGNORE INTO delivery_requests (id, order_id, business_id, assigned_partner_id, request_status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run("dr-seed-1001", "ord-seed-1001", "b-demo-seller", "demo-partner", "accepted", earlier, recent);
  db.prepare("UPDATE orders SET delivery_otp = '4829', tracking_active = 1, is_demo = 1 WHERE id = 'ord-seed-1001'").run();

  insertOrder.run(
    "ord-seed-1002", "GM-1002", "product_order", "demo-customer", "b-102",
    "p-207", "Daily Essentials Pack",
    "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80",
    "Ravi Kumar", "9876543211", "Maddur", "Near the bus stand, Maddur", "",
    299, 1, "1 per pack", 299, 0, 299,
    "self_pickup", "0 km (Self Pickup)", "Demo Customer", "0000000003", "Maddur",
    "", "", "Will collect around 5 PM", "",
    "Ready for Pickup", "accepted", "", "", "unassigned", "",
    JSON.stringify([
      { status: "Order Placed", note: "Customer placed a self pickup order.", actorRole: "customer", actorName: "Demo Customer", timestamp: earlier },
      { status: "Seller Confirmed", note: "Order confirmed for self pickup.", actorRole: "admin", actorName: "Market Demo Admin", timestamp: mid },
      { status: "Ready for Pickup", note: "Packed and ready for collection.", actorRole: "admin", actorName: "Market Demo Admin", timestamp: recent }
    ]),
    1, earlier, recent
  );
}

function backfillCodAndItemRecords(db) {
  const rows = db.prepare("SELECT * FROM orders WHERE order_type = 'product_order'").all();
  for (const row of rows) {
    const itemCount = db.prepare("SELECT COUNT(*) AS cnt FROM order_items WHERE order_id = ?").get(row.id).cnt;
    if (itemCount === 0) {
      const parsed = safeJsonParse(row.items_json, []);
      const list = parsed.length ? parsed : [{
        productId: row.product_id || "",
        productName: row.product_name,
        productImage: row.product_image || "assets/farming.jpg",
        unitPrice: Number(row.unit_price || 0),
        quantity: Number(row.quantity || 1),
        lineTotal: Number(row.product_total || row.total_price || 0)
      }];
      for (const it of list) {
        db.prepare(`
          INSERT INTO order_items (id, order_id, product_id, product_name, product_image, unit_price, quantity, line_total, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(createId("oi"), row.id, it.productId || "", it.productName || row.product_name, it.productImage || "assets/farming.jpg", Number(it.unitPrice || 0), Number(it.quantity || 1), Number(it.lineTotal || 0), row.created_at);
      }
    }
    const codExists = db.prepare("SELECT id FROM cod_payments WHERE order_id = ?").get(row.id);
    if (!codExists) {
      const status = row.payment_status === "cod_collected" || row.status === "COD Collected"
        ? "collected"
        : ["Cancelled", "Rejected"].includes(row.status)
          ? "cancelled"
          : "pending";
      db.prepare(`
        INSERT INTO cod_payments (id, order_id, customer_id, delivery_partner_id, amount, payment_method, collection_status, collected_at, collected_by_partner_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, 'COD', ?, ?, ?, ?, ?)
      `).run(createId("cod"), row.id, row.customer_id, row.delivery_partner_id || "", Number(row.total_price || 0), status, row.cod_collected_at || "", row.delivery_partner_id || "", row.created_at, row.updated_at);
    }
    if (row.delivery_partner_id) {
      const assignExists = db.prepare("SELECT id FROM delivery_assignments WHERE order_id = ? AND partner_id = ?").get(row.id, row.delivery_partner_id);
      if (!assignExists) {
        const dr = db.prepare("SELECT id FROM delivery_requests WHERE order_id = ?").get(row.id);
        const aStatus = ["Delivered", "COD Collected"].includes(row.status)
          ? "completed"
          : row.partner_acceptance === "accepted"
            ? "accepted"
            : "assigned";
        db.prepare(`
          INSERT INTO delivery_assignments (id, order_id, delivery_request_id, partner_id, status, assigned_at, accepted_at, completed_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(createId("da"), row.id, dr ? dr.id : "", row.delivery_partner_id, aStatus, row.created_at, row.partner_acceptance === "accepted" ? row.updated_at : "", ["Delivered", "COD Collected"].includes(row.status) ? row.updated_at : "");
      }
    }
  }
}

function createApp(options = {}) {
  const db = initDatabase(options.dbPath);
  const rootDir = options.rootDir || __dirname;
  const uploadDir = options.uploadDir || path.join(rootDir, "uploads");
  seedSampleOrders(db);
  backfillCodAndItemRecords(db);
  const sseClients = new Set();

  function broadcastEvent(payload) {
    const data = `event: update\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of sseClients) {
      if (!payload.targetUserIds || payload.targetUserIds.includes(client.userId) || payload.broadcastAll) {
        try {
          client.res.write(data);
        } catch {
          sseClients.delete(client);
        }
      }
    }
  }

  function addNotification(userId, { orderId = "", title, titleTe = "", message, messageTe = "", type = "order" }) {
    if (!userId) return null;
    const id = createId("notif");
    const createdAt = new Date().toISOString();
    db.prepare(`
      INSERT INTO notifications (id, user_id, order_id, title, title_te, message, message_te, type, is_read, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
    `).run(id, userId, orderId, title, titleTe || title, message, messageTe || message, type, createdAt);
    return id;
  }

  function notifyAdmins(payload) {
    const admins = db.prepare("SELECT id FROM users WHERE role = 'admin' AND active = 1").all();
    const ids = [];
    for (const admin of admins) {
      addNotification(admin.id, payload);
      ids.push(admin.id);
    }
    return ids;
  }

  function notifyAvailablePartners(payload) {
    const partners = db.prepare("SELECT id FROM users WHERE role = 'delivery_partner' AND active = 1 AND partner_approved = 1 AND is_available = 1").all();
    const ids = [];
    for (const p of partners) {
      addNotification(p.id, payload);
      ids.push(p.id);
    }
    return ids;
  }

  function getSellerUserId(businessId) {
    const biz = db.prepare("SELECT user_id FROM businesses WHERE id = ?").get(businessId);
    return biz && biz.user_id ? biz.user_id : "";
  }

  function ensureDeliveryRequest(orderId, businessId, assignedPartnerId = "", requestStatus = "open") {
    const now = new Date().toISOString();
    const existing = db.prepare("SELECT * FROM delivery_requests WHERE order_id = ?").get(orderId);
    if (existing) {
      db.prepare(`
        UPDATE delivery_requests SET assigned_partner_id = ?, request_status = ?, updated_at = ?
        WHERE order_id = ?
      `).run(assignedPartnerId, requestStatus, now, orderId);
      return db.prepare("SELECT * FROM delivery_requests WHERE order_id = ?").get(orderId);
    }
    const id = createId("dr");
    db.prepare(`
      INSERT INTO delivery_requests (id, order_id, business_id, assigned_partner_id, request_status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, orderId, businessId, assignedPartnerId, requestStatus, now, now);
    return db.prepare("SELECT * FROM delivery_requests WHERE id = ?").get(id);
  }

  function extractToken(req, urlObj) {
    const authHeader = req.headers.authorization || "";
    if (authHeader.startsWith("Bearer ")) return authHeader.slice(7).trim();
    if (urlObj && urlObj.searchParams.has("token")) return urlObj.searchParams.get("token").trim();
    return "";
  }

  function getAuthUser(req, urlObj) {
    const token = extractToken(req, urlObj);
    if (!token) return null;
    const session = db.prepare("SELECT * FROM sessions WHERE token = ?").get(token);
    if (!session) return null;
    if (new Date(session.expires_at).getTime() < Date.now()) {
      db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
      return null;
    }
    const userRow = db.prepare("SELECT * FROM users WHERE id = ?").get(session.user_id);
    if (!userRow || userRow.active === 0) return null;
    return { user: serializeUser(userRow), userRow, token };
  }

  function createSessionForUser(userId) {
    const token = crypto.randomBytes(32).toString("hex");
    const now = new Date();
    const expires = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    db.prepare("INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
      .run(token, userId, now.toISOString(), expires.toISOString());
    return token;
  }

  function insertOrderChildRecords(orderId, customerId, totalPrice, itemsList, now, paymentMethod = "cod", paymentRef = "") {
    for (const it of itemsList) {
      db.prepare(`
        INSERT INTO order_items (id, order_id, product_id, product_name, product_image, unit_price, quantity, line_total, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(createId("oi"), orderId, it.productId || "", it.productName, it.productImage || "assets/farming.jpg", Number(it.unitPrice || 0), Number(it.quantity || 1), Number(it.lineTotal || 0), now);
    }
    const isOnline = paymentMethod === "online";
    db.prepare(`
      INSERT OR IGNORE INTO cod_payments (id, order_id, customer_id, delivery_partner_id, amount, payment_method, collection_status, collected_at, collected_by_partner_id, notes, created_at, updated_at)
      VALUES (?, ?, ?, '', ?, ?, ?, ?, '', ?, ?, ?)
    `).run(
      createId("cod"), orderId, customerId, Number(totalPrice || 0),
      isOnline ? "ONLINE" : "COD",
      isOnline ? "paid_online" : "pending",
      isOnline ? now : "",
      isOnline ? `Paid online${paymentRef ? ` (${paymentRef})` : ""}` : "",
      now, now
    );
  }

  function recordDeliveryAssignment(orderId, partnerId, sellerId = "", status = "assigned", notes = "", now = new Date().toISOString()) {
    const dr = db.prepare("SELECT id FROM delivery_requests WHERE order_id = ?").get(orderId);
    const existing = db.prepare("SELECT * FROM delivery_assignments WHERE order_id = ? AND partner_id = ?").get(orderId, partnerId);
    if (existing) {
      db.prepare(`
        UPDATE delivery_assignments
        SET status = ?,
            accepted_at = CASE WHEN ? = 'accepted' AND accepted_at = '' THEN ? ELSE accepted_at END,
            completed_at = CASE WHEN ? IN ('completed', 'failed') THEN ? ELSE completed_at END,
            notes = CASE WHEN ? != '' THEN ? ELSE notes END
        WHERE id = ?
      `).run(status, status, now, status, now, notes, notes, existing.id);
      return existing.id;
    }
    const id = createId("da");
    db.prepare(`
      INSERT INTO delivery_assignments (id, order_id, delivery_request_id, partner_id, seller_id, status, assigned_at, accepted_at, completed_at, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, orderId, dr ? dr.id : "", partnerId, sellerId, status, now,
      status === "accepted" ? now : "",
      status === "completed" ? now : "",
      notes
    );
    return id;
  }

  function getScopedOrders(user) {
    if (!user) return [];
    const demoFlag = user.isDemo ? 1 : 0;
    let rows = [];
    if (user.role === "admin") {
      rows = db.prepare("SELECT * FROM orders WHERE is_demo = ? ORDER BY created_at DESC").all(demoFlag);
    } else if (user.role === "seller") {
      const biz = db.prepare("SELECT id FROM businesses WHERE user_id = ? OR id = ?").get(user.id, user.businessId || "");
      if (biz) {
        rows = db.prepare("SELECT * FROM orders WHERE business_id = ? AND is_demo = ? ORDER BY created_at DESC").all(biz.id, demoFlag);
      }
    } else if (user.role === "delivery_partner") {
      rows = db.prepare(`
        SELECT o.* FROM orders o
        LEFT JOIN delivery_requests dr ON dr.order_id = o.id
        WHERE o.is_demo = ?
          AND (
            o.delivery_partner_id = ?
            OR (o.delivery_partner_id = '' AND dr.request_status = 'open' AND o.status NOT IN ('Cancelled', 'Rejected', 'Delivered', 'COD Collected', 'Delivery Failed'))
          )
        ORDER BY o.created_at DESC
      `).all(demoFlag, user.id).filter(row => {
        if (row.delivery_partner_id === user.id) return true;
        const declined = safeJsonParse(row.declined_partner_ids_json, []);
        return !declined.includes(user.id);
      });
    } else {
      rows = db.prepare("SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC").all(user.id);
    }
    return rows.map(row => serializeOrder(row, db, user.role, user.id));
  }

  function canAccessOrder(user, order) {
    if (!user || !order) return false;
    if ((user.isDemo ? 1 : 0) !== (order.is_demo ? 1 : 0)) return false;
    if (user.role === "admin") return true;
    if (user.role === "customer") return order.customer_id === user.id;
    if (user.role === "delivery_partner") return order.delivery_partner_id === user.id;
    if (user.role === "seller") {
      const biz = db.prepare("SELECT id FROM businesses WHERE user_id = ? OR id = ?").get(user.id, user.businessId || "");
      return Boolean(biz && order.business_id === biz.id);
    }
    return false;
  }

  function getAvailablePartnersList(isDemo = null) {
    const query = isDemo === null
      ? `SELECT id, name, phone, village, district, vehicle_type, vehicle_number, service_area, is_available, active, partner_approved
         FROM users
         WHERE role = 'delivery_partner' AND active = 1 AND partner_approved = 1
         ORDER BY is_available DESC, name ASC`
      : `SELECT id, name, phone, village, district, vehicle_type, vehicle_number, service_area, is_available, active, partner_approved
         FROM users
         WHERE role = 'delivery_partner' AND active = 1 AND partner_approved = 1 AND is_demo = ?
         ORDER BY is_available DESC, name ASC`;
    const rows = isDemo === null ? db.prepare(query).all() : db.prepare(query).all(isDemo ? 1 : 0);
    return rows.map(row => ({
      id: row.id,
      name: row.name,
      phone: row.phone,
      village: row.village || "",
      district: row.district || "",
      vehicleType: row.vehicle_type || "Bike",
      vehicleNumber: row.vehicle_number || "",
      serviceArea: row.service_area || row.village || "",
      isAvailable: row.is_available !== 0
    }));
  }

  function getScopedCart(userId) {
    return db.prepare(`
      SELECT c.id, c.product_id, c.business_id, c.quantity, c.created_at, c.updated_at,
             p.name AS product_name, p.image AS product_image, p.price AS unit_price, p.unit, p.availability, p.stock_qty,
             b.name AS business_name, b.village AS business_village, b.address AS business_address,
             b.supports_home_delivery, b.supports_self_pickup, b.delivery_charge, b.free_delivery, b.free_delivery_above
      FROM cart_items c
      JOIN products p ON p.id = c.product_id
      JOIN businesses b ON b.id = c.business_id
      WHERE c.user_id = ?
      ORDER BY c.created_at DESC
    `).all(userId).map(row => ({
      id: row.id,
      productId: row.product_id,
      businessId: row.business_id,
      quantity: Number(row.quantity),
      productName: row.product_name,
      productImage: row.product_image || "assets/farming.jpg",
      unitPrice: Number(row.unit_price),
      unit: row.unit || "each",
      availability: row.availability !== 0 && Number(row.stock_qty ?? 25) > 0,
      stockQty: row.stock_qty === undefined || row.stock_qty === null ? 25 : Number(row.stock_qty),
      businessName: row.business_name,
      businessVillage: row.business_village || "",
      businessAddress: row.business_address || "",
      supportsHomeDelivery: row.supports_home_delivery !== 0,
      supportsSelfPickup: row.supports_self_pickup !== 0,
      deliveryCharge: Number(row.delivery_charge ?? 0),
      freeDelivery: row.free_delivery === 1,
      freeDeliveryAbove: Number(row.free_delivery_above ?? 0)
    }));
  }

  function getScopedAddresses(userId) {
    return db.prepare("SELECT * FROM customer_addresses WHERE user_id = ? ORDER BY is_default DESC, created_at DESC")
      .all(userId).map(row => ({
        id: row.id,
        label: row.label,
        recipientName: row.recipient_name,
        phone: row.phone,
        village: row.village,
        address: row.address,
        landmark: row.landmark || "",
        instructions: row.instructions || "",
        isDefault: row.is_default === 1,
        createdAt: row.created_at
      }));
  }

  function getScopedSupportTickets(userId) {
    return db.prepare("SELECT * FROM support_tickets WHERE user_id = ? ORDER BY created_at DESC")
      .all(userId).map(row => ({
        id: row.id,
        subject: row.subject,
        message: row.message,
        status: row.status,
        createdAt: row.created_at
      }));
  }

  function serializeProductRequest(row, viewerRole = "", viewerUserId = "") {
    if (!row) return null;
    const isPrivileged = ["admin", "seller"].includes(viewerRole) || (viewerUserId && row.user_id === viewerUserId);
    const biz = row.fulfilled_by_business_id
      ? db.prepare("SELECT id, name, village FROM businesses WHERE id = ?").get(row.fulfilled_by_business_id)
      : null;
    return {
      id: row.id,
      userId: row.user_id || "",
      requesterName: row.requester_name,
      requesterPhone: isPrivileged
        ? (row.requester_phone || "")
        : (row.requester_phone ? `••••${String(row.requester_phone).slice(-4)}` : ""),
      productName: row.product_name,
      category: row.category || "Other Local Businesses",
      village: row.village || "",
      quantityNeeded: row.quantity_needed || "",
      notes: row.notes || "",
      status: row.status || "Open",
      fulfilledByBusinessId: row.fulfilled_by_business_id || "",
      fulfilledByBusinessName: biz ? biz.name : "",
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  function getMarketplaceStats() {
    const businessesCount = Number(db.prepare("SELECT COUNT(*) AS c FROM businesses WHERE approved = 1").get()?.c || 0);
    const productsCount = Number(db.prepare("SELECT COUNT(*) AS c FROM products WHERE availability = 1 AND stock_qty > 0").get()?.c || 0);
    const ordersCount = Number(db.prepare("SELECT COUNT(*) AS c FROM orders WHERE order_type = 'product_order' AND is_demo = 0").get()?.c || 0);
    const deliveredCount = Number(db.prepare("SELECT COUNT(*) AS c FROM orders WHERE order_type = 'product_order' AND is_demo = 0 AND status IN ('Delivered', 'COD Collected')").get()?.c || 0);
    const openRequestsCount = Number(db.prepare("SELECT COUNT(*) AS c FROM product_requests WHERE status != 'Closed'").get()?.c || 0);
    const villagesSet = new Set();
    db.prepare("SELECT DISTINCT village FROM businesses WHERE approved = 1 AND TRIM(village) != ''").all().forEach(r => villagesSet.add(r.village.trim().toLowerCase()));
    db.prepare("SELECT DISTINCT village FROM products WHERE TRIM(village) != ''").all().forEach(r => villagesSet.add(r.village.trim().toLowerCase()));
    return {
      businessesCount,
      productsCount,
      ordersCount,
      deliveredCount,
      openRequestsCount,
      villagesCount: villagesSet.size
    };
  }

  function getBootstrapData(auth) {
    const businesses = db.prepare("SELECT * FROM businesses ORDER BY sample DESC, created_at ASC").all().map(serializeBusiness);
    const products = db.prepare("SELECT * FROM products ORDER BY sample DESC, created_at DESC").all().map(serializeProduct);
    const reviews = db.prepare("SELECT * FROM reviews ORDER BY created_at DESC").all().map(r => ({
      id: r.id, businessId: r.business_id, productId: r.product_id || "", userId: r.user_id, name: r.name, rating: Number(r.rating), text: r.text, createdAt: r.created_at
    }));
    const deliveryConfig = getDeliveryConfig(db);
    const stats = getMarketplaceStats();
    const productRequests = db.prepare("SELECT * FROM product_requests ORDER BY created_at DESC LIMIT 40")
      .all()
      .map(r => serializeProductRequest(r, auth ? auth.user.role : "", auth ? auth.user.id : ""));

    const payload = {
      businesses,
      products,
      reviews,
      stats,
      productRequests,
      deliveryConfig,
      user: auth ? auth.user : null,
      favorites: [],
      savedProducts: [],
      cartItems: [],
      addresses: [],
      supportTickets: [],
      orders: [],
      notifications: [],
      users: [],
      reports: [],
      deliveryPartners: []
    };

    if (auth) {
      const { user } = auth;
      payload.orders = getScopedOrders(user);
      payload.notifications = db.prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 60")
        .all(user.id).map(serializeNotification);
      if (user.role === "customer") {
        payload.favorites = db.prepare("SELECT business_id FROM favorites WHERE user_id = ?").all(user.id).map(r => r.business_id);
        payload.savedProducts = db.prepare("SELECT product_id FROM saved_products WHERE user_id = ?").all(user.id).map(r => r.product_id);
        payload.cartItems = getScopedCart(user.id);
        payload.addresses = getScopedAddresses(user.id);
        payload.supportTickets = getScopedSupportTickets(user.id);
      }
      if (user.role === "admin") {
        payload.users = db.prepare("SELECT * FROM users WHERE is_demo = ? ORDER BY created_at DESC")
          .all(user.isDemo ? 1 : 0).map(serializeUser);
        payload.reports = db.prepare("SELECT business_id FROM reports").all().map(r => r.business_id);
        payload.deliveryPartners = getAvailablePartnersList(user.isDemo);
      } else if (user.role === "seller") {
        payload.deliveryPartners = getAvailablePartnersList(user.isDemo);
      }
    }
    return payload;
  }

  function nextOrderNumber() {
    const row = db.prepare(`
      SELECT MAX(CAST(SUBSTR(order_number, 4) AS INTEGER)) AS max_num
      FROM orders
      WHERE order_number LIKE 'GM-%'
    `).get();
    const nextNum = Math.max(1000, Number((row && row.max_num) || 1000)) + 1;
    return `GM-${nextNum}`;
  }

  async function handleApi(req, res, urlObj) {
    const pathname = urlObj.pathname;
    const method = req.method;
    const auth = getAuthUser(req, urlObj);

    if (pathname === "/api/health" && method === "GET") {
      return sendJson(res, 200, { ok: true, time: new Date().toISOString() });
    }

    if (pathname === "/api/events" && method === "GET") {
      if (!auth) return sendJson(res, 401, { error: "Authentication required for live updates." });
      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "Access-Control-Allow-Origin": "*"
      });
      res.write(`event: connected\ndata: ${JSON.stringify({ userId: auth.user.id })}\n\n`);
      const client = { userId: auth.user.id, role: auth.user.role, res };
      sseClients.add(client);
      const keepAlive = setInterval(() => {
        try { res.write(": ping\n\n"); } catch { clearInterval(keepAlive); sseClients.delete(client); }
      }, 25000);
      req.on("close", () => { clearInterval(keepAlive); sseClients.delete(client); });
      return;
    }

    if (pathname === "/api/bootstrap" && method === "GET") {
      return sendJson(res, 200, getBootstrapData(auth));
    }

    if (pathname === "/api/auth/send-otp" && method === "POST") {
      const body = await readJsonBody(req);
      const purpose = body.purpose === "reset" ? "reset" : "register";
      const role = String(body.role || "customer");
      const identity = String(body.phone || body.identity || "").trim();
      if (!identity) return sendJson(res, 400, { error: "Mobile number is required to send OTP." });

      let targetPhone = identity;
      if (purpose === "register") {
        const phoneKey = normalizePhoneKey(targetPhone);
        const existingPhoneUsers = db.prepare("SELECT id, phone FROM users").all();
        const conflict = existingPhoneUsers.find(u =>
          String(u.phone || "").trim().toLowerCase() === targetPhone.toLowerCase() ||
          (phoneKey && normalizePhoneKey(u.phone) === phoneKey)
        );
        if (conflict) return sendJson(res, 409, { error: "An account already uses that mobile number." });
      } else {
        if (role === "admin") return sendJson(res, 403, { error: "Admin password cannot be reset via OTP." });
        const userRow = findUsersByIdentity(db, identity, role)[0];
        if (!userRow) return sendJson(res, 404, { error: `No ${role.replace("_", " ")} account found with those details.` });
        targetPhone = userRow.phone;
      }

      const code = String(crypto.randomInt(100000, 999999));
      const otpId = createId("otp");
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 5 * 60 * 1000).toISOString();
      db.prepare(`
        INSERT INTO otp_codes (id, phone, purpose, code_hash, verified, used, attempts, expires_at, created_at)
        VALUES (?, ?, ?, ?, 0, 0, 0, ?, ?)
      `).run(otpId, targetPhone, purpose, hashPassword(code), expiresAt, now.toISOString());

      return sendJson(res, 200, {
        ok: true,
        otpId,
        phone: targetPhone,
        expiresInSeconds: 300,
        otpPreview: code
      });
    }

    if (pathname === "/api/auth/verify-otp" && method === "POST") {
      const body = await readJsonBody(req);
      const otpId = String(body.otpId || "").trim();
      const code = String(body.code || "").trim();
      const purpose = body.purpose === "reset" ? "reset" : "register";
      if (!otpId || !code) return sendJson(res, 400, { error: "OTP ID and verification code are required." });

      const row = db.prepare("SELECT * FROM otp_codes WHERE id = ? AND purpose = ? AND used = 0").get(otpId, purpose);
      if (!row) return sendJson(res, 404, { error: "OTP session not found or already used." });
      if (new Date(row.expires_at).getTime() < Date.now()) {
        return sendJson(res, 400, { error: "OTP has expired. Please request a new code." });
      }
      if (row.attempts >= 5) {
        return sendJson(res, 429, { error: "Too many incorrect OTP attempts. Request a new OTP." });
      }
      db.prepare("UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?").run(otpId);
      if (!verifyPassword(code, row.code_hash)) {
        return sendJson(res, 400, { error: "Invalid OTP code. Please check and try again." });
      }
      db.prepare("UPDATE otp_codes SET verified = 1 WHERE id = ?").run(otpId);
      return sendJson(res, 200, { ok: true, otpId: row.id, phone: row.phone });
    }

    if (pathname === "/api/auth/register" && method === "POST") {
      const body = await readJsonBody(req);
      const role = String(body.role || "");
      if (!["customer", "seller", "delivery_partner"].includes(role)) {
        return sendJson(res, 400, { error: "Invalid account role for registration." });
      }
      const name = String(body.name || "").trim();
      const phone = String(body.phone || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const village = String(body.village || "").trim();
      const district = String(body.district || "").trim();
      const address = String(body.address || "").trim();
      const profilePhoto = storeImageSafely(body.profilePhoto, uploadDir, "");

      if (!name || !phone || password.length < 8) {
        return sendJson(res, 400, { error: "Full name, mobile number, and password (min 8 chars) are required." });
      }
      if (role !== "customer" && (!village || !district)) {
        return sendJson(res, 400, { error: "Village and district are required." });
      }
      if (role === "customer") {
        const otpId = String(body.otpId || "").trim();
        const otpRow = otpId
          ? db.prepare("SELECT * FROM otp_codes WHERE id = ? AND phone = ? AND purpose = 'register' AND verified = 1 AND used = 0").get(otpId, phone)
          : null;
        if (!otpRow || new Date(otpRow.expires_at).getTime() < Date.now()) {
          return sendJson(res, 400, { error: "Please complete OTP mobile verification before creating your buyer account." });
        }
        db.prepare("UPDATE otp_codes SET used = 1 WHERE id = ?").run(otpId);
      }
      if (role === "seller" && (!email || !address || !String(body.businessName || "").trim())) {
        return sendJson(res, 400, { error: "Sellers must provide email, shop address, and business name." });
      }
      const regPhoneKey = normalizePhoneKey(phone);
      const conflict = db.prepare("SELECT id, phone, email FROM users").all().find(u =>
        String(u.phone || "").trim() === phone ||
        (regPhoneKey && normalizePhoneKey(u.phone) === regPhoneKey) ||
        (email && String(u.email || "").trim().toLowerCase() === email)
      );
      if (conflict) {
        return sendJson(res, 409, { error: "An account already uses that email or mobile number." });
      }

      const now = new Date().toISOString();
      const userId = createId("u");
      let businessId = "";

      if (role === "seller") {
        businessId = createId("b");
        const bizName = String(body.businessName).trim();
        const bizCategory = String(body.businessCategory || "Grocery").trim();
        db.prepare(`
          INSERT INTO businesses (
            id, user_id, name, category, owner, seller_photo, image, gallery_json, description,
            phone, whatsapp, email, village, mandal, district, address, maps_url,
            opening_time, closing_time, experience, services_json, rating, approved, sample,
            supports_home_delivery, supports_self_pickup, delivery_charge, free_delivery, free_delivery_above, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 5, 0, 0, 1, 1, 25, 0, 0, ?)
        `).run(
          businessId, userId, bizName, bizCategory, name, profilePhoto || "assets/farming.jpg",
          "assets/farming.jpg", JSON.stringify(["assets/farming.jpg"]),
          "Seller registration submitted for review. Business details can be updated from the seller dashboard.",
          phone, phone, email, village, "", district, address, "", "", "", "", "[]", now
        );
      }

      const vehicleType = role === "delivery_partner" ? String(body.vehicleType || "Bike").trim() : "";
      const vehicleNumber = role === "delivery_partner" ? String(body.vehicleNumber || "").trim() : "";
      const serviceArea = role === "delivery_partner" ? String(body.serviceArea || village).trim() : "";

      db.prepare(`
        INSERT INTO users (
          id, name, phone, email, password_hash, role, village, district, address,
          profile_photo, business_id, vehicle_type, vehicle_number, service_area,
          is_available, active, partner_approved, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 1, ?)
      `).run(
        userId, name, phone, email, hashPassword(password), role, village, district, address,
        profilePhoto, businessId, vehicleType, vehicleNumber, serviceArea, now
      );

      if (role === "seller" || role === "delivery_partner") {
        notifyAdmins({
          title: role === "seller" ? "New Seller Registered" : "New Delivery Partner Registered",
          titleTe: role === "seller" ? "కొత్త విక్రేత నమోదు" : "కొత్త డెలివరీ పార్ట్నర్ నమోదు",
          message: `${name} (${village}) registered as ${role.replace("_", " ")}.`,
          messageTe: `${name} (${village}) నమోదు చేసుకున్నారు.`,
          type: "account"
        });
      }

      const token = createSessionForUser(userId);
      const user = serializeUser(db.prepare("SELECT * FROM users WHERE id = ?").get(userId));
      broadcastEvent({ type: "accounts_updated", broadcastAll: true });
      return sendJson(res, 201, { token, user });
    }

    if (pathname === "/api/auth/login" && method === "POST") {
      const body = await readJsonBody(req);
      let identity = String(body.identity || "").trim().toLowerCase();
      const password = String(body.password || "");
      const role = String(body.role || "").trim();
      if (!identity) {
        return sendJson(res, 400, { error: "Please enter your username, email, or mobile number." });
      }
      if (!password) {
        return sendJson(res, 400, { error: "Please enter your password." });
      }
      const findMatches = findUsersByIdentity(db, identity, role);

      if (!findMatches.length && role) {
        const otherRoleRow = findUsersByIdentity(db, identity, "")[0];
        if (otherRoleRow) {
          const roleNames = { customer: "Buyer / Customer", seller: "Seller", delivery_partner: "Delivery Partner", admin: "Admin" };
          const label = roleNames[otherRoleRow.role] || otherRoleRow.role;
          return sendJson(res, 403, { error: `This account is registered as ${label}. Please use ${label} Login.` });
        }
        return sendJson(res, 401, { error: "No account found with that username, email, or mobile number." });
      }
      if (!findMatches.length) {
        return sendJson(res, 401, { error: "No account found with that username, email, or mobile number." });
      }

      const userRow = findMatches.find(r => verifyPassword(password, r.password_hash)) || findMatches[0];
      if (!verifyPassword(password, userRow.password_hash)) {
        return sendJson(res, 401, { error: "Incorrect password. Please check your password and try again." });
      }
      if (userRow.active === 0) {
        return sendJson(res, 403, { error: "This account is suspended. Contact the marketplace admin." });
      }
      const token = createSessionForUser(userRow.id);
      return sendJson(res, 200, { token, user: serializeUser(userRow) });
    }

    if (pathname === "/api/auth/demo" && method === "POST") {
      const body = await readJsonBody(req);
      const roleKey = String(body.role || "");
      const demoIdMap = {
        admin: "demo-admin",
        seller: "demo-seller",
        customer: "demo-customer",
        delivery_partner: "demo-partner"
      };
      const demoId = demoIdMap[roleKey];
      if (!demoId) return sendJson(res, 400, { error: "Invalid demo role." });
      const userRow = db.prepare("SELECT * FROM users WHERE id = ? AND active = 1").get(demoId);
      if (!userRow) return sendJson(res, 404, { error: "Demo account unavailable." });
      const token = createSessionForUser(userRow.id);
      return sendJson(res, 200, { token, user: serializeUser(userRow) });
    }

    if (pathname === "/api/auth/demo-reset" && method === "POST") {
      if (!auth || !auth.user.isDemo) {
        return sendJson(res, 403, { error: "Demo session required to reset demo data." });
      }
      const demoOrderIds = db.prepare("SELECT id FROM orders WHERE is_demo = 1").all().map(r => r.id);
      for (const oid of demoOrderIds) {
        db.prepare("DELETE FROM delivery_requests WHERE order_id = ?").run(oid);
        db.prepare("DELETE FROM delivery_assignments WHERE order_id = ?").run(oid);
        db.prepare("DELETE FROM order_items WHERE order_id = ?").run(oid);
        db.prepare("DELETE FROM cod_payments WHERE order_id = ?").run(oid);
        db.prepare("DELETE FROM order_messages WHERE order_id = ?").run(oid);
      }
      db.prepare("DELETE FROM orders WHERE is_demo = 1").run();
      db.prepare("DELETE FROM cart_items WHERE user_id = 'demo-customer'").run();
      db.prepare("UPDATE products SET stock_qty = 25, availability = 1 WHERE id = 'p-demo-seller'").run();
      db.prepare("DELETE FROM notifications WHERE user_id IN ('demo-admin', 'demo-seller', 'demo-customer', 'demo-partner', 'demo-partner-2')").run();
      seedSampleOrders(db);
      backfillCodAndItemRecords(db);
      broadcastEvent({ type: "orders_updated", broadcastAll: true });
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === "/api/auth/logout" && method === "POST") {
      if (auth) db.prepare("DELETE FROM sessions WHERE token = ?").run(auth.token);
      return sendJson(res, 200, { ok: true });
    }

    if ((pathname === "/api/auth/reset-password" || pathname === "/api/auth/reset-demo") && method === "POST") {
      const body = await readJsonBody(req);
      const identity = String(body.identity || "").trim().toLowerCase();
      const role = String(body.role || "customer");
      const password = String(body.password || "");
      const otpId = String(body.otpId || "").trim();
      const code = String(body.code || "").trim();

      if (role === "admin") return sendJson(res, 403, { error: "Admin password cannot be reset from this form." });
      if (password.length < 8) return sendJson(res, 400, { error: "Password must be at least 8 characters." });
      const userRow = findUsersByIdentity(db, identity, role)[0];
      if (!userRow) return sendJson(res, 404, { error: `No ${role.replace("_", " ")} account found with those details.` });

      if (pathname === "/api/auth/reset-password") {
        const otpRow = otpId
          ? db.prepare("SELECT * FROM otp_codes WHERE id = ? AND phone = ? AND purpose = 'reset' AND used = 0").get(otpId, userRow.phone)
          : null;
        if (!otpRow || new Date(otpRow.expires_at).getTime() < Date.now()) {
          return sendJson(res, 400, { error: "Valid OTP verification is required to reset password." });
        }
        if (otpRow.verified !== 1) {
          if (!code || !verifyPassword(code, otpRow.code_hash)) {
            db.prepare("UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?").run(otpId);
            return sendJson(res, 400, { error: "Invalid OTP code." });
          }
        }
        db.prepare("UPDATE otp_codes SET verified = 1, used = 1 WHERE id = ?").run(otpId);
      }

      db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(password), userRow.id);
      db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userRow.id);
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === "/api/profile" && method === "PUT") {
      if (!auth) return sendJson(res, 401, { error: "Sign in required." });
      const body = await readJsonBody(req);
      const name = String(body.name || auth.user.name).trim();
      const phone = String(body.phone || auth.user.phone).trim();
      const email = String(body.email !== undefined ? body.email : auth.user.email).trim().toLowerCase();
      const village = String(body.village || auth.user.village).trim();
      const district = String(body.district || auth.user.district).trim();
      const address = String(body.address !== undefined ? body.address : auth.user.address).trim();
      const profilePhoto = body.profilePhoto !== undefined
        ? storeImageSafely(body.profilePhoto, uploadDir, auth.user.profilePhoto)
        : auth.user.profilePhoto;

      const conflict = db.prepare("SELECT id FROM users WHERE id != ? AND (phone = ? OR (? != '' AND LOWER(email) = ?))")
        .get(auth.user.id, phone, email, email);
      if (conflict) return sendJson(res, 409, { error: "Another account already uses that email or mobile number." });

      const vehicleType = auth.user.role === "delivery_partner"
        ? String(body.vehicleType !== undefined ? body.vehicleType : auth.user.vehicleType).trim()
        : auth.user.vehicleType;
      const vehicleNumber = auth.user.role === "delivery_partner"
        ? String(body.vehicleNumber !== undefined ? body.vehicleNumber : auth.user.vehicleNumber).trim()
        : auth.user.vehicleNumber;
      const serviceArea = auth.user.role === "delivery_partner"
        ? String(body.serviceArea !== undefined ? body.serviceArea : auth.user.serviceArea).trim()
        : auth.user.serviceArea;
      const isAvailable = auth.user.role === "delivery_partner" && body.isAvailable !== undefined
        ? (body.isAvailable ? 1 : 0)
        : (auth.user.isAvailable ? 1 : 0);

      db.prepare(`
        UPDATE users SET name = ?, phone = ?, email = ?, village = ?, district = ?, address = ?,
        profile_photo = ?, vehicle_type = ?, vehicle_number = ?, service_area = ?, is_available = ?
        WHERE id = ?
      `).run(name, phone, email, village, district, address, profilePhoto, vehicleType, vehicleNumber, serviceArea, isAvailable, auth.user.id);

      const updated = serializeUser(db.prepare("SELECT * FROM users WHERE id = ?").get(auth.user.id));
      broadcastEvent({ type: "accounts_updated", broadcastAll: true });
      return sendJson(res, 200, { user: updated });
    }

    if (pathname === "/api/delivery-partners" && method === "GET") {
      if (!auth || !["seller", "admin"].includes(auth.user.role)) {
        return sendJson(res, 403, { error: "Seller or admin account required." });
      }
      return sendJson(res, 200, { deliveryPartners: getAvailablePartnersList(auth.user.isDemo) });
    }

    // Businesses
    if (pathname === "/api/businesses" && method === "POST") {
      if (!auth || auth.user.role !== "seller") return sendJson(res, 403, { error: "Seller account required." });
      const existingBiz = db.prepare("SELECT id FROM businesses WHERE user_id = ?").get(auth.user.id);
      if (existingBiz) return sendJson(res, 409, { error: "You already have a business listing." });
      const body = await readJsonBody(req);
      const id = createId("b");
      const now = new Date().toISOString();
      const deliveryCharge = Math.max(0, Number(body.deliveryCharge ?? 25));
      const freeDelivery = body.freeDelivery ? 1 : 0;
      const freeDeliveryAbove = Math.max(0, Number(body.freeDeliveryAbove ?? 0));
      const supportsHomeDelivery = body.supportsHomeDelivery !== false ? 1 : 0;
      const supportsSelfPickup = body.supportsSelfPickup !== false ? 1 : 0;
      const fallbackImage = "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=75";
      const image = storeImageSafely(body.image, uploadDir, fallbackImage);
      const sellerPhoto = storeImageSafely(body.sellerPhoto, uploadDir, auth.user.profilePhoto || fallbackImage);
      const gallery = Array.isArray(body.gallery)
        ? body.gallery.map(item => storeImageSafely(item, uploadDir, "")).filter(Boolean)
        : [];
      const services = Array.isArray(body.services) ? body.services : [];

      db.prepare(`
        INSERT INTO businesses (
          id, user_id, name, category, owner, seller_photo, image, gallery_json, description,
          phone, whatsapp, email, village, mandal, district, address, maps_url,
          opening_time, closing_time, experience, services_json, rating, approved, sample,
          supports_home_delivery, supports_self_pickup, delivery_charge, free_delivery, free_delivery_above, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 5, 0, 0, ?, ?, ?, ?, ?, ?)
      `).run(
        id, auth.user.id, String(body.name || "").trim(), String(body.category || "Grocery"),
        String(body.owner || auth.user.name).trim(), sellerPhoto, image, JSON.stringify(gallery),
        String(body.description || "").trim(), String(body.phone || auth.user.phone).trim(),
        String(body.whatsapp || body.phone || auth.user.phone).trim(), String(body.email || "").trim(),
        String(body.village || auth.user.village).trim(), String(body.mandal || "").trim(),
        String(body.district || auth.user.district).trim(), String(body.address || "").trim(),
        String(body.mapsUrl || "").trim(), String(body.openingTime || ""), String(body.closingTime || ""),
        String(body.experience || ""), JSON.stringify(services),
        supportsHomeDelivery, supportsSelfPickup, deliveryCharge, freeDelivery, freeDeliveryAbove, now
      );
      db.prepare("UPDATE users SET business_id = ? WHERE id = ?").run(id, auth.user.id);
      const business = serializeBusiness(db.prepare("SELECT * FROM businesses WHERE id = ?").get(id));
      broadcastEvent({ type: "catalog_updated", broadcastAll: true });
      return sendJson(res, 201, { business });
    }

    const bizMatch = pathname.match(/^\/api\/businesses\/([^/]+)$/);
    if (bizMatch && method === "PUT") {
      if (!auth || auth.user.role !== "seller") return sendJson(res, 403, { error: "Seller account required." });
      const bizId = decodeURIComponent(bizMatch[1]);
      const existing = db.prepare("SELECT * FROM businesses WHERE id = ?").get(bizId);
      if (!existing || existing.user_id !== auth.user.id) {
        return sendJson(res, 403, { error: "You can only update your own business listing." });
      }
      const body = await readJsonBody(req);
      const sellerPhoto = body.sellerPhoto ? storeImageSafely(body.sellerPhoto, uploadDir, existing.seller_photo) : existing.seller_photo;
      const image = body.image ? storeImageSafely(body.image, uploadDir, existing.image) : existing.image;
      const gallery = Array.isArray(body.gallery)
        ? body.gallery.map(item => storeImageSafely(item, uploadDir, "")).filter(Boolean)
        : safeJsonParse(existing.gallery_json, []);

      db.prepare(`
        UPDATE businesses SET
          name = ?, category = ?, owner = ?, seller_photo = ?, image = ?, gallery_json = ?,
          description = ?, phone = ?, whatsapp = ?, email = ?, village = ?, mandal = ?,
          district = ?, address = ?, maps_url = ?, opening_time = ?, closing_time = ?,
          experience = ?, services_json = ?
        WHERE id = ?
      `).run(
        String(body.name || existing.name).trim(),
        String(body.category || existing.category),
        String(body.owner || existing.owner).trim(),
        sellerPhoto, image, JSON.stringify(gallery),
        String(body.description ?? existing.description).trim(),
        String(body.phone || existing.phone).trim(),
        String(body.whatsapp ?? existing.whatsapp).trim(),
        String(body.email ?? existing.email).trim(),
        String(body.village || existing.village).trim(),
        String(body.mandal ?? existing.mandal).trim(),
        String(body.district || existing.district).trim(),
        String(body.address || existing.address).trim(),
        String(body.mapsUrl ?? existing.maps_url).trim(),
        String(body.openingTime ?? existing.opening_time),
        String(body.closingTime ?? existing.closing_time),
        String(body.experience ?? existing.experience),
        JSON.stringify(Array.isArray(body.services) ? body.services : safeJsonParse(existing.services_json, [])),
        bizId
      );
      const business = serializeBusiness(db.prepare("SELECT * FROM businesses WHERE id = ?").get(bizId));
      broadcastEvent({ type: "catalog_updated", broadcastAll: true });
      return sendJson(res, 200, { business });
    }

    const bizDeliveryMatch = pathname.match(/^\/api\/businesses\/([^/]+)\/delivery-settings$/);
    if (bizDeliveryMatch && method === "PATCH") {
      if (!auth || !["seller", "admin"].includes(auth.user.role)) {
        return sendJson(res, 403, { error: "Only sellers or admins can update delivery settings." });
      }
      const bizId = decodeURIComponent(bizDeliveryMatch[1]);
      const existing = db.prepare("SELECT * FROM businesses WHERE id = ?").get(bizId);
      if (!existing) return sendJson(res, 404, { error: "Business not found." });
      if (auth.user.role === "seller" && existing.user_id !== auth.user.id && existing.id !== auth.user.businessId) {
        return sendJson(res, 403, { error: "You can only update your own business delivery settings." });
      }
      const body = await readJsonBody(req);
      const supportsHomeDelivery = body.supportsHomeDelivery !== undefined ? (body.supportsHomeDelivery ? 1 : 0) : existing.supports_home_delivery;
      const supportsSelfPickup = body.supportsSelfPickup !== undefined ? (body.supportsSelfPickup ? 1 : 0) : existing.supports_self_pickup;
      if (!supportsHomeDelivery && !supportsSelfPickup) {
        return sendJson(res, 400, { error: "Enable at least one delivery option." });
      }
      const freeDelivery = body.freeDelivery !== undefined ? (body.freeDelivery ? 1 : 0) : existing.free_delivery;
      const deliveryCharge = freeDelivery === 1 ? 0 : Math.max(0, Number(body.deliveryCharge ?? existing.delivery_charge));
      const freeDeliveryAbove = Math.max(0, Number(body.freeDeliveryAbove ?? existing.free_delivery_above));

      db.prepare(`
        UPDATE businesses
        SET supports_home_delivery = ?, supports_self_pickup = ?, delivery_charge = ?, free_delivery = ?, free_delivery_above = ?
        WHERE id = ?
      `).run(supportsHomeDelivery, supportsSelfPickup, deliveryCharge, freeDelivery, freeDeliveryAbove, bizId);

      const business = serializeBusiness(db.prepare("SELECT * FROM businesses WHERE id = ?").get(bizId));
      broadcastEvent({ type: "catalog_updated", broadcastAll: true });
      return sendJson(res, 200, { business });
    }

    // Categories & Products Query APIs
    if (pathname === "/api/categories" && method === "GET") {
      const catCounts = db.prepare(`
        SELECT p.category AS category, COUNT(*) AS productCount
        FROM products p
        LEFT JOIN businesses b ON b.id = p.business_id
        WHERE p.availability = 1 AND p.stock_qty > 0 AND (b.approved IS NULL OR b.approved = 1)
        GROUP BY p.category
      `).all();
      const bizCounts = db.prepare(`
        SELECT category, COUNT(*) AS businessCount
        FROM businesses
        WHERE approved = 1
        GROUP BY category
      `).all();
      const bizMap = new Map(bizCounts.map(r => [r.category, Number(r.businessCount)]));
      return sendJson(res, 200, {
        categories: catCounts.map(r => ({
          category: r.category,
          productCount: Number(r.productCount),
          businessCount: bizMap.get(r.category) || 0
        }))
      });
    }

    if (pathname === "/api/products" && method === "GET") {
      const cat = String(urlObj.searchParams.get("category") || "all").trim();
      const village = String(urlObj.searchParams.get("village") || "all").trim();
      const search = String(urlObj.searchParams.get("search") || "").trim().toLowerCase();
      const priceRange = String(urlObj.searchParams.get("priceRange") || "all").trim();
      const sort = String(urlObj.searchParams.get("sort") || "featured").trim();
      const offset = Math.max(0, Math.floor(Number(urlObj.searchParams.get("offset") || 0)));
      const limit = Math.max(1, Math.min(200, Math.floor(Number(urlObj.searchParams.get("limit") || 24))));

      const allRows = db.prepare(`
        SELECT p.*, b.name AS biz_name, b.approved AS biz_approved
        FROM products p
        LEFT JOIN businesses b ON b.id = p.business_id
        WHERE p.availability = 1 AND p.stock_qty > 0 AND (b.approved IS NULL OR b.approved = 1)
      `).all();

      let filtered = allRows.filter(r => {
        if (cat !== "all" && r.category !== cat) return false;
        if (village !== "all" && String(r.village || "").trim().toLowerCase() !== village.toLowerCase()) return false;
        if (search) {
          const hay = `${r.name} ${r.category} ${r.village} ${r.description || ""} ${r.biz_name || ""}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        const price = Number(r.price);
        if (priceRange === "under100" && price >= 100) return false;
        if (priceRange === "100to500" && (price < 100 || price > 500)) return false;
        if (priceRange === "500to1500" && (price <= 500 || price > 1500)) return false;
        if (priceRange === "above1500" && price <= 1500) return false;
        return true;
      });

      if (sort === "price-low") filtered.sort((a, b) => Number(a.price) - Number(b.price));
      else if (sort === "price-high") filtered.sort((a, b) => Number(b.price) - Number(a.price));
      else if (sort === "deals") filtered.sort((a, b) => Number(b.discount_percent || 0) - Number(a.discount_percent || 0));
      else if (sort === "recent") filtered.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      else filtered.sort((a, b) => Number(b.is_featured || 0) - Number(a.is_featured || 0) || Number(b.discount_percent || 0) - Number(a.discount_percent || 0));

      const slice = filtered.slice(offset, offset + limit).map(serializeProduct);
      return sendJson(res, 200, {
        products: slice,
        total: filtered.length,
        offset,
        limit,
        hasMore: offset + slice.length < filtered.length
      });
    }

    // Products
    if (pathname === "/api/products" && method === "POST") {
      if (!auth || auth.user.role !== "seller") return sendJson(res, 403, { error: "Seller account required." });
      const biz = db.prepare("SELECT * FROM businesses WHERE user_id = ? OR id = ?").get(auth.user.id, auth.user.businessId || "");
      if (!biz) return sendJson(res, 400, { error: "Set up your business before adding products." });
      const body = await readJsonBody(req);
      const id = createId("p");
      const now = new Date().toISOString();
      const image = storeImageSafely(body.image, uploadDir, biz.image);
      const prodPrice = Math.max(0.01, Number(body.price || 1));
      const rawOrig = Number(body.originalPrice || 0);
      const rawDisc = Math.max(0, Math.min(90, Math.floor(Number(body.discountPercent || 0))));
      const originalPrice = rawOrig > prodPrice ? rawOrig : (rawDisc > 0 ? Math.round((prodPrice / (1 - rawDisc / 100)) * 100) / 100 : 0);
      const discountPercent = originalPrice > prodPrice ? Math.round(((originalPrice - prodPrice) / originalPrice) * 100) : rawDisc;
      const stockQty = body.stockQty === undefined || body.stockQty === "" ? 25 : Math.max(0, Math.floor(Number(body.stockQty)));
      const offerLabel = String(body.offerLabel || "").trim().slice(0, 60);
      const isFeatured = body.isFeatured ? 1 : 0;
      const availability = stockQty > 0 && body.availability !== false ? 1 : 0;
      db.prepare(`
        INSERT INTO products (id, business_id, name, category, price, original_price, discount_percent, offer_label, is_featured, stock_qty, unit, village, description, image, availability, sample, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
      `).run(
        id, biz.id, String(body.name || "").trim(), String(body.category || biz.category),
        prodPrice, originalPrice, discountPercent, offerLabel, isFeatured, stockQty,
        String(body.unit || "each").trim(),
        String(body.village || biz.village).trim(), String(body.description || "").trim(),
        image, availability, now
      );
      const product = serializeProduct(db.prepare("SELECT * FROM products WHERE id = ?").get(id));
      broadcastEvent({ type: "catalog_updated", broadcastAll: true });
      return sendJson(res, 201, { product });
    }

    const prodMatch = pathname.match(/^\/api\/products\/([^/]+)$/);
    if (prodMatch && method === "PUT") {
      if (!auth || auth.user.role !== "seller") return sendJson(res, 403, { error: "Seller account required." });
      const prodId = decodeURIComponent(prodMatch[1]);
      const existing = db.prepare("SELECT * FROM products WHERE id = ?").get(prodId);
      const biz = db.prepare("SELECT * FROM businesses WHERE user_id = ? OR id = ?").get(auth.user.id, auth.user.businessId || "");
      if (!existing || !biz || existing.business_id !== biz.id) {
        return sendJson(res, 403, { error: "You can only edit products from your own business." });
      }
      const body = await readJsonBody(req);
      const image = body.image ? storeImageSafely(body.image, uploadDir, existing.image) : existing.image;
      const nextPrice = Math.max(0.01, Number(body.price ?? existing.price));
      const rawOrig = body.originalPrice !== undefined ? Number(body.originalPrice || 0) : Number(existing.original_price || 0);
      const rawDisc = body.discountPercent !== undefined ? Math.max(0, Math.min(90, Math.floor(Number(body.discountPercent || 0)))) : Number(existing.discount_percent || 0);
      const originalPrice = rawOrig > nextPrice ? rawOrig : (rawDisc > 0 ? Math.round((nextPrice / (1 - rawDisc / 100)) * 100) / 100 : 0);
      const discountPercent = originalPrice > nextPrice ? Math.round(((originalPrice - nextPrice) / originalPrice) * 100) : rawDisc;
      const stockQty = body.stockQty !== undefined && body.stockQty !== "" ? Math.max(0, Math.floor(Number(body.stockQty))) : Number(existing.stock_qty ?? 25);
      const offerLabel = body.offerLabel !== undefined ? String(body.offerLabel || "").trim().slice(0, 60) : String(existing.offer_label || "");
      const isFeatured = body.isFeatured !== undefined ? (body.isFeatured ? 1 : 0) : Number(existing.is_featured || 0);
      const nextAvailability = stockQty === 0 ? 0 : (body.availability !== undefined ? (body.availability ? 1 : 0) : (existing.stock_qty === 0 && stockQty > 0 ? 1 : existing.availability));
      db.prepare(`
        UPDATE products SET name = ?, category = ?, price = ?, original_price = ?, discount_percent = ?, offer_label = ?, is_featured = ?, stock_qty = ?, availability = ?, unit = ?, village = ?, description = ?, image = ?
        WHERE id = ?
      `).run(
        String(body.name || existing.name).trim(),
        String(body.category || existing.category),
        nextPrice, originalPrice, discountPercent, offerLabel, isFeatured, stockQty, nextAvailability,
        String(body.unit || existing.unit).trim(),
        String(body.village || existing.village).trim(),
        String(body.description ?? existing.description).trim(),
        image, prodId
      );
      const product = serializeProduct(db.prepare("SELECT * FROM products WHERE id = ?").get(prodId));
      broadcastEvent({ type: "catalog_updated", broadcastAll: true });
      return sendJson(res, 200, { product });
    }

    if (prodMatch && method === "DELETE") {
      if (!auth || !["seller", "admin"].includes(auth.user.role)) return sendJson(res, 403, { error: "Permission denied." });
      const prodId = decodeURIComponent(prodMatch[1]);
      const existing = db.prepare("SELECT * FROM products WHERE id = ?").get(prodId);
      if (!existing) return sendJson(res, 404, { error: "Product not found." });
      if (auth.user.role === "seller") {
        const biz = db.prepare("SELECT * FROM businesses WHERE user_id = ? OR id = ?").get(auth.user.id, auth.user.businessId || "");
        if (!biz || existing.business_id !== biz.id) return sendJson(res, 403, { error: "You can only delete your own products." });
      }
      db.prepare("DELETE FROM products WHERE id = ?").run(prodId);
      db.prepare("DELETE FROM saved_products WHERE product_id = ?").run(prodId);
      broadcastEvent({ type: "catalog_updated", broadcastAll: true });
      return sendJson(res, 200, { ok: true });
    }

    const prodAvailMatch = pathname.match(/^\/api\/products\/([^/]+)\/availability$/);
    if (prodAvailMatch && method === "PATCH") {
      if (!auth || auth.user.role !== "seller") return sendJson(res, 403, { error: "Seller account required." });
      const prodId = decodeURIComponent(prodAvailMatch[1]);
      const existing = db.prepare("SELECT * FROM products WHERE id = ?").get(prodId);
      const biz = db.prepare("SELECT * FROM businesses WHERE user_id = ? OR id = ?").get(auth.user.id, auth.user.businessId || "");
      if (!existing || !biz || existing.business_id !== biz.id) {
        return sendJson(res, 403, { error: "You can only update your own products." });
      }
      const next = existing.availability === 0 ? 1 : 0;
      db.prepare("UPDATE products SET availability = ? WHERE id = ?").run(next, prodId);
      broadcastEvent({ type: "catalog_updated", broadcastAll: true });
      return sendJson(res, 200, { availability: next === 1 });
    }

    // Favorites, Saved Products, Reviews, Reports
    const favMatch = pathname.match(/^\/api\/favorites\/([^/]+)$/);
    if (favMatch && method === "POST") {
      if (!auth || auth.user.role !== "customer") return sendJson(res, 403, { error: "Customer account required." });
      const businessId = decodeURIComponent(favMatch[1]);
      const exists = db.prepare("SELECT 1 FROM favorites WHERE user_id = ? AND business_id = ?").get(auth.user.id, businessId);
      if (exists) db.prepare("DELETE FROM favorites WHERE user_id = ? AND business_id = ?").run(auth.user.id, businessId);
      else db.prepare("INSERT INTO favorites (user_id, business_id) VALUES (?, ?)").run(auth.user.id, businessId);
      const list = db.prepare("SELECT business_id FROM favorites WHERE user_id = ?").all(auth.user.id).map(r => r.business_id);
      return sendJson(res, 200, { favorites: list, added: !exists });
    }

    const savedProdMatch = pathname.match(/^\/api\/saved-products\/([^/]+)$/);
    if (savedProdMatch && method === "POST") {
      if (!auth || auth.user.role !== "customer") return sendJson(res, 403, { error: "Customer account required." });
      const productId = decodeURIComponent(savedProdMatch[1]);
      const exists = db.prepare("SELECT 1 FROM saved_products WHERE user_id = ? AND product_id = ?").get(auth.user.id, productId);
      if (exists) db.prepare("DELETE FROM saved_products WHERE user_id = ? AND product_id = ?").run(auth.user.id, productId);
      else db.prepare("INSERT INTO saved_products (user_id, product_id) VALUES (?, ?)").run(auth.user.id, productId);
      const list = db.prepare("SELECT product_id FROM saved_products WHERE user_id = ?").all(auth.user.id).map(r => r.product_id);
      return sendJson(res, 200, { savedProducts: list, added: !exists });
    }

    if (pathname === "/api/reviews" && method === "POST") {
      if (!auth || auth.user.role !== "customer") return sendJson(res, 403, { error: "Customer account required." });
      const body = await readJsonBody(req);
      const productId = String(body.productId || "").trim();
      let businessId = String(body.businessId || "").trim();
      if (productId) {
        const prod = db.prepare("SELECT * FROM products WHERE id = ?").get(productId);
        if (!prod) return sendJson(res, 404, { error: "Product not found." });
        if (!businessId) businessId = prod.business_id;
      }
      const biz = db.prepare("SELECT id FROM businesses WHERE id = ?").get(businessId);
      if (!biz) return sendJson(res, 404, { error: "Business not found." });
      const rating = Math.min(5, Math.max(1, Number(body.rating || 5)));
      const text = String(body.text || "").trim();
      if (!text) return sendJson(res, 400, { error: "Review text is required." });
      db.prepare("INSERT INTO reviews (id, business_id, product_id, user_id, name, rating, text, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .run(createId("rev"), businessId, productId, auth.user.id, auth.user.name, rating, text, new Date().toISOString());
      const avg = db.prepare("SELECT AVG(rating) AS avg FROM reviews WHERE business_id = ?").get(businessId).avg || 5;
      db.prepare("UPDATE businesses SET rating = ? WHERE id = ?").run(Math.round(avg * 10) / 10, businessId);
      broadcastEvent({ type: "catalog_updated", broadcastAll: true });
      return sendJson(res, 201, { ok: true });
    }

    // Request a Product endpoints
    if (pathname === "/api/product-requests" && method === "GET") {
      const rows = db.prepare("SELECT * FROM product_requests ORDER BY created_at DESC LIMIT 40").all();
      return sendJson(res, 200, {
        productRequests: rows.map(r => serializeProductRequest(r, auth ? auth.user.role : "", auth ? auth.user.id : ""))
      });
    }

    if (pathname === "/api/product-requests" && method === "POST") {
      const body = await readJsonBody(req);
      const productName = String(body.productName || "").trim();
      const category = String(body.category || "Other Local Businesses").trim();
      const village = String(body.village || (auth ? auth.user.village : "") || "").trim();
      const quantityNeeded = String(body.quantityNeeded || "").trim();
      const notes = String(body.notes || "").trim();
      const requesterName = String(body.requesterName || (auth ? auth.user.name : "") || "").trim();
      const requesterPhone = String(body.requesterPhone || (auth ? auth.user.phone : "") || "").trim();
      if (!productName || !village || !requesterName) {
        return sendJson(res, 400, { error: "Product name, village, and your name are required." });
      }
      const reqId = createId("preq");
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO product_requests (id, user_id, requester_name, requester_phone, product_name, category, village, quantity_needed, notes, status, fulfilled_by_business_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Open', '', ?, ?)
      `).run(reqId, auth ? auth.user.id : "", requesterName, requesterPhone, productName, category, village, quantityNeeded, notes, now, now);

      const notifyIds = notifyAdmins({
        title: `Product Request: ${productName}`,
        titleTe: `ఉత్పత్తి అభ్యర్థన: ${productName}`,
        message: `${requesterName} in ${village} requested "${productName}" (${quantityNeeded || "standard"}).`,
        messageTe: `${village} లోని ${requesterName} "${productName}" అభ్యర్థించారు.`
      });
      const sellersToNotify = db.prepare(`
        SELECT DISTINCT u.id FROM users u
        JOIN businesses b ON (b.user_id = u.id OR b.id = u.business_id)
        WHERE u.role = 'seller' AND (LOWER(b.category) = LOWER(?) OR LOWER(b.village) = LOWER(?))
      `).all(category, village);
      for (const s of sellersToNotify) {
        addNotification(s.id, {
          title: `Buyer Needs: ${productName}`,
          titleTe: `కొనుగోలుదారు అవసరం: ${productName}`,
          message: `A buyer in ${village} requested "${productName}" (${category}).`,
          messageTe: `${village} లోని కొనుగోలుదారు "${productName}" అడిగారు.`
        });
        notifyIds.push(s.id);
      }
      broadcastEvent({ type: "catalog_updated", broadcastAll: true });
      if (notifyIds.length) broadcastEvent({ type: "orders_updated", targetUserIds: [...new Set(notifyIds)] });
      const created = serializeProductRequest(db.prepare("SELECT * FROM product_requests WHERE id = ?").get(reqId), auth ? auth.user.role : "", auth ? auth.user.id : "");
      return sendJson(res, 201, { request: created });
    }

    const reqPatchMatch = pathname.match(/^\/api\/product-requests\/([^/]+)$/);
    if (reqPatchMatch && method === "PATCH") {
      if (!auth || !["seller", "admin"].includes(auth.user.role)) {
        return sendJson(res, 403, { error: "Seller or Admin account required." });
      }
      const reqId = decodeURIComponent(reqPatchMatch[1]);
      const existing = db.prepare("SELECT * FROM product_requests WHERE id = ?").get(reqId);
      if (!existing) return sendJson(res, 404, { error: "Product request not found." });
      const body = await readJsonBody(req);
      const nextStatus = ["Open", "In Progress", "Available Now", "Closed"].includes(body.status) ? body.status : "Available Now";
      const biz = auth.user.role === "seller"
        ? db.prepare("SELECT * FROM businesses WHERE user_id = ? OR id = ?").get(auth.user.id, auth.user.businessId || "")
        : null;
      const fulfilledBizId = biz ? biz.id : (existing.fulfilled_by_business_id || "");
      const now = new Date().toISOString();
      db.prepare("UPDATE product_requests SET status = ?, fulfilled_by_business_id = ?, updated_at = ? WHERE id = ?")
        .run(nextStatus, fulfilledBizId, now, reqId);
      if (existing.user_id) {
        addNotification(existing.user_id, {
          title: `Product Request Update: ${existing.product_name}`,
          titleTe: `అభ్యర్థన నవీకరణ: ${existing.product_name}`,
          message: `${biz ? biz.name : "Grama Market"} marked "${existing.product_name}" as ${nextStatus}.`,
          messageTe: `${biz ? biz.name : "Grama Market"} "${existing.product_name}" స్థితిని ${nextStatus} గా మార్చింది.`
        });
        broadcastEvent({ type: "orders_updated", targetUserIds: [existing.user_id] });
      }
      broadcastEvent({ type: "catalog_updated", broadcastAll: true });
      return sendJson(res, 200, { request: serializeProductRequest(db.prepare("SELECT * FROM product_requests WHERE id = ?").get(reqId), auth.user.role, auth.user.id) });
    }

    const reportMatch = pathname.match(/^\/api\/reports\/([^/]+)$/);
    if (reportMatch && method === "POST") {
      if (!auth || !["customer", "admin"].includes(auth.user.role)) return sendJson(res, 403, { error: "Permission denied." });
      const bizId = decodeURIComponent(reportMatch[1]);
      db.prepare("INSERT OR IGNORE INTO reports (business_id, reported_by, created_at) VALUES (?, ?, ?)")
        .run(bizId, auth.user.id, new Date().toISOString());
      broadcastEvent({ type: "admin_updated", broadcastAll: true });
      return sendJson(res, 200, { ok: true });
    }
    if (reportMatch && method === "DELETE") {
      if (!auth || auth.user.role !== "admin") return sendJson(res, 403, { error: "Admin permission required." });
      const bizId = decodeURIComponent(reportMatch[1]);
      db.prepare("DELETE FROM reports WHERE business_id = ?").run(bizId);
      broadcastEvent({ type: "admin_updated", broadcastAll: true });
      return sendJson(res, 200, { ok: true });
    }

    // Buyer Cart, Saved Addresses & Support Tickets
    if (pathname === "/api/cart" && method === "GET") {
      if (!auth || auth.user.role !== "customer") return sendJson(res, 403, { error: "Customer account required." });
      return sendJson(res, 200, { cartItems: getScopedCart(auth.user.id) });
    }

    if (pathname === "/api/cart" && method === "POST") {
      if (!auth || auth.user.role !== "customer") return sendJson(res, 403, { error: "Sign in as a Buyer / Customer to add items to your cart." });
      const body = await readJsonBody(req);
      const productId = String(body.productId || "").trim();
      const addQty = Math.max(1, Math.min(99, Math.floor(Number(body.quantity || 1))));
      const product = db.prepare("SELECT * FROM products WHERE id = ? AND availability = 1").get(productId);
      if (!product) return sendJson(res, 404, { error: "Product not found or unavailable." });
      const biz = db.prepare("SELECT id, approved FROM businesses WHERE id = ? AND approved = 1").get(product.business_id);
      if (!biz) return sendJson(res, 400, { error: "Seller listing is not active." });

      const now = new Date().toISOString();
      const existing = db.prepare("SELECT * FROM cart_items WHERE user_id = ? AND product_id = ?").get(auth.user.id, productId);
      if (existing) {
        const nextQty = Math.min(99, Number(existing.quantity) + addQty);
        db.prepare("UPDATE cart_items SET quantity = ?, updated_at = ? WHERE id = ?").run(nextQty, now, existing.id);
      } else {
        db.prepare(`
          INSERT INTO cart_items (id, user_id, product_id, business_id, quantity, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(createId("cart"), auth.user.id, productId, product.business_id, addQty, now, now);
      }
      return sendJson(res, 200, { cartItems: getScopedCart(auth.user.id) });
    }

    if (pathname === "/api/cart" && method === "DELETE") {
      if (!auth || auth.user.role !== "customer") return sendJson(res, 403, { error: "Customer account required." });
      db.prepare("DELETE FROM cart_items WHERE user_id = ?").run(auth.user.id);
      return sendJson(res, 200, { cartItems: [] });
    }

    const cartItemMatch = pathname.match(/^\/api\/cart\/([^/]+)$/);
    if (cartItemMatch && method === "PATCH") {
      if (!auth || auth.user.role !== "customer") return sendJson(res, 403, { error: "Customer account required." });
      const itemId = decodeURIComponent(cartItemMatch[1]);
      const existing = db.prepare("SELECT * FROM cart_items WHERE id = ? AND user_id = ?").get(itemId, auth.user.id);
      if (!existing) return sendJson(res, 404, { error: "Cart item not found." });
      const body = await readJsonBody(req);
      const qty = Math.floor(Number(body.quantity || 0));
      if (qty <= 0) {
        db.prepare("DELETE FROM cart_items WHERE id = ? AND user_id = ?").run(itemId, auth.user.id);
      } else {
        db.prepare("UPDATE cart_items SET quantity = ?, updated_at = ? WHERE id = ? AND user_id = ?")
          .run(Math.min(99, qty), new Date().toISOString(), itemId, auth.user.id);
      }
      return sendJson(res, 200, { cartItems: getScopedCart(auth.user.id) });
    }

    if (cartItemMatch && method === "DELETE") {
      if (!auth || auth.user.role !== "customer") return sendJson(res, 403, { error: "Customer account required." });
      const itemId = decodeURIComponent(cartItemMatch[1]);
      db.prepare("DELETE FROM cart_items WHERE id = ? AND user_id = ?").run(itemId, auth.user.id);
      return sendJson(res, 200, { cartItems: getScopedCart(auth.user.id) });
    }

    if (pathname === "/api/addresses" && method === "GET") {
      if (!auth || auth.user.role !== "customer") return sendJson(res, 403, { error: "Customer account required." });
      return sendJson(res, 200, { addresses: getScopedAddresses(auth.user.id) });
    }

    if (pathname === "/api/addresses" && method === "POST") {
      if (!auth || auth.user.role !== "customer") return sendJson(res, 403, { error: "Customer account required." });
      const body = await readJsonBody(req);
      const label = String(body.label || "Home").trim();
      const recipientName = String(body.recipientName || auth.user.name).trim();
      const phone = String(body.phone || auth.user.phone).trim();
      const village = String(body.village || "").trim();
      const address = String(body.address || "").trim();
      const landmark = String(body.landmark || "").trim();
      const instructions = String(body.instructions || "").trim();
      if (!recipientName || !phone || !village || !address) {
        return sendJson(res, 400, { error: "Recipient name, mobile, village, and address are required." });
      }
      const isDefault = body.isDefault ? 1 : 0;
      if (isDefault) {
        db.prepare("UPDATE customer_addresses SET is_default = 0 WHERE user_id = ?").run(auth.user.id);
      }
      db.prepare(`
        INSERT INTO customer_addresses (id, user_id, label, recipient_name, phone, village, address, landmark, instructions, is_default, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(createId("addr"), auth.user.id, label, recipientName, phone, village, address, landmark, instructions, isDefault, new Date().toISOString());
      return sendJson(res, 201, { addresses: getScopedAddresses(auth.user.id) });
    }

    const addrDefaultMatch = pathname.match(/^\/api\/addresses\/([^/]+)\/default$/);
    if (addrDefaultMatch && method === "PATCH") {
      if (!auth || auth.user.role !== "customer") return sendJson(res, 403, { error: "Customer account required." });
      const addrId = decodeURIComponent(addrDefaultMatch[1]);
      db.prepare("UPDATE customer_addresses SET is_default = 0 WHERE user_id = ?").run(auth.user.id);
      db.prepare("UPDATE customer_addresses SET is_default = 1 WHERE id = ? AND user_id = ?").run(addrId, auth.user.id);
      return sendJson(res, 200, { addresses: getScopedAddresses(auth.user.id) });
    }

    const addrDeleteMatch = pathname.match(/^\/api\/addresses\/([^/]+)$/);
    if (addrDeleteMatch && method === "DELETE") {
      if (!auth || auth.user.role !== "customer") return sendJson(res, 403, { error: "Customer account required." });
      const addrId = decodeURIComponent(addrDeleteMatch[1]);
      db.prepare("DELETE FROM customer_addresses WHERE id = ? AND user_id = ?").run(addrId, auth.user.id);
      return sendJson(res, 200, { addresses: getScopedAddresses(auth.user.id) });
    }

    if (pathname === "/api/support" && method === "POST") {
      if (!auth || auth.user.role !== "customer") return sendJson(res, 403, { error: "Customer account required." });
      const body = await readJsonBody(req);
      const subject = String(body.subject || "").trim();
      const message = String(body.message || "").trim();
      if (!subject || !message) return sendJson(res, 400, { error: "Subject and message are required." });
      db.prepare("INSERT INTO support_tickets (id, user_id, subject, message, status, created_at) VALUES (?, ?, ?, ?, 'Open', ?)")
        .run(createId("sup"), auth.user.id, subject, message, new Date().toISOString());
      notifyAdmins({
        title: `Buyer Support: ${subject}`,
        titleTe: `కొనుగోలుదారు సహాయం: ${subject}`,
        message: `${auth.user.name} (${auth.user.phone}): ${message}`,
        messageTe: `${auth.user.name} (${auth.user.phone}): ${message}`,
        type: "support"
      });
      return sendJson(res, 201, { supportTickets: getScopedSupportTickets(auth.user.id) });
    }

    // Orders & Real-Time Delivery Sync
    if (pathname === "/api/orders" && method === "GET") {
      if (!auth) return sendJson(res, 401, { error: "Sign in required." });
      return sendJson(res, 200, { orders: getScopedOrders(auth.user) });
    }

    if (pathname === "/api/orders" && method === "POST") {
      if (!auth || auth.user.role !== "customer") {
        return sendJson(res, 403, { error: "Only signed-in customers can place orders." });
      }
      const body = await readJsonBody(req);
      const orderType = body.orderType === "inquiry" ? "inquiry" : "product_order";
      const businessId = String(body.businessId || "");
      const business = db.prepare("SELECT * FROM businesses WHERE id = ? AND approved = 1").get(businessId);
      if (!business) return sendJson(res, 404, { error: "This business is not currently available." });

      const now = new Date().toISOString();
      const orderId = createId("ord");
      const orderNumber = nextOrderNumber();
      const sellerName = business.owner || business.name;
      const sellerPhone = business.phone || "";
      const sellerVillage = business.village || "";
      const sellerAddress = [business.address, business.village, business.district].filter(Boolean).join(", ");
      const sellerMapsUrl = business.maps_url || "";

      if (orderType === "inquiry") {
        const message = String(body.message || "").trim();
        if (!message) return sendJson(res, 400, { error: "Message is required." });
        const history = [{ status: "Order Placed", note: "Customer inquiry sent.", actorRole: "customer", actorName: auth.user.name, timestamp: now }];
        db.prepare(`
          INSERT INTO orders (
            id, order_number, order_type, customer_id, business_id, product_id, product_name,
            product_image, seller_name, seller_phone, seller_village, seller_address, seller_maps_url,
            unit_price, quantity, quantity_label, product_total, delivery_charge, total_price,
            delivery_option, estimated_distance, customer_name, customer_phone, village_name, delivery_address,
            landmark, delivery_instructions, message, status, seller_decision, status_history_json,
            is_demo, created_at, updated_at
          ) VALUES (?, ?, 'inquiry', ?, ?, '', 'Message to seller', '', ?, ?, ?, ?, ?, 0, 1, '1', 0, 0, 0, 'self_pickup', '0 km', ?, ?, ?, '', '', '', ?, 'Order Placed', 'pending', ?, ?, ?, ?)
        `).run(
          orderId, orderNumber, auth.user.id, businessId,
          sellerName, sellerPhone, sellerVillage, sellerAddress, sellerMapsUrl,
          auth.user.name, auth.user.phone, auth.user.village, message, JSON.stringify(history), auth.user.isDemo ? 1 : 0, now, now
        );

        const sellerUserId = getSellerUserId(businessId);
        const targets = [];
        if (sellerUserId) {
          addNotification(sellerUserId, {
            orderId, title: `New Message (${orderNumber})`, titleTe: `కొత్త సందేశం (${orderNumber})`,
            message: `${auth.user.name} sent a message to ${business.name}.`,
            messageTe: `${auth.user.name} ${business.name} కు సందేశం పంపారు.`
          });
          targets.push(sellerUserId);
        }
        broadcastEvent({ type: "orders_updated", orderId, targetUserIds: targets });
        return sendJson(res, 201, { order: serializeOrder(db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId), db) });
      }

      const productId = String(body.productId || "");
      const product = db.prepare("SELECT * FROM products WHERE id = ? AND business_id = ? AND availability = 1").get(productId, businessId);
      if (!product) return sendJson(res, 404, { error: "This product is not currently available." });

      const deliveryOption = body.deliveryOption === "self_pickup" ? "self_pickup" : "home_delivery";
      if (deliveryOption === "home_delivery" && business.supports_home_delivery === 0) {
        return sendJson(res, 400, { error: "This seller only offers Self Pickup." });
      }
      if (deliveryOption === "self_pickup" && business.supports_self_pickup === 0) {
        return sendJson(res, 400, { error: "This seller only offers Home Delivery." });
      }

      const quantity = Math.max(1, Math.min(999, Math.floor(Number(body.quantity || 1))));
      const customerName = String(body.customerName || auth.user.name).trim();
      const customerPhone = String(body.customerPhone || auth.user.phone).trim();
      const villageName = String(body.villageName || "").trim();
      const deliveryAddress = String(body.deliveryAddress || "").trim();
      const landmark = String(body.landmark || "").trim();
      const deliveryInstructions = String(body.deliveryInstructions || "").trim();
      const message = String(body.message || "").trim();

      if (!customerName || !customerPhone) {
        return sendJson(res, 400, { error: "Customer name and mobile number are required." });
      }
      if (deliveryOption === "home_delivery" && (!villageName || !deliveryAddress || !landmark)) {
        return sendJson(res, 400, { error: "Village name, full delivery address, and landmark are required for Home Delivery." });
      }

      const unitPrice = Number(product.price);
      const productTotal = Math.round(unitPrice * quantity * 100) / 100;
      const config = getDeliveryConfig(db);
      const deliveryCharge = computeOrderDeliveryCharge(business, deliveryOption, productTotal, config);
      const totalPrice = Math.round((productTotal + deliveryCharge) * 100) / 100;
      const quantityLabel = `${quantity} ${product.unit || "each"}`;
      const estimatedDistance = estimateDeliveryDistance(sellerVillage, villageName, deliveryOption);
      const productImage = product.image || business.image || "assets/farming.jpg";

      const rawPay = String(body.paymentMethod || "cod").trim().toLowerCase();
      if (!["cod", "online"].includes(rawPay)) {
        return sendJson(res, 400, { error: "Choose either Cash on Delivery (COD) or Online Payment." });
      }
      const idempotencyKey = String(body.idempotencyKey || "").trim();
      if (idempotencyKey) {
        const existingDup = db.prepare("SELECT * FROM orders WHERE customer_id = ? AND idempotency_key = ?").get(auth.user.id, idempotencyKey);
        if (existingDup) {
          return sendJson(res, 200, { order: serializeOrder(existingDup, db, auth.user.role, auth.user.id), duplicatePrevented: true });
        }
      }

      const paymentMethod = rawPay;
      const paymentStatus = paymentMethod === "online" ? "paid" : "pending_cod";
      const paymentRef = paymentMethod === "online"
        ? (String(body.paymentRef || "").trim().slice(0, 120) || "UPI / Online Payment")
        : "";
      const deliveryOtp = String(crypto.randomInt(1000, 9999));
      let customerLat = Number.isFinite(Number(body.customerLat)) && body.customerLat !== null && body.customerLat !== "" ? Number(body.customerLat) : null;
      let customerLng = Number.isFinite(Number(body.customerLng)) && body.customerLng !== null && body.customerLng !== "" ? Number(body.customerLng) : null;
      if ((customerLat === null || customerLng === null) && deliveryOption === "home_delivery") {
        const geo = await geocodeAddress([deliveryAddress, landmark, villageName].filter(Boolean).join(", "));
        if (geo) { customerLat = geo.lat; customerLng = geo.lng; }
      }
      const sellerGeo = await geocodeAddress([business.address, business.village, business.district].filter(Boolean).join(", "));
      const sellerLat = sellerGeo ? sellerGeo.lat : null;
      const sellerLng = sellerGeo ? sellerGeo.lng : null;

      const itemsList = [{
        productId,
        productName: product.name,
        productImage,
        unitPrice,
        quantity,
        unit: product.unit || "each",
        lineTotal: productTotal
      }];

      const history = [{
        status: "Order Placed",
        note: `${deliveryOption === "home_delivery" ? `Home Delivery to ${villageName}` : "Self Pickup"} · ${paymentMethod === "online" ? `Online Paid (${paymentRef})` : `Cash on Delivery (₹${totalPrice})`}.`,
        actorRole: "customer",
        actorName: customerName,
        timestamp: now
      }];

      db.exec("BEGIN IMMEDIATE;");
      try {
        if (idempotencyKey) {
          const dupCheck = db.prepare("SELECT * FROM orders WHERE customer_id = ? AND idempotency_key = ?").get(auth.user.id, idempotencyKey);
          if (dupCheck) {
            db.exec("ROLLBACK;");
            return sendJson(res, 200, { order: serializeOrder(dupCheck, db, auth.user.role), duplicatePrevented: true });
          }
        }
        const liveProd = db.prepare("SELECT stock_qty, availability FROM products WHERE id = ?").get(productId);
        const availStock = liveProd && liveProd.stock_qty !== undefined && liveProd.stock_qty !== null ? Number(liveProd.stock_qty) : 25;
        if (!liveProd || liveProd.availability === 0 || availStock < quantity) {
          db.exec("ROLLBACK;");
          return sendJson(res, 400, { error: `Only ${Math.max(0, availStock)} ${product.unit || "units"} remaining in stock.` });
        }
        const nextStock = Math.max(0, availStock - quantity);
        db.prepare("UPDATE products SET stock_qty = ?, availability = CASE WHEN ? <= 0 THEN 0 ELSE availability END WHERE id = ?")
          .run(nextStock, nextStock, productId);
        db.prepare(`
          INSERT INTO orders (
            id, order_number, order_type, customer_id, business_id, product_id, product_name,
            product_image, seller_name, seller_phone, seller_village, seller_address, seller_maps_url,
            unit_price, quantity, quantity_label, product_total, delivery_charge, total_price,
            delivery_option, estimated_distance, customer_name, customer_phone, village_name, delivery_address,
            landmark, delivery_instructions, message, status, seller_decision,
            payment_method, payment_status, payment_ref, items_json,
            customer_lat, customer_lng, seller_lat, seller_lng, delivery_otp,
            status_history_json, is_demo, idempotency_key, created_at, updated_at
          ) VALUES (?, ?, 'product_order', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Order Placed', 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          orderId, orderNumber, auth.user.id, businessId, productId, product.name,
          productImage, sellerName, sellerPhone, sellerVillage, sellerAddress, sellerMapsUrl,
          unitPrice, quantity, quantityLabel, productTotal, deliveryCharge, totalPrice,
          deliveryOption, estimatedDistance, customerName, customerPhone, villageName, deliveryAddress,
          landmark, deliveryInstructions, message, paymentMethod, paymentStatus, paymentRef, JSON.stringify(itemsList),
          customerLat, customerLng, sellerLat, sellerLng, deliveryOtp,
          JSON.stringify(history), auth.user.isDemo ? 1 : 0, idempotencyKey, now, now
        );
        insertOrderChildRecords(orderId, auth.user.id, totalPrice, itemsList, now, paymentMethod, paymentRef);
        db.exec("COMMIT;");
      } catch (err) {
        try { db.exec("ROLLBACK;"); } catch {}
        throw err;
      }

      const targets = [auth.user.id];
      const sellerUserId = getSellerUserId(businessId);
      if (sellerUserId) {
        addNotification(sellerUserId, {
          orderId,
          title: `New Order ${orderNumber}`,
          titleTe: `కొత్త ఆర్డర్ ${orderNumber}`,
          message: `${customerName} ordered ${product.name} (${quantityLabel}) · ₹${totalPrice}.`,
          messageTe: `${customerName} ${product.name} ఆర్డర్ చేశారు · ₹${totalPrice}.`
        });
        targets.push(sellerUserId);
      }
      const adminIds = notifyAdmins({
        orderId,
        title: `New Order ${orderNumber}`,
        titleTe: `కొత్త ఆర్డర్ ${orderNumber}`,
        message: `${business.name}: ${product.name} · ₹${totalPrice}.`,
        messageTe: `${business.name}: ${product.name} · ₹${totalPrice}.`
      });
      targets.push(...adminIds);

      broadcastEvent({ type: "orders_updated", orderId, targetUserIds: [...new Set(targets)] });
      broadcastEvent({ type: "catalog_updated", broadcastAll: true });
      return sendJson(res, 201, { order: serializeOrder(db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId), db, auth.user.role) });
    }

    if (pathname === "/api/orders/from-cart" && method === "POST") {
      if (!auth || auth.user.role !== "customer") {
        return sendJson(res, 403, { error: "Only signed-in customers can place cart orders." });
      }
      const cartRows = getScopedCart(auth.user.id).filter(item => item.availability);
      if (!cartRows.length) {
        return sendJson(res, 400, { error: "Your cart is empty or items are unavailable." });
      }

      const body = await readJsonBody(req);
      const rawCartPay = String(body.paymentMethod || "cod").trim().toLowerCase();
      if (!["cod", "online"].includes(rawCartPay)) {
        return sendJson(res, 400, { error: "Choose either Cash on Delivery (COD) or Online Payment." });
      }
      const idempotencyKey = String(body.idempotencyKey || "").trim();
      if (idempotencyKey) {
        const existingDupOrders = db.prepare("SELECT * FROM orders WHERE customer_id = ? AND idempotency_key = ? ORDER BY created_at ASC").all(auth.user.id, idempotencyKey);
        if (existingDupOrders.length) {
          return sendJson(res, 200, {
            orders: existingDupOrders.map(row => serializeOrder(row, db, auth.user.role, auth.user.id)),
            cartItems: getScopedCart(auth.user.id),
            duplicatePrevented: true
          });
        }
      }
      const deliveryOption = body.deliveryOption === "self_pickup" ? "self_pickup" : "home_delivery";
      const paymentMethod = rawCartPay;
      const paymentStatus = paymentMethod === "online" ? "paid" : "pending_cod";
      const paymentRef = paymentMethod === "online"
        ? (String(body.paymentRef || "").trim().slice(0, 120) || "UPI / Online Payment")
        : "";
      const customerName = String(body.customerName || auth.user.name).trim();
      const customerPhone = String(body.customerPhone || auth.user.phone).trim();
      const villageName = String(body.villageName || "").trim();
      const deliveryAddress = String(body.deliveryAddress || "").trim();
      const landmark = String(body.landmark || "").trim();
      const deliveryInstructions = String(body.deliveryInstructions || "").trim();
      const message = String(body.message || "").trim();

      if (!customerName || !customerPhone) {
        return sendJson(res, 400, { error: "Customer name and mobile number are required." });
      }
      if (deliveryOption === "home_delivery" && (!villageName || !deliveryAddress || !landmark)) {
        return sendJson(res, 400, { error: "Village name, delivery address, and landmark are required for Home Delivery." });
      }

      const grouped = new Map();
      for (const item of cartRows) {
        if (!grouped.has(item.businessId)) grouped.set(item.businessId, []);
        grouped.get(item.businessId).push(item);
      }

      const config = getDeliveryConfig(db);
      const now = new Date().toISOString();
      const createdOrderIds = [];
      const notifyTargets = [auth.user.id];
      let cartCustLat = Number.isFinite(Number(body.customerLat)) && body.customerLat !== null && body.customerLat !== "" ? Number(body.customerLat) : null;
      let cartCustLng = Number.isFinite(Number(body.customerLng)) && body.customerLng !== null && body.customerLng !== "" ? Number(body.customerLng) : null;
      if ((cartCustLat === null || cartCustLng === null) && deliveryOption === "home_delivery") {
        const geo = await geocodeAddress([deliveryAddress, landmark, villageName].filter(Boolean).join(", "));
        if (geo) { cartCustLat = geo.lat; cartCustLng = geo.lng; }
      }

      db.exec("BEGIN IMMEDIATE;");
      try {
        for (const [businessId, items] of grouped.entries()) {
          const business = db.prepare("SELECT * FROM businesses WHERE id = ? AND approved = 1").get(businessId);
          if (!business) continue;

          const effectiveOption = (deliveryOption === "home_delivery" && business.supports_home_delivery === 0)
            ? "self_pickup"
            : (deliveryOption === "self_pickup" && business.supports_self_pickup === 0)
              ? "home_delivery"
              : deliveryOption;

          const orderId = createId("ord");
          const orderNumber = nextOrderNumber();
          const deliveryOtp = String(crypto.randomInt(1000, 9999));
          const totalQty = items.reduce((sum, i) => sum + i.quantity, 0);
          const productTotal = Math.round(items.reduce((sum, i) => sum + (i.unitPrice * i.quantity), 0) * 100) / 100;
          const deliveryCharge = computeOrderDeliveryCharge(business, effectiveOption, productTotal, config);
          const totalPrice = Math.round((productTotal + deliveryCharge) * 100) / 100;
          const first = items[0];
          const summaryName = items.length === 1
            ? first.productName
            : `${first.productName} (+${items.length - 1} more)`;
          const quantityLabel = items.length === 1 ? `${first.quantity} ${first.unit}` : `${totalQty} items`;
          const estimatedDistance = estimateDeliveryDistance(business.village, villageName, effectiveOption);
          const itemsPayload = items.map(i => ({
            productId: i.productId,
            productName: i.productName,
            productImage: i.productImage,
            unitPrice: i.unitPrice,
            quantity: i.quantity,
            unit: i.unit,
            lineTotal: Math.round(i.unitPrice * i.quantity * 100) / 100
          }));

          const history = [{
            status: "Order Placed",
            note: `Cart order (${items.length} item${items.length > 1 ? "s" : ""}) · ${effectiveOption === "home_delivery" ? "Home Delivery" : "Self Pickup"} · ${paymentMethod === "online" ? `Online Paid (${paymentRef}) (₹${totalPrice})` : `Cash on Delivery (₹${totalPrice})`}.`,
            actorRole: "customer",
            actorName: customerName,
            timestamp: now
          }];

          db.prepare(`
            INSERT INTO orders (
              id, order_number, order_type, customer_id, business_id, product_id, product_name,
              product_image, seller_name, seller_phone, seller_village, seller_address, seller_maps_url,
              unit_price, quantity, quantity_label, product_total, delivery_charge, total_price,
              delivery_option, estimated_distance, customer_name, customer_phone, village_name, delivery_address,
              landmark, delivery_instructions, message, status, seller_decision,
              payment_method, payment_status, payment_ref, items_json,
              customer_lat, customer_lng, delivery_otp, status_history_json,
              is_demo, idempotency_key, created_at, updated_at
            ) VALUES (?, ?, 'product_order', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Order Placed', 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            orderId, orderNumber, auth.user.id, businessId, first.productId, summaryName,
            first.productImage, business.owner || business.name, business.phone || "", business.village || "",
            [business.address, business.village, business.district].filter(Boolean).join(", "), business.maps_url || "",
            first.unitPrice, totalQty, quantityLabel, productTotal, deliveryCharge, totalPrice,
            effectiveOption, estimatedDistance, customerName, customerPhone, villageName, deliveryAddress,
            landmark, deliveryInstructions, message, paymentMethod, paymentStatus, paymentRef, JSON.stringify(itemsPayload),
            cartCustLat, cartCustLng, deliveryOtp, JSON.stringify(history), auth.user.isDemo ? 1 : 0, idempotencyKey, now, now
          );
          insertOrderChildRecords(orderId, auth.user.id, totalPrice, itemsPayload, now, paymentMethod, paymentRef);

          createdOrderIds.push(orderId);
          const sellerUserId = getSellerUserId(businessId);
          if (sellerUserId) {
            addNotification(sellerUserId, {
              orderId,
              title: `New Order ${orderNumber}`,
              titleTe: `కొత్త ఆర్డర్ ${orderNumber}`,
              message: `${customerName} ordered ${summaryName} · ₹${totalPrice}.`,
              messageTe: `${customerName} ${summaryName} ఆర్డర్ చేశారు · ₹${totalPrice}.`
            });
            notifyTargets.push(sellerUserId);
          }
          const adminIds = notifyAdmins({
            orderId,
            title: `New Order ${orderNumber}`,
            titleTe: `కొత్త ఆర్డర్ ${orderNumber}`,
            message: `${business.name}: ${summaryName} · ₹${totalPrice}.`,
            messageTe: `${business.name}: ${summaryName} · ₹${totalPrice}.`
          });
          notifyTargets.push(...adminIds);
        }

        for (const it of cartRows) {
          const live = db.prepare("SELECT stock_qty, availability, name FROM products WHERE id = ?").get(it.productId);
          const avail = live && live.stock_qty !== undefined && live.stock_qty !== null ? Number(live.stock_qty) : 25;
          if (!live || live.availability === 0 || avail < it.quantity) {
            db.exec("ROLLBACK;");
            return sendJson(res, 400, { error: `${it.productName}: only ${Math.max(0, avail)} left in stock.` });
          }
          const nextStock = Math.max(0, avail - it.quantity);
          db.prepare("UPDATE products SET stock_qty = ?, availability = CASE WHEN ? <= 0 THEN 0 ELSE availability END WHERE id = ?")
            .run(nextStock, nextStock, it.productId);
        }

        db.prepare("DELETE FROM cart_items WHERE user_id = ?").run(auth.user.id);
        db.exec("COMMIT;");
      } catch (err) {
        try { db.exec("ROLLBACK;"); } catch {}
        throw err;
      }

      const createdOrders = createdOrderIds.map(id => serializeOrder(db.prepare("SELECT * FROM orders WHERE id = ?").get(id), db, auth.user.role));
      broadcastEvent({ type: "orders_updated", targetUserIds: [...new Set(notifyTargets)] });
      broadcastEvent({ type: "catalog_updated", broadcastAll: true });
      return sendJson(res, 201, { orders: createdOrders, cartItems: [] });
    }

    const reorderMatch = pathname.match(/^\/api\/orders\/([^/]+)\/reorder$/);
    if (reorderMatch && method === "POST") {
      if (!auth || auth.user.role !== "customer") {
        return sendJson(res, 403, { error: "Customer account required to reorder." });
      }
      const orderId = decodeURIComponent(reorderMatch[1]);
      const order = db.prepare("SELECT * FROM orders WHERE id = ? AND customer_id = ?").get(orderId, auth.user.id);
      if (!order) return sendJson(res, 404, { error: "Previous order not found." });
      const itemsRows = db.prepare("SELECT * FROM order_items WHERE order_id = ?").all(orderId);
      const rawItems = itemsRows.length
        ? itemsRows.map(i => ({ productId: i.product_id, quantity: Number(i.quantity || 1) }))
        : safeJsonParse(order.items_json, []);
      if (!rawItems.length && order.product_id) {
        rawItems.push({ productId: order.product_id, quantity: Number(order.quantity || 1) });
      }

      let addedCount = 0;
      const skipped = [];
      const now = new Date().toISOString();
      for (const it of rawItems) {
        const pid = String(it.productId || "").trim();
        const prod = pid ? db.prepare("SELECT * FROM products WHERE id = ?").get(pid) : null;
        if (!prod || prod.availability === 0 || Number(prod.stock_qty ?? 25) <= 0) {
          skipped.push(it.productName || pid || "Unavailable item");
          continue;
        }
        const reqQty = Math.max(1, Math.min(Number(prod.stock_qty ?? 25), Math.floor(Number(it.quantity || 1))));
        const existingCart = db.prepare("SELECT * FROM cart_items WHERE user_id = ? AND product_id = ?").get(auth.user.id, prod.id);
        if (existingCart) {
          const nextQty = Math.min(Number(prod.stock_qty ?? 25), Number(existingCart.quantity) + reqQty);
          db.prepare("UPDATE cart_items SET quantity = ?, updated_at = ? WHERE id = ?").run(nextQty, now, existingCart.id);
        } else {
          db.prepare(`
            INSERT INTO cart_items (id, user_id, product_id, business_id, quantity, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
          `).run(createId("cart"), auth.user.id, prod.id, prod.business_id, reqQty, now, now);
        }
        addedCount += 1;
      }
      if (addedCount === 0) {
        return sendJson(res, 400, { error: "None of the items from this order are currently in stock." });
      }
      return sendJson(res, 200, { cartItems: getScopedCart(auth.user.id), addedCount, skipped });
    }

    const sellerOrderMatch = pathname.match(/^\/api\/orders\/([^/]+)\/seller-action$/);
    if (sellerOrderMatch && method === "PATCH") {
      if (!auth || auth.user.role !== "seller") return sendJson(res, 403, { error: "Seller account required." });
      const orderId = decodeURIComponent(sellerOrderMatch[1]);
      const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
      if (!order) return sendJson(res, 404, { error: "Order not found." });
      const biz = db.prepare("SELECT * FROM businesses WHERE id = ?").get(order.business_id);
      if (!biz || (biz.user_id !== auth.user.id && biz.id !== auth.user.businessId)) {
        return sendJson(res, 403, { error: "You can only manage orders for your own business." });
      }

      const body = await readJsonBody(req);
      const action = String(body.action || "");
      const now = new Date().toISOString();
      const history = safeJsonParse(order.status_history_json, []);
      let nextStatus = order.status;
      let nextDecision = order.seller_decision;
      let nextRejection = order.rejection_reason;
      let nextDeliveryOption = order.delivery_option;
      let nextDeliveryCharge = Number(order.delivery_charge);
      let nextTotalPrice = Number(order.total_price);
      let nextPartnerId = order.delivery_partner_id;
      let nextPartnerAcceptance = order.partner_acceptance;
      const extraNotifyTargets = [];

      if (body.deliveryOption && ["home_delivery", "self_pickup"].includes(body.deliveryOption)) {
        nextDeliveryOption = body.deliveryOption;
        const config = getDeliveryConfig(db);
        nextDeliveryCharge = computeOrderDeliveryCharge(biz, nextDeliveryOption, Number(order.product_total), config);
        nextTotalPrice = Math.round((Number(order.product_total) + nextDeliveryCharge) * 100) / 100;
        if (nextDeliveryOption !== order.delivery_option) {
          history.push({
            status: nextStatus,
            note: `Seller set delivery mode to ${nextDeliveryOption === "home_delivery" ? "Home Delivery" : "Self Pickup"}.`,
            actorRole: "seller",
            actorName: auth.user.name,
            timestamp: now
          });
        }
      }

      if (action === "accept_order") {
        nextDecision = "accepted";
        nextStatus = "Seller Accepted";
        history.push({
          status: "Seller Accepted",
          note: "Seller accepted the order and is reviewing items.",
          actorRole: "seller",
          actorName: auth.user.name,
          timestamp: now
        });
        addNotification(order.customer_id, {
          orderId,
          title: `Order Accepted (${order.order_number})`,
          titleTe: `ఆర్డర్ అంగీకరించబడింది (${order.order_number})`,
          message: `${biz.name} accepted your order for ${order.product_name}.`,
          messageTe: `${biz.name} మీ ${order.product_name} ఆర్డర్‌ను అంగీకరించారు.`
        });
      } else if (action === "accept" || action === "confirm_order") {
        nextDecision = "accepted";
        nextStatus = "Seller Confirmed";
        history.push({
          status: "Seller Confirmed",
          note: "Seller confirmed the order and created a delivery request.",
          actorRole: "seller",
          actorName: auth.user.name,
          timestamp: now
        });

        addNotification(order.customer_id, {
          orderId,
          title: `Order Confirmed (${order.order_number})`,
          titleTe: `ఆర్డర్ నిర్ధారించబడింది (${order.order_number})`,
          message: `${biz.name} confirmed your order for ${order.product_name}.`,
          messageTe: `${biz.name} మీ ${order.product_name} ఆర్డర్‌ను నిర్ధారించారు.`
        });

        if (nextDeliveryOption === "home_delivery") {
          ensureDeliveryRequest(orderId, biz.id, nextPartnerId || "", nextPartnerId ? "assigned" : "open");
          if (!nextPartnerId) {
            const partnerIds = notifyAvailablePartners({
              orderId,
              title: `New Delivery Request (${order.order_number})`,
              titleTe: `కొత్త డెలివరీ అభ్యర్థన (${order.order_number})`,
              message: `Pickup from ${biz.name} (${biz.village}) to ${order.village_name || "Customer"}. COD: ₹${nextTotalPrice}.`,
              messageTe: `${biz.name} (${biz.village}) నుండి ${order.village_name || "కస్టమర్"} కు డెలివరీ అభ్యర్థన. COD: ₹${nextTotalPrice}.`
            });
            extraNotifyTargets.push(...partnerIds);
          }
        }
      } else if (action === "reject") {
        nextDecision = "rejected";
        nextStatus = "Cancelled";
        nextRejection = String(body.reason || "Item currently unavailable").trim();
        history.push({
          status: "Cancelled",
          note: `Order rejected by seller: ${nextRejection}`,
          actorRole: "seller",
          actorName: auth.user.name,
          timestamp: now
        });
        db.prepare("UPDATE delivery_requests SET request_status = 'cancelled', updated_at = ? WHERE order_id = ?").run(now, orderId);
        db.prepare("UPDATE cod_payments SET collection_status = 'cancelled', updated_at = ? WHERE order_id = ?").run(now, orderId);
        addNotification(order.customer_id, {
          orderId,
          title: `Order Cancelled (${order.order_number})`,
          titleTe: `ఆర్డర్ రద్దు చేయబడింది (${order.order_number})`,
          message: `${biz.name} could not accept your order (${nextRejection}).`,
          messageTe: `${biz.name} మీ ఆర్డర్‌ను రద్దు చేశారు (${nextRejection}).`
        });
      } else if (action === "assign_partner" || action === "request_delivery") {
        if (nextDeliveryOption !== "home_delivery") {
          return sendJson(res, 400, { error: "Delivery partner is only needed for Home Delivery orders." });
        }
        nextDecision = "accepted";
        const partnerId = String(body.deliveryPartnerId || "").trim();
        if (partnerId) {
          const partner = db.prepare("SELECT * FROM users WHERE id = ? AND role = 'delivery_partner' AND active = 1").get(partnerId);
          if (!partner) return sendJson(res, 404, { error: "Selected delivery partner not found or inactive." });
          nextPartnerId = partner.id;
          nextPartnerAcceptance = "pending";
          if (["Order Placed", "Seller Accepted", "Seller Confirmed", "Order Confirmed"].includes(nextStatus)) {
            nextStatus = "Delivery Partner Assigned";
          }
          ensureDeliveryRequest(orderId, biz.id, partner.id, "assigned");
          recordDeliveryAssignment(orderId, partner.id, auth.user.id, "assigned", "Seller assigned delivery partner", now);
          db.prepare("UPDATE cod_payments SET delivery_partner_id = ?, updated_at = ? WHERE order_id = ?").run(partner.id, now, orderId);
          history.push({
            status: nextStatus,
            note: `Seller assigned delivery partner: ${partner.name} (${partner.phone}).`,
            actorRole: "seller",
            actorName: auth.user.name,
            timestamp: now
          });
          addNotification(partner.id, {
            orderId,
            title: `New Delivery Request (${order.order_number})`,
            titleTe: `కొత్త డెలివరీ అభ్యర్థన (${order.order_number})`,
            message: `${biz.name} assigned you to deliver ${order.product_name} to ${order.customer_name}.`,
            messageTe: `${biz.name} ${order.customer_name} కు డెలివరీ చేయడానికి మిమ్మల్ని కేటాయించారు.`
          });
          addNotification(order.customer_id, {
            orderId,
            title: `Delivery Partner Assigned (${order.order_number})`,
            titleTe: `డెలివరీ పార్ట్నర్ కేటాయించబడ్డారు (${order.order_number})`,
            message: `${partner.name} (${partner.phone}) has been assigned to your order.`,
            messageTe: `${partner.name} (${partner.phone}) మీ ఆర్డర్‌కు కేటాయించబడ్డారు.`
          });
          extraNotifyTargets.push(partner.id);
        } else {
          if (["Order Placed", "Seller Accepted"].includes(nextStatus)) nextStatus = "Seller Confirmed";
          ensureDeliveryRequest(orderId, biz.id, "", "open");
          history.push({
            status: nextStatus,
            note: "Seller requested an available delivery partner.",
            actorRole: "seller",
            actorName: auth.user.name,
            timestamp: now
          });
          const partnerIds = notifyAvailablePartners({
            orderId,
            title: `New Delivery Request (${order.order_number})`,
            titleTe: `కొత్త డెలివరీ అభ్యర్థన (${order.order_number})`,
            message: `${biz.name} needs a delivery partner for ${order.product_name} to ${order.village_name}.`,
            messageTe: `${biz.name} కు ${order.village_name} డెలివరీ కోసం పార్ట్నర్ అవసరం.`
          });
          extraNotifyTargets.push(...partnerIds);
        }
      } else if (action === "update_status") {
        const requested = String(body.status || "");
        const allowedSellerStatuses = nextDeliveryOption === "self_pickup"
          ? ["Seller Accepted", "Order Confirmed", "Seller Confirmed", "Seller Preparing Order", "Preparing Order", "Ready for Pickup", "Picked Up", "Delivered", "COD Collected", "Cancelled"]
          : ["Seller Accepted", "Order Confirmed", "Seller Confirmed", "Seller Preparing Order", "Preparing Order", "Ready for Pickup", "Cancelled"];
        if (!allowedSellerStatuses.includes(requested)) {
          return sendJson(res, 400, { error: "Invalid status transition for seller." });
        }
        nextDecision = requested === "Cancelled" ? "rejected" : "accepted";
        nextStatus = requested;
        if (requested === "Seller Confirmed" || requested === "Order Confirmed") {
          ensureDeliveryRequest(orderId, biz.id, nextPartnerId || "", nextPartnerId ? "assigned" : "open");
        } else if (requested === "Delivered" || requested === "COD Collected") {
          db.prepare("UPDATE cod_payments SET collection_status = 'collected', collected_at = ?, updated_at = ? WHERE order_id = ?").run(now, now, orderId);
          db.prepare("UPDATE orders SET payment_status = 'cod_collected', delivered_at = ?, cod_collected_at = ? WHERE id = ?").run(now, now, orderId);
        } else if (requested === "Cancelled") {
          db.prepare("UPDATE delivery_requests SET request_status = 'cancelled', updated_at = ? WHERE order_id = ?").run(now, orderId);
          db.prepare("UPDATE cod_payments SET collection_status = 'cancelled', updated_at = ? WHERE order_id = ?").run(now, orderId);
          db.prepare("UPDATE orders SET tracking_active = 0 WHERE id = ?").run(orderId);
        }
        history.push({
          status: requested,
          note: body.note ? String(body.note).trim() : `Seller updated order status to ${requested}.`,
          actorRole: "seller",
          actorName: auth.user.name,
          timestamp: now
        });
        addNotification(order.customer_id, {
          orderId,
          title: `Order ${order.order_number}: ${requested}`,
          titleTe: `ఆర్డర్ ${order.order_number}: ${requested}`,
          message: `${biz.name} updated your order status to ${requested}.`,
          messageTe: `${biz.name} మీ ఆర్డర్ స్థితిని ${requested} గా నవీకరించారు.`
        });
        if (nextPartnerId) {
          addNotification(nextPartnerId, {
            orderId,
            title: `Order ${order.order_number}: ${requested}`,
            titleTe: `ఆర్డర్ ${order.order_number}: ${requested}`,
            message: `${biz.name} marked ${order.order_number} as ${requested}.`,
            messageTe: `${biz.name} ${order.order_number} ను ${requested} గా మార్చారు.`
          });
          extraNotifyTargets.push(nextPartnerId);
        }
      } else if (action !== "set_delivery_option") {
        return sendJson(res, 400, { error: "Unknown seller action." });
      }

      db.prepare(`
        UPDATE orders SET
          status = ?, seller_decision = ?, rejection_reason = ?, delivery_option = ?,
          delivery_charge = ?, total_price = ?, delivery_partner_id = ?, partner_acceptance = ?,
          status_history_json = ?, updated_at = ?
        WHERE id = ?
      `).run(
        nextStatus, nextDecision, nextRejection, nextDeliveryOption,
        nextDeliveryCharge, nextTotalPrice, nextPartnerId, nextPartnerAcceptance,
        JSON.stringify(history), now, orderId
      );

      const adminIds = notifyAdmins({
        orderId,
        title: `Order ${order.order_number}: ${nextStatus}`,
        titleTe: `ఆర్డర్ ${order.order_number}: ${nextStatus}`,
        message: `${biz.name} updated ${order.order_number} to ${nextStatus}.`,
        messageTe: `${biz.name} ${order.order_number} ను ${nextStatus} గా మార్చారు.`
      });

      const targets = [order.customer_id, auth.user.id, ...adminIds, ...extraNotifyTargets];
      if (order.delivery_partner_id) targets.push(order.delivery_partner_id);
      broadcastEvent({ type: "orders_updated", orderId, targetUserIds: [...new Set(targets)] });
      broadcastEvent({ type: "catalog_updated", broadcastAll: true });
      return sendJson(res, 200, { order: serializeOrder(db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId), db, auth.user.role) });
    }

    const partnerOrderMatch = pathname.match(/^\/api\/orders\/([^/]+)\/partner-action$/);
    if (partnerOrderMatch && method === "PATCH") {
      if (!auth || auth.user.role !== "delivery_partner") {
        return sendJson(res, 403, { error: "Delivery partner account required." });
      }
      const orderId = decodeURIComponent(partnerOrderMatch[1]);
      const body = await readJsonBody(req);
      const action = String(body.action || "");
      const now = new Date().toISOString();

      let updatedOrderRow;
      let sellerUserId;
      let notifyTitle = "";
      let notifyTitleTe = "";
      let notifyMsg = "";
      let notifyMsgTe = "";
      let notifyCustomer = false;
      let notifySeller = false;

      db.exec("BEGIN IMMEDIATE;");
      try {
        const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
        if (!order) {
          db.exec("ROLLBACK;");
          return sendJson(res, 404, { error: "Order not found." });
        }
        if ((auth.user.isDemo ? 1 : 0) !== (order.is_demo ? 1 : 0)) {
          db.exec("ROLLBACK;");
          return sendJson(res, 403, { error: "Unauthorized order access." });
        }

        const isAssignedToMe = order.delivery_partner_id === auth.user.id;
        const delivReq = db.prepare("SELECT * FROM delivery_requests WHERE order_id = ?").get(orderId);
        const isOpenForAccept = !order.delivery_partner_id && delivReq && delivReq.request_status === "open" &&
          !["Cancelled", "Rejected", "Delivered", "COD Collected", "Delivery Failed"].includes(order.status);

        if (action === "accept") {
          if (order.delivery_partner_id && !isAssignedToMe) {
            db.exec("ROLLBACK;");
            return sendJson(res, order.partner_acceptance === "accepted" ? 409 : 403, {
              error: "This delivery request has already been assigned to another delivery partner."
            });
          }
          if (!isAssignedToMe && !isOpenForAccept) {
            db.exec("ROLLBACK;");
            return sendJson(res, 409, { error: "This delivery request is no longer available." });
          }

          const history = safeJsonParse(order.status_history_json, []);
          const nextStatus = ["Order Placed", "Seller Accepted", "Order Confirmed", "Seller Confirmed", "Delivery Partner Assigned"].includes(order.status)
            ? "Delivery Accepted"
            : order.status;
          const otp = order.delivery_otp || String(crypto.randomInt(1000, 9999));
          history.push({
            status: "Delivery Accepted",
            note: `Delivery partner ${auth.user.name} accepted exclusively and unlocked customer delivery details.`,
            actorRole: "delivery_partner",
            actorName: auth.user.name,
            timestamp: now
          });
          const claim = db.prepare(`
            UPDATE orders SET delivery_partner_id = ?, partner_acceptance = 'accepted', tracking_active = 1, delivery_otp = ?, status = ?, status_history_json = ?, updated_at = ?
            WHERE id = ? AND (delivery_partner_id = '' OR delivery_partner_id = ?)
          `).run(auth.user.id, otp, nextStatus, JSON.stringify(history), now, orderId, auth.user.id);
          if (!claim || claim.changes !== 1) {
            db.exec("ROLLBACK;");
            return sendJson(res, 409, { error: "Another delivery partner just accepted this order." });
          }
          ensureDeliveryRequest(orderId, order.business_id, auth.user.id, "accepted");
          recordDeliveryAssignment(orderId, auth.user.id, "", "accepted", "Accepted by delivery partner", now);
          db.prepare("UPDATE cod_payments SET delivery_partner_id = ?, updated_at = ? WHERE order_id = ?").run(auth.user.id, now, orderId);
          notifySeller = true;
          notifyCustomer = true;
          notifyTitle = `Delivery Accepted (${order.order_number})`;
          notifyTitleTe = `డెలివరీ అంగీకరించబడింది (${order.order_number})`;
          notifyMsg = `${auth.user.name} accepted delivery for ${order.order_number}.`;
          notifyMsgTe = `${auth.user.name} ${order.order_number} డెలివరీని అంగీకరించారు.`;
        } else if (action === "decline" || action === "reject") {
          if (!isAssignedToMe && !isOpenForAccept) {
            db.exec("ROLLBACK;");
            return sendJson(res, 403, { error: "You cannot decline this delivery." });
          }
          const declinedIds = [...new Set([...safeJsonParse(order.declined_partner_ids_json, []), auth.user.id])];
          if (isAssignedToMe) {
            const history = safeJsonParse(order.status_history_json, []);
            const nextStatus = ["Delivery Partner Assigned", "Delivery Accepted", "Delivery Partner Accepted"].includes(order.status)
              ? "Seller Confirmed"
              : order.status;
            history.push({
              status: nextStatus,
              note: `Delivery partner ${auth.user.name} rejected the delivery request. Reopened for available delivery partners.`,
              actorRole: "delivery_partner",
              actorName: auth.user.name,
              timestamp: now
            });
            db.prepare(`
              UPDATE orders SET delivery_partner_id = '', partner_acceptance = 'unassigned', tracking_active = 0,
                declined_partner_ids_json = ?, status = ?, status_history_json = ?, updated_at = ?
              WHERE id = ?
            `).run(JSON.stringify(declinedIds), nextStatus, JSON.stringify(history), now, orderId);
            ensureDeliveryRequest(orderId, order.business_id, "", "open");
            recordDeliveryAssignment(orderId, auth.user.id, "", "rejected", "Rejected by delivery partner", now);
            notifySeller = true;
            notifyTitle = `Delivery Declined (${order.order_number})`;
            notifyTitleTe = `డెలివరీ తిరస్కరించబడింది (${order.order_number})`;
            notifyMsg = `${auth.user.name} declined delivery for ${order.order_number}. Request is back in available deliveries.`;
            notifyMsgTe = `${auth.user.name} ${order.order_number} డెలివరీని తిరస్కరించారు.`;
          } else {
            db.prepare("UPDATE orders SET declined_partner_ids_json = ?, updated_at = ? WHERE id = ?")
              .run(JSON.stringify(declinedIds), now, orderId);
          }
        } else if (action === "update_status") {
          if (!isAssignedToMe) {
            db.exec("ROLLBACK;");
            return sendJson(res, 403, { error: "This delivery is not assigned to you." });
          }
          const statusInput = String(body.status || "");
          const normalizedStatus = statusInput === "Order Picked Up" ? "Picked Up" : statusInput;
          if (!["Picked Up", "Shipped / On the Way", "On the Way", "Out for Delivery", "Arriving Soon", "Delivered", "COD Collected", "Delivery Failed", "Cancelled"].includes(normalizedStatus)) {
            db.exec("ROLLBACK;");
            return sendJson(res, 400, { error: "Invalid delivery status." });
          }

          let otpVerified = order.delivery_otp_verified;
          let nextTrackingActive = 1;
          let nextRemainingKm = order.remaining_distance_km;
          let nextEta = order.eta_minutes;
          let finalOrderStatus = normalizedStatus;
          let nextPaymentStatus = order.payment_status;
          let nextDeliveredAt = order.delivered_at || "";
          let nextCodCollectedAt = order.cod_collected_at || "";

          const history = safeJsonParse(order.status_history_json, []);
          let nextFailureReason = order.delivery_failure_reason;

          if (normalizedStatus === "Delivered" || normalizedStatus === "COD Collected") {
            const suppliedOtp = String(body.deliveryOtp || "").trim();
            if (suppliedOtp) {
              const expectedOtp = String(order.delivery_otp || "").trim();
              if (!expectedOtp || suppliedOtp !== expectedOtp) {
                db.exec("ROLLBACK;");
                return sendJson(res, 400, { error: "Invalid Customer Delivery OTP. Enter the 4-digit OTP or leave blank to confirm COD cash collection." });
              }
              otpVerified = 1;
            }
            nextTrackingActive = 0;
            nextRemainingKm = 0;
            nextEta = 0;
            nextDeliveredAt = nextDeliveredAt || now;
            if (order.payment_method === "online") {
              nextPaymentStatus = "paid";
              finalOrderStatus = "Delivered";
              history.push({
                status: "Delivered",
                note: "Delivered & verified with customer OTP (Paid online). Live location sharing stopped.",
                actorRole: "delivery_partner",
                actorName: auth.user.name,
                timestamp: now
              });
            } else {
              nextCodCollectedAt = now;
              nextPaymentStatus = "cod_collected";
              finalOrderStatus = "COD Collected";
              if (order.status !== "Delivered" && !history.some(h => h.status === "Delivered")) {
                history.push({
                  status: "Delivered",
                  note: "Delivered & verified with customer OTP.",
                  actorRole: "delivery_partner",
                  actorName: auth.user.name,
                  timestamp: now
                });
              }
              history.push({
                status: "COD Collected",
                note: `Cash on Delivery amount ₹${Number(order.total_price || 0)} collected and delivery completed.`,
                actorRole: "delivery_partner",
                actorName: auth.user.name,
                timestamp: now
              });
              db.prepare(`
                UPDATE cod_payments
                SET collection_status = 'collected', collected_at = ?, collected_by_partner_id = ?, delivery_partner_id = ?, notes = 'Cash collected at doorstep', updated_at = ?
                WHERE order_id = ?
              `).run(now, auth.user.id, auth.user.id, now, orderId);
            }
            ensureDeliveryRequest(orderId, order.business_id, auth.user.id, "completed");
            recordDeliveryAssignment(orderId, auth.user.id, "", "completed", "Delivery completed & OTP verified", now);
          } else if (normalizedStatus === "Delivery Failed" || normalizedStatus === "Cancelled") {
            nextFailureReason = String(body.reason || "Customer unreachable / could not complete delivery").trim();
            nextTrackingActive = 0;
            history.push({
              status: normalizedStatus,
              note: `${normalizedStatus}: ${nextFailureReason}`,
              actorRole: "delivery_partner",
              actorName: auth.user.name,
              timestamp: now
            });
            ensureDeliveryRequest(orderId, order.business_id, auth.user.id, "cancelled");
            recordDeliveryAssignment(orderId, auth.user.id, "", "failed", nextFailureReason, now);
            db.prepare("UPDATE cod_payments SET collection_status = 'failed', notes = ?, updated_at = ? WHERE order_id = ?").run(nextFailureReason, now, orderId);
          } else {
            history.push({
              status: normalizedStatus,
              note: `Delivery partner updated status to ${normalizedStatus}.`,
              actorRole: "delivery_partner",
              actorName: auth.user.name,
              timestamp: now
            });
          }

          db.prepare(`
            UPDATE orders SET
              status = ?, partner_acceptance = 'accepted', delivery_failure_reason = ?,
              delivery_otp_verified = ?, tracking_active = ?, remaining_distance_km = ?, eta_minutes = ?,
              payment_status = ?, delivered_at = ?, cod_collected_at = ?,
              status_history_json = ?, updated_at = ?
            WHERE id = ?
          `).run(
            finalOrderStatus, nextFailureReason,
            otpVerified, nextTrackingActive, nextRemainingKm, nextEta,
            nextPaymentStatus, nextDeliveredAt, nextCodCollectedAt,
            JSON.stringify(history), now, orderId
          );

          notifyCustomer = true;
          notifySeller = true;
          const isOnlinePaid = order.payment_method === "online";
          if (normalizedStatus === "Picked Up") {
            notifyTitle = `Order Picked Up (${order.order_number})`;
            notifyTitleTe = `ఆర్డర్ పికప్ చేయబడింది (${order.order_number})`;
            notifyMsg = isOnlinePaid
              ? `${auth.user.name} picked up your ${order.product_name}. Paid online (${order.payment_ref || "Online"}).`
              : `${auth.user.name} picked up your ${order.product_name}. Keep ₹${order.total_price} ready for COD.`;
            notifyMsgTe = `${auth.user.name} మీ ${order.product_name} ను పికప్ చేశారు.`;
          } else if (["Shipped / On the Way", "On the Way", "Out for Delivery", "Arriving Soon"].includes(normalizedStatus)) {
            notifyTitle = `${normalizedStatus} (${order.order_number})`;
            notifyTitleTe = `${normalizedStatus} (${order.order_number})`;
            notifyMsg = isOnlinePaid
              ? `Your order ${order.order_number} is ${normalizedStatus}. Paid online.`
              : `Your order ${order.order_number} is ${normalizedStatus}. Cash on Delivery: ₹${order.total_price}.`;
            notifyMsgTe = `మీ ఆర్డర్ ${order.order_number} స్థితి: ${normalizedStatus}.`;
          } else if (finalOrderStatus === "Delivered") {
            notifyTitle = `Order Delivered (${order.order_number})`;
            notifyTitleTe = `ఆర్డర్ డెలివరీ పూర్తయింది (${order.order_number})`;
            notifyMsg = `Your order ${order.order_number} (${order.product_name}) was delivered! Paid online (${order.payment_ref || "Online"}).`;
            notifyMsgTe = `మీ ఆర్డర్ ${order.order_number} డెలివరీ పూర్తయింది!`;
          } else if (finalOrderStatus === "COD Collected") {
            notifyTitle = `Delivered & COD Collected (${order.order_number})`;
            notifyTitleTe = `డెలివరీ & COD వసూలు పూర్తయింది (${order.order_number})`;
            notifyMsg = `Your order ${order.order_number} (${order.product_name}) was delivered and ₹${order.total_price} COD was collected!`;
            notifyMsgTe = `మీ ఆర్డర్ ${order.order_number} డెలివరీ పూర్తయింది & ₹${order.total_price} COD చెల్లించబడింది!`;
          } else {
            notifyTitle = `Delivery Update (${order.order_number})`;
            notifyTitleTe = `డెలివరీ అప్‌డేట్ (${order.order_number})`;
            notifyMsg = `Order ${order.order_number} is now ${finalOrderStatus}${nextFailureReason ? ` (${nextFailureReason})` : ""}.`;
            notifyMsgTe = `ఆర్డర్ ${order.order_number} స్థితి: ${finalOrderStatus}.`;
          }
        } else {
          db.exec("ROLLBACK;");
          return sendJson(res, 400, { error: "Unknown delivery partner action." });
        }

        updatedOrderRow = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
        sellerUserId = getSellerUserId(updatedOrderRow.business_id);
        db.exec("COMMIT;");
      } catch (err) {
        try { db.exec("ROLLBACK;"); } catch {}
        throw err;
      }

      if (notifyCustomer) {
        addNotification(updatedOrderRow.customer_id, {
          orderId, title: notifyTitle, titleTe: notifyTitleTe, message: notifyMsg, messageTe: notifyMsgTe
        });
      }
      if (notifySeller && sellerUserId) {
        addNotification(sellerUserId, {
          orderId, title: notifyTitle, titleTe: notifyTitleTe, message: notifyMsg, messageTe: notifyMsgTe
        });
      }
      const adminIds = notifyAdmins({
        orderId, title: notifyTitle, titleTe: notifyTitleTe, message: notifyMsg, messageTe: notifyMsgTe
      });

      const targets = [updatedOrderRow.customer_id, auth.user.id, ...adminIds];
      if (sellerUserId) targets.push(sellerUserId);
      broadcastEvent({ type: "orders_updated", orderId, targetUserIds: [...new Set(targets)] });
      broadcastEvent({ type: "catalog_updated", broadcastAll: true });
      return sendJson(res, 200, { order: serializeOrder(updatedOrderRow, db, auth.user.role, auth.user.id) });
    }

    // Real-time GPS Location Update (assigned delivery partner only)
    const locationMatch = pathname.match(/^\/api\/orders\/([^/]+)\/location$/);
    if (locationMatch && method === "POST") {
      if (!auth || auth.user.role !== "delivery_partner") {
        return sendJson(res, 403, { error: "Only the assigned delivery partner can update live location." });
      }
      const orderId = decodeURIComponent(locationMatch[1]);
      const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
      if (!order) return sendJson(res, 404, { error: "Order not found." });
      if (order.delivery_partner_id !== auth.user.id || order.partner_acceptance !== "accepted") {
        return sendJson(res, 403, { error: "Accept your assigned delivery before sharing live GPS location." });
      }
      if (["Delivered", "COD Collected", "Cancelled", "Delivery Failed", "Rejected"].includes(order.status)) {
        return sendJson(res, 400, { error: "Delivery is completed or closed; live location sharing has stopped." });
      }
      const body = await readJsonBody(req);
      const lat = Number(body.lat);
      const lng = Number(body.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        return sendJson(res, 400, { error: "Valid GPS latitude and longitude are required." });
      }
      const accuracy = Number.isFinite(Number(body.accuracy)) ? Number(body.accuracy) : null;
      const heading = Number.isFinite(Number(body.heading)) ? Number(body.heading) : null;
      const speed = Number.isFinite(Number(body.speed)) ? Number(body.speed) : null;
      const now = new Date().toISOString();

      let remainingDistanceKm = order.remaining_distance_km;
      let etaMinutes = order.eta_minutes;
      if (order.customer_lat !== null && order.customer_lat !== undefined && order.customer_lng !== null && order.customer_lng !== undefined) {
        remainingDistanceKm = haversineKm(lat, lng, Number(order.customer_lat), Number(order.customer_lng));
        etaMinutes = computeEtaMinutes(remainingDistanceKm, speed);
      }

      const locHistory = safeJsonParse(order.location_history_json, []);
      locHistory.push({ lat, lng, accuracy, timestamp: now });
      const trimmedHistory = locHistory.slice(-100);

      db.prepare(`
        UPDATE orders SET
          partner_lat = ?, partner_lng = ?, partner_accuracy = ?, partner_heading = ?, partner_speed = ?,
          partner_location_updated_at = ?, tracking_active = 1,
          remaining_distance_km = ?, eta_minutes = ?, location_history_json = ?, updated_at = ?
        WHERE id = ?
      `).run(
        lat, lng, accuracy, heading, speed,
        now, remainingDistanceKm, etaMinutes, JSON.stringify(trimmedHistory), now, orderId
      );

      const adminIds = db.prepare("SELECT id FROM users WHERE role = 'admin' AND active = 1").all().map(a => a.id);
      const targets = [order.customer_id, auth.user.id, ...adminIds];
      broadcastEvent({
        type: "location_updated",
        orderId,
        location: { lat, lng, accuracy, heading, speed, remainingDistanceKm, etaMinutes, updatedAt: now },
        targetUserIds: [...new Set(targets)]
      });
      return sendJson(res, 200, {
        order: serializeOrder(db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId), db, auth.user.role)
      });
    }

    // Live Tracking Endpoint (restricted to order Buyer, assigned Delivery Partner, Seller, Admin)
    const trackingMatch = pathname.match(/^\/api\/orders\/([^/]+)\/tracking$/);
    if (trackingMatch && method === "GET") {
      if (!auth) return sendJson(res, 401, { error: "Sign in required." });
      const orderId = decodeURIComponent(trackingMatch[1]);
      const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
      if (!order) return sendJson(res, 404, { error: "Order not found." });
      if (!canAccessOrder(auth.user, order)) {
        return sendJson(res, 403, { error: "You do not have permission to view tracking for this order." });
      }
      return sendJson(res, 200, { order: serializeOrder(order, db, auth.user.role) });
    }

    // Order Chat Messages (Buyer <-> Delivery Partner <-> Seller)
    const chatMatch = pathname.match(/^\/api\/orders\/([^/]+)\/messages$/);
    if (chatMatch && method === "GET") {
      if (!auth) return sendJson(res, 401, { error: "Sign in required." });
      const orderId = decodeURIComponent(chatMatch[1]);
      const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
      if (!order) return sendJson(res, 404, { error: "Order not found." });
      if (!canAccessOrder(auth.user, order)) {
        return sendJson(res, 403, { error: "You do not have permission to view this order chat." });
      }
      const messages = db.prepare("SELECT * FROM order_messages WHERE order_id = ? ORDER BY created_at ASC").all(orderId).map(m => ({
        id: m.id, orderId: m.order_id, senderId: m.sender_id, senderRole: m.sender_role, senderName: m.sender_name, message: m.message, createdAt: m.created_at
      }));
      return sendJson(res, 200, { messages });
    }

    if (chatMatch && method === "POST") {
      if (!auth) return sendJson(res, 401, { error: "Sign in required." });
      const orderId = decodeURIComponent(chatMatch[1]);
      const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
      if (!order) return sendJson(res, 404, { error: "Order not found." });
      if (!canAccessOrder(auth.user, order)) {
        return sendJson(res, 403, { error: "You do not have permission to send messages in this order chat." });
      }
      const body = await readJsonBody(req);
      const text = String(body.message || "").trim();
      if (!text) return sendJson(res, 400, { error: "Message text is required." });
      const msgId = createId("msg");
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO order_messages (id, order_id, sender_id, sender_role, sender_name, message, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(msgId, orderId, auth.user.id, auth.user.role, auth.user.name, text, now);

      const sellerUserId = getSellerUserId(order.business_id);
      const targets = [order.customer_id, order.delivery_partner_id, sellerUserId].filter(Boolean);
      for (const uid of new Set(targets)) {
        if (uid !== auth.user.id) {
          addNotification(uid, {
            orderId,
            title: `Chat message (${order.order_number})`,
            titleTe: `చాట్ సందేశం (${order.order_number})`,
            message: `${auth.user.name}: ${text}`,
            messageTe: `${auth.user.name}: ${text}`,
            type: "chat"
          });
        }
      }
      broadcastEvent({ type: "chat_updated", orderId, targetUserIds: [...new Set(targets)] });
      const messages = db.prepare("SELECT * FROM order_messages WHERE order_id = ? ORDER BY created_at ASC").all(orderId).map(m => ({
        id: m.id, orderId: m.order_id, senderId: m.sender_id, senderRole: m.sender_role, senderName: m.sender_name, message: m.message, createdAt: m.created_at
      }));
      return sendJson(res, 201, { messages });
    }

    const adminOrderMatch = pathname.match(/^\/api\/orders\/([^/]+)\/admin-action$/);
    if (adminOrderMatch && method === "PATCH") {
      if (!auth || auth.user.role !== "admin") return sendJson(res, 403, { error: "Admin account required." });
      const orderId = decodeURIComponent(adminOrderMatch[1]);
      const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
      if (!order) return sendJson(res, 404, { error: "Order not found." });

      const body = await readJsonBody(req);
      const now = new Date().toISOString();
      const history = safeJsonParse(order.status_history_json, []);

      let nextPartnerId = order.delivery_partner_id;
      let nextAcceptance = order.partner_acceptance;
      let nextStatus = order.status;
      let nextDeliveryCharge = Number(order.delivery_charge);
      let nextTotalPrice = Number(order.total_price);
      let nextDeliveryOption = order.delivery_option;
      let nextFailureReason = order.delivery_failure_reason;

      if (body.deliveryPartnerId !== undefined) {
        const partnerId = String(body.deliveryPartnerId || "");
        if (partnerId) {
          const partner = db.prepare("SELECT * FROM users WHERE id = ? AND role = 'delivery_partner' AND active = 1").get(partnerId);
          if (!partner) return sendJson(res, 404, { error: "Selected delivery partner not found or inactive." });
          nextPartnerId = partner.id;
          nextAcceptance = "pending";
          if (["Order Placed", "Seller Confirmed", "Delivery Failed", "Cancelled"].includes(nextStatus)) {
            nextStatus = "Delivery Partner Assigned";
          }
          ensureDeliveryRequest(orderId, order.business_id, partner.id, "assigned");
          recordDeliveryAssignment(orderId, partner.id, "", order.delivery_partner_id ? "reassigned" : "assigned", "Admin assigned delivery partner", now);
          db.prepare("UPDATE cod_payments SET delivery_partner_id = ?, updated_at = ? WHERE order_id = ?").run(partner.id, now, orderId);
          history.push({
            status: nextStatus,
            note: `Admin assigned delivery partner: ${partner.name} (${partner.phone}).`,
            actorRole: "admin",
            actorName: auth.user.name,
            timestamp: now
          });
          addNotification(partner.id, {
            orderId,
            title: `New Delivery Request (${order.order_number})`,
            titleTe: `కొత్త డెలివరీ అభ్యర్థన (${order.order_number})`,
            message: `Pickup ${order.product_name} for ${order.customer_name} (${order.village_name || "Local"}).`,
            messageTe: `${order.customer_name} కోసం ${order.product_name} డెలివరీ కేటాయించబడింది.`
          });
          addNotification(order.customer_id, {
            orderId,
            title: `Delivery Partner Assigned (${order.order_number})`,
            titleTe: `డెలివరీ పార్ట్నర్ కేటాయించబడ్డారు (${order.order_number})`,
            message: `${partner.name} (${partner.phone}) will deliver your order.`,
            messageTe: `${partner.name} (${partner.phone}) మీ ఆర్డర్‌ను డెలివరీ చేస్తారు.`
          });
        } else {
          nextPartnerId = "";
          nextAcceptance = "unassigned";
          ensureDeliveryRequest(orderId, order.business_id, "", "open");
        }
      }

      if (body.deliveryOption && ["home_delivery", "self_pickup"].includes(body.deliveryOption)) {
        nextDeliveryOption = body.deliveryOption;
      }

      if (body.deliveryCharge !== undefined) {
        nextDeliveryCharge = Math.max(0, Number(body.deliveryCharge));
        nextTotalPrice = Math.round((Number(order.product_total) + nextDeliveryCharge) * 100) / 100;
        history.push({
          status: nextStatus,
          note: `Admin updated delivery charge to ₹${nextDeliveryCharge}.`,
          actorRole: "admin",
          actorName: auth.user.name,
          timestamp: now
        });
      }

      if (body.status && VALID_ORDER_STATUSES.includes(body.status) && body.status !== nextStatus) {
        nextStatus = body.status;
        if (nextStatus === "Seller Confirmed") {
          nextFailureReason = "";
          ensureDeliveryRequest(orderId, order.business_id, nextPartnerId || "", nextPartnerId ? "assigned" : "open");
        } else if (nextStatus === "Delivered" || nextStatus === "COD Collected") {
          ensureDeliveryRequest(orderId, order.business_id, nextPartnerId || "", "completed");
          db.prepare("UPDATE cod_payments SET collection_status = 'collected', collected_at = ?, collected_by_partner_id = ?, updated_at = ? WHERE order_id = ?").run(now, nextPartnerId || "", now, orderId);
          db.prepare("UPDATE orders SET payment_status = 'cod_collected', delivered_at = ?, cod_collected_at = ?, tracking_active = 0 WHERE id = ?").run(now, now, orderId);
        } else if (nextStatus === "Cancelled" || nextStatus === "Delivery Failed") {
          ensureDeliveryRequest(orderId, order.business_id, nextPartnerId || "", "cancelled");
          db.prepare("UPDATE cod_payments SET collection_status = ?, updated_at = ? WHERE order_id = ?").run(nextStatus === "Cancelled" ? "cancelled" : "failed", now, orderId);
          db.prepare("UPDATE orders SET tracking_active = 0 WHERE id = ?").run(orderId);
        }
        history.push({
          status: nextStatus,
          note: `Admin updated order status to ${nextStatus}.`,
          actorRole: "admin",
          actorName: auth.user.name,
          timestamp: now
        });
      }

      db.prepare(`
        UPDATE orders SET
          delivery_partner_id = ?, partner_acceptance = ?, status = ?,
          delivery_option = ?, delivery_charge = ?, total_price = ?,
          delivery_failure_reason = ?, status_history_json = ?, updated_at = ?
        WHERE id = ?
      `).run(nextPartnerId, nextAcceptance, nextStatus, nextDeliveryOption, nextDeliveryCharge, nextTotalPrice, nextFailureReason, JSON.stringify(history), now, orderId);

      const sellerUserId = getSellerUserId(order.business_id);
      const targets = [order.customer_id, auth.user.id];
      if (nextPartnerId) targets.push(nextPartnerId);
      if (sellerUserId) targets.push(sellerUserId);
      broadcastEvent({ type: "orders_updated", orderId, targetUserIds: [...new Set(targets)] });
      broadcastEvent({ type: "catalog_updated", broadcastAll: true });
      return sendJson(res, 200, { order: serializeOrder(db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId), db, auth.user.role) });
    }

    // Notifications
    if (pathname === "/api/notifications" && method === "GET") {
      if (!auth) return sendJson(res, 401, { error: "Sign in required." });
      const notifications = db.prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 60")
        .all(auth.user.id).map(serializeNotification);
      return sendJson(res, 200, { notifications });
    }

    if (pathname === "/api/notifications/read" && method === "PATCH") {
      if (!auth) return sendJson(res, 401, { error: "Sign in required." });
      const body = await readJsonBody(req);
      if (body.all) {
        db.prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ?").run(auth.user.id);
      } else if (body.notificationId) {
        db.prepare("UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?").run(String(body.notificationId), auth.user.id);
      }
      const notifications = db.prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 60")
        .all(auth.user.id).map(serializeNotification);
      return sendJson(res, 200, { notifications });
    }

    // Admin endpoints
    const adminUserMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
    if (adminUserMatch && method === "PATCH") {
      if (!auth || auth.user.role !== "admin") return sendJson(res, 403, { error: "Admin account required." });
      const targetId = decodeURIComponent(adminUserMatch[1]);
      if (targetId === auth.user.id) return sendJson(res, 400, { error: "Cannot modify your own active status." });
      const target = db.prepare("SELECT * FROM users WHERE id = ?").get(targetId);
      if (!target) return sendJson(res, 404, { error: "User not found." });
      const body = await readJsonBody(req);
      const nextActive = body.active !== undefined ? (body.active ? 1 : 0) : target.active;
      const nextPartnerApproved = body.partnerApproved !== undefined ? (body.partnerApproved ? 1 : 0) : target.partner_approved;
      db.prepare("UPDATE users SET active = ?, partner_approved = ? WHERE id = ?").run(nextActive, nextPartnerApproved, targetId);
      broadcastEvent({ type: "accounts_updated", broadcastAll: true });
      return sendJson(res, 200, { user: serializeUser(db.prepare("SELECT * FROM users WHERE id = ?").get(targetId)) });
    }

    const adminBizApproveMatch = pathname.match(/^\/api\/admin\/businesses\/([^/]+)\/approve$/);
    if (adminBizApproveMatch && method === "PATCH") {
      if (!auth || auth.user.role !== "admin") return sendJson(res, 403, { error: "Admin account required." });
      const bizId = decodeURIComponent(adminBizApproveMatch[1]);
      db.prepare("UPDATE businesses SET approved = 1 WHERE id = ?").run(bizId);
      broadcastEvent({ type: "catalog_updated", broadcastAll: true });
      return sendJson(res, 200, { ok: true });
    }

    const adminBizMatch = pathname.match(/^\/api\/admin\/businesses\/([^/]+)$/);
    if (adminBizMatch && method === "DELETE") {
      if (!auth || auth.user.role !== "admin") return sendJson(res, 403, { error: "Admin account required." });
      const bizId = decodeURIComponent(adminBizMatch[1]);
      db.prepare("DELETE FROM businesses WHERE id = ?").run(bizId);
      db.prepare("DELETE FROM products WHERE business_id = ?").run(bizId);
      broadcastEvent({ type: "catalog_updated", broadcastAll: true });
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === "/api/admin/delivery-config" && method === "PUT") {
      if (!auth || auth.user.role !== "admin") return sendJson(res, 403, { error: "Admin account required." });
      const body = await readJsonBody(req);
      const nextConfig = {
        defaultDeliveryCharge: Math.max(0, Number(body.defaultDeliveryCharge ?? 25)),
        allowFreeDelivery: body.allowFreeDelivery !== false,
        globalFreeDeliveryAbove: Math.max(0, Number(body.globalFreeDeliveryAbove ?? 0)),
        platformDeliveryNote: String(body.platformDeliveryNote || "Local village delivery").trim()
      };
      db.prepare("INSERT OR REPLACE INTO settings (key, value_json) VALUES (?, ?)")
        .run("delivery_config", JSON.stringify(nextConfig));
      broadcastEvent({ type: "catalog_updated", broadcastAll: true });
      return sendJson(res, 200, { deliveryConfig: nextConfig });
    }

    return sendJson(res, 404, { error: "API route not found." });
  }

  function serveStatic(req, res, urlObj) {
    let reqPath = decodeURIComponent(urlObj.pathname);
    if (reqPath === "/") reqPath = "/index.html";
    const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, "").replace(/^[/\\]+/, "");
    const isUpload = safePath.startsWith("uploads" + path.sep) || safePath.startsWith("uploads/");
    const fullPath = isUpload
      ? path.join(uploadDir, safePath.slice("uploads".length + 1))
      : path.join(rootDir, safePath);
    const allowedBase = isUpload ? uploadDir : rootDir;
    if (!fullPath.startsWith(allowedBase)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }
    fs.stat(fullPath, (err, stat) => {
      if (err || !stat.isFile()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      const headers = { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" };
      if ([".html", ".js", ".css"].includes(ext)) {
        headers["Cache-Control"] = "no-store, must-revalidate";
      }
      res.writeHead(200, headers);
      fs.createReadStream(fullPath).pipe(res);
    });
  }

  const server = http.createServer(async (req, res) => {
    try {
      if (req.method === "OPTIONS") {
        res.writeHead(204, {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization"
        });
        res.end();
        return;
      }
      const urlObj = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
      if (urlObj.pathname.startsWith("/api/")) {
        await handleApi(req, res, urlObj);
      } else {
        serveStatic(req, res, urlObj);
      }
    } catch (error) {
      const status = error && error.statusCode ? error.statusCode : 500;
      if (!res.headersSent) {
        sendJson(res, status, { error: error && error.message ? error.message : "Internal server error." });
      }
    }
  });

  server.on("close", () => {
    for (const client of sseClients) {
      try { client.res.end(); } catch {}
    }
    sseClients.clear();
    try { db.close(); } catch {}
  });

  return { server, db };
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  const { server } = createApp();
  server.listen(port, "0.0.0.0", () => {
    console.log(`Grama Connect Marketplace server running at http://localhost:${port}`);
  });
}

module.exports = { createApp, computeOrderDeliveryCharge, estimateDeliveryDistance };
