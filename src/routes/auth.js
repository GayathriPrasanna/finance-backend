const express = require("express");
const router = express.Router();
const { register, login, getMe } = require("../controllers/authController");
const { authenticate } = require("../middleware/auth");
const { authLimiter } = require("../middleware/rateLimiter");
const { registerValidator, loginValidator } = require("../validators");

router.post("/register", authLimiter, registerValidator, register);
router.post("/login",    authLimiter, loginValidator, login);
router.get("/me",        authenticate, getMe);

module.exports = router;
