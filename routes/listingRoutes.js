const express = require("express");
const {
  getListings,
  getListingById,
  createListing,
  updateListing,
  deleteListing,
  uploadListingImages,
  streamListingImage,
} = require("../controllers/listingController");
const { createRequest } = require("../controllers/requestController");
const { protect, requireVerified, authorize } = require("../middleware/auth");
const { validateObjectIdParam } = require("../middleware/validate");
const { uploadListingImagesMiddleware } = require("../middleware/upload");

const router = express.Router();

router.use(protect, requireVerified);

router.get("/", getListings);
router.get("/:id", validateObjectIdParam("id"), getListingById);
router.post("/", authorize("student"), createListing);
router.put("/:id", validateObjectIdParam("id"), updateListing);
router.delete("/:id", validateObjectIdParam("id"), deleteListing);
router.post(
  "/:id/images",
  validateObjectIdParam("id"),
  uploadListingImagesMiddleware,
  uploadListingImages
);
router.get(
  "/:id/images/:imageId",
  validateObjectIdParam("id"),
  validateObjectIdParam("imageId"),
  streamListingImage
);
router.post("/:id/requests", validateObjectIdParam("id"), createRequest);

module.exports = router;
