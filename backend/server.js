require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const cron = require("node-cron");

const authRoutes = require("./routes/auth");
const medRoutes = require("./routes/medicines");
const logRoutes = require("./routes/logs");
const notifyRoutes = require("./routes/notify");

const notifier = require("./helpers/notifier");

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/medicines", medRoutes);
app.use("/api/logs", logRoutes);
app.use("/api/notify", notifyRoutes);

const MONGO = process.env.MONGO_URI || "mongodb://localhost:27017/medapp";
mongoose.connect(MONGO, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(()=> console.log("MongoDB connected"))
  .catch(err => console.error("MongoDB connection error", err));

function timeStr(date = new Date()) {
  return date.toTimeString().substring(0,5);
}
function dayName(date = new Date()) {
  return date.toLocaleDateString("en-US", { weekday: "long" });
}

cron.schedule("* * * * *", async () => {
  try {
    const Medicine = require("./models/Medicine");
    const now = new Date();
    const t = timeStr(now);
    const d = dayName(now);

    const meds = await Medicine.find({ "schedule.days": d, "schedule.time": t }).populate("user");
    for (const med of meds) {
      const phone = med.user?.phone;
      if (phone) {
        await notifier.sendWhatsApp(phone, `Reminder: Time to take ${med.name} (${med.dosage || ""}) at ${t}`, med.imageUrl);
        console.log("Cron: reminder sent for", med.name, med._id);
      }
    }
  } catch (err) {
    console.error("Cron reminder error", err);
  }
});

cron.schedule("* * * * *", async () => {
  try {
    const Medicine = require("./models/Medicine");
    const Log = require("./models/Log");

    const now = new Date();
    const past = new Date(now.getTime() - 30 * 60 * 1000);
    const pt = timeStr(past);
    const pd = dayName(past);

    const candidateMeds = await Medicine.find({ "schedule.days": pd, "schedule.time": pt }).populate("user");
    for (const med of candidateMeds) {
      const windowStart = new Date(past.getTime() - 5*60*1000);
      const windowEnd = new Date(past.getTime() + 30*60*1000);

      const taken = await Log.findOne({
        medicine: med._id,
        status: "taken",
        timestamp: { $gte: windowStart, $lte: windowEnd }
      });

      if (!taken) {
        await Log.create({ user: med.user._id, medicine: med._id, status: "missed", timestamp: new Date() });
        if (med.user?.phone) {
          await notifier.sendWhatsApp(med.user.phone, `Missed dose alert: ${med.name} scheduled at ${pt}`, med.imageUrl);
          console.log("Cron: missed dose alert sent for", med.name, med._id);
        }
      }
    }
  } catch (err) {
    console.error("Cron missed-check error", err);
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Server running on ${PORT}`));
