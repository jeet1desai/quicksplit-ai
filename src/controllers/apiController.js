const User = require("../models/User");
const Group = require("../models/Group");
const Transaction = require("../models/Transaction");
const Settlement = require("../models/Settlement");
const { exportToSheets } = require("../services/exportService");
const {
  issueInviteCodeForUser,
  verifyInviteCode,
} = require("../services/onboardingService");

const apiController = {
  // Health check endpoint
  healthCheck: (req, res) => {
    res.status(200).json({
      status: "OK",
      timestamp: new Date().toISOString(),
      service: "SplitBill Bot API",
    });
  },

  // Get user's net balance across all groups
  getUserBalance: async (req, res) => {
    try {
      const { userId } = req.params;
      const user = await User.findById(userId);

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      const balance = await user.getNetBalance();

      res.json({
        userId: user._id,
        name: user.name,
        netBalance: balance.netBalance,
        totalDebt: balance.totalDebt,
        totalCredit: balance.totalCredit,
        currency: user.preferences.currency,
      });
    } catch (error) {
      console.error("Error getting user balance:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  },

  // Get detailed breakdown of user's balances by group
  getUserBreakdown: async (req, res) => {
    try {
      const { userId } = req.params;
      const user = await User.findById(userId);

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      const breakdown = await user.getBalanceBreakdown();

      res.json({
        userId: user._id,
        name: user.name,
        breakdown: breakdown,
      });
    } catch (error) {
      console.error("Error getting user breakdown:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  },

  // Settle user's debts using optimal algorithm
  settleUserDebts: async (req, res) => {
    try {
      const { userId } = req.params;
      const user = await User.findById(userId);

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Find optimal settlements
      const settlements = await Transaction.findOptimalSettlements(userId);

      if (settlements.length === 0) {
        return res.json({
          message: "No settlements needed",
          settlements: [],
        });
      }

      // Create settlement records
      const settlementDocs = await Settlement.createOptimalSettlement(
        userId,
        settlements,
      );

      res.json({
        message: "Optimal settlements created",
        settlements: settlementDocs.map((s) => ({
          id: s._id,
          from: s.payerId,
          to: s.payeeId,
          amount: s.amount,
          status: s.status,
        })),
      });
    } catch (error) {
      console.error("Error settling user debts:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  },

  // Get group balance summary
  getGroupBalance: async (req, res) => {
    try {
      const { groupId } = req.params;
      const group = await Group.findById(groupId);

      if (!group) {
        return res.status(404).json({ error: "Group not found" });
      }

      const balance = await group.getBalanceSummary();

      res.json({
        groupId: group._id,
        name: group.name,
        balance: balance,
      });
    } catch (error) {
      console.error("Error getting group balance:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  },

  // Get group members
  getGroupMembers: async (req, res) => {
    try {
      const { groupId } = req.params;
      const group = await Group.findById(groupId).populate(
        "members.user",
        "name phoneNumber",
      );

      if (!group) {
        return res.status(404).json({ error: "Group not found" });
      }

      res.json({
        groupId: group._id,
        name: group.name,
        members: group.getActiveMembers(),
      });
    } catch (error) {
      console.error("Error getting group members:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  },

  // Get transaction details
  getTransaction: async (req, res) => {
    try {
      const { transactionId } = req.params;
      const transaction = await Transaction.findById(transactionId)
        .populate("payerId", "name phoneNumber")
        .populate("debtorId", "name phoneNumber")
        .populate("creditorId", "name phoneNumber")
        .populate("groupId", "name");

      if (!transaction) {
        return res.status(404).json({ error: "Transaction not found" });
      }

      res.json({
        transaction: transaction,
      });
    } catch (error) {
      console.error("Error getting transaction:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  },

  // Give consent to a transaction
  giveConsent: async (req, res) => {
    try {
      const { transactionId } = req.params;
      const { userId, consent } = req.body;

      const transaction = await Transaction.findById(transactionId);

      if (!transaction) {
        return res.status(404).json({ error: "Transaction not found" });
      }

      // Update consent based on user role
      if (transaction.debtorId.toString() === userId) {
        transaction.consent.debtorConsent = consent;
      } else if (transaction.creditorId.toString() === userId) {
        transaction.consent.creditorConsent = consent;
      } else {
        return res
          .status(403)
          .json({ error: "User not authorized to give consent" });
      }

      await transaction.save();

      // If fully consented, confirm the transaction
      if (transaction.isFullyConsented()) {
        await transaction.confirm();
      }

      res.json({
        message: "Consent updated",
        transaction: {
          id: transaction._id,
          status: transaction.status,
          consent: transaction.consent,
        },
      });
    } catch (error) {
      console.error("Error updating consent:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  },

  // Get settlement details
  getSettlement: async (req, res) => {
    try {
      const { settlementId } = req.params;
      const settlement = await Settlement.findById(settlementId)
        .populate("payerId", "name phoneNumber")
        .populate("payeeId", "name phoneNumber");

      if (!settlement) {
        return res.status(404).json({ error: "Settlement not found" });
      }

      res.json({
        settlement: settlement,
      });
    } catch (error) {
      console.error("Error getting settlement:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  },

  // Complete a settlement
  completeSettlement: async (req, res) => {
    try {
      const { settlementId } = req.params;
      const settlement = await Settlement.findById(settlementId);

      if (!settlement) {
        return res.status(404).json({ error: "Settlement not found" });
      }

      await settlement.complete();

      res.json({
        message: "Settlement completed",
        settlement: {
          id: settlement._id,
          status: settlement.status,
          completedAt: settlement.completedAt,
        },
      });
    } catch (error) {
      console.error("Error completing settlement:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  },

  // Export user data to Google Sheets
  exportToSheets: async (req, res) => {
    try {
      const { userId } = req.params;
      const user = await User.findById(userId);

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      const spreadsheetUrl = await exportToSheets(userId);

      res.json({
        message: "Data exported to Google Sheets",
        spreadsheetUrl: spreadsheetUrl,
      });
    } catch (error) {
      console.error("Error exporting to sheets:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  },

  // Issue onboarding invite code for a user (after web signup)
  issueInvite: async (req, res) => {
    try {
      const { userId } = req.params;
      const result = await issueInviteCodeForUser(userId);
      res.json({ message: "Invite code issued", ...result });
    } catch (error) {
      console.error("Error issuing invite:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  },

  // Verify onboarding code coming from WhatsApp via backend (optional HTTP)
  verifyInvite: async (req, res) => {
    try {
      const { phoneNumber, code } = req.body;
      const result = await verifyInviteCode(phoneNumber, code);
      if (!result.ok) return res.status(400).json(result);
      res.json({ ok: true, userId: result.user._id });
    } catch (error) {
      console.error("Error verifying invite:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  },
};

module.exports = { apiController };
