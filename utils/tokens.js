const crypto = require("crypto");
const jwt = require("jsonwebtoken");

function hashToken(rawToken) {
  return crypto.createHash("sha256").update(String(rawToken)).digest("hex");
}

function generateVerificationToken() {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiryMinutes = Number(process.env.VERIFICATION_TOKEN_EXPIRY_MINUTES) || 60;
  const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);

  return { rawToken, tokenHash, expiresAt };
}

function signAccessToken(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured");
  }

  return jwt.sign(
    { id: user._id.toString() },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "1h" }
  );
}

module.exports = {
  hashToken,
  generateVerificationToken,
  signAccessToken,
};
