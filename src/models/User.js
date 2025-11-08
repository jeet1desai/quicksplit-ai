const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  phoneNumber: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  name: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    index: true,
    sparse: true,
    lowercase: true,
    trim: true,
  },
  passwordHash: {
    type: String,
  },
  displayName: {
    type: String,
    default: function () {
      return this.name;
    },
  },
  onboarding: {
    inviteCode: {
      type: String,
      index: true,
    },
    inviteCodeExpiresAt: {
      type: Date,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  preferences: {
    currency: {
      type: String,
      default: "USD",
    },
    timezone: {
      type: String,
      default: "UTC",
    },
    notifications: {
      type: Boolean,
      default: true,
    },
  },
  groups: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Group",
    },
  ],
  lastActive: {
    type: Date,
    default: Date.now,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

// Update the updatedAt field before saving
userSchema.pre("save", function (next) {
  this.updatedAt = Date.now();
  next();
});

// Method to get user's net balance across all groups
userSchema.methods.getNetBalance = async function () {
  const Transaction = mongoose.model("Transaction");

  const debts = await Transaction.aggregate([
    {
      $match: {
        debtorId: this._id,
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

  const credits = await Transaction.aggregate([
    {
      $match: {
        creditorId: this._id,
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

// Method to get detailed breakdown by group
userSchema.methods.getBalanceBreakdown = async function () {
  const Transaction = mongoose.model("Transaction");
  const Group = mongoose.model("Group");

  const breakdown = await Transaction.aggregate([
    {
      $match: {
        $or: [{ debtorId: this._id }, { creditorId: this._id }],
        isSettled: false,
      },
    },
    {
      $lookup: {
        from: "groups",
        localField: "groupId",
        foreignField: "_id",
        as: "group",
      },
    },
    {
      $lookup: {
        from: "users",
        localField: "debtorId",
        foreignField: "_id",
        as: "debtor",
      },
    },
    {
      $lookup: {
        from: "users",
        localField: "creditorId",
        foreignField: "_id",
        as: "creditor",
      },
    },
    {
      $group: {
        _id: "$groupId",
        groupName: { $first: "$group.name" },
        transactions: {
          $push: {
            amount: "$amount",
            description: "$description",
            debtor: { $arrayElemAt: ["$debtor.name", 0] },
            creditor: { $arrayElemAt: ["$creditor.name", 0] },
            isDebt: { $eq: ["$debtorId", this._id] },
          },
        },
      },
    },
  ]);

  return breakdown;
};

module.exports = mongoose.model("User", userSchema);
