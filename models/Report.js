const mongoose = require("mongoose");

const REPORT_STATUSES = ["pending", "reviewed", "resolved", "dismissed"];

const reportSchema = new mongoose.Schema(
  {
    listing: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Listing",
      required: true,
    },
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    reason: {
      type: String,
      required: [true, "Report reason is required"],
      trim: true,
      minlength: [3, "Reason must be at least 3 characters"],
      maxlength: [300, "Reason cannot exceed 300 characters"],
    },
    details: {
      type: String,
      trim: true,
      maxlength: [1000, "Details cannot exceed 1000 characters"],
      default: "",
    },
    status: {
      type: String,
      enum: REPORT_STATUSES,
      default: "pending",
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    resolutionNote: {
      type: String,
      trim: true,
      maxlength: [500, "Resolution note cannot exceed 500 characters"],
      default: "",
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ listing: 1, createdAt: -1 });

const Report = mongoose.model("Report", reportSchema);

module.exports = Report;
module.exports.REPORT_STATUSES = REPORT_STATUSES;
