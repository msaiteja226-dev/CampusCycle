const Listing = require("../models/Listing");
const Report = require("../models/Report");
const { BadRequestError, NotFoundError } = require("../middleware/errorHandler");
const { isValidObjectId } = require("../middleware/validate");

async function createReport(req, res, next) {
  try {
    const { listing: listingId, reason, details } = req.body || {};

    if (!listingId || !isValidObjectId(String(listingId))) {
      throw new BadRequestError("A valid listing identifier is required");
    }

    if (!reason || typeof reason !== "string" || reason.trim().length < 3) {
      throw new BadRequestError("Reason (at least 3 characters) is required");
    }

    if (details !== undefined && typeof details !== "string") {
      throw new BadRequestError("Details must be a string");
    }

    const listing = await Listing.findById(listingId);
    if (!listing) {
      throw new NotFoundError("Listing not found");
    }

    const report = await Report.create({
      listing: listing._id,
      reporter: req.user._id,
      reason: reason.trim(),
      details: details ? details.trim() : "",
      status: "pending",
    });

    return res.status(201).json({
      success: true,
      message: "Report submitted",
      data: { report },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createReport,
};
