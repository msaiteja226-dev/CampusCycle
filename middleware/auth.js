const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { UnauthorizedError, ForbiddenError } = require("./errorHandler");

async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      throw new UnauthorizedError("Authentication token required");
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new UnauthorizedError("Authentication token required");
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not configured");
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      throw new UnauthorizedError("Invalid or expired token");
    }

    const user = await User.findById(decoded.id);
    if (!user) {
      throw new UnauthorizedError("User account no longer exists");
    }

    if (!user.isActive) {
      throw new ForbiddenError("Account is suspended");
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

function requireVerified(req, res, next) {
  if (!req.user || !req.user.verifiedAt) {
    return next(new ForbiddenError("College email verification required"));
  }
  return next();
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new ForbiddenError("You do not have permission to perform this action"));
    }
    return next();
  };
}

module.exports = {
  protect,
  requireVerified,
  authorize,
};
