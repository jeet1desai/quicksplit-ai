const User = require("../models/User");
const Transaction = require("../models/Transaction");
const Settlement = require("../models/Settlement");
const Group = require("../models/Group");

class SettlementService {
  constructor() {
    this.algorithm = "optimal"; // Can be 'optimal', 'simple', or 'minimal'
  }

  // Main settlement method
  async settleUserDebts(userId, method = "optimal") {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new Error("User not found");
      }

      // Get user's groups
      const groups = await Group.find({
        "members.user": userId,
        "members.isActive": true,
      });

      const groupIds = groups.map((group) => group._id);

      // Get all unsettled transactions for the user
      const transactions = await Transaction.find({
        $or: [{ debtorId: userId }, { creditorId: userId }],
        groupId: { $in: groupIds },
        isSettled: false,
      }).populate("debtorId creditorId groupId", "name");

      if (transactions.length === 0) {
        return {
          message: "No unsettled transactions found",
          settlements: [],
        };
      }

      // Calculate net balances with each person
      const balances = this.calculateNetBalances(transactions, userId);

      // Generate settlements based on method
      let settlements;
      switch (method) {
        case "optimal":
          settlements = this.generateOptimalSettlements(balances);
          break;
        case "simple":
          settlements = this.generateSimpleSettlements(balances);
          break;
        case "minimal":
          settlements = this.generateMinimalSettlements(balances);
          break;
        default:
          settlements = this.generateOptimalSettlements(balances);
      }

      // Create settlement records
      const settlementDocs = await this.createSettlementRecords(
        userId,
        settlements,
        method,
      );

