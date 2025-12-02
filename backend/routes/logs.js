const express = require("express");
const auth = require("../middleware/auth");
const Log = require("../models/Log");
const router = express.Router();

router.post("/", auth, async (req, res) => {
  try {
    const { medicineId, status, timestamp } = req.body;
    const log = await Log.create({
      user: req.userId,
      medicine: medicineId,
      status,
      timestamp: timestamp ? new Date(timestamp) : new Date()
    });
    res.json(log);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/", auth, async (req, res) => {
  try {
    const logs = await Log.find({ user: req.userId }).sort({ timestamp: -1 });
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
