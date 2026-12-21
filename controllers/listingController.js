const fs = require("fs");
const Listing = require("../models/Listing");
const {
  LISTING_CATEGORIES,
  LISTING_CONDITIONS,
  LISTING_TYPES,
} = require("../models/Listing");
const {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
} = require("../middleware/errorHandler");
const { SORT_MAP, escapeRegex, parsePagination } = require("../utils/queryHelpers");
const {
  UPLOAD_DIR,
  detectImageType,
  generateSafeStorageKey,
  resolveSafeUploadPath,
} = require("../utils/fileValidation");
const { maxImagesPerListing } = require("../middleware/upload");

function validateListingBusinessRules({ type, price, wantedItem }) {
  if (!LISTING_TYPES.includes(type)) {
    throw new BadRequestError("Invalid listing type");
  }

  const numericPrice = Number(price ?? 0);
  if (!Number.isFinite(numericPrice) || numericPrice < 0) {
    throw new BadRequestError("Price must be a non-negative number");
  }

  if (type === "sale" && numericPrice <= 0) {
    throw new BadRequestError("Sale listings require a positive price");
  }

  if (type === "donation" && numericPrice !== 0) {
    throw new BadRequestError("Donation listings must have a price of 0");
  }

  if (type === "exchange") {
    if (!wantedItem || typeof wantedItem !== "string" || !wantedItem.trim()) {
      throw new BadRequestError("Exchange listings require a wantedItem description");
    }
    if (numericPrice !== 0) {
      throw new BadRequestError("Exchange listings must have a price of 0");
    }
  }
}

