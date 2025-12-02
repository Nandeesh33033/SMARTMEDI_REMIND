const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const router = express.Router();

router.post("/register", async (req, res) => {
  try {
    const { phone, password, name } = req.body;
    if (!phone || !password) return res.status(400).json({ error: "phone and password required" });

    const existing = await User.findOne({ phone });
    if (existing) return res.status(400).json({ error: "User exists" });

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ phone, passwordHash, name });
    res.json({ success: true, userId: user._id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { phone, password } = req.body;
    if (!phone || !password) return res.status(400).json({ error: "phone and password required" });

    const user = await User.findOne({ phone });
    if (!user) return res.status(401).json({ error: "Invalid credentials" });

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: "Invalid credentials" });

    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
    res.json({ token, user: { id: user._id, phone: user.phone, name: user.name } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/patient-by-phone", async (req, res) => {
  try {
    const phone = req.query.phone;
    if (!phone) return res.status(400).json({ error: "phone query required" });

    const user = await User.findOne({ phone: phone.toString() });
    if (!user) return res.status(404).json({ error: "Not found" });

    return res.json({
      phone: user.phone,
      name: user.name || "",
      id: user._id
    });
  } catch (err) {
    console.error("patient-by-phone error", err);
    res.status(500).json({ error: err.message || err });
  }
});

module.exports = router;
