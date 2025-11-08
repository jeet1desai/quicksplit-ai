const crypto = require("crypto");
const { processMessage } = require("../services/messageProcessor");
const { processGroupEvent } = require("../services/groupProcessor");

const webhookController = {
  // Verify webhook subscription
  verifyWebhook: (req, res) => {
    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];

    if (mode === "subscribe" && token === process.env.META_VERIFY_TOKEN) {
      console.log("✅ Webhook verified successfully");
      res.status(200).send(challenge);
    } else {
      console.log("❌ Webhook verification failed");
      res.status(403).json({ error: "Forbidden" });
    }
  },

  // Handle webhook events
  handleWebhook: async (req, res) => {
    try {
      // Verify webhook signature
      const signature = req.headers["x-hub-signature-256"];
      if (!signature) {
        return res.status(400).json({ error: "Missing signature" });
      }

      const expectedSignature = crypto
        .createHmac("sha256", process.env.META_VERIFY_TOKEN)
        .update(JSON.stringify(req.body))
        .digest("hex");

      if (`sha256=${expectedSignature}` !== signature) {
        return res.status(400).json({ error: "Invalid signature" });
      }

      const body = req.body;

      // Handle different types of webhook events
      if (body.object === "whatsapp_business_account") {
        for (const entry of body.entry) {
          for (const change of entry.changes) {
            if (change.field === "messages") {
              await handleMessages(change.value);
            }
          }
        }
      }

      res.status(200).json({ status: "success" });
    } catch (error) {
      console.error("Webhook processing error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  },
};

async function handleMessages(value) {
  try {
    // Handle group events (bot added/removed)
    if (value.metadata?.type === "group") {
      await processGroupEvent(value);
      return;
    }

    // Handle individual messages
    if (value.messages) {
      for (const message of value.messages) {
        await processMessage(message, value.metadata);
      }
    }
  } catch (error) {
    console.error("Error handling messages:", error);
  }
}

module.exports = { webhookController };
