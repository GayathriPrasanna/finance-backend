const mongoose = require("mongoose");

const CATEGORIES = [
  "salary",
  "freelance",
  "investment",
  "rent",
  "food",
  "transport",
  "utilities",
  "entertainment",
  "healthcare",
  "education",
  "other",
];

const financialRecordSchema = new mongoose.Schema(
  {
    amount: {
      type: Number,
      required: [true, "Amount is required"],
      min: [0.01, "Amount must be greater than 0"],
    },
    type: {
      type: String,
      enum: {
        values: ["income", "expense"],
        message: "Type must be income or expense",
      },
      required: [true, "Type is required"],
    },
    category: {
      type: String,
      enum: {
        values: CATEGORIES,
        message: `Category must be one of: ${CATEGORIES.join(", ")}`,
      },
      required: [true, "Category is required"],
    },
    date: {
      type: Date,
      required: [true, "Date is required"],
      default: Date.now,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, "Description cannot exceed 500 characters"],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    // Soft delete support
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Index for faster dashboard queries
financialRecordSchema.index({ type: 1, date: -1 });
financialRecordSchema.index({ category: 1 });
financialRecordSchema.index({ isDeleted: 1 });
financialRecordSchema.index({ date: -1 });

// Exclude soft-deleted records by default
financialRecordSchema.pre(/^find/, function (next) {
  if (!this._skipDeleteFilter) {
    this.where({ isDeleted: false });
  }
  next();
});

module.exports = mongoose.model("FinancialRecord", financialRecordSchema);