async function getListings(req, res, next) {
  try {
    const { category, condition, type, search, sort, minPrice, maxPrice } = req.query;
    const filter = { status: "available" };

    if (category !== undefined && category !== "") {
      if (!LISTING_CATEGORIES.includes(category)) {
        throw new BadRequestError("Invalid category filter");
      }
      filter.category = category;
    }

    if (condition !== undefined && condition !== "") {
      if (!LISTING_CONDITIONS.includes(condition)) {
        throw new BadRequestError("Invalid condition filter");
      }
      filter.condition = condition;
    }

    if (type !== undefined && type !== "") {
      if (!LISTING_TYPES.includes(type)) {
        throw new BadRequestError("Invalid type filter");
      }
      filter.type = type;
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.price = {};
      if (minPrice !== undefined && minPrice !== "") {
        const min = Number(minPrice);
        if (!Number.isFinite(min) || min < 0) {
          throw new BadRequestError("Invalid minPrice filter");
        }
        filter.price.$gte = min;
      }
      if (maxPrice !== undefined && maxPrice !== "") {
        const max = Number(maxPrice);
        if (!Number.isFinite(max) || max < 0) {
          throw new BadRequestError("Invalid maxPrice filter");
        }
        filter.price.$lte = max;
      }
    }

    if (search !== undefined && String(search).trim() !== "") {
      const regex = new RegExp(escapeRegex(String(search).trim()), "i");
      filter.$or = [{ title: regex }, { description: regex }];
    }

    if (sort !== undefined && sort !== "" && !SORT_MAP[sort]) {
      throw new BadRequestError("Invalid sort option");
    }

    const sortExpr = SORT_MAP[sort] || "-createdAt";
    const { page, limit, skip } = parsePagination(req.query);

    const [listings, total] = await Promise.all([
      Listing.find(filter)
        .populate("owner", "name department year")
        .sort(sortExpr)
        .skip(skip)
        .limit(limit),
      Listing.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: "Listings retrieved",
      data: {
        listings,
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

function canViewListing(listing, user) {
  const isModOrAdmin = user.role === "moderator" || user.role === "admin";
  if (listing.status === "hidden") {
    return isModOrAdmin;
  }
  if (listing.status === "available") {
    return true;
  }
  const ownerId = listing.owner?._id ? listing.owner._id : listing.owner;
  return isModOrAdmin || ownerId.equals(user._id);
}

async function getListingById(req, res, next) {
  try {
    const listing = await Listing.findById(req.params.id).populate(
      "owner",
      "name department year"
    );

    if (!listing || !canViewListing(listing, req.user)) {
      throw new NotFoundError("Listing not found");
    }

    return res.status(200).json({
      success: true,
      message: "Listing retrieved",
      data: { listing },
    });
  } catch (err) {
    return next(err);
  }
}

async function createListing(req, res, next) {
  try {
    const allowedFields = [
      "title",
      "description",
      "category",
      "condition",
      "type",
      "price",
      "wantedItem",
    ];
    const invalidFields = Object.keys(req.body || {}).filter(
      (k) => !allowedFields.includes(k)
    );
    if (invalidFields.length > 0) {
      throw new BadRequestError(`Unsupported fields: ${invalidFields.join(", ")}`);
    }

    const { title, description, category, condition, type, price, wantedItem } = req.body;
    const normalizedPrice = type === "sale" ? Number(price) : Number(price ?? 0);

    validateListingBusinessRules({
      type,
      price: normalizedPrice,
      wantedItem,
    });

    const listing = await Listing.create({
      owner: req.user._id,
      title,
      description,
      category,
      condition,
      type,
      price: normalizedPrice,
      wantedItem: type === "exchange" ? wantedItem.trim() : "",
      status: "available",
    });

    return res.status(201).json({
      success: true,
      message: "Listing created",
      data: { listing },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateListing(req, res, next) {
  try {
    const allowedFields = [
      "title",
      "description",
      "category",
      "condition",
      "type",
      "price",
      "wantedItem",
    ];
    const body = req.body || {};
    const providedKeys = Object.keys(body);

    if (providedKeys.length === 0) {
      throw new BadRequestError("At least one field is required to update");
    }

    const invalidFields = providedKeys.filter((k) => !allowedFields.includes(k));
    if (invalidFields.length > 0) {
      throw new BadRequestError(`Unsupported fields: ${invalidFields.join(", ")}`);
    }

    const listing = await Listing.findById(req.params.id);
    if (!listing) {
      throw new NotFoundError("Listing not found");
    }

    if (!listing.owner.equals(req.user._id)) {
      throw new ForbiddenError("You can only edit your own listings");
    }

    if (listing.status !== "available") {
      throw new ConflictError("Reserved, transferred, or hidden listings cannot be edited");
    }

    const nextType = body.type !== undefined ? body.type : listing.type;
    let nextPrice = body.price !== undefined ? Number(body.price) : listing.price;
    if (body.type !== undefined && body.type !== "sale" && body.price === undefined) {
      nextPrice = 0;
    }
    const nextWantedItem =
      body.wantedItem !== undefined ? body.wantedItem : listing.wantedItem;

    validateListingBusinessRules({
      type: nextType,
      price: nextPrice,
      wantedItem: nextWantedItem,
    });

    if (body.title !== undefined) listing.title = body.title;
    if (body.description !== undefined) listing.description = body.description;
    if (body.category !== undefined) listing.category = body.category;
    if (body.condition !== undefined) listing.condition = body.condition;
    listing.type = nextType;
    listing.price = nextPrice;
    listing.wantedItem = nextType === "exchange" ? String(nextWantedItem).trim() : "";

    await listing.save();

    return res.status(200).json({
      success: true,
      message: "Listing updated",
      data: { listing },
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteListing(req, res, next) {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) {
      throw new NotFoundError("Listing not found");
    }

    if (!listing.owner.equals(req.user._id)) {
      throw new ForbiddenError("You can only delete your own listings");
    }

    if (listing.status === "reserved" || listing.status === "transferred") {
      throw new ConflictError("Reserved or transferred listings cannot be deleted");
    }

    if (listing.status === "hidden") {
      throw new ConflictError("Hidden listings cannot be deleted by owner");
    }

    const storageKeys = listing.images.map((img) => img.storageKey);

    const RequestModel = listing.db.models.Request;
    if (RequestModel) {
      const session = await listing.db.startSession();
      try {
        await session.withTransaction(async () => {
          await RequestModel.updateMany(
            {
              status: "pending",
              $or: [{ listing: listing._id }, { offeredListing: listing._id }],
            },
            { $set: { status: "rejected" } },
            { session }
          );
          await Listing.deleteOne({ _id: listing._id }, { session });
        });
      } finally {
        await session.endSession();
      }
    } else {
      await Listing.deleteOne({ _id: listing._id });
    }

    await Promise.all(
      storageKeys.map(async (key) => {
        const safePath = resolveSafeUploadPath(key);
        if (safePath) {
          await fs.promises.unlink(safePath).catch(() => {});
        }
      })
    );

    return res.status(200).json({
      success: true,
      message: "Listing deleted",
    });
  } catch (err) {
    return next(err);
  }
}

async function uploadListingImages(req, res, next) {
  const writtenPaths = [];
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) {
      throw new NotFoundError("Listing not found");
    }

    if (!listing.owner.equals(req.user._id)) {
      throw new ForbiddenError("You can only upload images to your own listings");
    }

    if (listing.status === "transferred" || listing.status === "hidden") {
      throw new ConflictError("Cannot upload images to transferred or hidden listings");
    }

    const files = req.files || [];
    if (files.length === 0) {
      throw new BadRequestError("At least one image file is required");
    }

    if (listing.images.length + files.length > maxImagesPerListing) {
      throw new BadRequestError(
        `A listing cannot have more than ${maxImagesPerListing} images`
      );
    }

    const detectedFiles = files.map((file) => {
      const detected = detectImageType(file.buffer);
      if (!detected) {
        throw new BadRequestError(
          "Unsupported file format. Only valid JPEG, PNG, and WebP images are allowed."
        );
      }
      return { file, detected };
    });

    await fs.promises.mkdir(UPLOAD_DIR, { recursive: true });

    const newImages = [];
    for (const { file, detected } of detectedFiles) {
      const storageKey = generateSafeStorageKey(detected.ext);
      const safePath = resolveSafeUploadPath(storageKey);
      await fs.promises.writeFile(safePath, file.buffer);
      writtenPaths.push(safePath);

      newImages.push({
        storageKey,
        originalName: file.originalname,
        mimeType: detected.mimeType,
        size: file.size,
      });
    }

    listing.images.push(...newImages);
    await listing.save();

    return res.status(201).json({
      success: true,
      message: "Images uploaded",
      data: {
        images: listing.images,
      },
    });
  } catch (err) {
    await Promise.all(
      writtenPaths.map((p) => fs.promises.unlink(p).catch(() => {}))
    );
    return next(err);
  }
}

async function streamListingImage(req, res, next) {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing || !canViewListing(listing, req.user)) {
      throw new NotFoundError("Listing not found");
    }

    const image = listing.images.id(req.params.imageId);
    if (!image) {
      throw new NotFoundError("Image not found");
    }

    const safePath = resolveSafeUploadPath(image.storageKey);
    if (!safePath) {
      throw new NotFoundError("Image not found");
    }

    try {
      await fs.promises.access(safePath, fs.constants.R_OK);
    } catch {
      throw new NotFoundError("Image file not found");
    }

    res.setHeader("Content-Type", image.mimeType);
    res.setHeader("Cache-Control", "private, max-age=3600");

    const imageStream = fs.createReadStream(safePath);
    imageStream.on("error", (streamErr) => {
      if (!res.headersSent) {
        return next(streamErr);
      }
      return res.destroy(streamErr);
    });

    return imageStream.pipe(res);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getListings,
  getListingById,
  createListing,
  updateListing,
  deleteListing,
  uploadListingImages,
  streamListingImage,
};
