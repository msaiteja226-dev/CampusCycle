require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const connectDB = require("../config/db");
const User = require("../models/User");

async function seedAdmin() {
  const name = (process.env.ADMIN_NAME || "").trim();
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";

  if (!name || !email || !password) {
    throw new Error("ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD must be set in environment");
  }

  if (password.length < 8) {
    throw new Error("ADMIN_PASSWORD must be at least 8 characters long");
  }

  await connectDB();

  const passwordHash = await bcrypt.hash(password, 12);
  const existing = await User.findOne({ email });

  if (existing) {
    existing.name = name;
    existing.role = "admin";
    existing.isActive = true;
    existing.verifiedAt = existing.verifiedAt || new Date();
    existing.passwordHash = passwordHash;
    await existing.save();
    console.log(`Updated existing admin user: ${existing.email}`);
  } else {
    const admin = await User.create({
      name,
      email,
      passwordHash,
      role: "admin",
      verifiedAt: new Date(),
      isActive: true,
    });
    console.log(`Created initial admin user: ${admin.email}`);
  }
}

if (require.main === module) {
  seedAdmin()
    .then(async () => {
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error("Admin seed failed:", err.message);
      await mongoose.disconnect().catch(() => {});
      process.exit(1);
    });
}

module.exports = seedAdmin;
