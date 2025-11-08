const mongoose = require("mongoose");

const transactionSchema = new mongoose.Schema({
  // Core transaction details
  amount: {
    type: Number,
    required: true,
    min: 0.01,
  },
  currency: {
    type: String,
    default: "USD",
  },
  description: {
    type: String,
    required: true,
    trim: true,
  },

  // Participants
  payerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  debtorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  creditorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },

  // Group context
  groupId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Group",
    required: true,
  },

  // Transaction status
  status: {
    type: String,
    enum: ["pending", "confirmed", "settled", "cancelled"],
    default: "pending",
  },
  isSettled: {
    type: Boolean,
    default: false,
  },

  // Consent system
  consent: {
    debtorConsent: {
      type: Boolean,
      default: false,
    },
    creditorConsent: {
      type: Boolean,
      default: false,
    },
    consentTimestamp: {
      type: Date,
    },
    consentMessageId: {
      type: String,
    },
  },

  // Settlement tracking
  settlement: {
    settlementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Settlement",
    },
    settledAt: {
      type: Date,
    },
    settlementMethod: {
      type: String,
      enum: ["manual", "auto", "optimal"],
    },
  },

  // Metadata
  metadata: {
    originalMessageId: {
      type: String,
    },
    groupMessageId: {
      type: String,
    },
    tags: [
      {
        type: String,
      },
    ],
    category: {
      type: String,
      enum: [
        "food",
        "travel",
        "entertainment",
        "utilities",
        "shopping",
        "other",
      ],
    },
  },

  // Timestamps
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

// Indexes for performance
transactionSchema.index({ groupId: 1, isSettled: 1 });
transactionSchema.index({ debtorId: 1, isSettled: 1 });
transactionSchema.index({ creditorId: 1, isSettled: 1 });
transactionSchema.index({ status: 1 });
transactionSchema.index({ createdAt: -1 });

// Update the updatedAt field before saving
transactionSchema.pre("save", function (next) {
  this.updatedAt = Date.now();
  next();
});

// Method to check if transaction is fully consented
transactionSchema.methods.isFullyConsented = function () {
  return this.consent.debtorConsent && this.consent.creditorConsent;
};

// Method to confirm transaction (after consent)
transactionSchema.methods.confirm = async function () {
  if (this.isFullyConsented()) {
    this.status = "confirmed";
    this.consent.consentTimestamp = new Date();
    return this.save();
  }
  throw new Error("Transaction cannot be confirmed without full consent");
};

// Method to settle transaction
transactionSchema.methods.settle = async function (
  settlementId,
  method = "manual",
) {
  this.isSettled = true;
  this.status = "settled";
  this.settlement = {
    settlementId,
    settledAt: new Date(),
    settlementMethod: method,
  };
  return this.save();
};

// Static method to get user's net balance
transactionSchema.statics.getUserNetBalance = async function (userId) {
  const debts = await this.aggregate([
    {
      $match: {
        debtorId: userId,
        isSettled: false,
      },
    },
    {
      $group: {
        _id: null,
        totalDebt: { $sum: "$amount" },
      },
    },
  ]);

  const credits = await this.aggregate([
    {
      $match: {
        creditorId: userId,
        isSettled: false,
      },
    },
    {
      $group: {
        _id: null,
        totalCredit: { $sum: "$amount" },
      },
    },
  ]);

  const totalDebt = debts[0]?.totalDebt || 0;
  const totalCredit = credits[0]?.totalCredit || 0;

  return {
    netBalance: totalCredit - totalDebt,
    totalDebt,
    totalCredit,
  };
};

// Static method to get group balance summary
transactionSchema.statics.getGroupBalance = async function (groupId) {
  return this.aggregate([
    {
      $match: {
        groupId,
        isSettled: false,
      },
    },
    {
      $group: {
        _id: null,
        totalAmount: { $sum: "$amount" },
        transactionCount: { $sum: 1 },
        averageAmount: { $avg: "$amount" },
      },
    },
  ]);
};

// Static method to find optimal settlements
transactionSchema.statics.findOptimalSettlements = async function (userId) {
  const User = mongoose.model("User");
  const user = await User.findById(userId);

  if (!user) {
    throw new Error("User not found");
  }

  // Get all user's groups
  const groups = await mongoose.model("Group").find({
    "members.user": userId,
    "members.isActive": true,
  });

  const groupIds = groups.map((group) => group._id);

  // Get all unsettled transactions for the user across all groups
  const transactions = await this.find({
    $or: [{ debtorId: userId }, { creditorId: userId }],
    groupId: { $in: groupIds },
    isSettled: false,
  }).populate("groupId", "name");

  // Calculate net balance with each person
  const balances = {};

  transactions.forEach((txn) => {
    const otherUserId =
      txn.debtorId.toString() === userId.toString()
        ? txn.creditorId
        : txn.debtorId;

    if (!balances[otherUserId]) {
      balances[otherUserId] = 0;
    }

    if (txn.debtorId.toString() === userId.toString()) {
      balances[otherUserId] -= txn.amount; // User owes money
    } else {
      balances[otherUserId] += txn.amount; // User is owed money
    }
  });

  // Find optimal settlement paths
  const settlements = [];
  const creditors = [];
  const debtors = [];

  Object.entries(balances).forEach(([otherUserId, balance]) => {
    if (balance > 0.01) {
      creditors.push({ userId: otherUserId, amount: balance });
    } else if (balance < -0.01) {
      debtors.push({ userId: otherUserId, amount: Math.abs(balance) });
    }
  });

  // Simple optimal settlement algorithm
  let creditorIndex = 0;
  let debtorIndex = 0;

  while (creditorIndex < creditors.length && debtorIndex < debtors.length) {
    const creditor = creditors[creditorIndex];
    const debtor = debtors[debtorIndex];
    const settlementAmount = Math.min(creditor.amount, debtor.amount);

    settlements.push({
      from: debtor.userId,
      to: creditor.userId,
      amount: settlementAmount,
    });

    creditor.amount -= settlementAmount;
    debtor.amount -= settlementAmount;

    if (creditor.amount <= 0.01) creditorIndex++;
    if (debtor.amount <= 0.01) debtorIndex++;
  }

  return settlements;
};

module.exports = mongoose.model("Transaction", transactionSchema);
