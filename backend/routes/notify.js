const express = require("express");
const auth = require("../middleware/auth");
const notifier = require("../helpers/notifier");

const router = express.Router();

router.post("/", auth, async (req, res) => {
  try {
    const { to, message, imageUrl } = req.body;
    if (!to || !message) return res.status(400).json({ error: "to and message required" });

    const result = await notifier.sendWhatsApp(to, message, imageUrl);
    if (result && result.success) {
      return res.json({ success: true });
    } else {
      return res.status(500).json({ success: false, error: result?.error || "Failed to send" });
    }
  } catch (err) {
    console.error("Notify error", err);
    res.status(500).json({ error: err.message || err });
  }
});

module.exports = router;
