const mongoose = require("mongoose");

const logSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  medicine: { type: mongoose.Schema.Types.ObjectId, ref: "Medicine" },
  timestamp: { type: Date, default: Date.now },
  status: { type: String, enum: ["taken", "missed"] }
}, { timestamps: true });

module.exports = mongoose.model("Log", logSchema);
