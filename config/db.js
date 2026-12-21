const mongoose = require("mongoose");

/**
 * Connect to MongoDB using Mongoose.
 * Throws if URI is missing or connection fails so startup aborts cleanly.
 */
async function connectDB(uri = process.env.MONGO_URI) {
  if (!uri) {
    throw new Error("MONGO_URI is not configured");
  }

  mongoose.set("strictQuery", true);

  const conn = await mongoose.connect(uri);
  return conn;
}

module.exports = connectDB;
