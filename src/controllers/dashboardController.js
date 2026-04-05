const FinancialRecord = require("../models/FinancialRecord");
const { sendSuccess, sendError } = require("../utils/response");

// GET /api/dashboard/summary  (viewer + analyst + admin)
// Returns: total income, total expenses, net balance
const getSummary = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const dateFilter = buildDateFilter(startDate, endDate);

    const result = await FinancialRecord.aggregate([
      { $match: { isDeleted: false, ...dateFilter } },
      {
        $group: {
          _id: "$type",
          total: { $sum: "$amount" },
          count: { $sum: 1 },
        },
      },
    ]);

    const summary = { totalIncome: 0, totalExpenses: 0, netBalance: 0, incomeCount: 0, expenseCount: 0 };
    result.forEach(({ _id, total, count }) => {
      if (_id === "income") {
        summary.totalIncome = total;
        summary.incomeCount = count;
      } else if (_id === "expense") {
        summary.totalExpenses = total;
        summary.expenseCount = count;
      }
    });
    summary.netBalance = summary.totalIncome - summary.totalExpenses;

    return sendSuccess(res, { summary }, "Summary fetched");
  } catch (error) {
    return sendError(res, error.message);
  }
};

// GET /api/dashboard/category-breakdown  (analyst + admin)
// Returns per-category totals split by type
const getCategoryBreakdown = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const dateFilter = buildDateFilter(startDate, endDate);

    const result = await FinancialRecord.aggregate([
      { $match: { isDeleted: false, ...dateFilter } },
      {
        $group: {
          _id: { category: "$category", type: "$type" },
          total: { $sum: "$amount" },
          count: { $sum: 1 },
        },
      },
      { $sort: { total: -1 } },
    ]);

    // Reshape: { category: { income: X, expense: Y } }
    const breakdown = {};
    result.forEach(({ _id: { category, type }, total, count }) => {
      if (!breakdown[category]) breakdown[category] = { income: 0, expense: 0, incomeCount: 0, expenseCount: 0 };
      breakdown[category][type] = total;
      breakdown[category][`${type}Count`] = count;
    });

    return sendSuccess(res, { breakdown });
  } catch (error) {
    return sendError(res, error.message);
  }
};

// GET /api/dashboard/monthly-trends  (analyst + admin)
// Returns month-wise income and expense totals
const getMonthlyTrends = async (req, res) => {
  try {
    const { year = new Date().getFullYear() } = req.query;

    const result = await FinancialRecord.aggregate([
      {
        $match: {
          isDeleted: false,
          date: {
            $gte: new Date(`${year}-01-01`),
            $lte: new Date(`${year}-12-31`),
          },
        },
      },
      {
        $group: {
          _id: { month: { $month: "$date" }, type: "$type" },
          total: { $sum: "$amount" },
          count: { $sum: 1 },
        },
      },
      { $sort: { "_id.month": 1 } },
    ]);

    // Build all 12 months
    const months = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      monthName: new Date(year, i, 1).toLocaleString("default", { month: "long" }),
      income: 0,
      expense: 0,
    }));

    result.forEach(({ _id: { month, type }, total }) => {
      months[month - 1][type] = total;
    });

    return sendSuccess(res, { year: Number(year), trends: months });
  } catch (error) {
    return sendError(res, error.message);
  }
};

// GET /api/dashboard/recent-activity  (viewer + analyst + admin)
// Returns last N records
const getRecentActivity = async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 10, 50); // max 50
    const records = await FinancialRecord.find()
      .sort({ date: -1 })
      .limit(limit)
      .populate("createdBy", "name");

    return sendSuccess(res, { records });
  } catch (error) {
    return sendError(res, error.message);
  }
};

// Helper
const buildDateFilter = (startDate, endDate) => {
  if (!startDate && !endDate) return {};
  const filter = { date: {} };
  if (startDate) filter.date.$gte = new Date(startDate);
  if (endDate) filter.date.$lte = new Date(endDate);
  return filter;
};

module.exports = { getSummary, getCategoryBreakdown, getMonthlyTrends, getRecentActivity };
