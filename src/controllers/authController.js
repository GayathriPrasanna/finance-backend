const jwt = require("jsonwebtoken");
const { validationResult } = require("express-validator");
const User = require("../models/User");
const { sendSuccess, sendError } = require("../utils/response");

const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
};

// POST /api/auth/register
const register = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return sendError(res, "Validation failed", 422, errors.array());
  }

  try {
    const { name, email, password, role } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return sendError(res, "Email is already registered", 409);
    }

    // Only admins can create admin or analyst accounts via this route.
    // If no admin exists yet (first run), allow admin creation.
    const adminExists = await User.findOne({ role: "admin" });
    let assignedRole = "viewer";
    if (!adminExists) {
      assignedRole = "admin"; // bootstrap first admin
    } else if (role && role !== "viewer") {
      return sendError(res, "Only admins can assign non-viewer roles. Register as viewer or ask an admin.", 403);
    }

    const user = await User.create({ name, email, password, role: assignedRole });
    const token = generateToken(user._id);

    return sendSuccess(res, { token, user }, "Registration successful", 201);
  } catch (error) {
    return sendError(res, error.message);
  }
};

// POST /api/auth/login
const login = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return sendError(res, "Validation failed", 422, errors.array());
  }

  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select("+password");
    if (!user || !(await user.comparePassword(password))) {
      return sendError(res, "Invalid email or password", 401);
    }

    if (!user.isActive) {
      return sendError(res, "Your account has been deactivated. Contact an admin.", 403);
    }

    const token = generateToken(user._id);
    // Strip password before returning
    user.password = undefined;

    return sendSuccess(res, { token, user }, "Login successful");
  } catch (error) {
    return sendError(res, error.message);
  }
};

// GET /api/auth/me
const getMe = async (req, res) => {
  return sendSuccess(res, { user: req.user }, "Profile fetched");
};

module.exports = { register, login, getMe };
