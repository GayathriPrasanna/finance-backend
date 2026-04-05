const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../src/app");
const User = require("../src/models/User");

const MONGO_TEST_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/finance_test";

beforeAll(async () => {
  await mongoose.connect(MONGO_TEST_URI);
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
});

afterEach(async () => {
  await User.deleteMany({});
});

describe("Auth Routes", () => {
  describe("POST /api/auth/register", () => {
    it("should register first user as admin", async () => {
      const res = await request(app).post("/api/auth/register").send({
        name: "Admin User",
        email: "admin@test.com",
        password: "password123",
      });
      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.user.role).toBe("admin");
      expect(res.body.token).toBeDefined();
    });

    it("should register subsequent users as viewer by default", async () => {
      // Create first admin
      await request(app).post("/api/auth/register").send({
        name: "Admin",
        email: "admin@test.com",
        password: "password123",
      });
      // Second user
      const res = await request(app).post("/api/auth/register").send({
        name: "Normal User",
        email: "user@test.com",
        password: "password123",
      });
      expect(res.statusCode).toBe(201);
      expect(res.body.user.role).toBe("viewer");
    });

    it("should reject duplicate email", async () => {
      await request(app).post("/api/auth/register").send({
        name: "User",
        email: "dup@test.com",
        password: "password123",
      });
      const res = await request(app).post("/api/auth/register").send({
        name: "User2",
        email: "dup@test.com",
        password: "password123",
      });
      expect(res.statusCode).toBe(409);
      expect(res.body.success).toBe(false);
    });

    it("should reject invalid email", async () => {
      const res = await request(app).post("/api/auth/register").send({
        name: "User",
        email: "not-an-email",
        password: "password123",
      });
      expect(res.statusCode).toBe(422);
    });

    it("should reject short password", async () => {
      const res = await request(app).post("/api/auth/register").send({
        name: "User",
        email: "user@test.com",
        password: "123",
      });
      expect(res.statusCode).toBe(422);
    });
  });

  describe("POST /api/auth/login", () => {
    beforeEach(async () => {
      await request(app).post("/api/auth/register").send({
        name: "Admin",
        email: "admin@test.com",
        password: "password123",
      });
    });

    it("should login with correct credentials", async () => {
      const res = await request(app).post("/api/auth/login").send({
        email: "admin@test.com",
        password: "password123",
      });
      expect(res.statusCode).toBe(200);
      expect(res.body.token).toBeDefined();
      expect(res.body.user.email).toBe("admin@test.com");
    });

    it("should reject wrong password", async () => {
      const res = await request(app).post("/api/auth/login").send({
        email: "admin@test.com",
        password: "wrongpassword",
      });
      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("should reject non-existent user", async () => {
      const res = await request(app).post("/api/auth/login").send({
        email: "nobody@test.com",
        password: "password123",
      });
      expect(res.statusCode).toBe(401);
    });
  });

  describe("GET /api/auth/me", () => {
    it("should return current user when authenticated", async () => {
      const reg = await request(app).post("/api/auth/register").send({
        name: "Admin",
        email: "admin@test.com",
        password: "password123",
      });
      const res = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${reg.body.token}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.user.email).toBe("admin@test.com");
    });

    it("should reject unauthenticated request", async () => {
      const res = await request(app).get("/api/auth/me");
      expect(res.statusCode).toBe(401);
    });
  });
});
