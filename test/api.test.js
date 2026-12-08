"use strict";

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { createApp } = require("../server");

describe("Grama Connect Automatic Seller-Delivery Partner Sync", () => {
  let server;
  let db;
  let baseUrl;
  let tempDir;

  before(async () => {
    process.env.GRAMA_SKIP_GEOCODE = "1";
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "grama-market-sync-test-"));
    const dbPath = path.join(tempDir, "test.db");
    const uploadDir = path.join(tempDir, "uploads");
    const app = createApp({ dbPath, uploadDir });
    server = app.server;
    db = app.db;
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    if (server) await new Promise(resolve => server.close(resolve));
    if (tempDir) fs.rmSync(tempDir, { recursive: true, force: true });
  });

  async function api(route, { method = "GET", token = "", body } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const res = await fetch(`${baseUrl}${route}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const data = await res.json();
    return { status: res.status, data };
  }

  it("protects private user/order data when unauthenticated and rejects unsafe images", async () => {
    const boot = await api("/api/bootstrap");
    assert.equal(boot.status, 200);
    assert.equal(boot.data.user, null);
    assert.equal(boot.data.orders.length, 0);
    assert.equal(boot.data.users.length, 0);
    assert.equal(boot.data.notifications.length, 0);

    const unauthOrders = await api("/api/orders");
    assert.equal(unauthOrders.status, 401);

    const badImg = await api("/api/auth/register", {
      method: "POST",
      body: {
        role: "delivery_partner",
        name: "Unsafe User",
        phone: "9900112233",
        village: "Kothapalli",
        district: "East Godavari",
        password: "Password123",
        profilePhoto: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="
      }
    });
    assert.equal(badImg.status, 400);
  });

  it("supports Buyer OTP registration, mobile login, Forgot/Reset password, Cart, Saved Addresses, Payment & Support", async () => {
    // 1. Registration fails without OTP
    const regNoOtp = await api("/api/auth/register", {
      method: "POST",
      body: { role: "customer", name: "Sita Devi", phone: "9123456780", password: "BuyerPass123" }
    });
    assert.equal(regNoOtp.status, 400);

    // 2. Send OTP & Verify OTP
    const otpSend = await api("/api/auth/send-otp", {
      method: "POST",
      body: { phone: "9123456780", purpose: "register", role: "customer" }
    });
    assert.equal(otpSend.status, 200);
    assert.ok(otpSend.data.otpPreview);

    const otpBad = await api("/api/auth/verify-otp", {
      method: "POST",
      body: { otpId: otpSend.data.otpId, phone: "9123456780", code: "000000", purpose: "register" }
    });
    assert.equal(otpBad.status, 400);

    const otpVerify = await api("/api/auth/verify-otp", {
      method: "POST",
      body: { otpId: otpSend.data.otpId, phone: "9123456780", code: otpSend.data.otpPreview, purpose: "register" }
    });
    assert.equal(otpVerify.status, 200);

    // 3. Complete Buyer registration with verified OTP (name, phone, optional email, password)
    const regOk = await api("/api/auth/register", {
      method: "POST",
      body: {
        role: "customer",
        otpId: otpSend.data.otpId,
        name: "Sita Devi",
        phone: "9123456780",
        email: "",
        password: "BuyerPass123"
      }
    });
    assert.equal(regOk.status, 201);
    assert.equal(regOk.data.user.role, "customer");

    // 4. Forgot Password & Reset Password via OTP
    const resetOtp = await api("/api/auth/send-otp", {
      method: "POST",
      body: { phone: "9123456780", purpose: "reset", role: "customer" }
    });
    assert.equal(resetOtp.status, 200);

    const resetRes = await api("/api/auth/reset-password", {
      method: "POST",
      body: {
        role: "customer",
        identity: "9123456780",
        otpId: resetOtp.data.otpId,
        code: resetOtp.data.otpPreview,
        password: "NewBuyerPass123"
      }
    });
    assert.equal(resetRes.status, 200);

    // Login with mobile + new password
    const loginRes = await api("/api/auth/login", {
      method: "POST",
      body: { role: "customer", identity: "9123456780", password: "NewBuyerPass123" }
    });
    assert.equal(loginRes.status, 200);
    const buyerToken = loginRes.data.token;

    // 5. Saved Addresses
    const addrRes = await api("/api/addresses", {
      method: "POST",
      token: buyerToken,
      body: {
        label: "Home",
        recipientName: "Sita Devi",
        phone: "9123456780",
        village: "Kothapalli",
        address: "Main Road, House 8",
        landmark: "Near School",
        isDefault: true
      }
    });
    assert.equal(addrRes.status, 201);
    assert.equal(addrRes.data.addresses.length, 1);

    // 6. Cart: add, update quantity, remove, and checkout with Online Payment
    const add1 = await api("/api/cart", { method: "POST", token: buyerToken, body: { productId: "p-201", quantity: 2 } });
    assert.equal(add1.status, 200);
    assert.equal(add1.data.cartItems[0].quantity, 2);

    const add2 = await api("/api/cart", { method: "POST", token: buyerToken, body: { productId: "p-202", quantity: 1 } });
    assert.equal(add2.data.cartItems.length, 2);

    const itemToUpdate = add2.data.cartItems.find(i => i.productId === "p-201");
    const updQty = await api(`/api/cart/${itemToUpdate.id}`, { method: "PATCH", token: buyerToken, body: { quantity: 3 } });
    assert.equal(updQty.data.cartItems.find(i => i.productId === "p-201").quantity, 3);

    // 6. Cart: reject unsupported payment methods, preserve COD checkout & order_items + cod_payments
    const cartInvalidPayRejected = await api("/api/orders/from-cart", {
      method: "POST",
      token: buyerToken,
      body: {
        deliveryOption: "home_delivery",
        paymentMethod: "crypto",
        customerName: "Sita Devi",
        customerPhone: "9123456780",
        villageName: "Kothapalli",
        deliveryAddress: "Main Road, House 8",
        landmark: "Near School"
      }
    });
    assert.equal(cartInvalidPayRejected.status, 400);

    const cartOrder = await api("/api/orders/from-cart", {
      method: "POST",
      token: buyerToken,
      body: {
        deliveryOption: "home_delivery",
        paymentMethod: "cod",
        idempotencyKey: "cart-idem-sita-1",
        customerName: "Sita Devi",
        customerPhone: "9123456780",
        villageName: "Kothapalli",
        deliveryAddress: "Main Road, House 8",
        landmark: "Near School"
      }
    });
    assert.equal(cartOrder.status, 201);
    assert.equal(cartOrder.data.orders.length, 1);
    assert.equal(cartOrder.data.orders[0].paymentMethod, "cod");
    assert.equal(cartOrder.data.orders[0].paymentStatus, "pending_cod");
    assert.equal(cartOrder.data.orders[0].codPayment.collectionStatus, "pending");
    assert.equal(cartOrder.data.orders[0].items.length, 2);
    assert.equal(cartOrder.data.cartItems.length, 0);

    const oiCount = db.prepare("SELECT COUNT(*) AS cnt FROM order_items WHERE order_id = ?").get(cartOrder.data.orders[0].id).cnt;
    assert.equal(oiCount, 2);

    // 7. Support ticket & cross-customer isolation
    const supRes = await api("/api/support", {
      method: "POST",
      token: buyerToken,
      body: { subject: "Delivery timing", message: "Please deliver before 6 PM" }
    });
    assert.equal(supRes.status, 201);
    assert.equal(supRes.data.supportTickets.length, 1);

    const demoCust = await api("/api/auth/demo", { method: "POST", body: { role: "customer" } });
    const demoCustOrders = await api("/api/orders", { token: demoCust.data.token });
    assert.ok(!demoCustOrders.data.orders.some(o => o.id === cartOrder.data.orders[0].id));
  });

  it("stores uploaded PNG images securely on disk", async () => {
    const tinyPng = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
    const reg = await api("/api/auth/register", {
      method: "POST",
      body: {
        role: "delivery_partner",
        name: "Kiran Rider",
        phone: "9988776655",
        email: "kiran@grama.test",
        village: "Kothapalli",
        district: "East Godavari",
        address: "Main Center",
        vehicleType: "Bike",
        vehicleNumber: "AP-05-KR-9999",
        serviceArea: "Kothapalli, Maddur",
        profilePhoto: tinyPng,
        password: "Password123"
      }
    });
    assert.equal(reg.status, 201);
    assert.ok(reg.data.user.profilePhoto.startsWith("/uploads/img-"));
    const imgRes = await fetch(`${baseUrl}${reg.data.user.profilePhoto}`);
    assert.equal(imgRes.status, 200);
  });

  it("synchronizes Buyer -> Seller -> Delivery Partner -> Customer automatically with duplicate prevention", async () => {
    const sellerDemo = await api("/api/auth/demo", { method: "POST", body: { role: "seller" } });
    const customerDemo = await api("/api/auth/demo", { method: "POST", body: { role: "customer" } });
    const adminDemo = await api("/api/auth/demo", { method: "POST", body: { role: "admin" } });
    const partnerDemo = await api("/api/auth/demo", { method: "POST", body: { role: "delivery_partner" } });
    const partner2Login = await api("/api/auth/login", {
      method: "POST",
      body: { role: "delivery_partner", identity: "9988776655", password: "Password123" }
    });

    const sellerToken = sellerDemo.data.token;
    const customerToken = customerDemo.data.token;
    const adminToken = adminDemo.data.token;
    const partnerToken = partnerDemo.data.token;
    const partner2Token = partner2Login.data.token;

    // 1. Buyer places order
    const orderRes = await api("/api/orders", {
      method: "POST",
      token: customerToken,
      body: {
        orderType: "product_order",
        businessId: "b-demo-seller",
        productId: "p-demo-seller",
        deliveryOption: "home_delivery",
        quantity: 2,
        customerName: "Anitha Devi",
        customerPhone: "9876543219",
        villageName: "Sample Village",
        deliveryAddress: "House 22, Canal Road",
        landmark: "Near Water Tank",
        deliveryInstructions: "Call on arrival",
        idempotencyKey: "single-order-idem-1",
        customerLat: 17.6868,
        customerLng: 83.2185
      }
    });
    assert.equal(orderRes.status, 201);
    const order = orderRes.data.order;

    // Duplicate click prevention via idempotencyKey
    const dupOrderRes = await api("/api/orders", {
      method: "POST",
      token: customerToken,
      body: {
        orderType: "product_order",
        businessId: "b-demo-seller",
        productId: "p-demo-seller",
        deliveryOption: "home_delivery",
        quantity: 2,
        customerName: "Anitha Devi",
        customerPhone: "9876543219",
        villageName: "Sample Village",
        deliveryAddress: "House 22, Canal Road",
        landmark: "Near Water Tank",
        idempotencyKey: "single-order-idem-1"
      }
    });
    assert.equal(dupOrderRes.status, 200);
    assert.equal(dupOrderRes.data.duplicatePrevented, true);
    assert.equal(dupOrderRes.data.order.id, order.id);
    assert.equal(order.status, "Order Placed");
    assert.equal(order.productImage, "assets/farming.jpg");
    assert.equal(order.sellerName, "Demo Seller");
    assert.equal(order.sellerPhone, "0000000002");
    assert.equal(order.sellerVillage, "Sample Village");
    assert.equal(order.totalPrice, 115);
    assert.ok(order.estimatedDistance.includes("1.2 km"));
    assert.match(String(order.deliveryOtp || ""), /^\d{4}$/);

    // Seller sees notification for new order, but must NOT see buyer's deliveryOtp
    const sellerOrdersCheck = await api("/api/orders", { token: sellerToken });
    const sellerOrderView = sellerOrdersCheck.data.orders.find(o => o.id === order.id);
    assert.equal(sellerOrderView.deliveryOtp, "");
    const sellerNotifs1 = await api("/api/notifications", { token: sellerToken });
    assert.ok(sellerNotifs1.data.notifications.some(n => n.orderId === order.id && n.title.includes("New Order")));

    // 2. Seller accepts order then confirms order -> automatically broadcasts delivery request to Available Requests
    const acceptOnlyRes = await api(`/api/orders/${order.id}/seller-action`, {
      method: "PATCH",
      token: sellerToken,
      body: { action: "accept_order" }
    });
    assert.equal(acceptOnlyRes.status, 200);
    assert.equal(acceptOnlyRes.data.order.status, "Seller Accepted");

    const confirmRes = await api(`/api/orders/${order.id}/seller-action`, {
      method: "PATCH",
      token: sellerToken,
      body: { action: "confirm_order" }
    });
    assert.equal(confirmRes.status, 200);
    assert.equal(confirmRes.data.order.status, "Seller Confirmed");
    assert.equal(confirmRes.data.order.deliveryRequest.requestStatus, "open");

    // Available Delivery Partners see open request with masked customer PII before claim
    const demoPartner2Login = await api("/api/auth/login", {
      method: "POST",
      body: { role: "delivery_partner", identity: "suresh.demo", password: "PartnerDemo123" }
    });
    const demoPartner2Token = demoPartner2Login.data.token;
    const partnerBeforeAssign1 = await api("/api/orders", { token: partnerToken });
    const partnerBeforeAssign2 = await api("/api/orders", { token: demoPartner2Token });
    const openView1 = partnerBeforeAssign1.data.orders.find(o => o.id === order.id);
    assert.ok(openView1);
    assert.equal(openView1.customerName, "Verified Buyer");
    assert.ok(openView1.customerPhone.startsWith("••••"));
    assert.ok(partnerBeforeAssign2.data.orders.some(o => o.id === order.id));

    // GPS sharing is rejected before assignment & acceptance (403)
    const gpsBeforeAccept = await api(`/api/orders/${order.id}/location`, {
      method: "POST",
      token: partnerToken,
      body: { lat: 17.68, lng: 83.21 }
    });
    assert.equal(gpsBeforeAccept.status, 403);

    // Buyer receives confirmed notification
    const custNotifs1 = await api("/api/notifications", { token: customerToken });
    assert.ok(custNotifs1.data.notifications.some(n => n.orderId === order.id && n.title.includes("Order Confirmed")));

    // 3. Seller assigns specific delivery partner (and prevents duplicate delivery_requests rows)
    const assignRes = await api(`/api/orders/${order.id}/seller-action`, {
      method: "PATCH",
      token: sellerToken,
      body: { action: "assign_partner", deliveryPartnerId: "demo-partner" }
    });
    assert.equal(assignRes.status, 200);
    assert.equal(assignRes.data.order.status, "Delivery Partner Assigned");
    assert.equal(assignRes.data.order.deliveryPartnerId, "demo-partner");

    // Assigned partner now sees the order & deliveryOtp remains hidden from partner
    const partnerOrdersAfterAssign = await api("/api/orders", { token: partnerToken });
    const assignedPartnerView = partnerOrdersAfterAssign.data.orders.find(o => o.id === order.id);
    assert.ok(assignedPartnerView);
    assert.equal(assignedPartnerView.deliveryOtp, "");
    const partner2OrdersCheck = await api("/api/orders", { token: partner2Token });
    assert.ok(!partner2OrdersCheck.data.orders.some(o => o.id === order.id));

    const reqCount = db.prepare("SELECT COUNT(*) AS cnt FROM delivery_requests WHERE order_id = ?").get(order.id).cnt;
    assert.equal(reqCount, 1);

    // 4. Assigned Delivery Partner accepts; second partner cannot accept same request (409)
    const partner2Steal = await api(`/api/orders/${order.id}/partner-action`, {
      method: "PATCH",
      token: partner2Token,
      body: { action: "accept" }
    });
    assert.equal(partner2Steal.status, 403);

    const partnerAccept = await api(`/api/orders/${order.id}/partner-action`, {
      method: "PATCH",
      token: partnerToken,
      body: { action: "accept" }
    });
    assert.equal(partnerAccept.status, 200);
    assert.equal(partnerAccept.data.order.status, "Delivery Accepted");

    // Once accepted by Partner 1, Partner 2 immediately loses it from available list & cannot steal it (409)
    const partner2AfterClaim = await api("/api/orders", { token: demoPartner2Token });
    assert.ok(!partner2AfterClaim.data.orders.some(o => o.id === order.id));
    const partner2LateSteal = await api(`/api/orders/${order.id}/partner-action`, {
      method: "PATCH",
      token: demoPartner2Token,
      body: { action: "accept" }
    });
    assert.equal(partner2LateSteal.status, 409);

    // Seller gets delivery accepted notification
    const sellerNotifs2 = await api("/api/notifications", { token: sellerToken });
    assert.ok(sellerNotifs2.data.notifications.some(n => n.orderId === order.id && n.title.includes("Delivery Accepted")));

    // 5. Seller marks Preparing Order -> Ready for Pickup & Assigned Partner streams real GPS
    const prepRes = await api(`/api/orders/${order.id}/seller-action`, {
      method: "PATCH",
      token: sellerToken,
      body: { action: "update_status", status: "Seller Preparing Order" }
    });
    assert.equal(prepRes.data.order.status, "Seller Preparing Order");

    const readyRes = await api(`/api/orders/${order.id}/seller-action`, {
      method: "PATCH",
      token: sellerToken,
      body: { action: "update_status", status: "Ready for Pickup" }
    });
    assert.equal(readyRes.data.order.status, "Ready for Pickup");

    // Live GPS Location sharing (RBAC + Haversine distance/ETA)
    const gpsForbidden = await api(`/api/orders/${order.id}/location`, {
      method: "POST",
      token: partner2Token,
      body: { lat: 17.68, lng: 83.21 }
    });
    assert.equal(gpsForbidden.status, 403);

    const gpsOk = await api(`/api/orders/${order.id}/location`, {
      method: "POST",
      token: partnerToken,
      body: { lat: 17.68, lng: 83.21, accuracy: 10, heading: 90, speed: 6 }
    });
    assert.equal(gpsOk.status, 200);
    assert.equal(gpsOk.data.order.trackingActive, true);
    assert.equal(gpsOk.data.order.partnerLat, 17.68);
    assert.ok(gpsOk.data.order.remainingDistanceKm > 0);
    assert.ok(gpsOk.data.order.etaMinutes >= 1);

    const trackBuyer = await api(`/api/orders/${order.id}/tracking`, { token: customerToken });
    assert.equal(trackBuyer.status, 200);
    assert.equal(trackBuyer.data.order.partnerLat, 17.68);
    assert.equal(trackBuyer.data.order.deliveryOtp, order.deliveryOtp);

    const trackForbidden = await api(`/api/orders/${order.id}/tracking`, { token: partner2Token });
    assert.equal(trackForbidden.status, 403);

    // Order Chat between Buyer and assigned Delivery Partner
    const chatBuyerSend = await api(`/api/orders/${order.id}/messages`, {
      method: "POST",
      token: customerToken,
      body: { message: "Please call when reaching canal road" }
    });
    assert.equal(chatBuyerSend.status, 201);
    const chatPartnerSend = await api(`/api/orders/${order.id}/messages`, {
      method: "POST",
      token: partnerToken,
      body: { message: "On the way now!" }
    });
    assert.equal(chatPartnerSend.status, 201);
    assert.equal(chatPartnerSend.data.messages.length, 2);
    const chatOtherForbidden = await api(`/api/orders/${order.id}/messages`, { token: partner2Token });
    assert.equal(chatOtherForbidden.status, 403);

    // 6. Delivery partner marks Picked Up -> Shipped / On the Way -> Out for Delivery -> Mark as Delivered (COD Collected)
    const pickedRes = await api(`/api/orders/${order.id}/partner-action`, {
      method: "PATCH",
      token: partnerToken,
      body: { action: "update_status", status: "Picked Up" }
    });
    assert.equal(pickedRes.data.order.status, "Picked Up");

    const shippedRes = await api(`/api/orders/${order.id}/partner-action`, {
      method: "PATCH",
      token: partnerToken,
      body: { action: "update_status", status: "Shipped / On the Way" }
    });
    assert.equal(shippedRes.data.order.status, "Shipped / On the Way");

    const outRes = await api(`/api/orders/${order.id}/partner-action`, {
      method: "PATCH",
      token: partnerToken,
      body: { action: "update_status", status: "Out for Delivery" }
    });
    assert.equal(outRes.data.order.status, "Out for Delivery");

    // Reject Delivered if wrong Customer OTP is supplied; accept valid OTP or direct COD confirmation
    const delivWrongOtp = await api(`/api/orders/${order.id}/partner-action`, {
      method: "PATCH",
      token: partnerToken,
      body: { action: "update_status", status: "Delivered", deliveryOtp: "0000" }
    });
    assert.equal(delivWrongOtp.status, 400);

    // Succeed Delivered & COD Collected, saving completion time, payment collection status & assignment record
    const delivRes = await api(`/api/orders/${order.id}/partner-action`, {
      method: "PATCH",
      token: partnerToken,
      body: { action: "update_status", status: "Delivered", codCollected: true, deliveryOtp: order.deliveryOtp }
    });
    assert.equal(delivRes.status, 200);
    assert.equal(delivRes.data.order.status, "COD Collected");
    assert.equal(delivRes.data.order.paymentStatus, "cod_collected");
    assert.equal(delivRes.data.order.codPayment.collectionStatus, "collected");
    assert.ok(delivRes.data.order.deliveredAt);
    assert.ok(delivRes.data.order.codCollectedAt);
    assert.equal(delivRes.data.order.trackingActive, false);
    assert.equal(delivRes.data.order.deliveryOtpVerified, true);
    assert.equal(delivRes.data.order.deliveryRequest.requestStatus, "completed");
    assert.equal(delivRes.data.order.assignment.status, "completed");

    // GPS location updates are rejected once order is Delivered
    const gpsAfterDelivered = await api(`/api/orders/${order.id}/location`, {
      method: "POST",
      token: partnerToken,
      body: { lat: 17.686, lng: 83.218 }
    });
    assert.equal(gpsAfterDelivered.status, 400);

    // Customer received pickup and delivered notifications
    const custNotifsFinal = await api("/api/notifications", { token: customerToken });
    assert.ok(custNotifsFinal.data.notifications.some(n => n.orderId === order.id && n.title.includes("Picked Up")));
    assert.ok(custNotifsFinal.data.notifications.some(n => n.orderId === order.id && n.title.includes("Delivered")));

    // Admin sees full order & delivery history
    const adminOrders = await api("/api/orders", { token: adminToken });
    const trackedAdmin = adminOrders.data.orders.find(o => o.id === order.id);
    assert.equal(trackedAdmin.status, "COD Collected");
    assert.ok(trackedAdmin.statusHistory.length >= 9);

    // Role-based access & privacy checks
    const custPartnersForbidden = await api("/api/delivery-partners", { token: customerToken });
    assert.equal(custPartnersForbidden.status, 403);
    const partnerUpdateOtherForbidden = await api(`/api/orders/${order.id}/partner-action`, {
      method: "PATCH",
      token: partner2Token,
      body: { action: "update_status", status: "Picked Up" }
    });
    assert.equal(partnerUpdateOtherForbidden.status, 403);

    // Test Delivery Partner Reject Delivery -> reopens request & Admin manages Failed/Cancelled order
    const order2Res = await api("/api/orders", {
      method: "POST",
      token: customerToken,
      body: {
        orderType: "product_order",
        businessId: "b-demo-seller",
        productId: "p-demo-seller",
        deliveryOption: "home_delivery",
        quantity: 1,
        customerName: "Anitha Devi",
        customerPhone: "9876543219",
        villageName: "Sample Village",
        deliveryAddress: "House 22, Canal Road",
        landmark: "Near Water Tank"
      }
    });
    const order2Id = order2Res.data.order.id;
    await api(`/api/orders/${order2Id}/seller-action`, { method: "PATCH", token: sellerToken, body: { action: "accept" } });
    await api(`/api/orders/${order2Id}/seller-action`, {
      method: "PATCH",
      token: sellerToken,
      body: { action: "assign_partner", deliveryPartnerId: "demo-partner" }
    });
    const rejectDeliv = await api(`/api/orders/${order2Id}/partner-action`, {
      method: "PATCH",
      token: partnerToken,
      body: { action: "reject" }
    });
    assert.equal(rejectDeliv.status, 200);
    assert.equal(rejectDeliv.data.order.deliveryPartnerId, "");
    assert.equal(rejectDeliv.data.order.deliveryRequest.requestStatus, "open");

    // Admin assigns another partner and handles Delivery Failed -> reassign
    const adminReassign = await api(`/api/orders/${order2Id}/admin-action`, {
      method: "PATCH",
      token: adminToken,
      body: { deliveryPartnerId: partner2Login.data.user.id }
    });
    assert.equal(adminReassign.status, 200);
    assert.equal(adminReassign.data.order.status, "Delivery Partner Assigned");
  });

  it("supports all 4 demo accounts by username/email, distinct validation errors, session refresh & demo-real data isolation", async () => {
    const demoMatrix = [
      { role: "customer", username: "buyer.demo", email: "customer.demo@gramamarket.local", password: "CustomerDemo123" },
      { role: "seller", username: "seller.demo", email: "seller.demo@gramamarket.local", password: "SellerDemo123" },
      { role: "delivery_partner", username: "partner.demo", email: "partner.demo@gramamarket.local", password: "PartnerDemo123" },
      { role: "admin", username: "admin.demo", email: "admin.demo@gramamarket.local", password: "AdminDemo123" }
    ];

    for (const acc of demoMatrix) {
      // Login via short username
      const byUser = await api("/api/auth/login", {
        method: "POST",
        body: { role: acc.role, identity: acc.username, password: acc.password }
      });
      assert.equal(byUser.status, 200, `Expected username login 200 for ${acc.role}`);
      assert.equal(byUser.data.user.role, acc.role);
      assert.equal(byUser.data.user.isDemo, true);

      // Session persistence across refresh (/api/bootstrap)
      const boot = await api("/api/bootstrap", { token: byUser.data.token });
      assert.equal(boot.status, 200);
      assert.equal(boot.data.user.id, byUser.data.user.id);
      assert.equal(boot.data.user.role, acc.role);

      // Login via email
      const byEmail = await api("/api/auth/login", {
        method: "POST",
        body: { role: acc.role, identity: acc.email, password: acc.password }
      });
      assert.equal(byEmail.status, 200, `Expected email login 200 for ${acc.role}`);

      // Logout clears session
      const out = await api("/api/auth/logout", { method: "POST", token: byUser.data.token });
      assert.equal(out.status, 200);
      const afterLogoutBoot = await api("/api/bootstrap", { token: byUser.data.token });
      assert.equal(afterLogoutBoot.data.user, null);

      // Instant demo login (no OTP required)
      const instant = await api("/api/auth/demo", { method: "POST", body: { role: acc.role } });
      assert.equal(instant.status, 200);
      assert.equal(instant.data.user.role, acc.role);
    }

    // Distinct error messages for unknown user vs wrong password vs wrong role
    const badUnknown = await api("/api/auth/login", {
      method: "POST",
      body: { role: "customer", identity: "nonexistent@grama.local", password: "AnyPassword1" }
    });
    assert.equal(badUnknown.status, 401);
    assert.match(badUnknown.data.error, /No account found/i);

    const badPass = await api("/api/auth/login", {
      method: "POST",
      body: { role: "seller", identity: "seller.demo", password: "WrongPassword99" }
    });
    assert.equal(badPass.status, 401);
    assert.match(badPass.data.error, /Incorrect password/i);
    assert.notEqual(badUnknown.data.error, badPass.data.error);

    const badRole = await api("/api/auth/login", {
      method: "POST",
      body: { role: "seller", identity: "buyer.demo", password: "CustomerDemo123" }
    });
    assert.equal(badRole.status, 403);
    assert.match(badRole.data.error, /registered as/i);

    // Demo Admin sees ONLY demo users and demo orders (never real customer Sita Devi's account/orders)
    const adminDemoRes = await api("/api/auth/demo", { method: "POST", body: { role: "admin" } });
    const adminBoot = await api("/api/bootstrap", { token: adminDemoRes.data.token });
    assert.ok(adminBoot.data.users.every(u => u.isDemo === true));
    assert.ok(!adminBoot.data.users.some(u => u.name === "Sita Devi"));
    assert.ok(!adminBoot.data.orders.some(o => o.customerName === "Sita Devi"));

    // Reset Demo Data leaves real customer Sita Devi's order intact
    const resetRes = await api("/api/auth/demo-reset", { method: "POST", token: adminDemoRes.data.token });
    assert.equal(resetRes.status, 200);
    const sitaOrdersCount = db.prepare("SELECT COUNT(*) AS cnt FROM orders WHERE customer_name = 'Sita Devi'").get().cnt;
    assert.ok(sitaOrdersCount >= 1);
  });

  it("includes every i18n key used in script.js in both English and Telugu dictionaries", () => {
    const i18nSrc = fs.readFileSync(path.join(__dirname, "..", "i18n.js"), "utf8");
    const scriptSrc = fs.readFileSync(path.join(__dirname, "..", "script.js"), "utf8");
    const sandbox = { window: {} };
    const vm = require("node:vm");
    vm.runInNewContext(i18nSrc, sandbox);
    const { en, te } = sandbox.window.GRAMA_I18N;
    const keys = [...scriptSrc.matchAll(/\bt\(\s*["']([a-zA-Z0-9_]+)["']\s*\)/g)].map(m => m[1]);
    const uniqueKeys = [...new Set(keys)];
    assert.ok(uniqueKeys.length > 50);
    for (const k of uniqueKeys) {
      assert.ok(Object.hasOwn(en, k), `Missing EN key: ${k}`);
      assert.ok(Object.hasOwn(te, k), `Missing TE key: ${k}`);
    }
  });

  it("supports product deals, stock deduction, product reviews, product requests, stats & one-click reorder", async () => {
    const sellerDemo = await api("/api/auth/demo", { method: "POST", body: { role: "seller" } });
    const buyerDemo = await api("/api/auth/demo", { method: "POST", body: { role: "customer" } });
    assert.equal(sellerDemo.status, 200);
    assert.equal(buyerDemo.status, 200);

    // Real DB marketplace stats in bootstrap
    const initBoot = await api("/api/bootstrap");
    assert.equal(initBoot.status, 200);
    assert.ok(initBoot.data.stats.businessesCount >= 1);
    assert.ok(initBoot.data.stats.productsCount >= 1);
    assert.ok(initBoot.data.stats.villagesCount >= 1);

    // Seller creates a featured deal product with stock = 4
    const createdProd = await api("/api/products", {
      method: "POST",
      token: sellerDemo.data.token,
      body: {
        name: "Village Cow Ghee",
        category: "Dairy Businesses",
        price: 420,
        originalPrice: 525,
        stockQty: 4,
        offerLabel: "Festival Offer",
        isFeatured: true,
        unit: "500 ml",
        village: "Sample Village",
        description: "Pure village bilona ghee"
      }
    });
    assert.equal(createdProd.status, 201);
    assert.equal(createdProd.data.product.discountPercent, 20);
    assert.equal(createdProd.data.product.stockQty, 4);
    assert.equal(createdProd.data.product.isFeatured, true);

    // Buyer places COD order for 2 units -> stock deducts to 2; ordering 3 fails with 400
    const orderOk = await api("/api/orders", {
      method: "POST",
      token: buyerDemo.data.token,
      body: {
        businessId: createdProd.data.product.businessId,
        productId: createdProd.data.product.id,
        quantity: 2,
        paymentMethod: "cod",
        deliveryOption: "home_delivery",
        villageName: "Sample Village",
        deliveryAddress: "12 Temple Road",
        landmark: "Near School",
        customerPhone: "9876543210"
      }
    });
    assert.equal(orderOk.status, 201);

    const overStock = await api("/api/orders", {
      method: "POST",
      token: buyerDemo.data.token,
      body: {
        businessId: createdProd.data.product.businessId,
        productId: createdProd.data.product.id,
        quantity: 3,
        paymentMethod: "cod",
        deliveryOption: "home_delivery",
        villageName: "Sample Village",
        deliveryAddress: "12 Temple Road",
        landmark: "Near School",
        customerPhone: "9876543210"
      }
    });
    assert.equal(overStock.status, 400);

    // Product-specific review
    const revRes = await api("/api/reviews", {
      method: "POST",
      token: buyerDemo.data.token,
      body: {
        businessId: createdProd.data.product.businessId,
        productId: createdProd.data.product.id,
        rating: 5,
        text: "Aromatic pure cow ghee!"
      }
    });
    assert.equal(revRes.status, 201);

    // Buyer one-click Reorder adds item back into cart
    const reorderRes = await api(`/api/orders/${orderOk.data.order.id}/reorder`, {
      method: "POST",
      token: buyerDemo.data.token
    });
    assert.equal(reorderRes.status, 200);
    assert.ok(reorderRes.data.cartItems.some(c => c.productId === createdProd.data.product.id));

    // Request a Product -> Seller marks Available Now
    const reqCreate = await api("/api/product-requests", {
      method: "POST",
      token: buyerDemo.data.token,
      body: {
        productName: "Organic Turmeric Powder",
        category: "Vegetables & Fruits",
        village: "Sample Village",
        quantityNeeded: "1 kg",
        notes: "Fresh harvest"
      }
    });
    assert.equal(reqCreate.status, 201);
    assert.equal(reqCreate.data.request.status, "Open");

    const reqPatch = await api(`/api/product-requests/${reqCreate.data.request.id}`, {
      method: "PATCH",
      token: sellerDemo.data.token,
      body: { status: "Available Now" }
    });
    assert.equal(reqPatch.status, 200);
    assert.equal(reqPatch.data.request.status, "Available Now");
  });

  it("serves expanded 25-category catalog with unique product images and GET /api/categories + /api/products filtering", async () => {
    const expectedCategories = [
      "Vegetables & Fruits",
      "Clothing",
      "Grocery",
      "Dairy Businesses",
      "Bakeries",
      "Medical Stores",
      "Furniture Shops",
      "Electronics",
      "Agriculture",
      "Handicrafts",
      "Home & Kitchen",
      "Beauty & Personal Care",
      "Stationery & Books",
      "Mobile Accessories",
      "Sports & Fitness",
      "Footwear",
      "Bags & Luggage",
      "Pet Care",
      "Hardware Shops",
      "Fashion Accessories",
      "Organic Products",
      "Snacks & Beverages",
      "Home Decor",
      "Electrical Products",
      "Local Village Special Products"
    ];

    const catRes = await api("/api/categories");
    assert.equal(catRes.status, 200);
    const catMap = new Map(catRes.data.categories.map(c => [c.category, c.productCount]));
    for (const catName of expectedCategories) {
      assert.ok((catMap.get(catName) || 0) >= 15, `Expected >= 15 products in "${catName}", got ${catMap.get(catName) || 0}`);
    }

    const seededRows = db.prepare("SELECT id, name, category, image FROM products WHERE id LIKE 'p-exp-%' OR (id LIKE 'p-%' AND length(id) <= 6)").all();
    assert.ok(seededRows.length >= 408, `Expected >= 408 seeded products, got ${seededRows.length}`);

    const seenImages = new Set();
    for (const row of seededRows) {
      assert.ok(row.image && row.image.trim().length > 0, `Missing image for ${row.id}`);
      assert.equal(seenImages.has(row.image), false, `Duplicate product image detected for ${row.id} (${row.name}): ${row.image}`);
      seenImages.add(row.image);
      if (row.image.startsWith("assets/catalog/")) {
        const diskPath = path.join(__dirname, "..", row.image);
        assert.ok(fs.existsSync(diskPath) && fs.statSync(diskPath).size > 4096, `Catalog asset invalid/missing: ${diskPath}`);
      }
    }

    const page1 = await api("/api/products?category=Vegetables%20%26%20Fruits&limit=9&offset=0");
    assert.equal(page1.status, 200);
    assert.equal(page1.data.products.length, 9);
    assert.ok(page1.data.total >= 22);
    assert.equal(page1.data.hasMore, true);

    const searchRes = await api("/api/products?search=Mango&limit=20");
    assert.equal(searchRes.status, 200);
    assert.ok(searchRes.data.products.some(p => p.name.includes("Mango")));
  });

  it("matches phone numbers across +91, leading 0, and spacing formats during login & password reset", async () => {
    const reg = await api("/api/auth/register", {
      method: "POST",
      body: {
        role: "seller",
        name: "Ramesh Village Shop",
        phone: "+917981280399",
        email: "ramesh.shop@grama.test",
        village: "Kothapalli",
        district: "East Godavari",
        address: "Main Bazaar",
        businessName: "Ramesh Kirana",
        businessCategory: "Grocery",
        password: "SellerPass123"
      }
    });
    assert.equal(reg.status, 201);

    for (const variant of ["7981280399", "07981280399", "+91 79812 80399", "917981280399"]) {
      const loginTry = await api("/api/auth/login", {
        method: "POST",
        body: { role: "seller", identity: variant, password: "SellerPass123" }
      });
      assert.equal(loginTry.status, 200, `Expected login 200 for phone variant "${variant}"`);
      assert.equal(loginTry.data.user.email, "ramesh.shop@grama.test");
    }

    const dupPhoneTry = await api("/api/auth/send-otp", {
      method: "POST",
      body: { phone: "7981280399", purpose: "register", role: "customer" }
    });
    assert.equal(dupPhoneTry.status, 409);

    const otpReset = await api("/api/auth/send-otp", {
      method: "POST",
      body: { phone: "7981280399", purpose: "reset", role: "seller" }
    });
    assert.equal(otpReset.status, 200);
    assert.equal(otpReset.data.phone, "+917981280399");

    const loginByName = await api("/api/auth/login", {
      method: "POST",
      body: { role: "seller", identity: "Ramesh Village Shop", password: "SellerPass123" }
    });
    assert.equal(loginByName.status, 200);
    assert.equal(loginByName.data.user.email, "ramesh.shop@grama.test");
  });

  it("supports Online Payment orders (Google Pay, PhonePe, Paytm, PayPal) alongside COD", async () => {
    const buyerDemo = await api("/api/auth/demo", { method: "POST", body: { role: "customer" } });
    assert.equal(buyerDemo.status, 200);

    const onlineDirect = await api("/api/orders", {
      method: "POST",
      token: buyerDemo.data.token,
      body: {
        orderType: "product_order",
        businessId: "b-demo-seller",
        productId: "p-demo-seller",
        deliveryOption: "home_delivery",
        quantity: 1,
        paymentMethod: "online",
        paymentRef: "Google Pay · buyer@okaxis",
        customerName: "Demo Customer",
        customerPhone: "9876543210",
        villageName: "Sample Village",
        deliveryAddress: "House 4, Temple Street",
        landmark: "Near Panchayat"
      }
    });
    assert.equal(onlineDirect.status, 201);
    assert.equal(onlineDirect.data.order.paymentMethod, "online");
    assert.equal(onlineDirect.data.order.paymentStatus, "paid");
    assert.equal(onlineDirect.data.order.paymentRef, "Google Pay · buyer@okaxis");

    await api("/api/cart", {
      method: "POST",
      token: buyerDemo.data.token,
      body: { productId: "p-demo-seller", quantity: 1 }
    });
    const onlineCart = await api("/api/orders/from-cart", {
      method: "POST",
      token: buyerDemo.data.token,
      body: {
        deliveryOption: "home_delivery",
        paymentMethod: "online",
        paymentRef: "PhonePe · 9876543210@ybl",
        customerName: "Demo Customer",
        customerPhone: "9876543210",
        villageName: "Sample Village",
        deliveryAddress: "House 4, Temple Street",
        landmark: "Near Panchayat"
      }
    });
    assert.equal(onlineCart.status, 201);
    assert.equal(onlineCart.data.orders[0].paymentMethod, "online");
    assert.equal(onlineCart.data.orders[0].paymentStatus, "paid");
    assert.equal(onlineCart.data.orders[0].paymentRef, "PhonePe · 9876543210@ybl");
  });

  it("supports simple sample logins (buyer, seller, partner/delivery, admin) with password 12345678", async () => {
    const sampleMatrix = [
      { role: "customer", identity: "buyer" },
      { role: "seller", identity: "seller" },
      { role: "delivery_partner", identity: "partner" },
      { role: "delivery_partner", identity: "delivery" },
      { role: "admin", identity: "admin" }
    ];
    for (const s of sampleMatrix) {
      const res = await api("/api/auth/login", {
        method: "POST",
        body: { role: s.role, identity: s.identity, password: "12345678" }
      });
      assert.equal(res.status, 200, `Expected 200 for sample login ${s.role}/${s.identity}`);
      assert.equal(res.data.user.role, s.role);
      assert.equal(res.data.user.isDemo, false);
    }
  });

  it("supports demo username aliases without OTP and runs full static Netlify demo engine", async () => {
    const aliasMatrix = [
      { role: "customer", identity: "customer.demo", password: "CustomerDemo123" },
      { role: "customer", identity: "demo_customer", password: "CustomerDemo123" },
      { role: "seller", identity: "demo_seller", password: "SellerDemo123" },
      { role: "delivery_partner", identity: "delivery.demo", password: "PartnerDemo123" },
      { role: "delivery_partner", identity: "demo_partner", password: "PartnerDemo123" },
      { role: "admin", identity: "demo_admin", password: "AdminDemo123" }
    ];
    for (const a of aliasMatrix) {
      const res = await api("/api/auth/login", {
        method: "POST",
        body: { role: a.role, identity: a.identity, password: a.password }
      });
      assert.equal(res.status, 200, `Expected 200 for demo alias ${a.role}/${a.identity}`);
      assert.equal(res.data.user.role, a.role);
      assert.equal(res.data.user.isDemo, true);
    }

    // Verify demo-mode.js static engine (used on Netlify without Node backend)
    const vm = require("node:vm");
    const store = new Map();
    const catalogJson = fs.readFileSync(path.join(__dirname, "..", "data_catalog.json"), "utf8");
    const sandbox = {
      window: {},
      localStorage: {
        getItem: k => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: k => store.delete(k)
      },
      fetch: async () => ({ ok: true, json: async () => JSON.parse(catalogJson) }),
      URL
    };
    vm.createContext(sandbox);
    vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "demo-mode.js"), "utf8"), sandbox);
    const demoApi = sandbox.window.GRAMA_DEMO_API;
    assert.ok(demoApi && typeof demoApi.handle === "function");

    const demoRoles = [
      { role: "customer", username: "buyer.demo", password: "CustomerDemo123" },
      { role: "seller", username: "seller.demo", password: "SellerDemo123" },
      { role: "delivery_partner", username: "partner.demo", password: "PartnerDemo123" },
      { role: "admin", username: "admin.demo", password: "AdminDemo123" }
    ];
    for (const d of demoRoles) {
      const instant = await demoApi.handle("/api/auth/demo", { method: "POST", body: JSON.stringify({ role: d.role }) });
      assert.equal(instant.user.role, d.role);
      assert.equal(instant.user.isDemo, true);
      assert.ok(instant.token);

      const boot = await demoApi.handle("/api/bootstrap", { method: "GET" }, instant.token);
      assert.equal(boot.user.role, d.role);
      assert.ok(boot.businesses.length >= 25);
      assert.ok(boot.products.length >= 50);
      assert.ok(boot.orders.length >= 1, `Expected seeded orders for ${d.role} dashboard`);

      const manual = await demoApi.handle("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ role: d.role, identity: d.username, password: d.password })
      });
      assert.equal(manual.user.role, d.role);
    }

    // Real customer registration still requires OTP verification in static engine too
    await assert.rejects(
      () => demoApi.handle("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ role: "customer", name: "Test Real", phone: "9998887776", password: "Password123" })
      }),
      /OTP mobile verification/i
    );
  });
});
