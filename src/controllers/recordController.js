const { validationResult } = require("express-validator");
const FinancialRecord = require("../models/FinancialRecord");
const { sendSuccess, sendError } = require("../utils/response");

// POST /api/records  (admin only)
const createRecord = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return sendError(res, "Validation failed", 422, errors.array());

  try {
    const { amount, type, category, date, description } = req.body;
    const record = await FinancialRecord.create({
      amount,
      type,
      category,
      date: date || new Date(),
      description,
      createdBy: req.user._id,
    });

    return sendSuccess(res, { record }, "Financial record created", 201);
  } catch (error) {
    return sendError(res, error.message);
  }
};

// GET /api/records  (analyst + admin)
// Supports: pagination, filtering by type/category/date range, search by description
const getRecords = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      type,
      category,
      startDate,
      endDate,
      search,
      sortBy = "date",
      sortOrder = "desc",
    } = req.query;

    const filter = {};

    if (type) filter.type = type;
    if (category) filter.category = category;

    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) filter.date.$lte = new Date(endDate);
    }

    if (search) {
      filter.description = { $regex: search, $options: "i" };
    }

    const sortDirection = sortOrder === "asc" ? 1 : -1;
    const allowedSortFields = ["date", "amount", "createdAt"];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : "date";

    const skip = (Number(page) - 1) * Number(limit);

    const [records, total] = await Promise.all([
      FinancialRecord.find(filter)
        .populate("createdBy", "name email role")
        .sort({ [sortField]: sortDirection })
        .skip(skip)
        .limit(Number(limit)),
      FinancialRecord.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      records,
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

// GET /api/records/:id  (analyst + admin)
const getRecordById = async (req, res) => {
  try {
    const record = await FinancialRecord.findById(req.params.id).populate("createdBy", "name email role");
    if (!record) return sendError(res, "Record not found", 404);
    return sendSuccess(res, { record });
  } catch (error) {
    return sendError(res, error.message);
  }
};

// PUT /api/records/:id  (admin only)
const updateRecord = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return sendError(res, "Validation failed", 422, errors.array());

  try {
    const { amount, type, category, date, description } = req.body;
    const record = await FinancialRecord.findByIdAndUpdate(
      req.params.id,
      { amount, type, category, date, description },
      { new: true, runValidators: true }
    );
    if (!record) return sendError(res, "Record not found", 404);
    return sendSuccess(res, { record }, "Record updated successfully");
  } catch (error) {
    return sendError(res, error.message);
  }
};

// DELETE /api/records/:id  — soft delete (admin only)
const deleteRecord = async (req, res) => {
  try {
    const record = await FinancialRecord.findById(req.params.id);
    if (!record) return sendError(res, "Record not found", 404);

    record.isDeleted = true;
    record.deletedAt = new Date();
    await record.save();

    return sendSuccess(res, {}, "Record deleted successfully");
  } catch (error) {
    return sendError(res, error.message);
  }
};

// PATCH /api/records/:id/restore  (admin only) — restore soft deleted record
const restoreRecord = async (req, res) => {
  try {
    // Bypass the soft-delete filter to find deleted records
    const record = await FinancialRecord.findOne({ _id: req.params.id }).setOptions({ _skipDeleteFilter: true });
    if (!record) return sendError(res, "Record not found", 404);
    if (!record.isDeleted) return sendError(res, "Record is not deleted", 400);

    record.isDeleted = false;
    record.deletedAt = null;
    await record.save();

    return sendSuccess(res, { record }, "Record restored successfully");
  } catch (error) {
    return sendError(res, error.message);
  }
};

module.exports = { createRecord, getRecords, getRecordById, updateRecord, deleteRecord, restoreRecord };
