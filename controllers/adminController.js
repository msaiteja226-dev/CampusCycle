const Listing = require("../models/Listing");
const Report = require("../models/Report");
const User = require("../models/User");
const {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} = require("../middleware/errorHandler");
const { parsePagination } = require("../utils/queryHelpers");

async function getReports(req, res, next) {
  try {
    const { status } = req.query;
    const { page, limit, skip } = parsePagination(req.query);

    const filter = {};
    if (status !== undefined && status !== "") {
      if (!Report.REPORT_STATUSES.includes(status)) {
        throw new BadRequestError("Invalid report status filter");
      }
      filter.status = status;
    }

    const [reports, total] = await Promise.all([
      Report.find(filter)
        .populate("listing", "title status owner")
        .populate("reporter", "name email role")
        .populate("reviewedBy", "name role")
        .sort("-createdAt")
        .skip(skip)
        .limit(limit),
      Report.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: "Reports retrieved",
      data: {
        reports,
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

async function reviewReport(req, res, next) {
  try {
    const { status, resolutionNote } = req.body || {};
    const allowedReviewStatuses = ["reviewed", "resolved", "dismissed"];

    if (!allowedReviewStatuses.includes(status)) {
      throw new BadRequestError("Status must be reviewed, resolved, or dismissed");
    }

    if (resolutionNote !== undefined && typeof resolutionNote !== "string") {
      throw new BadRequestError("Resolution note must be a string");
    }

    const report = await Report.findById(req.params.id);
    if (!report) {
      throw new NotFoundError("Report not found");
    }

    report.status = status;
    report.reviewedBy = req.user._id;
    report.reviewedAt = new Date();
    if (resolutionNote !== undefined) {
      report.resolutionNote = resolutionNote.trim();
    }

    await report.save();

    return res.status(200).json({
      success: true,
      message: "Report updated",
      data: { report },
    });
  } catch (err) {
    return next(err);
  }
}

async function hideListing(req, res, next) {
  try {
    const { reason } = req.body || {};
    if (reason !== undefined && typeof reason !== "string") {
      throw new BadRequestError("Moderation reason must be a string");
    }

    const listing = await Listing.findById(req.params.id);
    if (!listing) {
      throw new NotFoundError("Listing not found");
    }

    listing.status = "hidden";
    listing.hiddenByModeration = true;
    listing.moderationReason = reason ? reason.trim() : listing.moderationReason;
    listing.moderatedBy = req.user._id;
    listing.moderatedAt = new Date();

    await listing.save();

    return res.status(200).json({
      success: true,
      message: "Listing hidden by moderation",
      data: { listing },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateUserStatus(req, res, next) {
  try {
    const { isActive } = req.body || {};
    if (typeof isActive !== "boolean") {
      throw new BadRequestError("isActive boolean is required");
    }

    const targetUser = await User.findById(req.params.id);
    if (!targetUser) {
      throw new NotFoundError("User not found");
    }

    if (req.user._id.equals(targetUser._id)) {
      throw new BadRequestError("You cannot change your own active status");
    }

    if (req.user.role === "moderator" && targetUser.role !== "student") {
      throw new ForbiddenError("Moderators can only suspend or activate student accounts");
    }

    targetUser.isActive = isActive;
    await targetUser.save();

    return res.status(200).json({
      success: true,
      message: isActive ? "User account activated" : "User account suspended",
      data: { user: targetUser.toPublicProfile() },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateUserRole(req, res, next) {
  try {
    const { role } = req.body || {};
    if (!["student", "moderator", "admin"].includes(role)) {
      throw new BadRequestError("Role must be student, moderator, or admin");
    }

    const targetUser = await User.findById(req.params.id);
    if (!targetUser) {
      throw new NotFoundError("User not found");
    }

    if (req.user._id.equals(targetUser._id) && role !== "admin") {
      throw new BadRequestError("Admins cannot demote themselves");
    }

    targetUser.role = role;
    await targetUser.save();

    return res.status(200).json({
      success: true,
      message: "User role updated",
      data: { user: targetUser.toPublicProfile() },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getReports,
  reviewReport,
  hideListing,
  updateUserStatus,
  updateUserRole,
};
