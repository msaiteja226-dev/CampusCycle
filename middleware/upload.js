const multer = require("multer");

const maxFileSizeMb = Number(process.env.MAX_FILE_SIZE_MB) || 5;
const maxImagesPerListing = Number(process.env.MAX_IMAGES_PER_LISTING) || 5;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxFileSizeMb * 1024 * 1024,
    files: maxImagesPerListing,
  },
});

const uploadListingImagesMiddleware = upload.array("images", maxImagesPerListing);

module.exports = {
  uploadListingImagesMiddleware,
  maxFileSizeMb,
  maxImagesPerListing,
};
