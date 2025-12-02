const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  phone: { type: String, unique: true, required: true },
  passwordHash: { type: String, required: true },
  name: { type: String },
}, { timestamps: true });

module.exports = mongoose.model("User", userSchema);
