"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, key] = storedHash.split(":");
  const derived = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(key, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function createId(prefix) {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;
}

function safeJsonParse(raw, fallback) {
  try {
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function storeImageSafely(input, uploadDir, fallback = "") {
  const value = String(input || "").trim();
  if (!value) return fallback;
  if (value.startsWith("assets/") || value.startsWith("/uploads/")) return value;
  if (/^https:\/\//i.test(value)) return value;

  const match = value.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) {
    throw Object.assign(new Error("Unsupported or unsafe image format. Use PNG, JPEG, WEBP, or GIF."), { statusCode: 400 });
  }
  const ext = match[1].toLowerCase() === "jpeg" ? "jpg" : match[1].toLowerCase();
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length > 600 * 1024) {
    throw Object.assign(new Error("Image file exceeds 600 KB limit."), { statusCode: 400 });
  }
  fs.mkdirSync(uploadDir, { recursive: true });
  const filename = `img-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
  fs.writeFileSync(path.join(uploadDir, filename), buffer);
  return `/uploads/${filename}`;
}

function ensureColumn(db, table, columnName, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some(c => c.name === columnName)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${columnName} ${definition};`);
  }
}

function initDatabase(dbPath) {
  const resolvedPath = dbPath || process.env.GRAMA_DB_PATH || path.join(__dirname, "data", "gramamarket.db");
  fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  const db = new DatabaseSync(resolvedPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA synchronous = NORMAL;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      village TEXT DEFAULT '',
      district TEXT DEFAULT '',
      address TEXT DEFAULT '',
      profile_photo TEXT DEFAULT '',
      business_id TEXT DEFAULT '',
      vehicle_type TEXT DEFAULT '',
      vehicle_number TEXT DEFAULT '',
      service_area TEXT DEFAULT '',
      is_available INTEGER DEFAULT 1,
      active INTEGER DEFAULT 1,
      partner_approved INTEGER DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS businesses (
      id TEXT PRIMARY KEY,
      user_id TEXT DEFAULT '',
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      owner TEXT NOT NULL,
      seller_photo TEXT DEFAULT '',
      image TEXT DEFAULT '',
      gallery_json TEXT DEFAULT '[]',
      description TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      whatsapp TEXT DEFAULT '',
      email TEXT DEFAULT '',
      village TEXT DEFAULT '',
      mandal TEXT DEFAULT '',
      district TEXT DEFAULT '',
      address TEXT DEFAULT '',
      maps_url TEXT DEFAULT '',
      opening_time TEXT DEFAULT '',
      closing_time TEXT DEFAULT '',
      experience TEXT DEFAULT '',
      services_json TEXT DEFAULT '[]',
      rating REAL DEFAULT 5,
      approved INTEGER DEFAULT 1,
      sample INTEGER DEFAULT 0,
      supports_home_delivery INTEGER DEFAULT 1,
      supports_self_pickup INTEGER DEFAULT 1,
      delivery_charge REAL DEFAULT 25,
      free_delivery INTEGER DEFAULT 0,
      free_delivery_above REAL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      price REAL NOT NULL,
      unit TEXT DEFAULT 'each',
      village TEXT DEFAULT '',
      description TEXT DEFAULT '',
      image TEXT DEFAULT '',
      availability INTEGER DEFAULT 1,
      sample INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_number TEXT NOT NULL UNIQUE,
      order_type TEXT NOT NULL DEFAULT 'product_order',
      customer_id TEXT NOT NULL,
      business_id TEXT NOT NULL,
      product_id TEXT DEFAULT '',
      product_name TEXT NOT NULL,
      product_image TEXT DEFAULT '',
      seller_name TEXT DEFAULT '',
      seller_phone TEXT DEFAULT '',
      seller_village TEXT DEFAULT '',
      seller_address TEXT DEFAULT '',
      seller_maps_url TEXT DEFAULT '',
      unit_price REAL DEFAULT 0,
      quantity INTEGER DEFAULT 1,
      quantity_label TEXT DEFAULT '1',
      product_total REAL DEFAULT 0,
      delivery_charge REAL DEFAULT 0,
      total_price REAL DEFAULT 0,
      delivery_option TEXT NOT NULL DEFAULT 'home_delivery',
      estimated_distance TEXT DEFAULT '',
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      village_name TEXT DEFAULT '',
      delivery_address TEXT DEFAULT '',
      landmark TEXT DEFAULT '',
      delivery_instructions TEXT DEFAULT '',
      message TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Order Placed',
      seller_decision TEXT DEFAULT 'pending',
      rejection_reason TEXT DEFAULT '',
      delivery_partner_id TEXT DEFAULT '',
      partner_acceptance TEXT DEFAULT 'unassigned',
      delivery_failure_reason TEXT DEFAULT '',
      payment_method TEXT DEFAULT 'cod',
      payment_status TEXT DEFAULT 'pending_cod',
      payment_ref TEXT DEFAULT '',
      items_json TEXT DEFAULT '[]',
      customer_lat REAL,
      customer_lng REAL,
      seller_lat REAL,
      seller_lng REAL,
      partner_lat REAL,
      partner_lng REAL,
      partner_accuracy REAL,
      partner_heading REAL,
      partner_speed REAL,
      partner_location_updated_at TEXT DEFAULT '',
      tracking_active INTEGER DEFAULT 0,
      remaining_distance_km REAL,
      eta_minutes INTEGER,
      delivery_otp TEXT DEFAULT '',
      delivery_otp_verified INTEGER DEFAULT 0,
      location_history_json TEXT DEFAULT '[]',
      status_history_json TEXT DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_messages (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      sender_id TEXT NOT NULL,
      sender_role TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS otp_codes (
      id TEXT PRIMARY KEY,
      phone TEXT NOT NULL,
      purpose TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      verified INTEGER DEFAULT 0,
      used INTEGER DEFAULT 0,
      attempts INTEGER DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cart_items (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      business_id TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, product_id)
    );

    CREATE TABLE IF NOT EXISTS customer_addresses (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT 'Home',
      recipient_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      village TEXT NOT NULL,
      address TEXT NOT NULL,
      landmark TEXT DEFAULT '',
      instructions TEXT DEFAULT '',
      is_default INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS support_tickets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Open',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS delivery_requests (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL UNIQUE,
      business_id TEXT NOT NULL,
      assigned_partner_id TEXT DEFAULT '',
      request_status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      product_id TEXT DEFAULT '',
      product_name TEXT NOT NULL,
      product_image TEXT DEFAULT '',
      unit_price REAL NOT NULL DEFAULT 0,
      quantity INTEGER NOT NULL DEFAULT 1,
      line_total REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS delivery_assignments (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      delivery_request_id TEXT DEFAULT '',
      partner_id TEXT NOT NULL,
      seller_id TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'assigned',
      assigned_at TEXT NOT NULL,
      accepted_at TEXT DEFAULT '',
      completed_at TEXT DEFAULT '',
      notes TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS cod_payments (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL UNIQUE,
      customer_id TEXT NOT NULL,
      delivery_partner_id TEXT DEFAULT '',
      amount REAL NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL DEFAULT 'COD',
      collection_status TEXT NOT NULL DEFAULT 'pending',
      collected_at TEXT DEFAULT '',
      collected_by_partner_id TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      order_id TEXT DEFAULT '',
      title TEXT NOT NULL,
      title_te TEXT DEFAULT '',
      message TEXT NOT NULL,
      message_te TEXT DEFAULT '',
      type TEXT DEFAULT 'order',
      is_read INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS favorites (
      user_id TEXT NOT NULL,
      business_id TEXT NOT NULL,
      PRIMARY KEY (user_id, business_id)
    );

    CREATE TABLE IF NOT EXISTS saved_products (
      user_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      PRIMARY KEY (user_id, product_id)
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      rating INTEGER NOT NULL,
      text TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reports (
      business_id TEXT PRIMARY KEY,
      reported_by TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS product_requests (
      id TEXT PRIMARY KEY,
      user_id TEXT DEFAULT '',
      requester_name TEXT NOT NULL,
      requester_phone TEXT DEFAULT '',
      product_name TEXT NOT NULL,
      category TEXT DEFAULT 'Other Local Businesses',
      village TEXT DEFAULT '',
      quantity_needed TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Open',
      fulfilled_by_business_id TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // Safe migrations for existing DB files
  ensureColumn(db, "orders", "product_image", "TEXT DEFAULT ''");
  ensureColumn(db, "orders", "seller_name", "TEXT DEFAULT ''");
  ensureColumn(db, "orders", "seller_phone", "TEXT DEFAULT ''");
  ensureColumn(db, "orders", "seller_village", "TEXT DEFAULT ''");
  ensureColumn(db, "orders", "seller_address", "TEXT DEFAULT ''");
  ensureColumn(db, "orders", "seller_maps_url", "TEXT DEFAULT ''");
  ensureColumn(db, "orders", "estimated_distance", "TEXT DEFAULT ''");
  ensureColumn(db, "orders", "payment_method", "TEXT DEFAULT 'cod'");
  ensureColumn(db, "orders", "payment_status", "TEXT DEFAULT 'pending_cod'");
  ensureColumn(db, "orders", "payment_ref", "TEXT DEFAULT ''");
  ensureColumn(db, "orders", "items_json", "TEXT DEFAULT '[]'");
  ensureColumn(db, "orders", "customer_lat", "REAL");
  ensureColumn(db, "orders", "customer_lng", "REAL");
  ensureColumn(db, "orders", "seller_lat", "REAL");
  ensureColumn(db, "orders", "seller_lng", "REAL");
  ensureColumn(db, "orders", "partner_lat", "REAL");
  ensureColumn(db, "orders", "partner_lng", "REAL");
  ensureColumn(db, "orders", "partner_accuracy", "REAL");
  ensureColumn(db, "orders", "partner_heading", "REAL");
  ensureColumn(db, "orders", "partner_speed", "REAL");
  ensureColumn(db, "orders", "partner_location_updated_at", "TEXT DEFAULT ''");
  ensureColumn(db, "orders", "tracking_active", "INTEGER DEFAULT 0");
  ensureColumn(db, "orders", "remaining_distance_km", "REAL");
  ensureColumn(db, "orders", "eta_minutes", "INTEGER");
  ensureColumn(db, "orders", "delivery_otp", "TEXT DEFAULT ''");
  ensureColumn(db, "orders", "delivery_otp_verified", "INTEGER DEFAULT 0");
  ensureColumn(db, "orders", "location_history_json", "TEXT DEFAULT '[]'");
  ensureColumn(db, "orders", "is_demo", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "orders", "idempotency_key", "TEXT DEFAULT ''");
  ensureColumn(db, "orders", "delivered_at", "TEXT DEFAULT ''");
  ensureColumn(db, "orders", "cod_collected_at", "TEXT DEFAULT ''");
  ensureColumn(db, "orders", "declined_partner_ids_json", "TEXT DEFAULT '[]'");
  ensureColumn(db, "users", "username", "TEXT DEFAULT ''");
  ensureColumn(db, "users", "is_demo", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "products", "stock_qty", "INTEGER NOT NULL DEFAULT 25");
  ensureColumn(db, "products", "original_price", "REAL DEFAULT 0");
  ensureColumn(db, "products", "discount_percent", "INTEGER DEFAULT 0");
  ensureColumn(db, "products", "offer_label", "TEXT DEFAULT ''");
  ensureColumn(db, "products", "is_featured", "INTEGER DEFAULT 0");
  ensureColumn(db, "reviews", "product_id", "TEXT DEFAULT ''");

  seedInitialData(db);
  return db;
}

function seedExpandedCatalog(db, now) {
  const catalogPath = path.join(__dirname, "data_catalog.json");
  if (!fs.existsSync(catalogPath)) return;
  let catalog;
  try {
    catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
  } catch {
    return;
  }

  const insertBiz = db.prepare(`
    INSERT OR IGNORE INTO businesses (
      id, user_id, name, category, owner, seller_photo, image, gallery_json,
      description, phone, whatsapp, email, village, mandal, district, address, maps_url,
      opening_time, closing_time, experience, services_json, rating, approved, sample,
      supports_home_delivery, supports_self_pickup, delivery_charge, free_delivery, free_delivery_above, created_at
    ) VALUES (?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, '', '08:00', '20:30', 'Verified local merchant', '[]', ?, 1, 1, 1, 1, ?, 0, ?, ?)
  `);

  const insertProd = db.prepare(`
    INSERT OR IGNORE INTO products (
      id, business_id, name, category, price, original_price, discount_percent, offer_label,
      is_featured, stock_qty, unit, village, description, image, availability, sample, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?)
  `);

  db.exec("BEGIN IMMEDIATE;");
  try {
    for (const b of (catalog.businesses || [])) {
      insertBiz.run(
        b.id, b.name, b.category, b.owner || b.name, b.image || "", b.image || "",
        JSON.stringify([b.image || ""]), b.description || "", b.phone || "9876500000", b.phone || "9876500000",
        b.village || "", b.mandal || b.village || "", b.district || "", b.address || "",
        Number(b.rating || 4.8), Number(b.deliveryCharge ?? 25), Number(b.freeDeliveryAbove ?? 500), now
      );
    }

    for (const p of (catalog.products || [])) {
      insertProd.run(
        p.id, p.businessId, p.name, p.category, Number(p.price),
        Number(p.originalPrice || 0), Number(p.discountPercent || 0), p.offerLabel || "",
        p.isFeatured ? 1 : 0, Number(p.stockQty ?? 25), p.unit || "each",
        p.village || "", p.description || "", p.image || "", now
      );
    }

    if (fs.existsSync(path.join(__dirname, "assets", "catalog", "starter-p207.jpg"))) {
      db.prepare("UPDATE products SET image = 'assets/catalog/starter-p207.jpg' WHERE id = 'p-207' AND image LIKE 'https://images.unsplash.com/photo-1542838132%'").run();
    }
    if (fs.existsSync(path.join(__dirname, "assets", "catalog", "starter-p208.jpg"))) {
      db.prepare("UPDATE products SET image = 'assets/catalog/starter-p208.jpg' WHERE id = 'p-208' AND image LIKE 'https://images.unsplash.com/photo-1610030469%'").run();
    }
    db.exec("COMMIT;");
  } catch (err) {
    try { db.exec("ROLLBACK;"); } catch {}
    throw err;
  }
}

function seedInitialData(db) {
  const now = new Date().toISOString();

  const existingConfig = db.prepare("SELECT key FROM settings WHERE key = ?").get("delivery_config");
  if (!existingConfig) {
    db.prepare("INSERT INTO settings (key, value_json) VALUES (?, ?)").run(
      "delivery_config",
      JSON.stringify({
        defaultDeliveryCharge: 25,
        allowFreeDelivery: true,
        globalFreeDeliveryAbove: 0,
        platformDeliveryNote: "Local village delivery within 5 km."
      })
    );
  }

  const businessCount = db.prepare("SELECT COUNT(*) AS count FROM businesses").get().count;
  if (businessCount === 0) {
    const sampleBusinesses = [
      {
        id: "b-101", userId: "", name: "Lakshmi's Farm Fresh", category: "Vegetables & Fruits",
        owner: "Lakshmi Devi", village: "Kothapalli", mandal: "Kothapalli", district: "East Godavari",
        address: "Main Road, Kothapalli, Andhra Pradesh",
        description: "Seasonal vegetables and fruits, picked fresh from our family farm each morning.",
        phone: "9876543210", whatsapp: "9876543210",
        image: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80",
        rating: 4.9, approved: 1, sample: 1, deliveryCharge: 20, freeDelivery: 0, freeDeliveryAbove: 300
      },
      {
        id: "b-102", userId: "", name: "Ravi General Stores", category: "Grocery",
        owner: "Ravi Kumar", village: "Maddur", mandal: "Maddur", district: "Narayanpet",
        address: "Near the bus stand, Maddur",
        description: "Your friendly neighbourhood store for everyday essentials and household needs.",
        phone: "9876543211", whatsapp: "9876543211",
        image: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80",
        rating: 4.7, approved: 1, sample: 1, deliveryCharge: 0, freeDelivery: 1, freeDeliveryAbove: 0
      },
      {
        id: "b-103", userId: "", name: "Savitri Handloom House", category: "Clothing",
        owner: "Savitri Rao", village: "Chennur", mandal: "Chennur", district: "Mancherial",
        address: "Market Street, Chennur",
        description: "Beautiful handwoven cotton sarees and fabrics, crafted with care by local artisans.",
        phone: "9876543212", whatsapp: "9876543212",
        image: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80",
        rating: 4.8, approved: 1, sample: 1, deliveryCharge: 35, freeDelivery: 0, freeDeliveryAbove: 1000
      },
      {
        id: "b-104", userId: "", name: "Green Sprout Seeds", category: "Agriculture",
        owner: "Mohan Reddy", village: "Kothapalli", mandal: "Kothapalli", district: "East Godavari",
        address: "Farmers' Lane, Kothapalli",
        description: "Trusted local seeds, tools and friendly advice for growing better crops.",
        phone: "9876543213", whatsapp: "9876543213",
        image: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=800&q=80",
        rating: 4.6, approved: 1, sample: 1, deliveryCharge: 30, freeDelivery: 0, freeDeliveryAbove: 500
      },
      {
        id: "b-105", userId: "", name: "Anu's Home Kitchen", category: "Local Food",
        owner: "Anu Kumari", village: "Maddur", mandal: "Maddur", district: "Narayanpet",
        address: "Temple Road, Maddur",
        description: "Homemade pickles, snacks and traditional treats prepared in small batches.",
        phone: "9876543214", whatsapp: "9876543214",
        image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80",
        rating: 4.9, approved: 1, sample: 1, deliveryCharge: 20, freeDelivery: 0, freeDeliveryAbove: 400
      },
      {
        id: "b-106", userId: "", name: "Mani Tailoring Corner", category: "Tailoring",
        owner: "Mani", village: "Chennur", mandal: "Chennur", district: "Mancherial",
        address: "Opposite ZP School, Chennur",
        description: "Alterations and made-to-measure stitching with a careful, personal touch.",
        phone: "9876543215", whatsapp: "9876543215",
        image: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80",
        rating: 4.5, approved: 1, sample: 1, deliveryCharge: 25, freeDelivery: 0, freeDeliveryAbove: 0
      },
      {
        id: "b-demo-seller", userId: "demo-seller", name: "Demo Farm & Market", category: "Agriculture",
        owner: "Demo Seller", village: "Sample Village", mandal: "Demo Mandal", district: "Demo District",
        address: "Demo Market Road, Sample Village",
        description: "A sample seller profile for exploring the marketplace tools.",
        phone: "0000000002", whatsapp: "0000000002", email: "seller.demo@gramamarket.local",
        image: "assets/farming.jpg", sellerPhoto: "assets/farming.jpg",
        openingTime: "08:00", closingTime: "18:00", experience: "3",
        services: ["Fresh seasonal produce", "Local home delivery"],
        rating: 5, approved: 1, sample: 1, deliveryCharge: 25, freeDelivery: 0, freeDeliveryAbove: 500
      }
    ];

    const insertBusiness = db.prepare(`
      INSERT INTO businesses (
        id, user_id, name, category, owner, seller_photo, image, gallery_json, description,
        phone, whatsapp, email, village, mandal, district, address, maps_url,
        opening_time, closing_time, experience, services_json, rating, approved, sample,
        supports_home_delivery, supports_self_pickup, delivery_charge, free_delivery, free_delivery_above, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const b of sampleBusinesses) {
      insertBusiness.run(
        b.id, b.userId, b.name, b.category, b.owner, b.sellerPhoto || b.image, b.image,
        JSON.stringify([b.image]), b.description, b.phone, b.whatsapp, b.email || "",
        b.village, b.mandal || "", b.district || "", b.address, "",
        b.openingTime || "08:00", b.closingTime || "20:00", b.experience || "",
        JSON.stringify(b.services || []), b.rating, b.approved, b.sample,
        1, 1, b.deliveryCharge, b.freeDelivery, b.freeDeliveryAbove, now
      );
    }
  }

  const productCount = db.prepare("SELECT COUNT(*) AS count FROM products").get().count;
  if (productCount === 0) {
    const sampleProducts = [
      { id: "p-201", name: "Fresh Farm Tomatoes", category: "Vegetables & Fruits", price: 35, unit: "per kg", businessId: "b-101", village: "Kothapalli", image: "https://images.unsplash.com/photo-1546094096-0df4bcaaa337?auto=format&fit=crop&w=800&q=80", sample: 1 },
      { id: "p-202", name: "Organic Green Chilli", category: "Vegetables & Fruits", price: 48, unit: "per kg", businessId: "b-101", village: "Kothapalli", image: "https://images.unsplash.com/photo-1588252303782-cb80119abd6d?auto=format&fit=crop&w=800&q=80", sample: 1 },
      { id: "p-203", name: "Handwoven Cotton Saree", category: "Clothing", price: 1250, unit: "each", businessId: "b-103", village: "Chennur", image: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80", sample: 1 },
      { id: "p-204", name: "Traditional Mango Pickle", category: "Local Food", price: 180, unit: "500 g jar", businessId: "b-105", village: "Maddur", image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80", sample: 1 },
      { id: "p-205", name: "Seasonal Groundnuts", category: "Agriculture", price: 90, unit: "per kg", businessId: "b-104", village: "Kothapalli", image: "https://images.unsplash.com/photo-1567892737950-30c4db37cd89?auto=format&fit=crop&w=800&q=80", sample: 1 },
      { id: "p-206", name: "Fresh Curry Leaves", category: "Vegetables & Fruits", price: 20, unit: "per bunch", businessId: "b-101", village: "Kothapalli", image: "https://images.unsplash.com/photo-1600326145359-3a44909d1a39?auto=format&fit=crop&w=800&q=80", sample: 1 },
      { id: "p-207", name: "Daily Essentials Pack", category: "Grocery", price: 299, unit: "per pack", businessId: "b-102", village: "Maddur", image: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80", sample: 1 },
      { id: "p-208", name: "Handmade Jute Basket", category: "Handicrafts", price: 240, unit: "each", businessId: "b-103", village: "Chennur", image: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80", sample: 1 },
      { id: "p-demo-seller", name: "Demo Seasonal Vegetables", category: "Vegetables & Fruits", price: 45, unit: "per kg", businessId: "b-demo-seller", village: "Sample Village", image: "assets/farming.jpg", description: "A sample product for trying seller, customer and delivery features.", sample: 1 }
    ];

    const insertProduct = db.prepare(`
      INSERT INTO products (id, business_id, name, category, price, unit, village, description, image, availability, sample, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);

    for (const p of sampleProducts) {
      insertProduct.run(
        p.id, p.businessId, p.name, p.category, p.price, p.unit, p.village,
        p.description || `Locally offered ${p.name.toLowerCase()} from a village business.`,
        p.image, p.sample, now
      );
    }
  }

  // Enrich starter sample products once with realistic deals, stock, and featured flags
  const starterMerchandising = [
    { id: "p-201", stockQty: 42, originalPrice: 45, discountPercent: 22, offerLabel: "Today's Harvest Deal", isFeatured: 1 },
    { id: "p-203", stockQty: 9, originalPrice: 1490, discountPercent: 16, offerLabel: "Weaver Direct Offer", isFeatured: 1 },
    { id: "p-204", stockQty: 18, originalPrice: 220, discountPercent: 18, offerLabel: "Homemade Special", isFeatured: 1 },
    { id: "p-205", stockQty: 30, originalPrice: 110, discountPercent: 18, offerLabel: "Village Mandi Deal", isFeatured: 0 },
    { id: "p-207", stockQty: 16, originalPrice: 350, discountPercent: 15, offerLabel: "Family Combo Offer", isFeatured: 1 }
  ];
  const updateStarter = db.prepare(`
    UPDATE products
    SET stock_qty = ?, original_price = ?, discount_percent = ?, offer_label = ?, is_featured = ?
    WHERE id = ? AND discount_percent = 0 AND is_featured = 0 AND offer_label = ''
  `);
  for (const item of starterMerchandising) {
    updateStarter.run(item.stockQty, item.originalPrice, item.discountPercent, item.offerLabel, item.isFeatured, item.id);
  }

  seedExpandedCatalog(db, now);

  const demoUsers = [
    {
      id: "demo-admin", username: "admin.demo", name: "Market Demo Admin", phone: "0000000001", email: "admin.demo@gramamarket.local",
      password: "AdminDemo123", role: "admin", village: "Sample Village", district: "Demo District",
      address: "", profilePhoto: "", businessId: "", vehicleType: "", vehicleNumber: "", serviceArea: ""
    },
    {
      id: "demo-seller", username: "seller.demo", name: "Demo Seller", phone: "0000000002", email: "seller.demo@gramamarket.local",
      password: "SellerDemo123", role: "seller", village: "Sample Village", district: "Demo District",
      address: "Demo Market Road, Sample Village", profilePhoto: "assets/farming.jpg", businessId: "b-demo-seller",
      vehicleType: "", vehicleNumber: "", serviceArea: ""
    },
    {
      id: "demo-customer", username: "buyer.demo", name: "Demo Customer", phone: "0000000003", email: "customer.demo@gramamarket.local",
      password: "CustomerDemo123", role: "customer", village: "Sample Village", district: "Demo District",
      address: "Main Street, Near Temple, Sample Village", profilePhoto: "assets/farming.jpg", businessId: "",
      vehicleType: "", vehicleNumber: "", serviceArea: ""
    },
    {
      id: "demo-partner", username: "partner.demo", name: "Raju Delivery Partner", phone: "0000000004", email: "partner.demo@gramamarket.local",
      password: "PartnerDemo123", role: "delivery_partner", village: "Sample Village", district: "Demo District",
      address: "Bus Stand Road, Sample Village", profilePhoto: "assets/farming.jpg", businessId: "",
      vehicleType: "Bike", vehicleNumber: "AP-05-GM-1234", serviceArea: "Sample Village, Kothapalli, Maddur"
    },
    {
      id: "demo-partner-2", username: "suresh.demo", name: "Suresh Village Express", phone: "9876500005", email: "suresh.partner@gramamarket.local",
      password: "PartnerDemo123", role: "delivery_partner", village: "Kothapalli", district: "East Godavari",
      address: "Panchayat Office Road, Kothapalli", profilePhoto: "assets/farming.jpg", businessId: "",
      vehicleType: "Scooter", vehicleNumber: "AP-05-GM-5678", serviceArea: "Kothapalli, Chennur"
    }
  ];

  const findUser = db.prepare("SELECT * FROM users WHERE id = ? OR LOWER(email) = LOWER(?)");
  const insertUser = db.prepare(`
    INSERT INTO users (
      id, username, name, phone, email, password_hash, role, village, district, address,
      profile_photo, business_id, vehicle_type, vehicle_number, service_area,
      is_available, active, partner_approved, is_demo, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 1, 1, ?)
  `);
  const syncDemoUser = db.prepare(`
    UPDATE users
    SET username = ?, email = ?, role = ?, business_id = ?, is_demo = 1, active = 1, partner_approved = 1
    WHERE id = ?
  `);

  for (const u of demoUsers) {
    const existing = findUser.get(u.id, u.email);
    if (!existing) {
      insertUser.run(
        u.id, u.username, u.name, u.phone, u.email, hashPassword(u.password), u.role,
        u.village, u.district, u.address, u.profilePhoto, u.businessId,
        u.vehicleType, u.vehicleNumber, u.serviceArea, now
      );
    } else {
      syncDemoUser.run(u.username, u.email, u.role, u.businessId, existing.id);
      if (!verifyPassword(u.password, existing.password_hash)) {
        db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(u.password), existing.id);
      }
    }
  }

  // Clean sample logins for real end-to-end marketplace testing (is_demo = 0)
  const sampleUsers = [
    {
      id: "sample-admin", username: "admin", name: "Grama Market Admin", phone: "9000000004", email: "admin@gramamarket.local",
      password: "12345678", role: "admin", village: "Kothapalli", district: "East Godavari",
      address: "", profilePhoto: "", businessId: "", vehicleType: "", vehicleNumber: "", serviceArea: ""
    },
    {
      id: "sample-seller", username: "seller", name: "Lakshmi Narayana", phone: "9000000002", email: "seller@gramamarket.local",
      password: "12345678", role: "seller", village: "Kothapalli", district: "East Godavari",
      address: "Main Road, Kothapalli", profilePhoto: "assets/farming.jpg", businessId: "b-101",
      vehicleType: "", vehicleNumber: "", serviceArea: ""
    },
    {
      id: "sample-customer", username: "buyer", name: "Sample Buyer", phone: "9000000001", email: "buyer@gramamarket.local",
      password: "12345678", role: "customer", village: "Kothapalli", district: "East Godavari",
      address: "Main Road, House 12, Kothapalli", profilePhoto: "assets/farming.jpg", businessId: "",
      vehicleType: "", vehicleNumber: "", serviceArea: ""
    },
    {
      id: "sample-partner", username: "partner", name: "Ravi Delivery Partner", phone: "9000000003", email: "partner@gramamarket.local",
      password: "12345678", role: "delivery_partner", village: "Kothapalli", district: "East Godavari",
      address: "Bus Stand Road, Kothapalli", profilePhoto: "assets/farming.jpg", businessId: "",
      vehicleType: "Bike", vehicleNumber: "AP-05-GM-9003", serviceArea: "Kothapalli, Maddur, Chennur"
    }
  ];

  const insertSampleUser = db.prepare(`
    INSERT INTO users (
      id, username, name, phone, email, password_hash, role, village, district, address,
      profile_photo, business_id, vehicle_type, vehicle_number, service_area,
      is_available, active, partner_approved, is_demo, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 1, 0, ?)
  `);
  const syncSampleUser = db.prepare(`
    UPDATE users
    SET username = ?, email = ?, role = ?, business_id = ?, is_demo = 0, active = 1, partner_approved = 1
    WHERE id = ?
  `);

  for (const u of sampleUsers) {
    const existing = findUser.get(u.id, u.email);
    if (!existing) {
      insertSampleUser.run(
        u.id, u.username, u.name, u.phone, u.email, hashPassword(u.password), u.role,
        u.village, u.district, u.address, u.profilePhoto, u.businessId,
        u.vehicleType, u.vehicleNumber, u.serviceArea, now
      );
    } else {
      syncSampleUser.run(u.username, u.email, u.role, u.businessId, existing.id);
      if (!verifyPassword(u.password, existing.password_hash)) {
        db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(u.password), existing.id);
      }
    }
  }
  db.prepare("UPDATE businesses SET user_id = 'sample-seller' WHERE id = 'b-101' AND (user_id = '' OR user_id IS NULL)").run();

  db.prepare("UPDATE orders SET is_demo = 1 WHERE id LIKE 'ord-seed-%' OR customer_id = 'demo-customer'").run();

  const addrCount = db.prepare("SELECT COUNT(*) AS count FROM customer_addresses WHERE user_id = 'demo-customer'").get().count;
  if (addrCount === 0) {
    db.prepare(`
      INSERT INTO customer_addresses (id, user_id, label, recipient_name, phone, village, address, landmark, instructions, is_default, created_at)
      VALUES (?, 'demo-customer', 'Home', 'Demo Customer', '0000000003', 'Sample Village', 'Main Street, House 14', 'Near Ramalayam Temple', 'Call on arrival', 1, ?)
    `).run("addr-demo-1", now);
  }
}

function serializeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username || "",
    name: row.name,
    phone: row.phone,
    email: row.email || "",
    role: row.role,
    isDemo: row.is_demo === 1,
    village: row.village || "",
    district: row.district || "",
    address: row.address || "",
    profilePhoto: row.profile_photo || "",
    businessId: row.business_id || "",
    vehicleType: row.vehicle_type || "",
    vehicleNumber: row.vehicle_number || "",
    serviceArea: row.service_area || "",
    isAvailable: row.is_available !== 0,
    active: row.active !== 0,
    partnerApproved: row.partner_approved !== 0,
    createdAt: row.created_at
  };
}

function serializeBusiness(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id || "",
    name: row.name,
    category: row.category,
    owner: row.owner,
    sellerPhoto: row.seller_photo || row.image || "",
    image: row.image || "",
    gallery: safeJsonParse(row.gallery_json, []),
    description: row.description || "",
    phone: row.phone || "",
    whatsapp: row.whatsapp || row.phone || "",
    email: row.email || "",
    village: row.village || "",
    mandal: row.mandal || "",
    district: row.district || "",
    address: row.address || "",
    mapsUrl: row.maps_url || "",
    openingTime: row.opening_time || "",
    closingTime: row.closing_time || "",
    experience: row.experience || "",
    services: safeJsonParse(row.services_json, []),
    rating: Number(row.rating || 5),
    approved: row.approved !== 0,
    sample: row.sample === 1,
    supportsHomeDelivery: row.supports_home_delivery !== 0,
    supportsSelfPickup: row.supports_self_pickup !== 0,
    deliveryCharge: Number(row.delivery_charge ?? 0),
    freeDelivery: row.free_delivery === 1,
    freeDeliveryAbove: Number(row.free_delivery_above ?? 0),
    createdAt: row.created_at
  };
}

function serializeProduct(row) {
  if (!row) return null;
  const price = Number(row.price);
  const originalPrice = Number(row.original_price || 0);
  const discountPercent = Number(row.discount_percent || 0) || (originalPrice > price ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0);
  const stockQty = row.stock_qty === undefined || row.stock_qty === null ? 25 : Math.max(0, Number(row.stock_qty));
  return {
    id: row.id,
    businessId: row.business_id,
    name: row.name,
    category: row.category,
    price,
    originalPrice: originalPrice > price ? originalPrice : 0,
    discountPercent: Math.max(0, Math.min(90, discountPercent)),
    offerLabel: row.offer_label || "",
    isFeatured: row.is_featured === 1,
    stockQty,
    unit: row.unit || "each",
    village: row.village || "",
    description: row.description || "",
    image: row.image || "",
    availability: row.availability !== 0 && stockQty > 0,
    sample: row.sample === 1,
    createdAt: row.created_at
  };
}

function serializeOrder(row, db, viewerRole = "", viewerUserId = "") {
  if (!row) return null;
  const partner = row.delivery_partner_id
    ? serializeUser(db.prepare("SELECT * FROM users WHERE id = ?").get(row.delivery_partner_id))
    : null;
  const business = db.prepare("SELECT id, name, owner, phone, whatsapp, village, address, maps_url FROM businesses WHERE id = ?").get(row.business_id);
  const product = row.product_id
    ? db.prepare("SELECT image FROM products WHERE id = ?").get(row.product_id)
    : null;
  const delivReq = db.prepare("SELECT * FROM delivery_requests WHERE order_id = ?").get(row.id);
  const orderItemsRows = db.prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY created_at ASC").all(row.id);
  const codRow = db.prepare("SELECT * FROM cod_payments WHERE order_id = ?").get(row.id);
  const assignRow = db.prepare("SELECT * FROM delivery_assignments WHERE order_id = ? ORDER BY assigned_at DESC LIMIT 1").get(row.id);
  const includeOtp = viewerRole === "customer" || viewerRole === "admin";
  const maskCustomerForOpenPartner = viewerRole === "delivery_partner" && row.delivery_partner_id !== viewerUserId;
  const parsedItems = orderItemsRows.length
    ? orderItemsRows.map(it => ({
        id: it.id,
        productId: it.product_id || "",
        productName: it.product_name,
        productImage: it.product_image || "assets/farming.jpg",
        unitPrice: Number(it.unit_price || 0),
        quantity: Number(it.quantity || 1),
        lineTotal: Number(it.line_total || 0)
      }))
    : safeJsonParse(row.items_json, []);

  return {
    id: row.id,
    orderNumber: row.order_number,
    orderType: row.order_type || "product_order",
    customerId: row.customer_id,
    businessId: row.business_id,
    businessName: business ? business.name : (row.seller_name || ""),
    sellerName: row.seller_name || (business ? business.owner : ""),
    businessPhone: row.seller_phone || (business ? business.phone : ""),
    sellerPhone: row.seller_phone || (business ? business.phone : ""),
    sellerVillage: row.seller_village || (business ? business.village : ""),
    businessAddress: row.seller_address || (business ? [business.address, business.village].filter(Boolean).join(", ") : ""),
    sellerMapsUrl: row.seller_maps_url || (business ? business.maps_url : ""),
    productId: row.product_id || "",
    productName: row.product_name,
    productImage: row.product_image || (product ? product.image : "") || "assets/farming.jpg",
    unitPrice: Number(row.unit_price || 0),
    quantity: Number(row.quantity || 1),
    quantityLabel: row.quantity_label || String(row.quantity || 1),
    productTotal: Number(row.product_total || 0),
    deliveryCharge: Number(row.delivery_charge || 0),
    totalPrice: Number(row.total_price || 0),
    deliveryOption: row.delivery_option || "home_delivery",
    estimatedDistance: row.estimated_distance || (row.delivery_option === "self_pickup" ? "0 km (Self Pickup)" : "~2.0 km"),
    customerName: maskCustomerForOpenPartner ? "Verified Buyer" : row.customer_name,
    customerPhone: maskCustomerForOpenPartner ? (row.customer_phone ? `••••${String(row.customer_phone).slice(-4)}` : "") : row.customer_phone,
    villageName: row.village_name || "",
    deliveryAddress: maskCustomerForOpenPartner ? (row.village_name ? `${row.village_name} (Full address shown after Accept)` : "Local delivery area") : (row.delivery_address || ""),
    landmark: maskCustomerForOpenPartner ? "" : (row.landmark || ""),
    deliveryInstructions: maskCustomerForOpenPartner ? "" : (row.delivery_instructions || ""),
    message: row.message || "",
    status: row.status,
    sellerDecision: row.seller_decision || "pending",
    rejectionReason: row.rejection_reason || "",
    deliveryPartnerId: row.delivery_partner_id || "",
    deliveryPartner: partner ? {
      id: partner.id,
      name: partner.name,
      phone: partner.phone,
      vehicleType: partner.vehicleType,
      vehicleNumber: partner.vehicleNumber,
      village: partner.village
    } : null,
    partnerAcceptance: row.partner_acceptance || "unassigned",
    deliveryRequest: delivReq ? {
      id: delivReq.id,
      requestStatus: delivReq.request_status,
      assignedPartnerId: delivReq.assigned_partner_id || "",
      createdAt: delivReq.created_at,
      updatedAt: delivReq.updated_at
    } : null,
    deliveryFailureReason: row.delivery_failure_reason || "",
    paymentMethod: row.payment_method || "cod",
    paymentStatus: row.payment_status || "pending_cod",
    paymentRef: row.payment_ref || "",
    items: parsedItems,
    codPayment: codRow ? {
      id: codRow.id,
      amount: Number(codRow.amount || 0),
      paymentMethod: codRow.payment_method || "COD",
      collectionStatus: codRow.collection_status || "pending",
      collectedAt: codRow.collected_at || "",
      collectedByPartnerId: codRow.collected_by_partner_id || ""
    } : {
      id: "",
      amount: Number(row.total_price || 0),
      paymentMethod: "COD",
      collectionStatus: row.payment_status === "cod_collected" ? "collected" : "pending",
      collectedAt: row.cod_collected_at || "",
      collectedByPartnerId: row.delivery_partner_id || ""
    },
    assignment: assignRow ? {
      id: assignRow.id,
      partnerId: assignRow.partner_id,
      status: assignRow.status,
      assignedAt: assignRow.assigned_at,
      acceptedAt: assignRow.accepted_at || "",
      completedAt: assignRow.completed_at || ""
    } : null,
    deliveredAt: row.delivered_at || "",
    codCollectedAt: row.cod_collected_at || "",
    customerLat: !maskCustomerForOpenPartner && row.customer_lat !== null && row.customer_lat !== undefined ? Number(row.customer_lat) : null,
    customerLng: !maskCustomerForOpenPartner && row.customer_lng !== null && row.customer_lng !== undefined ? Number(row.customer_lng) : null,
    sellerLat: row.seller_lat !== null && row.seller_lat !== undefined ? Number(row.seller_lat) : null,
    sellerLng: row.seller_lng !== null && row.seller_lng !== undefined ? Number(row.seller_lng) : null,
    partnerLat: row.partner_lat !== null && row.partner_lat !== undefined ? Number(row.partner_lat) : null,
    partnerLng: row.partner_lng !== null && row.partner_lng !== undefined ? Number(row.partner_lng) : null,
    partnerAccuracy: row.partner_accuracy !== null && row.partner_accuracy !== undefined ? Number(row.partner_accuracy) : null,
    partnerHeading: row.partner_heading !== null && row.partner_heading !== undefined ? Number(row.partner_heading) : null,
    partnerSpeed: row.partner_speed !== null && row.partner_speed !== undefined ? Number(row.partner_speed) : null,
    partnerLocationUpdatedAt: row.partner_location_updated_at || "",
    trackingActive: row.tracking_active === 1,
    remainingDistanceKm: row.remaining_distance_km !== null && row.remaining_distance_km !== undefined ? Number(row.remaining_distance_km) : null,
    etaMinutes: row.eta_minutes !== null && row.eta_minutes !== undefined ? Number(row.eta_minutes) : null,
    deliveryOtp: includeOtp ? (row.delivery_otp || "") : "",
    deliveryOtpVerified: row.delivery_otp_verified === 1,
    locationHistory: safeJsonParse(row.location_history_json, []),
    statusHistory: safeJsonParse(row.status_history_json, []),
    isDemo: row.is_demo === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function serializeNotification(row) {
  return {
    id: row.id,
    userId: row.user_id,
    orderId: row.order_id || "",
    title: row.title,
    titleTe: row.title_te || row.title,
    message: row.message,
    messageTe: row.message_te || row.message,
    type: row.type || "order",
    isRead: row.is_read === 1,
    createdAt: row.created_at
  };
}

module.exports = {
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
};
