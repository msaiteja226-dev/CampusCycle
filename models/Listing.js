const mongoose = require("mongoose");

const LISTING_CATEGORIES = [
  "books",
  "electronics",
  "furniture",
  "accessories",
  "stationery",
  "other",
];

const LISTING_CONDITIONS = ["new", "like_new", "good", "fair", "poor"];
const LISTING_TYPES = ["sale", "exchange", "donation"];
const LISTING_STATUSES = ["available", "reserved", "transferred", "hidden"];

const imageSchema = new mongoose.Schema(
  {
    storageKey: {
      type: String,
      required: true,
    },
    originalName: {
      type: String,
      required: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    size: {
      type: Number,
      required: true,
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const listingSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
      minlength: [3, "Title must be at least 3 characters"],
      maxlength: [120, "Title cannot exceed 120 characters"],
    },
    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
      minlength: [5, "Description must be at least 5 characters"],
      maxlength: [2000, "Description cannot exceed 2000 characters"],
    },
    category: {
      type: String,
      enum: {
        values: LISTING_CATEGORIES,
        message: "Invalid listing category",
      },
      required: [true, "Category is required"],
    },
    condition: {
      type: String,
      enum: {
        values: LISTING_CONDITIONS,
        message: "Invalid item condition",
      },
      required: [true, "Condition is required"],
    },
    type: {
      type: String,
      enum: {
        values: LISTING_TYPES,
        message: "Invalid listing type",
      },
      required: [true, "Listing type is required"],
    },
    price: {
      type: Number,
      min: [0, "Price cannot be negative"],
      default: 0,
    },
    wantedItem: {
      type: String,
      trim: true,
      maxlength: [300, "Wanted item description cannot exceed 300 characters"],
      default: "",
    },
    images: {
      type: [imageSchema],
      default: [],
    },
    status: {
      type: String,
      enum: LISTING_STATUSES,
      default: "available",
    },
    hiddenByModeration: {
      type: Boolean,
      default: false,
    },
    moderationReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    moderatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    moderatedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

listingSchema.index({ status: 1, category: 1, createdAt: -1 });
listingSchema.index({ owner: 1, status: 1 });
listingSchema.index({ status: 1, price: 1 });

const Listing = mongoose.model("Listing", listingSchema);

module.exports = Listing;
module.exports.LISTING_CATEGORIES = LISTING_CATEGORIES;
module.exports.LISTING_CONDITIONS = LISTING_CONDITIONS;
module.exports.LISTING_TYPES = LISTING_TYPES;
module.exports.LISTING_STATUSES = LISTING_STATUSES;
