const axios = require("axios");

async function sendWhatsApp(phone, message, imageUrl) {
  const token = process.env.GREEN_API_TOKEN;
  const instanceId = process.env.GREEN_API_INSTANCE_ID;

  if (!token || !instanceId) {
    console.log("Notifier: missing GREEN_API_TOKEN or GREEN_API_INSTANCE_ID — message not sent:", message);
    return { success: false, error: "Missing server-side API keys" };
  }

  let formattedPhone = phone.toString().replace(/[^0-9]/g, "");
  if (formattedPhone.length === 10) formattedPhone = "91" + formattedPhone;
  const chatId = `${formattedPhone}@c.us`;

  const isPublicUrl = imageUrl && imageUrl.startsWith("http");
  const methodEndpoint = isPublicUrl ? "sendFileByUrl" : "sendMessage";
  const apiUrl = `https://api.green-api.com/waInstance${instanceId}/${methodEndpoint}/${token}`;

  try {
    let payload;
    if (isPublicUrl) {
      payload = {
        chatId,
        urlFile: imageUrl,
        fileName: "image.jpg",
        caption: message,
      };
    } else {
      payload = {
        chatId,
        message,
      };
    }

    const response = await axios.post(apiUrl, payload, {
      headers: { "Content-Type": "application/json" },
    });

    if (response.status >= 200 && response.status < 300) {
      return { success: true, data: response.data };
    } else {
      return { success: false, error: `HTTP ${response.status}` };
    }
  } catch (err) {
    console.error("Notifier send error", err?.response?.data || err.message || err);
    return { success: false, error: err?.response?.data || err.message || String(err) };
  }
}

module.exports = { sendWhatsApp };
