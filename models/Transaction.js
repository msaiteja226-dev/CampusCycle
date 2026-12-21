const mongoose = require("mongoose");

const transactionSchema = new mongoose.Schema(
  {
    request: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Request",
      required: true,
      unique: true,
    },
    listing: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Listing",
      required: true,
    },
    offeredListing: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Listing",
      default: null,
    },
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
    ],
    type: {
      type: String,
      enum: ["sale", "exchange", "donation"],
      required: true,
    },
    agreedPrice: {
      type: Number,
      min: 0,
      required: true,
    },
    handoverConfirmations: {
      ownerConfirmedAt: { type: Date, required: true },
      ownerConfirmedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
      requesterConfirmedAt: { type: Date, required: true },
      requesterConfirmedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
    },
    completedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

transactionSchema.index({ participants: 1, completedAt: -1 });

module.exports = mongoose.model("Transaction", transactionSchema);
