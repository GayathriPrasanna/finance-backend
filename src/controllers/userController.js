const { validationResult } = require("express-validator");
const User = require("../models/User");
const { sendSuccess, sendError } = require("../utils/response");

// GET /api/users  (admin only)
const getAllUsers = async (req, res) => {
  try {
    const { page = 1, limit = 10, role, isActive, search } = req.query;

    const filter = {};
    if (role) filter.role = role;
    if (isActive !== undefined) filter.isActive = isActive === "true";
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      User.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      users,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    return sendError(res, error.message);
  }
};

// GET /api/users/:id  (admin only)
const getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return sendError(res, "User not found", 404);
    return sendSuccess(res, { user });
  } catch (error) {
    return sendError(res, error.message);
  }
};

// PATCH /api/users/:id/role  (admin only)
const updateUserRole = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return sendError(res, "Validation failed", 422, errors.array());

  try {
    const { role } = req.body;

    // Prevent admin from demoting themselves
    if (req.params.id === req.user._id.toString()) {
      return sendError(res, "You cannot change your own role", 400);
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { role },
      { new: true, runValidators: true }
    );
    if (!user) return sendError(res, "User not found", 404);

    return sendSuccess(res, { user }, "Role updated successfully");
  } catch (error) {
    return sendError(res, error.message);
  }
};

// PATCH /api/users/:id/status  (admin only)
const updateUserStatus = async (req, res) => {
  try {
    // Prevent admin from deactivating themselves
    if (req.params.id === req.user._id.toString()) {
      return sendError(res, "You cannot change your own status", 400);
    }

    const user = await User.findById(req.params.id);
    if (!user) return sendError(res, "User not found", 404);

    user.isActive = !user.isActive;
    await user.save();

    return sendSuccess(res, { user }, `User ${user.isActive ? "activated" : "deactivated"} successfully`);
  } catch (error) {
    return sendError(res, error.message);
  }
};

module.exports = { getAllUsers, getUserById, updateUserRole, updateUserStatus };
