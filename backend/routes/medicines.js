const express = require("express");
const auth = require("../middleware/auth");
const Medicine = require("../models/Medicine");
const router = express.Router();

router.get("/", auth, async (req, res) => {
  try {
    const meds = await Medicine.find({ user: req.userId }).sort({ createdAt: -1 });
    res.json(meds);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/", auth, async (req, res) => {
  try {
    const body = { ...req.body, user: req.userId };
    const med = await Medicine.create(body);
    res.json(med);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
