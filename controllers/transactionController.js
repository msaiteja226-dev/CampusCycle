const { pipeline } = require("stream");
const Transaction = require("../models/Transaction");
const { LISTING_TYPES } = require("../models/Listing");
const { BadRequestError } = require("../middleware/errorHandler");
const { parsePagination } = require("../utils/queryHelpers");
const { createTransactionCsvStream } = require("../utils/csvExport");

async function getTransactions(req, res, next) {
  try {
    const { type } = req.query;
    const { page, limit, skip } = parsePagination(req.query);

    const filter = {};
    if (req.user.role !== "admin") {
      filter.participants = req.user._id;
    }

    if (type !== undefined && type !== "") {
      if (!LISTING_TYPES.includes(type)) {
        throw new BadRequestError("Invalid transaction type filter");
      }
      filter.type = type;
    }

    const [transactions, total] = await Promise.all([
      Transaction.find(filter)
        .populate("listing", "title type category")
        .populate("offeredListing", "title type category")
        .populate("participants", "name department")
        .sort("-completedAt")
        .skip(skip)
        .limit(limit),
      Transaction.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: "Transactions retrieved",
      data: {
        transactions,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

function exportTransactionsCsv(req, res, next) {
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="campuscycle-transactions.csv"'
  );

  const cursor = Transaction.find({ participants: req.user._id })
    .populate("listing", "title")
    .populate("offeredListing", "title")
    .populate("participants", "name")
    .sort("-completedAt")
    .cursor();

  const csvStream = createTransactionCsvStream();

  pipeline(cursor, csvStream, res, (err) => {
    if (err) {
      if (!res.headersSent) {
        return next(err);
      }
      res.destroy(err);
    }
  });
}

module.exports = {
  getTransactions,
  exportTransactionsCsv,
};
