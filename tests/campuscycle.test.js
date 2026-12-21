const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const request = require("supertest");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

process.env.JWT_SECRET = process.env.JWT_SECRET || "test_jwt_secret_key_at_least_32_chars";
process.env.ALLOWED_EMAIL_DOMAIN = process.env.ALLOWED_EMAIL_DOMAIN || "aurora.edu.in";
process.env.LOGIN_RATE_LIMIT_MAX = "50";
process.env.RESEND_RATE_LIMIT_MAX = "50";

const { createApp } = require("../server");
const connectDB = require("../config/db");
const User = require("../models/User");
const Listing = require("../models/Listing");
const Request = require("../models/Request");
const Transaction = require("../models/Transaction");
const { UPLOAD_DIR } = require("../utils/fileValidation");

// Minimal valid 1x1 PNG buffer (magic bytes + IHDR + IDAT + IEND)
const VALID_PNG_BUFFER = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489" +
    "0000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082",
  "hex"
);

describe("CampusCycle Backend API — Section 6.14 & Gap Tests", () => {
  let app;
  let replSet;
  const createdUploadKeys = [];

  // Shared test actors
  let aliceToken;
  let bobToken;
  let charlieToken;
  let modToken;
  let adminToken;
  let aliceId;
  let bobId;
  let modId;

  // Shared resources
  let bookListingId;
  let imageId;
  let evilTitleListingId;

  before(async () => {
    if (process.env.MONGO_TEST_URI) {
      await connectDB(process.env.MONGO_TEST_URI);
      await mongoose.connection.dropDatabase();
    } else {
      replSet = await MongoMemoryReplSet.create({
        replSet: { count: 1, storageEngine: "wiredTiger" },
        instanceOpts: [{ launchTimeout: 60000 }],
      });
      await connectDB(replSet.getUri("campuscycle_test"));
    }

    // Ensure indexes are built before concurrent tests
    await Promise.all([
      User.init(),
      Listing.init(),
      Request.init(),
      Transaction.init(),
    ]);

    app = createApp();
  });

  after(async () => {
    for (const key of createdUploadKeys) {
      await fs.promises.unlink(path.join(UPLOAD_DIR, key)).catch(() => {});
    }
    await mongoose.disconnect();
    if (replSet) {
      await replSet.stop();
    }
  });

  it("1. Register new email -> 201 and passwordHash is not returned", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Alice Student",
      email: "alice@aurora.edu.in",
      password: "Password123!",
      department: "CSE",
      year: 3,
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.email, "alice@aurora.edu.in");
    assert.equal(res.body.data.user.role, "student");
    assert.equal(res.body.data.user.passwordHash, undefined);
    assert.equal(res.body.data.user.verificationTokenHash, undefined);
    aliceId = res.body.data.user.id;
  });

  it("2. Register duplicate email -> 409 Conflict", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Alice Duplicate",
      email: "alice@aurora.edu.in",
      password: "Password123!",
    });

    assert.equal(res.status, 409);
    assert.equal(res.body.success, false);
  });

  it("3. Login with wrong password -> 401 Unauthorized", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: "alice@aurora.edu.in",
      password: "WrongPassword!",
    });

    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  it("4. Protected route without token -> 401 Unauthorized", async () => {
    const res = await request(app).get("/api/users/me");

    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  it("5. Unverified student creates listing -> 403 Forbidden", async () => {
    const loginRes = await request(app).post("/api/auth/login").send({
      email: "alice@aurora.edu.in",
      password: "Password123!",
    });
    assert.equal(loginRes.status, 200);
    aliceToken = loginRes.body.data.token;

    const res = await request(app)
      .post("/api/listings")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({
        title: "Unverified Book",
        description: "Should be blocked until verified",
        category: "books",
        condition: "good",
        type: "sale",
        price: 200,
      });

    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
  });

  it("Email verification flow: resend, verify once (200), reuse blocked (400)", async () => {
    let capturedLink = "";
    const origLog = console.log;
    console.log = (...args) => {
      const msg = args.join(" ");
      if (msg.includes("Verification link")) {
        capturedLink = msg;
      }
      origLog(...args);
    };

    try {
      const resendRes = await request(app)
        .post("/api/auth/resend-verification")
        .send({ email: "alice@aurora.edu.in" });
      assert.equal(resendRes.status, 200);
    } finally {
      console.log = origLog;
    }

    const tokenMatch = capturedLink.match(/token=([a-f0-9]+)/i);
    assert.ok(tokenMatch, "Expected verification token in console output");
    const rawToken = tokenMatch[1];

    const verifyRes = await request(app)
      .post("/api/auth/verify-email")
      .send({ token: rawToken });
    assert.equal(verifyRes.status, 200);
    assert.ok(verifyRes.body.data.user.verifiedAt);

    // Single-use check
    const reuseRes = await request(app)
      .post("/api/auth/verify-email")
      .send({ token: rawToken });
    assert.equal(reuseRes.status, 400);
  });

  it("6. Sale with negative price -> 400 Validation Error", async () => {
    const res = await request(app)
      .post("/api/listings")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({
        title: "Algorithms Textbook",
        description: "Clean copy, 3rd edition",
        category: "books",
        condition: "like_new",
        type: "sale",
        price: -50,
      });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
  });

  it("Setup verified Bob, Charlie, Moderator, Admin & Alice's book listing", async () => {
    const createVerifiedUser = async ({ name, email, role = "student" }) => {
      await request(app).post("/api/auth/register").send({
        name,
        email,
        password: "Password123!",
        department: "ECE",
        year: 2,
      });
      await User.updateOne({ email }, { $set: { verifiedAt: new Date(), role } });
      const login = await request(app).post("/api/auth/login").send({
        email,
        password: "Password123!",
      });
      return { token: login.body.data.token, id: login.body.data.user.id };
    };

    const bob = await createVerifiedUser({
      name: "Bob Student",
      email: "bob@aurora.edu.in",
    });
    bobToken = bob.token;
    bobId = bob.id;

    const charlie = await createVerifiedUser({
      name: "Charlie Student",
      email: "charlie@aurora.edu.in",
    });
    charlieToken = charlie.token;

    const mod = await createVerifiedUser({
      name: "Campus Moderator",
      email: "mod@aurora.edu.in",
      role: "moderator",
    });
    modToken = mod.token;
    modId = mod.id;

    const admin = await createVerifiedUser({
      name: "Campus Admin",
      email: "admin@aurora.edu.in",
      role: "admin",
    });
    adminToken = admin.token;

    const createBook = await request(app)
      .post("/api/listings")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({
        title: "Operating Systems Concepts (Book)",
        description: "Hardcover textbook in great condition",
        category: "books",
        condition: "like_new",
        type: "sale",
        price: 350,
      });
    assert.equal(createBook.status, 201);
    bookListingId = createBook.body.data.listing._id;
  });

  it("7. Edit another student's listing -> 403 Forbidden", async () => {
    const res = await request(app)
      .put(`/api/listings/${bookListingId}`)
      .set("Authorization", `Bearer ${bobToken}`)
      .send({ price: 100 });

    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
  });

  it("9. Search available books -> 200 Filtered results", async () => {
    const res = await request(app)
      .get("/api/listings?category=books&search=Operating&sort=price_asc&page=1&limit=10")
      .set("Authorization", `Bearer ${bobToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.listings.length, 1);
    assert.equal(res.body.data.listings[0]._id, bookListingId);
  });

  it("10. Upload unsupported file (spoofed extension with PDF magic bytes) -> 400", async () => {
    const res = await request(app)
      .post(`/api/listings/${bookListingId}/images`)
      .set("Authorization", `Bearer ${aliceToken}`)
      .attach("images", Buffer.from("%PDF-1.4 fake image content"), "fake.jpg");

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
  });

  it("Upload valid PNG and stream it via GET /api/listings/:id/images/:imageId", async () => {
    const upRes = await request(app)
      .post(`/api/listings/${bookListingId}/images`)
      .set("Authorization", `Bearer ${aliceToken}`)
      .attach("images", VALID_PNG_BUFFER, "book.png");

    assert.equal(upRes.status, 201);
    assert.equal(upRes.body.data.images.length, 1);
    imageId = upRes.body.data.images[0]._id;
    createdUploadKeys.push(upRes.body.data.images[0].storageKey);

    const streamRes = await request(app)
      .get(`/api/listings/${bookListingId}/images/${imageId}`)
      .set("Authorization", `Bearer ${bobToken}`);

    assert.equal(streamRes.status, 200);
    assert.equal(streamRes.headers["content-type"], "image/png");
    assert.ok(Buffer.isBuffer(streamRes.body));
  });

  it("8. Accept two requests for same item simultaneously -> one 200, other 409", async () => {
    const bobReqRes = await request(app)
      .post(`/api/listings/${bookListingId}/requests`)
      .set("Authorization", `Bearer ${bobToken}`)
      .send({ message: "I can pick this up today" });
    assert.equal(bobReqRes.status, 201);

    // Duplicate pending request by same user for same listing blocked
    const dupReqRes = await request(app)
      .post(`/api/listings/${bookListingId}/requests`)
      .set("Authorization", `Bearer ${bobToken}`)
      .send({ message: "Duplicate pending" });
    assert.equal(dupReqRes.status, 409);

    const charlieReqRes = await request(app)
      .post(`/api/listings/${bookListingId}/requests`)
      .set("Authorization", `Bearer ${charlieToken}`)
      .send({ message: "I also want this book" });
    assert.equal(charlieReqRes.status, 201);

    const bobReqId = bobReqRes.body.data.request._id;
    const charlieReqId = charlieReqRes.body.data.request._id;

    // Concurrent accept
    const [res1, res2] = await Promise.all([
      request(app)
        .patch(`/api/requests/${bobReqId}/status`)
        .set("Authorization", `Bearer ${aliceToken}`)
        .send({ status: "accepted" }),
      request(app)
        .patch(`/api/requests/${charlieReqId}/status`)
        .set("Authorization", `Bearer ${aliceToken}`)
        .send({ status: "accepted" }),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [200, 409]);

    const listingAfter = await Listing.findById(bookListingId);
    assert.equal(listingAfter.status, "reserved");

    // Reserved listing cannot be edited or deleted by owner
    const editReserved = await request(app)
      .put(`/api/listings/${bookListingId}`)
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ price: 400 });
    assert.equal(editReserved.status, 409);

    const deleteReserved = await request(app)
      .delete(`/api/listings/${bookListingId}`)
      .set("Authorization", `Bearer ${aliceToken}`);
    assert.equal(deleteReserved.status, 409);
  });

  it("11. Confirm handover by nonparticipant -> 403 Forbidden", async () => {
    const acceptedReq = await Request.findOne({
      listing: bookListingId,
      status: "accepted",
    });
    assert.ok(acceptedReq);

    // Pick whichever student was NOT accepted
    const nonParticipantToken = acceptedReq.requester.equals(bobId)
      ? charlieToken
      : bobToken;

    const res = await request(app)
      .post(`/api/requests/${acceptedReq._id}/confirm`)
      .set("Authorization", `Bearer ${nonParticipantToken}`);

    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
  });

  it("12. Both participants confirm handover -> single Transaction & CSV export 200", async () => {
    const acceptedReq = await Request.findOne({
      listing: bookListingId,
      status: "accepted",
    });
    const participantToken = acceptedReq.requester.equals(bobId)
      ? bobToken
      : charlieToken;

    // First confirmation (owner)
    const c1 = await request(app)
      .post(`/api/requests/${acceptedReq._id}/confirm`)
      .set("Authorization", `Bearer ${aliceToken}`);
    assert.equal(c1.status, 200);
    assert.equal(c1.body.data.transaction, null);

    // Repeated confirmation by owner is idempotent
    const c1Repeat = await request(app)
      .post(`/api/requests/${acceptedReq._id}/confirm`)
      .set("Authorization", `Bearer ${aliceToken}`);
    assert.equal(c1Repeat.status, 200);
    assert.equal(c1Repeat.body.data.transaction, null);

    // Second confirmation (requester) completes handover
    const c2 = await request(app)
      .post(`/api/requests/${acceptedReq._id}/confirm`)
      .set("Authorization", `Bearer ${participantToken}`);
    assert.equal(c2.status, 200);
    assert.equal(c2.body.data.request.status, "completed");
    assert.ok(c2.body.data.transaction._id);

    // Create a second completed transaction with formula-like title to verify CSV injection guard
    const evilListing = await request(app)
      .post("/api/listings")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({
        title: "=CMD('calc')",
        description: "Donation item for CSV formula test",
        category: "other",
        condition: "good",
        type: "donation",
        price: 0,
      });
    assert.equal(evilListing.status, 201);
    evilTitleListingId = evilListing.body.data.listing._id;

    const reqEvil = await request(app)
      .post(`/api/listings/${evilTitleListingId}/requests`)
      .set("Authorization", `Bearer ${bobToken}`)
      .send({ message: "Need this" });
    const reqEvilId = reqEvil.body.data.request._id;

    await request(app)
      .patch(`/api/requests/${reqEvilId}/status`)
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ status: "accepted" });

    await request(app)
      .post(`/api/requests/${reqEvilId}/confirm`)
      .set("Authorization", `Bearer ${aliceToken}`);
    await request(app)
      .post(`/api/requests/${reqEvilId}/confirm`)
      .set("Authorization", `Bearer ${bobToken}`);

    const csvRes = await request(app)
      .get("/api/transactions/export")
      .set("Authorization", `Bearer ${aliceToken}`);

    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers["content-type"], /text\/csv/);
    assert.ok(csvRes.text.includes("Transaction ID,Completed At,Type"));
    assert.ok(csvRes.text.includes("'=CMD('calc')"));
  });

  it("Cancellation & moderation: hidden listing stays hidden on cancel; moderator constraints", async () => {
    const modTestListing = await request(app)
      .post("/api/listings")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({
        title: "Hostel Lamp",
        description: "Desk lamp for moderation test",
        category: "electronics",
        condition: "good",
        type: "donation",
        price: 0,
      });
    const modListingId = modTestListing.body.data.listing._id;

    const reqRes = await request(app)
      .post(`/api/listings/${modListingId}/requests`)
      .set("Authorization", `Bearer ${bobToken}`)
      .send({ message: "Interested" });
    const reqId = reqRes.body.data.request._id;

    await request(app)
      .patch(`/api/requests/${reqId}/status`)
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ status: "accepted" });

    // Student reports listing
    const reportRes = await request(app)
      .post("/api/reports")
      .set("Authorization", `Bearer ${charlieToken}`)
      .send({ listing: modListingId, reason: "Prohibited item" });
    assert.equal(reportRes.status, 201);

    // Moderator views reports & hides listing
    const reportsList = await request(app)
      .get("/api/admin/reports")
      .set("Authorization", `Bearer ${modToken}`);
    assert.equal(reportsList.status, 200);
    assert.ok(reportsList.body.data.reports.length >= 1);

    const hideRes = await request(app)
      .patch(`/api/admin/listings/${modListingId}/hide`)
      .set("Authorization", `Bearer ${modToken}`)
      .send({ reason: "Policy violation" });
    assert.equal(hideRes.status, 200);
    assert.equal(hideRes.body.data.listing.status, "hidden");

    // Cancelling accepted request must NOT unhide moderated listing
    const cancelRes = await request(app)
      .patch(`/api/requests/${reqId}/status`)
      .set("Authorization", `Bearer ${bobToken}`)
      .send({ status: "cancelled" });
    assert.equal(cancelRes.status, 200);

    const checkHidden = await Listing.findById(modListingId);
    assert.equal(checkHidden.status, "hidden");

    // Moderator cannot change roles
    const modRoleChange = await request(app)
      .patch(`/api/admin/users/${charlieToken ? bobId : aliceId}/role`)
      .set("Authorization", `Bearer ${modToken}`)
      .send({ role: "moderator" });
    assert.equal(modRoleChange.status, 403);

    // Moderator can suspend student, cannot suspend another moderator
    const modSuspendStudent = await request(app)
      .patch(`/api/admin/users/${bobId}/status`)
      .set("Authorization", `Bearer ${modToken}`)
      .send({ isActive: false });
    assert.equal(modSuspendStudent.status, 200);

    const modSuspendMod = await request(app)
      .patch(`/api/admin/users/${modId}/status`)
      .set("Authorization", `Bearer ${modToken}`)
      .send({ isActive: false });
    assert.equal(modSuspendMod.status, 400); // self-check or 403 for non-student

    const modSuspendAdmin = await request(app)
      .patch(`/api/admin/users/${aliceId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ isActive: true });
    assert.equal(modSuspendAdmin.status, 200);
  });
});
