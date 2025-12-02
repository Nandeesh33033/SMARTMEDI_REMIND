const mongoose = require("mongoose");

const medSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  name: { type: String, required: true },
  dosage: { type: String },
  pills: { type: Number },
  schedule: {
    days: [String],
    time: String
  },
  imageUrl: String
}, { timestamps: true });

module.exports = mongoose.model("Medicine", medSchema);
