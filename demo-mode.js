(function () {
  "use strict";

  const STORAGE_KEY = "gramamarket_static_demo_v1";

  const DEMO_CREDENTIALS = {
    customer: {
      id: "demo-customer",
      role: "customer",
      username: "buyer.demo",
      name: "Demo Customer",
      phone: "0000000003",
      email: "customer.demo@gramamarket.local",
      password: "CustomerDemo123",
      village: "Sample Village",
      district: "Demo District",
      address: "Main Street, Near Temple, Sample Village",
      profilePhoto: "assets/farming.jpg",
      businessId: "",
      vehicleType: "",
      vehicleNumber: "",
      serviceArea: "",
      isDemo: true
    },
    seller: {
      id: "demo-seller",
      role: "seller",
      username: "seller.demo",
      name: "Demo Seller",
      phone: "0000000002",
      email: "seller.demo@gramamarket.local",
      password: "SellerDemo123",
      village: "Sample Village",
      district: "Demo District",
      address: "Demo Market Road, Sample Village",
      profilePhoto: "assets/farming.jpg",
      businessId: "b-demo-seller",
      vehicleType: "",
      vehicleNumber: "",
      serviceArea: "",
      isDemo: true
    },
    delivery_partner: {
      id: "demo-partner",
      role: "delivery_partner",
      username: "partner.demo",
      name: "Raju Delivery Partner",
      phone: "0000000004",
      email: "partner.demo@gramamarket.local",
      password: "PartnerDemo123",
      village: "Sample Village",
      district: "Demo District",
      address: "Bus Stand Road, Sample Village",
      profilePhoto: "assets/farming.jpg",
      businessId: "",
      vehicleType: "Bike",
      vehicleNumber: "AP-05-GM-1234",
      serviceArea: "Sample Village, Kothapalli, Maddur",
      isDemo: true
    },
    admin: {
      id: "demo-admin",
      role: "admin",
      username: "admin.demo",
      name: "Market Demo Admin",
      phone: "0000000001",
      email: "admin.demo@gramamarket.local",
      password: "AdminDemo123",
      village: "Sample Village",
      district: "Demo District",
      address: "",
      profilePhoto: "",
      businessId: "",
      vehicleType: "",
      vehicleNumber: "",
      serviceArea: "",
      isDemo: true
    }
  };

  const EXTRA_SEEDED_USERS = [
    {
      id: "demo-partner-2",
      role: "delivery_partner",
      username: "suresh.demo",
      name: "Suresh Village Express",
      phone: "9876500005",
      email: "suresh.partner@gramamarket.local",
      password: "PartnerDemo123",
      village: "Kothapalli",
      district: "East Godavari",
      address: "Panchayat Office Road, Kothapalli",
      profilePhoto: "assets/farming.jpg",
      businessId: "",
      vehicleType: "Scooter",
      vehicleNumber: "AP-05-GM-5678",
      serviceArea: "Kothapalli, Chennur",
      isDemo: true
    },
    {
      id: "sample-customer",
      role: "customer",
      username: "buyer",
      name: "Sample Buyer",
      phone: "9000000001",
      email: "buyer@gramamarket.local",
      password: "12345678",
      village: "Kothapalli",
      district: "East Godavari",
      address: "Main Road, House 12, Kothapalli",
      profilePhoto: "assets/farming.jpg",
      businessId: "",
      vehicleType: "",
      vehicleNumber: "",
      serviceArea: "",
      isDemo: false
    },
    {
      id: "sample-seller",
      role: "seller",
      username: "seller",
      name: "Lakshmi Narayana",
      phone: "9000000002",
      email: "seller@gramamarket.local",
      password: "12345678",
      village: "Kothapalli",
      district: "East Godavari",
      address: "Main Road, Kothapalli",
      profilePhoto: "assets/farming.jpg",
      businessId: "b-101",
      vehicleType: "",
      vehicleNumber: "",
      serviceArea: "",
      isDemo: false
    },
    {
      id: "sample-partner",
      role: "delivery_partner",
      username: "partner",
      name: "Ravi Delivery Partner",
      phone: "9000000003",
      email: "partner@gramamarket.local",
      password: "12345678",
      village: "Kothapalli",
      district: "East Godavari",
      address: "Bus Stand Road, Kothapalli",
      profilePhoto: "assets/farming.jpg",
      businessId: "",
      vehicleType: "Bike",
      vehicleNumber: "AP-05-GM-9003",
      serviceArea: "Kothapalli, Maddur, Chennur",
      isDemo: false
    },
    {
      id: "sample-admin",
      role: "admin",
      username: "admin",
      name: "Grama Market Admin",
      phone: "9000000004",
      email: "admin@gramamarket.local",
      password: "12345678",
      village: "Kothapalli",
      district: "East Godavari",
      address: "",
      profilePhoto: "",
      businessId: "",
      vehicleType: "",
      vehicleNumber: "",
      serviceArea: "",
      isDemo: false
    }
  ];

  const STARTER_BUSINESSES = [
    {
      id: "b-101", userId: "sample-seller", name: "Lakshmi's Farm Fresh", category: "Vegetables & Fruits",
      owner: "Lakshmi Devi", village: "Kothapalli", mandal: "Kothapalli", district: "East Godavari",
      address: "Main Road, Kothapalli, Andhra Pradesh",
      description: "Seasonal vegetables and fruits, picked fresh from our family farm each morning.",
      phone: "9876543210", whatsapp: "9876543210", email: "",
      image: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80",
      sellerPhoto: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80",
      gallery: ["https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80"],
      openingTime: "08:00", closingTime: "20:00", experience: "", services: [],
      rating: 4.9, approved: true, sample: true, supportsHomeDelivery: true, supportsSelfPickup: true,
      deliveryCharge: 20, freeDelivery: false, freeDeliveryAbove: 300
    },
    {
      id: "b-102", userId: "", name: "Ravi General Stores", category: "Grocery",
      owner: "Ravi Kumar", village: "Maddur", mandal: "Maddur", district: "Narayanpet",
      address: "Near the bus stand, Maddur",
      description: "Your friendly neighbourhood store for everyday essentials and household needs.",
      phone: "9876543211", whatsapp: "9876543211", email: "",
      image: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80",
      sellerPhoto: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80",
      gallery: ["https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80"],
      openingTime: "08:00", closingTime: "20:00", experience: "", services: [],
      rating: 4.7, approved: true, sample: true, supportsHomeDelivery: true, supportsSelfPickup: true,
      deliveryCharge: 0, freeDelivery: true, freeDeliveryAbove: 0
    },
    {
      id: "b-103", userId: "", name: "Savitri Handloom House", category: "Clothing",
      owner: "Savitri Rao", village: "Chennur", mandal: "Chennur", district: "Mancherial",
      address: "Market Street, Chennur",
      description: "Beautiful handwoven cotton sarees and fabrics, crafted with care by local artisans.",
      phone: "9876543212", whatsapp: "9876543212", email: "",
      image: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80",
      sellerPhoto: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80",
      gallery: ["https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80"],
      openingTime: "08:00", closingTime: "20:00", experience: "", services: [],
      rating: 4.8, approved: true, sample: true, supportsHomeDelivery: true, supportsSelfPickup: true,
      deliveryCharge: 35, freeDelivery: false, freeDeliveryAbove: 1000
    },
    {
      id: "b-104", userId: "", name: "Green Sprout Seeds", category: "Agriculture",
      owner: "Mohan Reddy", village: "Kothapalli", mandal: "Kothapalli", district: "East Godavari",
      address: "Farmers' Lane, Kothapalli",
      description: "Trusted local seeds, tools and friendly advice for growing better crops.",
      phone: "9876543213", whatsapp: "9876543213", email: "",
      image: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=800&q=80",
      sellerPhoto: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=800&q=80",
      gallery: ["https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=800&q=80"],
      openingTime: "08:00", closingTime: "20:00", experience: "", services: [],
      rating: 4.6, approved: true, sample: true, supportsHomeDelivery: true, supportsSelfPickup: true,
      deliveryCharge: 30, freeDelivery: false, freeDeliveryAbove: 500
    },
    {
      id: "b-105", userId: "", name: "Anu's Home Kitchen", category: "Local Food",
      owner: "Anu Kumari", village: "Maddur", mandal: "Maddur", district: "Narayanpet",
      address: "Temple Road, Maddur",
      description: "Homemade pickles, snacks and traditional treats prepared in small batches.",
      phone: "9876543214", whatsapp: "9876543214", email: "",
      image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80",
      sellerPhoto: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80",
      gallery: ["https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80"],
      openingTime: "08:00", closingTime: "20:00", experience: "", services: [],
      rating: 4.9, approved: true, sample: true, supportsHomeDelivery: true, supportsSelfPickup: true,
      deliveryCharge: 20, freeDelivery: false, freeDeliveryAbove: 400
    },
    {
      id: "b-106", userId: "", name: "Mani Tailoring Corner", category: "Tailoring",
      owner: "Mani", village: "Chennur", mandal: "Chennur", district: "Mancherial",
      address: "Opposite ZP School, Chennur",
      description: "Alterations and made-to-measure stitching with a careful, personal touch.",
      phone: "9876543215", whatsapp: "9876543215", email: "",
      image: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80",
      sellerPhoto: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80",
      gallery: ["https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80"],
      openingTime: "08:00", closingTime: "20:00", experience: "", services: [],
      rating: 4.5, approved: true, sample: true, supportsHomeDelivery: true, supportsSelfPickup: true,
      deliveryCharge: 25, freeDelivery: false, freeDeliveryAbove: 0
    },
    {
      id: "b-demo-seller", userId: "demo-seller", name: "Demo Farm & Market", category: "Agriculture",
      owner: "Demo Seller", village: "Sample Village", mandal: "Demo Mandal", district: "Demo District",
      address: "Demo Market Road, Sample Village",
      description: "A sample seller profile for exploring the marketplace tools.",
      phone: "0000000002", whatsapp: "0000000002", email: "seller.demo@gramamarket.local",
      image: "assets/farming.jpg", sellerPhoto: "assets/farming.jpg",
      gallery: ["assets/farming.jpg"],
      openingTime: "08:00", closingTime: "18:00", experience: "3",
      services: ["Fresh seasonal produce", "Local home delivery"],
      rating: 5, approved: true, sample: true, supportsHomeDelivery: true, supportsSelfPickup: true,
      deliveryCharge: 25, freeDelivery: false, freeDeliveryAbove: 500
    }
  ];

  const STARTER_PRODUCTS = [
    { id: "p-201", name: "Fresh Farm Tomatoes", category: "Vegetables & Fruits", price: 35, originalPrice: 45, discountPercent: 22, offerLabel: "Today's Harvest Deal", isFeatured: true, stockQty: 42, unit: "per kg", businessId: "b-101", village: "Kothapalli", image: "https://images.unsplash.com/photo-1546094096-0df4bcaaa337?auto=format&fit=crop&w=800&q=80", availability: true, sample: true },
    { id: "p-202", name: "Organic Green Chilli", category: "Vegetables & Fruits", price: 48, originalPrice: 0, discountPercent: 0, offerLabel: "", isFeatured: false, stockQty: 25, unit: "per kg", businessId: "b-101", village: "Kothapalli", image: "https://images.unsplash.com/photo-1588252303782-cb80119abd6d?auto=format&fit=crop&w=800&q=80", availability: true, sample: true },
    { id: "p-203", name: "Handwoven Cotton Saree", category: "Clothing", price: 1250, originalPrice: 1490, discountPercent: 16, offerLabel: "Weaver Direct Offer", isFeatured: true, stockQty: 9, unit: "each", businessId: "b-103", village: "Chennur", image: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80", availability: true, sample: true },
    { id: "p-204", name: "Traditional Mango Pickle", category: "Local Food", price: 180, originalPrice: 220, discountPercent: 18, offerLabel: "Homemade Special", isFeatured: true, stockQty: 18, unit: "500 g jar", businessId: "b-105", village: "Maddur", image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80", availability: true, sample: true },
    { id: "p-205", name: "Seasonal Groundnuts", category: "Agriculture", price: 90, originalPrice: 110, discountPercent: 18, offerLabel: "Village Mandi Deal", isFeatured: false, stockQty: 30, unit: "per kg", businessId: "b-104", village: "Kothapalli", image: "https://images.unsplash.com/photo-1567892737950-30c4db37cd89?auto=format&fit=crop&w=800&q=80", availability: true, sample: true },
    { id: "p-206", name: "Fresh Curry Leaves", category: "Vegetables & Fruits", price: 20, originalPrice: 0, discountPercent: 0, offerLabel: "", isFeatured: false, stockQty: 25, unit: "per bunch", businessId: "b-101", village: "Kothapalli", image: "https://images.unsplash.com/photo-1600326145359-3a44909d1a39?auto=format&fit=crop&w=800&q=80", availability: true, sample: true },
    { id: "p-207", name: "Daily Essentials Pack", category: "Grocery", price: 299, originalPrice: 350, discountPercent: 15, offerLabel: "Family Combo Offer", isFeatured: true, stockQty: 16, unit: "per pack", businessId: "b-102", village: "Maddur", image: "assets/catalog/starter-p207.jpg", availability: true, sample: true },
    { id: "p-208", name: "Handmade Jute Basket", category: "Handicrafts", price: 240, originalPrice: 0, discountPercent: 0, offerLabel: "", isFeatured: false, stockQty: 25, unit: "each", businessId: "b-103", village: "Chennur", image: "assets/catalog/starter-p208.jpg", availability: true, sample: true },
    { id: "p-demo-seller", name: "Demo Seasonal Vegetables", category: "Vegetables & Fruits", price: 45, originalPrice: 0, discountPercent: 0, offerLabel: "", isFeatured: false, stockQty: 25, unit: "per kg", businessId: "b-demo-seller", village: "Sample Village", image: "assets/farming.jpg", description: "A sample product for trying seller, customer and delivery features.", availability: true, sample: true }
  ];

  let catalogCache = null;

  function clone(val) {
    return JSON.parse(JSON.stringify(val));
  }

  function uid(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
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

  function buildSeededUsers() {
    const now = new Date().toISOString();
    return [
      DEMO_CREDENTIALS.admin,
      DEMO_CREDENTIALS.seller,
      DEMO_CREDENTIALS.customer,
      DEMO_CREDENTIALS.delivery_partner,
      ...EXTRA_SEEDED_USERS
    ].map(u => ({
      ...clone(u),
      isAvailable: true,
      active: true,
      partnerApproved: true,
      createdAt: now
    }));
  }

  function buildSeededOrders() {
    const now = new Date().toISOString();
    const earlier = new Date(Date.now() - 45 * 60 * 1000).toISOString();
    return [
      {
        id: "ord-seed-1001",
        orderNumber: "GM-1001",
        orderType: "product_order",
        customerId: "demo-customer",
        businessId: "b-demo-seller",
        businessName: "Demo Farm & Market",
        productId: "p-demo-seller",
        productName: "Demo Seasonal Vegetables",
        productImage: "assets/farming.jpg",
        sellerName: "Demo Seller",
        sellerPhone: "0000000002",
        sellerVillage: "Sample Village",
        sellerAddress: "Demo Market Road, Sample Village",
        sellerMapsUrl: "",
        quantity: 2,
        quantityLabel: "2 × per kg",
        deliveryOption: "home_delivery",
        estimatedDistance: "~1.2 km (Same village)",
        customerName: "Demo Customer",
        customerPhone: "0000000003",
        villageName: "Sample Village",
        deliveryAddress: "Main Street, Near Temple, Sample Village",
        landmark: "Near Ramalayam Temple",
        deliveryInstructions: "Call when near the temple gate",
        message: "Please pick fresh morning stock.",
        unitPrice: 45,
        productTotal: 90,
        deliveryCharge: 25,
        totalPrice: 115,
        paymentMethod: "cod",
        paymentStatus: "cod_pending",
        paymentRef: "",
        status: "Out for Delivery",
        sellerStatus: "accepted",
        rejectionReason: "",
        deliveryPartnerId: "demo-partner",
        deliveryPartner: {
          id: "demo-partner",
          name: "Raju Delivery Partner",
          phone: "0000000004",
          vehicleType: "Bike",
          vehicleNumber: "AP-05-GM-1234",
          serviceArea: "Sample Village, Kothapalli, Maddur"
        },
        deliveryPartnerStatus: "accepted",
        deliveryFailureReason: "",
        deliveryOtp: "4829",
        deliveryOtpVerified: false,
        trackingActive: true,
        partnerLat: 17.6865,
        partnerLng: 83.2165,
        customerLat: 17.6902,
        customerLng: 83.2212,
        sellerLat: 17.6845,
        sellerLng: 83.2141,
        remainingDistanceKm: 0.65,
        etaMinutes: 4,
        partnerLocationUpdatedAt: now,
        isDemo: true,
        statusHistory: [
          { status: "Order Placed", note: "Customer placed a home delivery order.", actorRole: "customer", actorName: "Demo Customer", at: earlier },
          { status: "Seller Confirmed", note: "Seller confirmed the order.", actorRole: "seller", actorName: "Demo Seller", at: earlier },
          { status: "Delivery Partner Assigned", note: "Assigned to Raju Delivery Partner.", actorRole: "seller", actorName: "Demo Seller", at: earlier },
          { status: "Delivery Accepted", note: "Raju accepted the delivery.", actorRole: "delivery_partner", actorName: "Raju Delivery Partner", at: earlier },
          { status: "Preparing Order", note: "Packing fresh produce.", actorRole: "seller", actorName: "Demo Seller", at: earlier },
          { status: "Ready for Pickup", note: "Ready at shop counter.", actorRole: "seller", actorName: "Demo Seller", at: earlier },
          { status: "Picked Up", note: "Partner picked up parcel.", actorRole: "delivery_partner", actorName: "Raju Delivery Partner", at: earlier },
          { status: "Out for Delivery", note: "Partner is on the way to Sample Village.", actorRole: "delivery_partner", actorName: "Raju Delivery Partner", at: now }
        ],
        createdAt: earlier,
        updatedAt: now
      },
      {
        id: "ord-seed-1002",
        orderNumber: "GM-1002",
        orderType: "product_order",
        customerId: "demo-customer",
        businessId: "b-102",
        businessName: "Ravi General Stores",
        productId: "p-207",
        productName: "Daily Essentials Pack",
        productImage: "assets/catalog/starter-p207.jpg",
        sellerName: "Ravi Kumar",
        sellerPhone: "9876543211",
        sellerVillage: "Maddur",
        sellerAddress: "Near the bus stand, Maddur",
        sellerMapsUrl: "",
        quantity: 1,
        quantityLabel: "1 × per pack",
        deliveryOption: "self_pickup",
        estimatedDistance: "0 km (Self Pickup)",
        customerName: "Demo Customer",
        customerPhone: "0000000003",
        villageName: "Maddur",
        deliveryAddress: "Self Pickup from Shop",
        landmark: "Shop Counter",
        deliveryInstructions: "",
        message: "Will collect around 5 PM.",
        unitPrice: 299,
        productTotal: 299,
        deliveryCharge: 0,
        totalPrice: 299,
        paymentMethod: "cod",
        paymentStatus: "cod_pending",
        paymentRef: "",
        status: "Ready for Pickup",
        sellerStatus: "accepted",
        rejectionReason: "",
        deliveryPartnerId: "",
        deliveryPartner: null,
        deliveryPartnerStatus: "",
        deliveryFailureReason: "",
        deliveryOtp: "6194",
        deliveryOtpVerified: false,
        trackingActive: false,
        partnerLat: null,
        partnerLng: null,
        customerLat: null,
        customerLng: null,
        sellerLat: null,
        sellerLng: null,
        remainingDistanceKm: null,
        etaMinutes: null,
        partnerLocationUpdatedAt: "",
        isDemo: true,
        statusHistory: [
          { status: "Order Placed", note: "Customer placed a self pickup order.", actorRole: "customer", actorName: "Demo Customer", at: earlier },
          { status: "Seller Confirmed", note: "Order confirmed for self pickup.", actorRole: "admin", actorName: "System", at: earlier },
          { status: "Ready for Pickup", note: "Packed and ready for collection.", actorRole: "admin", actorName: "System", at: now }
        ],
        createdAt: earlier,
        updatedAt: now
      }
    ];
  }

  function buildSeededNotifications() {
    const now = new Date().toISOString();
    return [
      {
        id: "notif-demo-1",
        userId: "demo-customer",
        orderId: "ord-seed-1001",
        title: "Out for Delivery (GM-1001)",
        titleTe: "డెలివరీ కోసం బయలుదేరింది (GM-1001)",
        message: "Raju Delivery Partner is on the way with Demo Seasonal Vegetables.",
        messageTe: "రాజు డెలివరీ పార్ట్నర్ మీ ఆర్డర్‌తో వస్తున్నారు.",
        type: "order",
        isRead: false,
        createdAt: now
      },
      {
        id: "notif-demo-2",
        userId: "demo-seller",
        orderId: "ord-seed-1001",
        title: "Active Demo Order (GM-1001)",
        titleTe: "యాక్టివ్ డెమో ఆర్డర్ (GM-1001)",
        message: "Demo Customer ordered 2 × Demo Seasonal Vegetables.",
        messageTe: "డెమో కస్టమర్ 2 × డెమో సీజనల్ కూరగాయలు ఆర్డర్ చేశారు.",
        type: "order",
        isRead: false,
        createdAt: now
      },
      {
        id: "notif-demo-3",
        userId: "demo-partner",
        orderId: "ord-seed-1001",
        title: "Delivery Assigned (GM-1001)",
        titleTe: "డెలివరీ కేటాయించబడింది (GM-1001)",
        message: "Deliver Demo Seasonal Vegetables to Demo Customer in Sample Village.",
        messageTe: "శాంపిల్ విలేజ్‌లో డెమో కస్టమర్‌కు ఆర్డర్ డెలివరీ చేయండి.",
        type: "delivery",
        isRead: false,
        createdAt: now
      }
    ];
  }

  async function loadCatalog() {
    if (catalogCache) return catalogCache;
    try {
      const res = await fetch("./data_catalog.json");
      if (res.ok) {
        catalogCache = await res.json();
        return catalogCache;
      }
    } catch {}
    catalogCache = { businesses: [], products: [] };
    return catalogCache;
  }

  function createInitialState(catalog) {
    const now = new Date().toISOString();
    const businesses = clone(STARTER_BUSINESSES);
    const bizIds = new Set(businesses.map(b => b.id));
    for (const b of (catalog.businesses || [])) {
      if (bizIds.has(b.id)) continue;
      bizIds.add(b.id);
      businesses.push({
        id: b.id,
        userId: "",
        name: b.name,
        category: b.category,
        owner: b.owner || b.name,
        sellerPhoto: b.image || "",
        image: b.image || "",
        gallery: [b.image || ""],
        description: b.description || "",
        phone: b.phone || "9876500000",
        whatsapp: b.phone || "9876500000",
        email: "",
        village: b.village || "",
        mandal: b.mandal || b.village || "",
        district: b.district || "",
        address: b.address || "",
        mapsUrl: "",
        openingTime: "08:00",
        closingTime: "20:30",
        experience: "Verified local merchant",
        services: [],
        rating: Number(b.rating || 4.8),
        approved: true,
        sample: true,
        supportsHomeDelivery: true,
        supportsSelfPickup: true,
        deliveryCharge: Number(b.deliveryCharge ?? 25),
        freeDelivery: false,
        freeDeliveryAbove: Number(b.freeDeliveryAbove ?? 500),
        createdAt: now
      });
    }

    const products = clone(STARTER_PRODUCTS).map(p => ({
      ...p,
      description: p.description || `Locally offered ${p.name.toLowerCase()} from a village business.`,
      createdAt: now
    }));
    const prodIds = new Set(products.map(p => p.id));
    for (const p of (catalog.products || [])) {
      if (prodIds.has(p.id)) continue;
      prodIds.add(p.id);
      products.push({
        id: p.id,
        businessId: p.businessId,
        name: p.name,
        category: p.category,
        price: Number(p.price),
        originalPrice: Number(p.originalPrice || 0),
        discountPercent: Number(p.discountPercent || 0),
        offerLabel: p.offerLabel || "",
        isFeatured: Boolean(p.isFeatured),
        stockQty: Number(p.stockQty ?? 25),
        unit: p.unit || "each",
        village: p.village || "",
        description: p.description || `Locally offered ${String(p.name || "").toLowerCase()} from a village business.`,
        image: p.image || "",
        availability: true,
        sample: true,
        createdAt: now
      });
    }

    return {
      version: 1,
      users: buildSeededUsers(),
      sessions: {},
      businesses,
      products,
      orders: buildSeededOrders(),
      addresses: [
        {
          id: "addr-demo-1",
          userId: "demo-customer",
          label: "Home",
          recipientName: "Demo Customer",
          phone: "0000000003",
          village: "Sample Village",
          address: "Main Street, House 14",
          landmark: "Near Ramalayam Temple",
          instructions: "Call on arrival",
          isDefault: true,
          createdAt: now
        }
      ],
      cartItems: [],
      favorites: { "demo-customer": ["b-demo-seller"] },
      savedProducts: { "demo-customer": ["p-demo-seller"] },
      reviews: [],
      reports: [],
      supportTickets: [],
      productRequests: [],
      notifications: buildSeededNotifications(),
      orderMessages: {},
      otpCodes: {},
      deliveryConfig: {
        defaultDeliveryCharge: 25,
        allowFreeDelivery: true,
        globalFreeDeliveryAbove: 0
      },
      orderSeq: 1003
    };
  }

  function loadStateSync(catalog) {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.version === 1 && Array.isArray(parsed.users) && Array.isArray(parsed.products)) {
          return parsed;
        }
      }
    } catch {}
    const fresh = createInitialState(catalog);
    saveState(fresh);
    return fresh;
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }

  function sanitizeUser(u) {
    if (!u) return null;
    const copy = clone(u);
    delete copy.password;
    return copy;
  }

  function createToken(state, userId) {
    const token = `demo-tok-${uid("s")}`;
    state.sessions[token] = userId;
    saveState(state);
    return token;
  }

  function findUsersByIdentity(state, rawIdentity, role = "") {
    let identity = String(rawIdentity || "").trim().toLowerCase();
    if (!identity) return [];
    const aliasMap = {
      "buyer.demo@gramamarket.local": "customer.demo@gramamarket.local",
      "customer.demo": "buyer.demo",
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
      admin_demo: "admin.demo",
      delivery: "partner",
      customer: "buyer"
    };
    const lookupList = aliasMap[identity] ? [identity, aliasMap[identity]] : [identity];

    const pool = role ? state.users.filter(u => u.role === role) : state.users;
    for (const term of lookupList) {
      const exact = pool.filter(u =>
        String(u.email || "").toLowerCase() === term ||
        String(u.username || "").toLowerCase() === term ||
        String(u.phone || "").toLowerCase() === term
      );
      if (exact.length) return exact;
    }

    const phoneKey = normalizePhoneKey(identity);
    if (phoneKey) {
      const phoneMatches = pool.filter(u => normalizePhoneKey(u.phone) === phoneKey);
      if (phoneMatches.length) return phoneMatches;
    }

    return pool.filter(u => String(u.name || "").trim().toLowerCase() === identity);
  }

  function computeDeliveryCharge(business, deliveryOption, productSubtotal, deliveryConfig) {
    if (deliveryOption === "self_pickup") return 0;
    const subtotal = Number(productSubtotal || 0);
    if (deliveryConfig && deliveryConfig.globalFreeDeliveryAbove > 0 && subtotal >= deliveryConfig.globalFreeDeliveryAbove) {
      return 0;
    }
    if (!business) return Number((deliveryConfig && deliveryConfig.defaultDeliveryCharge) || 25);
    if (business.freeDelivery) return 0;
    if (business.freeDeliveryAbove > 0 && subtotal >= business.freeDeliveryAbove) return 0;
    return Number(business.deliveryCharge ?? (deliveryConfig && deliveryConfig.defaultDeliveryCharge) ?? 25);
  }

  function formatOrderForRole(order, user) {
    const o = clone(order);
    const role = user ? user.role : "";
    if (role !== "customer" && role !== "admin") {
      o.deliveryOtp = "";
    }
    return o;
  }

  function getBootstrapPayload(state, user) {
    const publicBusinesses = state.businesses.filter(b => b.approved || (user && (user.role === "admin" || b.userId === user.id)));
    const ordersCount = state.orders.filter(o => o.orderType === "product_order").length;
    const deliveredCount = state.orders.filter(o => o.orderType === "product_order" && (o.status === "Delivered" || o.status === "COD Collected")).length;
    const villagesCount = new Set(publicBusinesses.map(b => String(b.village || "").trim().toLowerCase()).filter(Boolean)).size;

    const payload = {
      businesses: clone(publicBusinesses),
      products: clone(state.products),
      reviews: clone(state.reviews),
      stats: {
        businessesCount: state.businesses.filter(b => b.approved).length,
        productsCount: state.products.filter(p => p.availability).length,
        ordersCount,
        deliveredCount,
        openRequestsCount: state.productRequests.filter(r => r.status === "Open").length,
        villagesCount
      },
      productRequests: clone(state.productRequests),
      deliveryConfig: clone(state.deliveryConfig),
      user: sanitizeUser(user),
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

    if (!user) return payload;

    const demoFlag = Boolean(user.isDemo);
    const scopeOrders = state.orders.filter(o => Boolean(o.isDemo) === demoFlag);

    if (user.role === "admin") {
      payload.orders = scopeOrders.map(o => formatOrderForRole(o, user));
      payload.users = state.users.filter(u => Boolean(u.isDemo) === demoFlag).map(sanitizeUser);
      payload.reports = clone(state.reports);
      payload.deliveryPartners = state.users
        .filter(u => u.role === "delivery_partner" && u.active !== false && u.partnerApproved !== false && Boolean(u.isDemo) === demoFlag)
        .map(sanitizeUser);
    } else if (user.role === "seller") {
      const biz = state.businesses.find(b => b.userId === user.id || b.id === user.businessId);
      payload.orders = biz ? scopeOrders.filter(o => o.businessId === biz.id).map(o => formatOrderForRole(o, user)) : [];
      payload.deliveryPartners = state.users
        .filter(u => u.role === "delivery_partner" && u.active !== false && u.partnerApproved !== false && Boolean(u.isDemo) === demoFlag)
        .map(sanitizeUser);
    } else if (user.role === "delivery_partner") {
      payload.orders = scopeOrders
        .filter(o => o.deliveryPartnerId === user.id || (!o.deliveryPartnerId && o.deliveryOption === "home_delivery" && ["Seller Confirmed", "Seller Preparing Order", "Ready for Pickup"].includes(o.status)))
        .map(o => formatOrderForRole(o, user));
    } else {
      payload.orders = scopeOrders.filter(o => o.customerId === user.id).map(o => formatOrderForRole(o, user));
      payload.favorites = clone(state.favorites[user.id] || []);
      payload.savedProducts = clone(state.savedProducts[user.id] || []);
      payload.cartItems = clone(state.cartItems.filter(c => c.userId === user.id));
      payload.addresses = clone(state.addresses.filter(a => a.userId === user.id));
      payload.supportTickets = clone(state.supportTickets.filter(t => t.userId === user.id));
    }

    payload.notifications = clone(state.notifications.filter(n => n.userId === user.id));
    return payload;
  }

  function addNotification(state, userId, orderId, title, titleTe, message, messageTe, type = "order") {
    if (!userId) return;
    state.notifications.unshift({
      id: uid("notif"),
      userId,
      orderId: orderId || "",
      title,
      titleTe: titleTe || title,
      message,
      messageTe: messageTe || message,
      type,
      isRead: false,
      createdAt: new Date().toISOString()
    });
  }

  function makeHttpError(status, message) {
    const err = new Error(message);
    err.status = status;
    return err;
  }

  function parseBody(options) {
    if (!options || !options.body) return {};
    if (typeof options.body === "string") {
      try { return JSON.parse(options.body); } catch { return {}; }
    }
    return options.body;
  }

  async function handle(url, options = {}, authToken = "") {
    const catalog = await loadCatalog();
    const state = loadStateSync(catalog);
    const parsedUrl = new URL(url, "https://demo.local");
    const pathname = parsedUrl.pathname;
    const method = String(options.method || "GET").toUpperCase();
    const body = parseBody(options);
    const sessionUserId = authToken ? state.sessions[authToken] : "";
    const currentUser = sessionUserId ? state.users.find(u => u.id === sessionUserId) || null : null;

    const requireAuth = () => {
      if (!currentUser) throw makeHttpError(401, "Sign in required.");
      return currentUser;
    };

    if (pathname === "/api/bootstrap" && method === "GET") {
      return getBootstrapPayload(state, currentUser);
    }

    if (pathname === "/api/auth/demo" && method === "POST") {
      const roleKey = String(body.role || "");
      const demoProto = DEMO_CREDENTIALS[roleKey];
      if (!demoProto) throw makeHttpError(400, "Invalid demo role.");
      const user = state.users.find(u => u.id === demoProto.id && u.active !== false);
      if (!user) throw makeHttpError(404, "Demo account unavailable.");
      const token = createToken(state, user.id);
      return { token, user: sanitizeUser(user) };
    }

    if (pathname === "/api/auth/login" && method === "POST") {
      const identity = String(body.identity || "").trim();
      const password = String(body.password || "");
      const role = String(body.role || "").trim();
      if (!identity) throw makeHttpError(400, "Please enter your username, email, or mobile number.");
      if (!password) throw makeHttpError(400, "Please enter your password.");

      const matches = findUsersByIdentity(state, identity, role);
      if (!matches.length && role) {
        const other = findUsersByIdentity(state, identity, "")[0];
        if (other) {
          const roleNames = { customer: "Buyer / Customer", seller: "Seller", delivery_partner: "Delivery Partner", admin: "Admin" };
          const label = roleNames[other.role] || other.role;
          throw makeHttpError(403, `This account is registered as ${label}. Please use ${label} Login.`);
        }
        throw makeHttpError(401, "No account found with that username, email, or mobile number.");
      }
      if (!matches.length) throw makeHttpError(401, "No account found with that username, email, or mobile number.");

      const user = matches.find(u => u.password === password) || matches[0];
      if (user.password !== password) {
        throw makeHttpError(401, "Incorrect password. Please check your password and try again.");
      }
      if (user.active === false) {
        throw makeHttpError(403, "This account is suspended. Contact the marketplace admin.");
      }
      const token = createToken(state, user.id);
      return { token, user: sanitizeUser(user) };
    }

    if (pathname === "/api/auth/demo-reset" && method === "POST") {
      const user = requireAuth();
      if (!user.isDemo) throw makeHttpError(403, "Demo session required to reset demo data.");
      state.orders = state.orders.filter(o => !o.isDemo).concat(buildSeededOrders());
      state.cartItems = state.cartItems.filter(c => c.userId !== "demo-customer");
      state.notifications = state.notifications
        .filter(n => !["demo-admin", "demo-seller", "demo-customer", "demo-partner", "demo-partner-2"].includes(n.userId))
        .concat(buildSeededNotifications());
      const demoProd = state.products.find(p => p.id === "p-demo-seller");
      if (demoProd) {
        demoProd.stockQty = 25;
        demoProd.availability = true;
      }
      saveState(state);
      return { ok: true };
    }

    if (pathname === "/api/auth/logout" && method === "POST") {
      if (authToken && state.sessions[authToken]) {
        delete state.sessions[authToken];
        saveState(state);
      }
      return { ok: true };
    }

    if (pathname === "/api/auth/send-otp" && method === "POST") {
      const purpose = body.purpose === "reset" ? "reset" : "register";
      const role = String(body.role || "customer");
      const identity = String(body.phone || body.identity || "").trim();
      if (!identity) throw makeHttpError(400, "Mobile number is required to send OTP.");
      let targetPhone = identity;
      if (purpose === "register") {
        const key = normalizePhoneKey(targetPhone);
        const conflict = state.users.find(u =>
          String(u.phone || "").toLowerCase() === targetPhone.toLowerCase() ||
          (key && normalizePhoneKey(u.phone) === key)
        );
        if (conflict) throw makeHttpError(409, "An account already uses that mobile number.");
      } else {
        if (role === "admin") throw makeHttpError(403, "Admin password cannot be reset via OTP.");
        const found = findUsersByIdentity(state, identity, role)[0];
        if (!found) throw makeHttpError(404, `No ${role.replace("_", " ")} account found with those details.`);
        targetPhone = found.phone;
      }
      const code = String(Math.floor(100000 + Math.random() * 900000));
      const otpId = uid("otp");
      state.otpCodes[otpId] = {
        id: otpId,
        phone: targetPhone,
        purpose,
        code,
        verified: false,
        used: false,
        expiresAt: Date.now() + 5 * 60 * 1000
      };
      saveState(state);
      return { ok: true, otpId, phone: targetPhone, expiresInSeconds: 300, otpPreview: code };
    }

    if (pathname === "/api/auth/verify-otp" && method === "POST") {
      const otpId = String(body.otpId || "").trim();
      const code = String(body.code || "").trim();
      const purpose = body.purpose === "reset" ? "reset" : "register";
      const otp = state.otpCodes[otpId];
      if (!otp || otp.purpose !== purpose || otp.used) throw makeHttpError(404, "OTP session not found or already used.");
      if (otp.expiresAt < Date.now()) throw makeHttpError(400, "OTP has expired. Please request a new code.");
      if (otp.code !== code) throw makeHttpError(400, "Invalid OTP code. Please check and try again.");
      otp.verified = true;
      saveState(state);
      return { ok: true, otpId: otp.id, phone: otp.phone };
    }

    if (pathname === "/api/auth/register" && method === "POST") {
      const role = String(body.role || "");
      if (!["customer", "seller", "delivery_partner"].includes(role)) {
        throw makeHttpError(400, "Invalid account role for registration.");
      }
      const name = String(body.name || "").trim();
      const phone = String(body.phone || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const village = String(body.village || "").trim();
      const district = String(body.district || "").trim();
      const address = String(body.address || "").trim();
      if (!name || !phone || password.length < 8) {
        throw makeHttpError(400, "Full name, mobile number, and password (min 8 chars) are required.");
      }
      if (role === "customer") {
        const otp = state.otpCodes[String(body.otpId || "").trim()];
        if (!otp || otp.phone !== phone || otp.purpose !== "register" || !otp.verified || otp.used || otp.expiresAt < Date.now()) {
          throw makeHttpError(400, "Please complete OTP mobile verification before creating your buyer account.");
        }
        otp.used = true;
      }
      const regPhoneKey = normalizePhoneKey(phone);
      const conflict = state.users.find(u =>
        String(u.phone || "").trim() === phone ||
        (regPhoneKey && normalizePhoneKey(u.phone) === regPhoneKey) ||
        (email && String(u.email || "").trim().toLowerCase() === email)
      );
      if (conflict) throw makeHttpError(409, "An account already uses that email or mobile number.");

      const userId = uid("u");
      let businessId = "";
      const now = new Date().toISOString();
      if (role === "seller") {
        businessId = uid("b");
        state.businesses.unshift({
          id: businessId,
          userId,
          name: String(body.businessName || `${name}'s Shop`).trim(),
          category: String(body.businessCategory || "Grocery"),
          owner: name,
          sellerPhoto: body.profilePhoto || "assets/farming.jpg",
          image: "assets/farming.jpg",
          gallery: ["assets/farming.jpg"],
          description: "Seller registration submitted for review.",
          phone,
          whatsapp: phone,
          email,
          village,
          mandal: "",
          district,
          address,
          mapsUrl: "",
          openingTime: "08:00",
          closingTime: "20:00",
          experience: "",
          services: [],
          rating: 5,
          approved: false,
          sample: false,
          supportsHomeDelivery: true,
          supportsSelfPickup: true,
          deliveryCharge: 25,
          freeDelivery: false,
          freeDeliveryAbove: 0,
          createdAt: now
        });
      }
      const newUser = {
        id: userId,
        username: "",
        name,
        phone,
        email,
        password,
        role,
        village,
        district,
        address,
        profilePhoto: body.profilePhoto || "",
        businessId,
        vehicleType: role === "delivery_partner" ? String(body.vehicleType || "Bike") : "",
        vehicleNumber: role === "delivery_partner" ? String(body.vehicleNumber || "") : "",
        serviceArea: role === "delivery_partner" ? String(body.serviceArea || village) : "",
        isAvailable: true,
        active: true,
        partnerApproved: true,
        isDemo: false,
        createdAt: now
      };
      state.users.push(newUser);
      const token = createToken(state, userId);
      return { token, user: sanitizeUser(newUser) };
    }

    if (pathname === "/api/auth/reset-password" && method === "POST") {
      const identity = String(body.identity || "").trim();
      const role = String(body.role || "customer");
      const password = String(body.password || "");
      const otp = state.otpCodes[String(body.otpId || "").trim()];
      if (role === "admin") throw makeHttpError(403, "Admin password cannot be reset from this form.");
      if (password.length < 8) throw makeHttpError(400, "Password must be at least 8 characters.");
      const user = findUsersByIdentity(state, identity, role)[0];
      if (!user) throw makeHttpError(404, `No ${role.replace("_", " ")} account found with those details.`);
      if (!otp || otp.phone !== user.phone || otp.purpose !== "reset" || otp.used || otp.expiresAt < Date.now() || otp.code !== String(body.code || "").trim()) {
        throw makeHttpError(400, "Valid OTP verification is required to reset password.");
      }
      otp.used = true;
      user.password = password;
      saveState(state);
      return { ok: true };
    }

    if (pathname === "/api/profile" && method === "PUT") {
      const user = requireAuth();
      if (body.name !== undefined) user.name = String(body.name || user.name).trim();
      if (body.phone !== undefined) user.phone = String(body.phone || user.phone).trim();
      if (body.email !== undefined) user.email = String(body.email || "").trim().toLowerCase();
      if (body.village !== undefined) user.village = String(body.village || "").trim();
      if (body.district !== undefined) user.district = String(body.district || "").trim();
      if (body.address !== undefined) user.address = String(body.address || "").trim();
      if (body.vehicleType !== undefined) user.vehicleType = String(body.vehicleType || "").trim();
      if (body.vehicleNumber !== undefined) user.vehicleNumber = String(body.vehicleNumber || "").trim();
      if (body.serviceArea !== undefined) user.serviceArea = String(body.serviceArea || "").trim();
      if (body.isAvailable !== undefined) user.isAvailable = Boolean(body.isAvailable);
      if (body.profilePhoto) user.profilePhoto = body.profilePhoto;
      saveState(state);
      return { user: sanitizeUser(user) };
    }

    if (pathname === "/api/cart" && method === "POST") {
      const user = requireAuth();
      const prod = state.products.find(p => p.id === body.productId);
      if (!prod) throw makeHttpError(404, "Product not found.");
      const qty = Math.max(1, Number(body.quantity || 1));
      const existing = state.cartItems.find(c => c.userId === user.id && c.productId === prod.id);
      if (existing) existing.quantity += qty;
      else state.cartItems.push({ id: uid("cart"), userId: user.id, productId: prod.id, quantity: qty });
      saveState(state);
      return { cartItems: clone(state.cartItems.filter(c => c.userId === user.id)) };
    }

    if (pathname === "/api/cart" && method === "DELETE") {
      const user = requireAuth();
      state.cartItems = state.cartItems.filter(c => c.userId !== user.id);
      saveState(state);
      return { cartItems: [] };
    }

    const cartMatch = pathname.match(/^\/api\/cart\/([^/]+)$/);
    if (cartMatch) {
      const user = requireAuth();
      const itemId = decodeURIComponent(cartMatch[1]);
      if (method === "PATCH") {
        const nextQty = Number(body.quantity || 0);
        if (nextQty <= 0) state.cartItems = state.cartItems.filter(c => !(c.userId === user.id && c.id === itemId));
        else {
          const item = state.cartItems.find(c => c.userId === user.id && c.id === itemId);
          if (item) item.quantity = nextQty;
        }
        saveState(state);
        return { cartItems: clone(state.cartItems.filter(c => c.userId === user.id)) };
      }
      if (method === "DELETE") {
        state.cartItems = state.cartItems.filter(c => !(c.userId === user.id && c.id === itemId));
        saveState(state);
        return { cartItems: clone(state.cartItems.filter(c => c.userId === user.id)) };
      }
    }

    const favMatch = pathname.match(/^\/api\/favorites\/([^/]+)$/);
    if (favMatch && method === "POST") {
      const user = requireAuth();
      const bizId = decodeURIComponent(favMatch[1]);
      const list = state.favorites[user.id] || [];
      const idx = list.indexOf(bizId);
      let added = false;
      if (idx >= 0) list.splice(idx, 1);
      else { list.push(bizId); added = true; }
      state.favorites[user.id] = list;
      saveState(state);
      return { favorites: clone(list), added };
    }

    const savedMatch = pathname.match(/^\/api\/saved-products\/([^/]+)$/);
    if (savedMatch && method === "POST") {
      const user = requireAuth();
      const prodId = decodeURIComponent(savedMatch[1]);
      const list = state.savedProducts[user.id] || [];
      const idx = list.indexOf(prodId);
      let added = false;
      if (idx >= 0) list.splice(idx, 1);
      else { list.push(prodId); added = true; }
      state.savedProducts[user.id] = list;
      saveState(state);
      return { savedProducts: clone(list), added };
    }

    if (pathname === "/api/addresses" && method === "POST") {
      const user = requireAuth();
      const addr = {
        id: uid("addr"),
        userId: user.id,
        label: String(body.label || "Home").trim(),
        recipientName: String(body.recipientName || user.name).trim(),
        phone: String(body.phone || user.phone).trim(),
        village: String(body.village || "").trim(),
        address: String(body.address || "").trim(),
        landmark: String(body.landmark || "").trim(),
        instructions: String(body.instructions || "").trim(),
        isDefault: Boolean(body.isDefault),
        createdAt: new Date().toISOString()
      };
      if (addr.isDefault) {
        state.addresses.filter(a => a.userId === user.id).forEach(a => { a.isDefault = false; });
      }
      state.addresses.push(addr);
      saveState(state);
      return { addresses: clone(state.addresses.filter(a => a.userId === user.id)) };
    }

    const addrDefMatch = pathname.match(/^\/api\/addresses\/([^/]+)\/default$/);
    if (addrDefMatch && method === "PATCH") {
      const user = requireAuth();
      const id = decodeURIComponent(addrDefMatch[1]);
      state.addresses.filter(a => a.userId === user.id).forEach(a => { a.isDefault = a.id === id; });
      saveState(state);
      return { addresses: clone(state.addresses.filter(a => a.userId === user.id)) };
    }

    const addrDelMatch = pathname.match(/^\/api\/addresses\/([^/]+)$/);
    if (addrDelMatch && method === "DELETE") {
      const user = requireAuth();
      const id = decodeURIComponent(addrDelMatch[1]);
      state.addresses = state.addresses.filter(a => !(a.userId === user.id && a.id === id));
      saveState(state);
      return { addresses: clone(state.addresses.filter(a => a.userId === user.id)) };
    }

    if (pathname === "/api/support" && method === "POST") {
      const user = requireAuth();
      state.supportTickets.unshift({
        id: uid("sup"),
        userId: user.id,
        subject: String(body.subject || "").trim(),
        message: String(body.message || "").trim(),
        status: "Open",
        createdAt: new Date().toISOString()
      });
      saveState(state);
      return { supportTickets: clone(state.supportTickets.filter(t => t.userId === user.id)) };
    }

    if (pathname === "/api/product-requests" && method === "POST") {
      const reqItem = {
        id: uid("preq"),
        userId: currentUser ? currentUser.id : "",
        requesterName: String(body.requesterName || "").trim(),
        requesterPhone: String(body.requesterPhone || "").trim(),
        productName: String(body.productName || "").trim(),
        category: String(body.category || "Other Local Businesses").trim(),
        village: String(body.village || "").trim(),
        quantityNeeded: String(body.quantityNeeded || "").trim(),
        notes: String(body.notes || "").trim(),
        status: "Open",
        fulfilledByBusinessId: "",
        createdAt: new Date().toISOString()
      };
      state.productRequests.unshift(reqItem);
      saveState(state);
      return { request: reqItem };
    }

    const preqMatch = pathname.match(/^\/api\/product-requests\/([^/]+)$/);
    if (preqMatch && method === "PATCH") {
      const user = requireAuth();
      const reqItem = state.productRequests.find(r => r.id === decodeURIComponent(preqMatch[1]));
      if (!reqItem) throw makeHttpError(404, "Product request not found.");
      reqItem.status = String(body.status || "Available Now");
      reqItem.fulfilledByBusinessId = user.businessId || "";
      saveState(state);
      return { request: reqItem };
    }

    if (pathname === "/api/notifications/read" && method === "PATCH") {
      const user = requireAuth();
      for (const n of state.notifications) {
        if (n.userId === user.id && (body.all || n.id === body.notificationId)) {
          n.isRead = true;
        }
      }
      saveState(state);
      return { ok: true };
    }

    if (pathname === "/api/reviews" && method === "POST") {
      const user = requireAuth();
      const rev = {
        id: uid("rev"),
        businessId: String(body.businessId || ""),
        productId: String(body.productId || ""),
        userId: user.id,
        name: user.name,
        rating: Number(body.rating || 5),
        text: String(body.text || "").trim(),
        createdAt: new Date().toISOString()
      };
      state.reviews.unshift(rev);
      saveState(state);
      return { review: rev };
    }

    const reportMatch = pathname.match(/^\/api\/reports\/([^/]+)$/);
    if (reportMatch) {
      const user = requireAuth();
      const bizId = decodeURIComponent(reportMatch[1]);
      if (method === "POST") {
        const biz = state.businesses.find(b => b.id === bizId);
        state.reports.unshift({
          id: uid("rep"),
          businessId: bizId,
          businessName: biz ? biz.name : bizId,
          reportedBy: user.name,
          createdAt: new Date().toISOString()
        });
        saveState(state);
        return { ok: true };
      }
      if (method === "DELETE") {
        state.reports = state.reports.filter(r => r.id !== bizId && r.businessId !== bizId);
        saveState(state);
        return { ok: true };
      }
    }

    if (pathname === "/api/orders" && method === "POST") {
      const user = requireAuth();
      const biz = state.businesses.find(b => b.id === body.businessId);
      if (!biz) throw makeHttpError(404, "Business not found.");
      const now = new Date().toISOString();
      if (body.orderType === "inquiry") {
        const inq = {
          id: uid("ord"),
          orderNumber: `GM-${state.orderSeq++}`,
          orderType: "inquiry",
          customerId: user.id,
          businessId: biz.id,
          businessName: biz.name,
          productId: "",
          productName: `Inquiry to ${biz.name}`,
          productImage: biz.image || "assets/farming.jpg",
          sellerName: biz.owner,
          sellerPhone: biz.phone,
          sellerVillage: biz.village,
          sellerAddress: biz.address,
          quantity: 1,
          quantityLabel: "Inquiry",
          deliveryOption: "self_pickup",
          customerName: user.name,
          customerPhone: user.phone,
          villageName: user.village,
          deliveryAddress: "",
          landmark: "",
          message: String(body.message || "").trim(),
          unitPrice: 0,
          productTotal: 0,
          deliveryCharge: 0,
          totalPrice: 0,
          paymentMethod: "cod",
          paymentStatus: "inquiry",
          paymentRef: "",
          status: "Order Placed",
          sellerStatus: "pending",
          deliveryPartnerId: "",
          deliveryPartner: null,
          deliveryOtp: "",
          isDemo: Boolean(user.isDemo),
          statusHistory: [{ status: "Order Placed", note: "Customer sent a message.", actorRole: "customer", actorName: user.name, at: now }],
          createdAt: now,
          updatedAt: now
        };
        state.orders.unshift(inq);
        if (biz.userId) addNotification(state, biz.userId, inq.id, `New Inquiry (${inq.orderNumber})`, "", `${user.name}: ${inq.message}`);
        saveState(state);
        return { order: formatOrderForRole(inq, user) };
      }

      const prod = state.products.find(p => p.id === body.productId);
      if (!prod) throw makeHttpError(404, "Product not found.");
      const qty = Math.max(1, Math.floor(Number(body.quantity || 1)));
      const deliveryOption = body.deliveryOption === "self_pickup" ? "self_pickup" : "home_delivery";
      const productTotal = Math.round(Number(prod.price) * qty * 100) / 100;
      const deliveryCharge = computeDeliveryCharge(biz, deliveryOption, productTotal, state.deliveryConfig);
      const totalPrice = Math.round((productTotal + deliveryCharge) * 100) / 100;
      const paymentMethod = body.paymentMethod === "online" ? "online" : "cod";
      const otp = String(Math.floor(1000 + Math.random() * 9000));
      const order = {
        id: uid("ord"),
        orderNumber: `GM-${state.orderSeq++}`,
        orderType: "product_order",
        customerId: user.id,
        businessId: biz.id,
        businessName: biz.name,
        productId: prod.id,
        productName: prod.name,
        productImage: prod.image || biz.image || "assets/farming.jpg",
        sellerName: biz.owner,
        sellerPhone: biz.phone,
        sellerVillage: biz.village,
        sellerAddress: biz.address,
        sellerMapsUrl: biz.mapsUrl || "",
        quantity: qty,
        quantityLabel: `${qty} × ${prod.unit || "each"}`,
        deliveryOption,
        estimatedDistance: deliveryOption === "self_pickup" ? "0 km (Self Pickup)" : "~1.5 km",
        customerName: String(body.customerName || user.name).trim(),
        customerPhone: String(body.customerPhone || user.phone).trim(),
        villageName: String(body.villageName || user.village || "").trim(),
        deliveryAddress: deliveryOption === "self_pickup" ? "Self Pickup from Shop" : String(body.deliveryAddress || "").trim(),
        landmark: String(body.landmark || "").trim(),
        deliveryInstructions: String(body.deliveryInstructions || "").trim(),
        message: String(body.message || "").trim(),
        unitPrice: Number(prod.price),
        productTotal,
        deliveryCharge,
        totalPrice,
        paymentMethod,
        paymentStatus: paymentMethod === "online" ? "paid_online" : "cod_pending",
        paymentRef: String(body.paymentRef || ""),
        status: "Order Placed",
        sellerStatus: "pending",
        rejectionReason: "",
        deliveryPartnerId: "",
        deliveryPartner: null,
        deliveryPartnerStatus: "",
        deliveryFailureReason: "",
        deliveryOtp: otp,
        deliveryOtpVerified: false,
        trackingActive: false,
        customerLat: body.customerLat || null,
        customerLng: body.customerLng || null,
        partnerLat: null,
        partnerLng: null,
        sellerLat: 17.6845,
        sellerLng: 83.2141,
        isDemo: Boolean(user.isDemo),
        statusHistory: [{ status: "Order Placed", note: "Customer placed order.", actorRole: "customer", actorName: user.name, at: now }],
        createdAt: now,
        updatedAt: now
      };
      if (prod.stockQty > 0) prod.stockQty = Math.max(0, prod.stockQty - qty);
      state.orders.unshift(order);
      if (biz.userId) addNotification(state, biz.userId, order.id, `New Order (${order.orderNumber})`, "", `${order.customerName} ordered ${order.productName}.`);
      saveState(state);
      return { order: formatOrderForRole(order, user) };
    }

    if (pathname === "/api/orders/from-cart" && method === "POST") {
      const user = requireAuth();
      const userCart = state.cartItems.filter(c => c.userId === user.id);
      if (!userCart.length) throw makeHttpError(400, "Your cart is empty.");
      const now = new Date().toISOString();
      const created = [];
      for (const item of userCart) {
        const prod = state.products.find(p => p.id === item.productId);
        const biz = prod && state.businesses.find(b => b.id === prod.businessId);
        if (!prod || !biz) continue;
        const deliveryOption = body.deliveryOption === "self_pickup" ? "self_pickup" : "home_delivery";
        const productTotal = Math.round(Number(prod.price) * item.quantity * 100) / 100;
        const deliveryCharge = computeDeliveryCharge(biz, deliveryOption, productTotal, state.deliveryConfig);
        const totalPrice = Math.round((productTotal + deliveryCharge) * 100) / 100;
        const paymentMethod = body.paymentMethod === "online" ? "online" : "cod";
        const order = {
          id: uid("ord"),
          orderNumber: `GM-${state.orderSeq++}`,
          orderType: "product_order",
          customerId: user.id,
          businessId: biz.id,
          businessName: biz.name,
          productId: prod.id,
          productName: prod.name,
          productImage: prod.image || biz.image || "assets/farming.jpg",
          sellerName: biz.owner,
          sellerPhone: biz.phone,
          sellerVillage: biz.village,
          sellerAddress: biz.address,
          quantity: item.quantity,
          quantityLabel: `${item.quantity} × ${prod.unit || "each"}`,
          deliveryOption,
          estimatedDistance: deliveryOption === "self_pickup" ? "0 km (Self Pickup)" : "~1.5 km",
          customerName: String(body.customerName || user.name).trim(),
          customerPhone: String(body.customerPhone || user.phone).trim(),
          villageName: String(body.villageName || user.village || "").trim(),
          deliveryAddress: deliveryOption === "self_pickup" ? "Self Pickup from Shop" : String(body.deliveryAddress || "").trim(),
          landmark: String(body.landmark || "").trim(),
          deliveryInstructions: String(body.deliveryInstructions || "").trim(),
          message: "",
          unitPrice: Number(prod.price),
          productTotal,
          deliveryCharge,
          totalPrice,
          paymentMethod,
          paymentStatus: paymentMethod === "online" ? "paid_online" : "cod_pending",
          paymentRef: String(body.paymentRef || ""),
          status: "Order Placed",
          sellerStatus: "pending",
          rejectionReason: "",
          deliveryPartnerId: "",
          deliveryPartner: null,
          deliveryPartnerStatus: "",
          deliveryFailureReason: "",
          deliveryOtp: String(Math.floor(1000 + Math.random() * 9000)),
          deliveryOtpVerified: false,
          trackingActive: false,
          isDemo: Boolean(user.isDemo),
          statusHistory: [{ status: "Order Placed", note: "Customer placed order from cart.", actorRole: "customer", actorName: user.name, at: now }],
          createdAt: now,
          updatedAt: now
        };
        state.orders.unshift(order);
        created.push(formatOrderForRole(order, user));
      }
      state.cartItems = state.cartItems.filter(c => c.userId !== user.id);
      saveState(state);
      return { orders: created };
    }

    const reorderMatch = pathname.match(/^\/api\/orders\/([^/]+)\/reorder$/);
    if (reorderMatch && method === "POST") {
      const user = requireAuth();
      const orig = state.orders.find(o => o.id === decodeURIComponent(reorderMatch[1]));
      if (!orig) throw makeHttpError(404, "Order not found.");
      const prod = state.products.find(p => p.id === orig.productId && p.availability);
      if (!prod) return { cartItems: clone(state.cartItems.filter(c => c.userId === user.id)), addedCount: 0, skipped: [orig.productName] };
      const existing = state.cartItems.find(c => c.userId === user.id && c.productId === prod.id);
      if (existing) existing.quantity += Number(orig.quantity || 1);
      else state.cartItems.push({ id: uid("cart"), userId: user.id, productId: prod.id, quantity: Number(orig.quantity || 1) });
      saveState(state);
      return { cartItems: clone(state.cartItems.filter(c => c.userId === user.id)), addedCount: 1, skipped: [] };
    }

    const sellerActMatch = pathname.match(/^\/api\/orders\/([^/]+)\/seller-action$/);
    if (sellerActMatch && method === "PATCH") {
      const user = requireAuth();
      const order = state.orders.find(o => o.id === decodeURIComponent(sellerActMatch[1]));
      if (!order) throw makeHttpError(404, "Order not found.");
      const now = new Date().toISOString();
      const action = body.action;
      if (action === "accept_order") {
        order.sellerStatus = "accepted";
        order.status = "Seller Accepted";
      } else if (action === "accept" || action === "confirm_order") {
        order.sellerStatus = "accepted";
        order.status = "Seller Confirmed";
      } else if (action === "reject") {
        order.sellerStatus = "rejected";
        order.status = "Cancelled";
        order.rejectionReason = String(body.reason || "Rejected by seller");
      } else if (action === "assign_partner" && body.deliveryPartnerId) {
        const partner = state.users.find(u => u.id === body.deliveryPartnerId);
        order.deliveryPartnerId = partner ? partner.id : body.deliveryPartnerId;
        order.deliveryPartner = partner ? sanitizeUser(partner) : null;
        order.deliveryPartnerStatus = "assigned";
        order.status = "Delivery Partner Assigned";
        if (partner) addNotification(state, partner.id, order.id, `New Delivery Assigned (${order.orderNumber})`, "", `Pick up ${order.productName} from ${order.businessName}.`, "delivery");
      } else if (action === "request_delivery") {
        order.status = "Ready for Pickup";
      } else if (action === "set_delivery_option") {
        const biz = state.businesses.find(b => b.id === order.businessId);
        order.deliveryOption = body.deliveryOption === "self_pickup" ? "self_pickup" : "home_delivery";
        order.deliveryCharge = computeDeliveryCharge(biz, order.deliveryOption, order.productTotal, state.deliveryConfig);
        order.totalPrice = Math.round((Number(order.productTotal) + order.deliveryCharge) * 100) / 100;
      } else if (action === "update_status" && body.status) {
        order.status = body.status;
      }
      order.updatedAt = now;
      order.statusHistory.push({ status: order.status, note: `Updated by seller (${user.name}).`, actorRole: "seller", actorName: user.name, at: now });
      addNotification(state, order.customerId, order.id, `${order.status} (${order.orderNumber})`, "", `Your order ${order.orderNumber} is now ${order.status}.`);
      saveState(state);
      return { order: formatOrderForRole(order, user) };
    }

    const partnerActMatch = pathname.match(/^\/api\/orders\/([^/]+)\/partner-action$/);
    if (partnerActMatch && method === "PATCH") {
      const user = requireAuth();
      const order = state.orders.find(o => o.id === decodeURIComponent(partnerActMatch[1]));
      if (!order) throw makeHttpError(404, "Order not found.");
      const now = new Date().toISOString();
      if (body.action === "accept") {
        order.deliveryPartnerId = user.id;
        order.deliveryPartner = sanitizeUser(user);
        order.deliveryPartnerStatus = "accepted";
        order.status = "Delivery Accepted";
      } else if (body.action === "decline" || body.action === "reject") {
        order.deliveryPartnerId = "";
        order.deliveryPartner = null;
        order.deliveryPartnerStatus = "";
        order.status = "Ready for Pickup";
      } else if (body.action === "update_status" && body.status) {
        if (body.status === "Delivered") {
          order.status = order.paymentMethod === "online" ? "Delivered" : (body.codCollected !== false ? "COD Collected" : "Delivered");
          if (order.paymentMethod !== "online" && body.codCollected !== false) {
            order.paymentStatus = "cod_collected";
          }
          order.deliveryOtpVerified = true;
          order.trackingActive = false;
        } else {
          order.status = body.status;
          if (body.status === "Delivery Failed") order.deliveryFailureReason = String(body.reason || "");
        }
      }
      order.updatedAt = now;
      order.statusHistory.push({ status: order.status, note: `Updated by delivery partner (${user.name}).`, actorRole: "delivery_partner", actorName: user.name, at: now });
      addNotification(state, order.customerId, order.id, `${order.status} (${order.orderNumber})`, "", `Order ${order.orderNumber}: ${order.status}.`);
      saveState(state);
      return { order: formatOrderForRole(order, user) };
    }

    const adminActMatch = pathname.match(/^\/api\/orders\/([^/]+)\/admin-action$/);
    if (adminActMatch && method === "PATCH") {
      const user = requireAuth();
      if (user.role !== "admin") throw makeHttpError(403, "Admin access required.");
      const order = state.orders.find(o => o.id === decodeURIComponent(adminActMatch[1]));
      if (!order) throw makeHttpError(404, "Order not found.");
      const now = new Date().toISOString();
      if (body.deliveryPartnerId !== undefined) {
        const partner = state.users.find(u => u.id === body.deliveryPartnerId);
        order.deliveryPartnerId = partner ? partner.id : "";
        order.deliveryPartner = partner ? sanitizeUser(partner) : null;
        order.deliveryPartnerStatus = partner ? "assigned" : "";
        if (partner) order.status = "Delivery Partner Assigned";
      }
      if (body.deliveryCharge !== undefined) {
        order.deliveryCharge = Number(body.deliveryCharge || 0);
        order.totalPrice = Math.round((Number(order.productTotal) + order.deliveryCharge) * 100) / 100;
      }
      if (body.status) order.status = body.status;
      order.updatedAt = now;
      order.statusHistory.push({ status: order.status, note: "Updated by admin.", actorRole: "admin", actorName: user.name, at: now });
      saveState(state);
      return { order: formatOrderForRole(order, user) };
    }

    const locMatch = pathname.match(/^\/api\/orders\/([^/]+)\/location$/);
    if (locMatch && method === "POST") {
      const user = requireAuth();
      const order = state.orders.find(o => o.id === decodeURIComponent(locMatch[1]));
      if (!order) throw makeHttpError(404, "Order not found.");
      order.partnerLat = Number(body.lat);
      order.partnerLng = Number(body.lng);
      order.trackingActive = true;
      order.partnerLocationUpdatedAt = new Date().toISOString();
      saveState(state);
      return { order: formatOrderForRole(order, user) };
    }

    const chatMatch = pathname.match(/^\/api\/orders\/([^/]+)\/messages$/);
    if (chatMatch) {
      const user = requireAuth();
      const orderId = decodeURIComponent(chatMatch[1]);
      if (!state.orderMessages[orderId]) state.orderMessages[orderId] = [];
      if (method === "GET") return { messages: clone(state.orderMessages[orderId]) };
      if (method === "POST") {
        const msg = {
          id: uid("msg"),
          orderId,
          senderId: user.id,
          senderName: user.name,
          senderRole: user.role,
          message: String(body.message || "").trim(),
          createdAt: new Date().toISOString()
        };
        state.orderMessages[orderId].push(msg);
        saveState(state);
        return { message: msg };
      }
    }

    if (pathname === "/api/businesses" && method === "POST") {
      const user = requireAuth();
      const biz = {
        id: uid("b"),
        userId: user.id,
        name: String(body.name || "").trim(),
        category: String(body.category || "Grocery"),
        owner: String(body.owner || user.name).trim(),
        sellerPhoto: body.sellerPhoto || user.profilePhoto || "assets/farming.jpg",
        image: body.image || "assets/farming.jpg",
        gallery: Array.isArray(body.gallery) && body.gallery.length ? body.gallery : [body.image || "assets/farming.jpg"],
        description: String(body.description || "").trim(),
        phone: String(body.phone || user.phone).trim(),
        whatsapp: String(body.whatsapp || body.phone || user.phone).trim(),
        email: String(body.email || user.email || "").trim(),
        village: String(body.village || user.village || "").trim(),
        mandal: String(body.mandal || "").trim(),
        district: String(body.district || user.district || "").trim(),
        address: String(body.address || "").trim(),
        mapsUrl: String(body.mapsUrl || "").trim(),
        openingTime: String(body.openingTime || "").trim(),
        closingTime: String(body.closingTime || "").trim(),
        experience: String(body.experience || "").trim(),
        services: Array.isArray(body.services) ? body.services : [],
        rating: 5,
        approved: true,
        sample: false,
        supportsHomeDelivery: true,
        supportsSelfPickup: true,
        deliveryCharge: 25,
        freeDelivery: false,
        freeDeliveryAbove: 0,
        createdAt: new Date().toISOString()
      };
      state.businesses.unshift(biz);
      user.businessId = biz.id;
      saveState(state);
      return { business: biz };
    }

    const bizDelivMatch = pathname.match(/^\/api\/businesses\/([^/]+)\/delivery-settings$/);
    if (bizDelivMatch && method === "PATCH") {
      requireAuth();
      const biz = state.businesses.find(b => b.id === decodeURIComponent(bizDelivMatch[1]));
      if (!biz) throw makeHttpError(404, "Business not found.");
      if (body.supportsHomeDelivery !== undefined) biz.supportsHomeDelivery = Boolean(body.supportsHomeDelivery);
      if (body.supportsSelfPickup !== undefined) biz.supportsSelfPickup = Boolean(body.supportsSelfPickup);
      if (body.freeDelivery !== undefined) biz.freeDelivery = Boolean(body.freeDelivery);
      if (body.deliveryCharge !== undefined) biz.deliveryCharge = Number(body.deliveryCharge || 0);
      if (body.freeDeliveryAbove !== undefined) biz.freeDeliveryAbove = Number(body.freeDeliveryAbove || 0);
      saveState(state);
      return { business: biz };
    }

    const bizPutMatch = pathname.match(/^\/api\/businesses\/([^/]+)$/);
    if (bizPutMatch && method === "PUT") {
      requireAuth();
      const biz = state.businesses.find(b => b.id === decodeURIComponent(bizPutMatch[1]));
      if (!biz) throw makeHttpError(404, "Business not found.");
      Object.assign(biz, {
        name: String(body.name || biz.name).trim(),
        category: String(body.category || biz.category),
        owner: String(body.owner || biz.owner).trim(),
        description: String(body.description || biz.description).trim(),
        phone: String(body.phone || biz.phone).trim(),
        whatsapp: String(body.whatsapp || biz.whatsapp).trim(),
        email: String(body.email || biz.email).trim(),
        village: String(body.village || biz.village).trim(),
        mandal: String(body.mandal || biz.mandal).trim(),
        district: String(body.district || biz.district).trim(),
        address: String(body.address || biz.address).trim(),
        openingTime: String(body.openingTime || biz.openingTime).trim(),
        closingTime: String(body.closingTime || biz.closingTime).trim()
      });
      if (body.image) biz.image = body.image;
      if (body.sellerPhoto) biz.sellerPhoto = body.sellerPhoto;
      saveState(state);
      return { business: biz };
    }

    if (pathname === "/api/products" && method === "POST") {
      const user = requireAuth();
      const biz = state.businesses.find(b => b.userId === user.id || b.id === user.businessId);
      if (!biz) throw makeHttpError(400, "Create your business profile first.");
      const prod = {
        id: uid("p"),
        businessId: biz.id,
        name: String(body.name || "").trim(),
        category: String(body.category || biz.category),
        price: Number(body.price || 0),
        originalPrice: Number(body.originalPrice || 0),
        discountPercent: Number(body.discountPercent || 0),
        offerLabel: String(body.offerLabel || "").trim(),
        isFeatured: Boolean(body.isFeatured),
        stockQty: Number(body.stockQty ?? 25),
        unit: String(body.unit || "each").trim(),
        village: String(body.village || biz.village).trim(),
        description: String(body.description || "").trim(),
        image: body.image || "assets/farming.jpg",
        availability: true,
        sample: false,
        createdAt: new Date().toISOString()
      };
      state.products.unshift(prod);
      saveState(state);
      return { product: prod };
    }

    const prodAvailMatch = pathname.match(/^\/api\/products\/([^/]+)\/availability$/);
    if (prodAvailMatch && method === "PATCH") {
      requireAuth();
      const prod = state.products.find(p => p.id === decodeURIComponent(prodAvailMatch[1]));
      if (!prod) throw makeHttpError(404, "Product not found.");
      prod.availability = !prod.availability;
      saveState(state);
      return { product: prod };
    }

    const prodMatch = pathname.match(/^\/api\/products\/([^/]+)$/);
    if (prodMatch) {
      requireAuth();
      const id = decodeURIComponent(prodMatch[1]);
      if (method === "PUT") {
        const prod = state.products.find(p => p.id === id);
        if (!prod) throw makeHttpError(404, "Product not found.");
        Object.assign(prod, {
          name: String(body.name || prod.name).trim(),
          category: String(body.category || prod.category),
          price: Number(body.price ?? prod.price),
          originalPrice: Number(body.originalPrice ?? prod.originalPrice),
          discountPercent: Number(body.discountPercent ?? prod.discountPercent),
          stockQty: Number(body.stockQty ?? prod.stockQty),
          offerLabel: String(body.offerLabel ?? prod.offerLabel).trim(),
          isFeatured: body.isFeatured !== undefined ? Boolean(body.isFeatured) : prod.isFeatured,
          unit: String(body.unit || prod.unit).trim(),
          village: String(body.village || prod.village).trim(),
          description: String(body.description || prod.description).trim(),
          image: body.image || prod.image
        });
        saveState(state);
        return { product: prod };
      }
      if (method === "DELETE") {
        state.products = state.products.filter(p => p.id !== id);
        saveState(state);
        return { ok: true };
      }
    }

    if (pathname === "/api/admin/delivery-config" && method === "PUT") {
      const user = requireAuth();
      if (user.role !== "admin") throw makeHttpError(403, "Admin access required.");
      state.deliveryConfig = {
        defaultDeliveryCharge: Number(body.defaultDeliveryCharge ?? state.deliveryConfig.defaultDeliveryCharge),
        globalFreeDeliveryAbove: Number(body.globalFreeDeliveryAbove ?? state.deliveryConfig.globalFreeDeliveryAbove),
        allowFreeDelivery: Boolean(body.allowFreeDelivery ?? true)
      };
      saveState(state);
      return { deliveryConfig: state.deliveryConfig };
    }

    const adminUserMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
    if (adminUserMatch && method === "PATCH") {
      const user = requireAuth();
      if (user.role !== "admin") throw makeHttpError(403, "Admin access required.");
      const target = state.users.find(u => u.id === decodeURIComponent(adminUserMatch[1]));
      if (!target) throw makeHttpError(404, "User not found.");
      if (body.active !== undefined) target.active = Boolean(body.active);
      saveState(state);
      return { user: sanitizeUser(target) };
    }

    const adminApproveMatch = pathname.match(/^\/api\/admin\/businesses\/([^/]+)\/approve$/);
    if (adminApproveMatch && method === "PATCH") {
      const user = requireAuth();
      if (user.role !== "admin") throw makeHttpError(403, "Admin access required.");
      const biz = state.businesses.find(b => b.id === decodeURIComponent(adminApproveMatch[1]));
      if (!biz) throw makeHttpError(404, "Business not found.");
      biz.approved = true;
      saveState(state);
      return { business: biz };
    }

    const adminBizDelMatch = pathname.match(/^\/api\/admin\/businesses\/([^/]+)$/);
    if (adminBizDelMatch && method === "DELETE") {
      const user = requireAuth();
      if (user.role !== "admin") throw makeHttpError(403, "Admin access required.");
      const id = decodeURIComponent(adminBizDelMatch[1]);
      state.businesses = state.businesses.filter(b => b.id !== id);
      state.products = state.products.filter(p => p.businessId !== id);
      saveState(state);
      return { ok: true };
    }

    throw makeHttpError(404, "API route not found.");
  }

  window.GRAMA_DEMO_API = {
    DEMO_CREDENTIALS,
    handle,
    resetAll: () => {
      try { localStorage.removeItem(STORAGE_KEY); } catch {}
    }
  };
})();
