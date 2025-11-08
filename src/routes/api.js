const express = require("express");
const router = express.Router();
const { apiController } = require("../controllers/apiController");
const { authController } = require("../controllers/authController");

// Health check - Done
router.get("/health", apiController.healthCheck);

// User endpoints
router.get("/users/:userId/balance", apiController.getUserBalance);
router.get("/users/:userId/breakdown", apiController.getUserBreakdown);
router.post("/users/:userId/settle", apiController.settleUserDebts);

// Group endpoints
router.get("/groups/:groupId/balance", apiController.getGroupBalance);
router.get("/groups/:groupId/members", apiController.getGroupMembers);

// Transaction endpoints
router.get("/transactions/:transactionId", apiController.getTransaction);
router.post("/transactions/:transactionId/consent", apiController.giveConsent);

// Settlement endpoints
router.get("/settlements/:settlementId", apiController.getSettlement);
router.post(
  "/settlements/:settlementId/complete",
  apiController.completeSettlement,
);

// Export endpoints
router.get("/export/:userId/sheets", apiController.exportToSheets);

// Onboarding endpoints
router.post("/users/:userId/onboarding/invite", apiController.issueInvite);
router.post("/onboarding/verify", apiController.verifyInvite);

// Auth endpoints - Done
router.post("/auth/signup", authController.signup);
router.post("/auth/login", authController.login);
router.post("/auth/logout", authController.logout);

module.exports = router;
