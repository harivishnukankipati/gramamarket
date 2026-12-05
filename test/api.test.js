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

    // 6. Cart: add, update quantity, checkout with Online Payment
    const cartOrder = await api("/api/orders/from-cart", {
      method: "POST",
      token: buyerToken,
      body: {
        deliveryOption: "home_delivery",
        paymentMethod: "online",
        paymentRef: "sita@upi",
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
    assert.equal(cartOrder.data.orders[0].paymentMethod, "online");
    assert.equal(cartOrder.data.orders[0].paymentStatus, "paid");
    assert.equal(cartOrder.data.orders[0].paymentRef, "sita@upi");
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

    // Delivery partners see ONLY orders assigned to them (unassigned open orders stay hidden)
    const demoPartner2Login = await api("/api/auth/login", {
      method: "POST",
      body: { role: "delivery_partner", identity: "suresh.demo", password: "PartnerDemo123" }
    });
    const demoPartner2Token = demoPartner2Login.data.token;
    const partnerBeforeAssign1 = await api("/api/orders", { token: partnerToken });
    const partnerBeforeAssign2 = await api("/api/orders", { token: demoPartner2Token });
    assert.ok(!partnerBeforeAssign1.data.orders.some(o => o.id === order.id));
    assert.ok(!partnerBeforeAssign2.data.orders.some(o => o.id === order.id));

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

    // Reject Delivered without OTP OR with wrong Customer OTP
    const delivNoOtp = await api(`/api/orders/${order.id}/partner-action`, {
      method: "PATCH",
      token: partnerToken,
      body: { action: "update_status", status: "Delivered" }
    });
    assert.equal(delivNoOtp.status, 400);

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
});
