const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../src/app");
const User = require("../src/models/User");
const FinancialRecord = require("../src/models/FinancialRecord");

const MONGO_TEST_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/finance_test";

let adminToken, analystToken, viewerToken, adminId;

beforeAll(async () => {
  await mongoose.connect(MONGO_TEST_URI);
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
});

beforeEach(async () => {
  await User.deleteMany({});
  await FinancialRecord.deleteMany({});

  // Register admin (first user)
  const adminRes = await request(app).post("/api/auth/register").send({
    name: "Admin", email: "admin@test.com", password: "password123",
  });
  adminToken = adminRes.body.token;
  adminId    = adminRes.body.user._id;

  // Create analyst via DB directly (admin can't promote via register)
  const analyst = await User.create({
    name: "Analyst", email: "analyst@test.com", password: "password123", role: "analyst",
  });
  const analystLogin = await request(app).post("/api/auth/login").send({
    email: "analyst@test.com", password: "password123",
  });
  analystToken = analystLogin.body.token;

  // Register viewer
  const viewerRes = await request(app).post("/api/auth/register").send({
    name: "Viewer", email: "viewer@test.com", password: "password123",
  });
  viewerToken = viewerRes.body.token;
});

// ── Record helpers ────────────────────────────────────────────
const createRecord = (token, overrides = {}) =>
  request(app)
    .post("/api/records")
    .set("Authorization", `Bearer ${token}`)
    .send({
      amount: 1000,
      type: "income",
      category: "salary",
      description: "Monthly salary",
      ...overrides,
    });

// ── Financial Records ─────────────────────────────────────────
describe("Financial Records", () => {
  describe("POST /api/records", () => {
    it("admin can create a record", async () => {
      const res = await createRecord(adminToken);
      expect(res.statusCode).toBe(201);
      expect(res.body.record.amount).toBe(1000);
    });

    it("analyst cannot create a record", async () => {
      const res = await createRecord(analystToken);
      expect(res.statusCode).toBe(403);
    });

    it("viewer cannot create a record", async () => {
      const res = await createRecord(viewerToken);
      expect(res.statusCode).toBe(403);
    });

    it("should reject invalid amount", async () => {
      const res = await createRecord(adminToken, { amount: -50 });
      expect(res.statusCode).toBe(422);
    });

    it("should reject invalid category", async () => {
      const res = await createRecord(adminToken, { category: "gambling" });
      expect(res.statusCode).toBe(422);
    });
  });

  describe("GET /api/records", () => {
    beforeEach(async () => {
      await createRecord(adminToken, { amount: 5000, type: "income", category: "salary" });
      await createRecord(adminToken, { amount: 200,  type: "expense", category: "food" });
    });

    it("analyst can list records", async () => {
      const res = await request(app)
        .get("/api/records")
        .set("Authorization", `Bearer ${analystToken}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.records.length).toBe(2);
    });

    it("viewer cannot list records", async () => {
      const res = await request(app)
        .get("/api/records")
        .set("Authorization", `Bearer ${viewerToken}`);
      expect(res.statusCode).toBe(403);
    });

    it("supports filtering by type", async () => {
      const res = await request(app)
        .get("/api/records?type=income")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.records.every(r => r.type === "income")).toBe(true);
    });

    it("supports pagination", async () => {
      const res = await request(app)
        .get("/api/records?page=1&limit=1")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.records.length).toBe(1);
      expect(res.body.pagination.totalPages).toBe(2);
    });
  });

  describe("DELETE (soft) and RESTORE /api/records/:id", () => {
    it("admin can soft-delete and restore a record", async () => {
      const created = await createRecord(adminToken);
      const id = created.body.record._id;

      const del = await request(app)
        .delete(`/api/records/${id}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(del.statusCode).toBe(200);

      // Should not appear in list
      const list = await request(app)
        .get("/api/records")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(list.body.records.find(r => r._id === id)).toBeUndefined();

      // Restore
      const restore = await request(app)
        .patch(`/api/records/${id}/restore`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(restore.statusCode).toBe(200);
    });
  });
});

// ── Dashboard ─────────────────────────────────────────────────
describe("Dashboard APIs", () => {
  beforeEach(async () => {
    await createRecord(adminToken, { amount: 5000, type: "income",  category: "salary" });
    await createRecord(adminToken, { amount: 300,  type: "expense", category: "food" });
  });

  it("viewer can access /summary", async () => {
    const res = await request(app)
      .get("/api/dashboard/summary")
      .set("Authorization", `Bearer ${viewerToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.summary.totalIncome).toBe(5000);
    expect(res.body.summary.totalExpenses).toBe(300);
    expect(res.body.summary.netBalance).toBe(4700);
  });

  it("viewer cannot access /category-breakdown", async () => {
    const res = await request(app)
      .get("/api/dashboard/category-breakdown")
      .set("Authorization", `Bearer ${viewerToken}`);
    expect(res.statusCode).toBe(403);
  });

  it("analyst can access /category-breakdown", async () => {
    const res = await request(app)
      .get("/api/dashboard/category-breakdown")
      .set("Authorization", `Bearer ${analystToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.breakdown).toBeDefined();
  });

  it("analyst can access /monthly-trends", async () => {
    const res = await request(app)
      .get("/api/dashboard/monthly-trends")
      .set("Authorization", `Bearer ${analystToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.trends.length).toBe(12);
  });
});
