const express = require("express");
const router = express.Router();
const { webhookController } = require("../controllers/webhookController");

// Webhook verification (GET request)
router.get("/", webhookController.verifyWebhook);

// Webhook events (POST request)
router.post("/", webhookController.handleWebhook);

module.exports = router;