      return {
        message: "Settlements created successfully",
        settlements: settlementDocs,
        totalSettlements: settlements.length,
        totalAmount: settlements.reduce((sum, s) => sum + s.amount, 0),
      };
    } catch (error) {
      console.error("Error settling user debts:", error);
      throw error;
    }
  }

  // Calculate net balances with each person
  calculateNetBalances(transactions, userId) {
    const balances = {};

    transactions.forEach((txn) => {
      const otherUserId =
        txn.debtorId._id.toString() === userId.toString()
          ? txn.creditorId._id.toString()
          : txn.debtorId._id.toString();

      if (!balances[otherUserId]) {
        balances[otherUserId] = {
          userId: otherUserId,
          name:
            txn.debtorId._id.toString() === userId.toString()
              ? txn.creditorId.name
              : txn.debtorId.name,
          amount: 0,
        };
      }

      if (txn.debtorId._id.toString() === userId.toString()) {
        balances[otherUserId].amount -= txn.amount; // User owes money
      } else {
        balances[otherUserId].amount += txn.amount; // User is owed money
      }
    });

    return Object.values(balances);
  }

  // Generate optimal settlements (minimum number of transactions)
  generateOptimalSettlements(balances) {
    const settlements = [];
    const creditors = balances
      .filter((b) => b.amount > 0.01)
      .sort((a, b) => b.amount - a.amount);
    const debtors = balances
      .filter((b) => b.amount < -0.01)
      .sort((a, b) => a.amount - b.amount);

    let creditorIndex = 0;
    let debtorIndex = 0;

    while (creditorIndex < creditors.length && debtorIndex < debtors.length) {
      const creditor = creditors[creditorIndex];
      const debtor = debtors[debtorIndex];
      const settlementAmount = Math.min(
        creditor.amount,
        Math.abs(debtor.amount),
      );

      settlements.push({
        from: debtor.userId,
        to: creditor.userId,
        amount: settlementAmount,
        fromName: debtor.name,
        toName: creditor.name,
      });

      creditor.amount -= settlementAmount;
      debtor.amount += settlementAmount;

      if (creditor.amount <= 0.01) creditorIndex++;
      if (debtor.amount >= -0.01) debtorIndex++;
    }

    return settlements;
  }

  // Generate simple settlements (one-to-one matching)
  generateSimpleSettlements(balances) {
    const settlements = [];
    const creditors = balances.filter((b) => b.amount > 0.01);
    const debtors = balances.filter((b) => b.amount < -0.01);

    // Simple pairing
    for (let i = 0; i < Math.min(creditors.length, debtors.length); i++) {
      const creditor = creditors[i];
      const debtor = debtors[i];
      const settlementAmount = Math.min(
        creditor.amount,
        Math.abs(debtor.amount),
      );

      settlements.push({
        from: debtor.userId,
        to: creditor.userId,
        amount: settlementAmount,
        fromName: debtor.name,
        toName: creditor.name,
      });
    }

    return settlements;
  }

  // Generate minimal settlements (only essential payments)
  generateMinimalSettlements(balances) {
    const settlements = [];
    const netBalance = balances.reduce((sum, b) => sum + b.amount, 0);

    if (Math.abs(netBalance) > 0.01) {
      // Find the person with the largest debt/credit
      const largestDebt = balances.reduce((max, b) =>
        Math.abs(b.amount) > Math.abs(max.amount) ? b : max,
      );

      if (largestDebt.amount > 0) {
        // User is owed money
        settlements.push({
          from: "system",
          to: largestDebt.userId,
          amount: largestDebt.amount,
          fromName: "System",
          toName: largestDebt.name,
        });
      } else {
        // User owes money
        settlements.push({
          from: largestDebt.userId,
          to: "system",
          amount: Math.abs(largestDebt.amount),
          fromName: largestDebt.name,
          toName: "System",
        });
      }
    }

    return settlements;
  }

  // Create settlement records in database
  async createSettlementRecords(userId, settlements, method) {
    const settlementDocs = [];

    for (const settlement of settlements) {
      const settlementDoc = new Settlement({
        settlementId: `SETTLE_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        description: `Settlement between users`,
        payerId: settlement.from,
        payeeId: settlement.to,
        amount: settlement.amount,
        method: method,
        status: "pending",
        metadata: {
          paymentMethod: "manual",
          notes: `Generated by ${method} settlement algorithm`,
        },
      });

      await settlementDoc.save();
      settlementDocs.push(settlementDoc);
    }

    return settlementDocs;
  }

  // Get settlement history for a user
  async getSettlementHistory(userId, limit = 50) {
    try {
      const settlements = await Settlement.find({
        $or: [{ payerId: userId }, { payeeId: userId }],
      })
        .populate("payerId", "name phoneNumber")
        .populate("payeeId", "name phoneNumber")
        .sort({ createdAt: -1 })
        .limit(limit);

      return settlements;
    } catch (error) {
      console.error("Error getting settlement history:", error);
      throw error;
    }
  }

  // Complete a settlement
  async completeSettlement(settlementId, paymentMethod = "manual") {
    try {
      const settlement = await Settlement.findById(settlementId);
      if (!settlement) {
        throw new Error("Settlement not found");
      }

      if (settlement.status !== "pending") {
        throw new Error("Settlement is not in pending status");
      }

      // Update settlement
      settlement.status = "completed";
      settlement.completedAt = new Date();
      settlement.metadata.paymentMethod = paymentMethod;

      await settlement.save();

      // Mark related transactions as settled
      await Transaction.updateMany(
        { _id: { $in: settlement.transactions } },
        {
          isSettled: true,
          status: "settled",
          "settlement.settlementId": settlement._id,
          "settlement.settledAt": new Date(),
          "settlement.settlementMethod": settlement.method,
        },
      );

      return settlement;
    } catch (error) {
      console.error("Error completing settlement:", error);
      throw error;
    }
  }

  // Cancel a settlement
  async cancelSettlement(settlementId) {
    try {
      const settlement = await Settlement.findById(settlementId);
      if (!settlement) {
        throw new Error("Settlement not found");
      }

      if (settlement.status === "completed") {
        throw new Error("Cannot cancel completed settlement");
      }

      settlement.status = "cancelled";
      await settlement.save();

      return settlement;
    } catch (error) {
      console.error("Error cancelling settlement:", error);
      throw error;
    }
  }

  // Get settlement statistics
  async getSettlementStats(userId) {
    try {
      const stats = await Settlement.aggregate([
        {
          $match: {
            $or: [{ payerId: userId }, { payeeId: userId }],
          },
        },
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
            totalAmount: { $sum: "$amount" },
          },
        },
      ]);

      return stats;
    } catch (error) {
      console.error("Error getting settlement stats:", error);
      throw error;
    }
  }
}

module.exports = new SettlementService();
