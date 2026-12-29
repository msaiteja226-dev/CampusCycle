const mongoose = require("mongoose");
const { BadRequestError } = require("./errorHandler");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidObjectId(value) {
  return (
    typeof value === "string" &&
    mongoose.Types.ObjectId.isValid(value) &&
    String(new mongoose.Types.ObjectId(value)) === value
  );
}

function validateObjectIdParam(paramName = "id") {
  return (req, res, next) => {
    if (!isValidObjectId(req.params[paramName])) {
      return next(new BadRequestError(`Invalid ${paramName} identifier`));
    }
    return next();
  };
}

function validateRegister(req, res, next) {
  const { name, email, password, department, year } = req.body || {};

  if (!name || typeof name !== "string" || name.trim().length < 2) {
    return next(new BadRequestError("Valid name (at least 2 characters) is required"));
  }

  if (!email || typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
    return next(new BadRequestError("A valid email address is required"));
  }

  const allowedDomains = (process.env.ALLOWED_EMAIL_DOMAIN || "")
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
  if (allowedDomains.length === 0) {
    return next(new Error("ALLOWED_EMAIL_DOMAIN is not configured"));
  }

  const normalizedEmail = email.trim().toLowerCase();
  const emailDomain = normalizedEmail.split("@")[1];
  if (!allowedDomains.includes(emailDomain)) {
    return next(
      new BadRequestError(`Email must belong to: ${allowedDomains.join(", ")}`)
    );
  }

  if (!password || typeof password !== "string" || password.length < 8) {
    return next(new BadRequestError("Password must be at least 8 characters long"));
  }

  if (department !== undefined && typeof department !== "string") {
    return next(new BadRequestError("Department must be a string"));
  }

  if (year !== undefined && year !== null) {
    const parsedYear = Number(year);
    if (!Number.isInteger(parsedYear) || parsedYear < 1 || parsedYear > 6) {
      return next(new BadRequestError("Year must be an integer between 1 and 6"));
    }
  }

  return next();
}

function validateLogin(req, res, next) {
  const { email, password } = req.body || {};
  if (!email || typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
    return next(new BadRequestError("Valid email is required"));
  }
  if (!password || typeof password !== "string") {
    return next(new BadRequestError("Password is required"));
  }
  return next();
}

function validateVerifyEmail(req, res, next) {
  const token = req.body?.token || req.query?.token;
  if (!token || typeof token !== "string" || !token.trim()) {
    return next(new BadRequestError("Verification token is required"));
  }
  return next();
}

function validateResendVerification(req, res, next) {
  const { email } = req.body || {};
  if (!email || typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
    return next(new BadRequestError("Valid email is required"));
  }
  return next();
}

function validateUpdateProfile(req, res, next) {
  const body = req.body || {};
  const allowedFields = ["name", "department", "year"];
  const providedKeys = Object.keys(body);

  if (providedKeys.length === 0) {
    return next(new BadRequestError("At least one profile field is required"));
  }

  const invalidFields = providedKeys.filter((k) => !allowedFields.includes(k));
  if (invalidFields.length > 0) {
    return next(
      new BadRequestError(`Fields not allowed for profile update: ${invalidFields.join(", ")}`)
    );
  }

  if (body.name !== undefined && (typeof body.name !== "string" || body.name.trim().length < 2)) {
    return next(new BadRequestError("Name must be at least 2 characters"));
  }

  if (body.department !== undefined && typeof body.department !== "string") {
    return next(new BadRequestError("Department must be a string"));
  }

  if (body.year !== undefined && body.year !== null) {
    const parsedYear = Number(body.year);
    if (!Number.isInteger(parsedYear) || parsedYear < 1 || parsedYear > 6) {
      return next(new BadRequestError("Year must be an integer between 1 and 6"));
    }
  }

  return next();
}

module.exports = {
  isValidObjectId,
  validateObjectIdParam,
  validateRegister,
  validateLogin,
  validateVerifyEmail,
  validateResendVerification,
  validateUpdateProfile,
};
