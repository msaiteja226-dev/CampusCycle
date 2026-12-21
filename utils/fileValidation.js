const crypto = require("crypto");
const path = require("path");

const UPLOAD_DIR = path.resolve(__dirname, "..", "uploads");

/**
 * Inspect file magic bytes to verify actual image content.
 * Returns { mimeType, ext } for JPEG, PNG, or WebP, or null if unsupported.
 */
function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: "image/jpeg", ext: ".jpg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: "image/png", ext: ".png" };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mimeType: "image/webp", ext: ".webp" };
  }

  return null;
}

function generateSafeStorageKey(ext) {
  return `${crypto.randomUUID()}${ext}`;
}

function resolveSafeUploadPath(storageKey) {
  if (!storageKey || typeof storageKey !== "string") {
    return null;
  }
  const safeBase = path.basename(storageKey);
  if (safeBase !== storageKey) {
    return null;
  }
  const resolved = path.resolve(UPLOAD_DIR, safeBase);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

module.exports = {
  UPLOAD_DIR,
  detectImageType,
  generateSafeStorageKey,
  resolveSafeUploadPath,
};
