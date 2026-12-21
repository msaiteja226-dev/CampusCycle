const mongoose = require("mongoose");

const REQUEST_STATUSES = [
  "pending",
  "accepted",
  "rejected",
  "cancelled",
  "completed",
];

const handoverConfirmationsSchema = new mongoose.Schema(
  {
    ownerConfirmedAt: { type: Date, default: null },
    ownerConfirmedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    requesterConfirmedAt: { type: Date, default: null },
    requesterConfirmedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { _id: false }
);

const requestSchema = new mongoose.Schema(
  {
    listing: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Listing",
      required: true,
    },
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    offeredListing: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Listing",
      default: null,
    },
    message: {
      type: String,
      trim: true,
      maxlength: [500, "Message cannot exceed 500 characters"],
      default: "",
    },
    status: {
      type: String,
      enum: REQUEST_STATUSES,
      default: "pending",
    },
    handoverConfirmations: {
      type: handoverConfirmationsSchema,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
  }
);

requestSchema.index(
  { listing: 1, requester: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "pending" },
  }
);
requestSchema.index({ requester: 1, status: 1, createdAt: -1 });
requestSchema.index({ listing: 1, status: 1 });
requestSchema.index({ offeredListing: 1, status: 1 });

const Request = mongoose.model("Request", requestSchema);

module.exports = Request;
module.exports.REQUEST_STATUSES = REQUEST_STATUSES;
