const mongoose = require("mongoose");

const groupSchema = new mongoose.Schema({
  // For virtual groups, groupId is auto-generated
  groupId: {
    type: String,
    unique: true,
    index: true,
    default: () => Math.random().toString(36).substring(2, 10).toUpperCase(),
  },
  name: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    default: "",
  },
  // Virtual group specific fields
  isVirtual: {
    type: Boolean,
    default: true,
  },
  inviteCode: {
    type: String,
    unique: true,
    sparse: true,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  members: [
    {
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
      phoneNumber: {
        type: String,
        required: true,
      },
      displayName: {
        type: String,
        required: true,
      },
      role: {
        type: String,
        enum: ["admin", "member"],
        default: "member",
      },
      joinedAt: {
        type: Date,
        default: Date.now,
      },
      isActive: {
        type: Boolean,
        default: true,
      },
    },
  ],
  settings: {
    // Virtual group specific settings
    allowMemberInvites: {
      type: Boolean,
      default: true,
    },
    requireApprovalForNewMembers: {
      type: Boolean,
      default: false,
    },
    currency: {
      type: String,
      default: 'INR',
    },
    timezone: {
      type: String,
      default: 'Asia/Kolkata',
    },
    autoSettle: {
      type: Boolean,
      default: false,
    },
    requireConsent: {
      type: Boolean,
      default: true,
    },
    settlementThreshold: {
      type: Number,
      default: 0.01,
    },
  },
  isActive: {
    type: Boolean,
    default: true,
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
groupSchema.pre("save", function (next) {
  this.updatedAt = Date.now();
  next();
});

// Method to add a member to the group
groupSchema.methods.addMember = async function (
  userId,
  phoneNumber,
  displayName,
  role = "member",
) {
  const existingMember = this.members.find(
    (member) => member.user.toString() === userId.toString(),
  );

  if (existingMember) {
    existingMember.isActive = true;
    existingMember.role = role;
  } else {
    this.members.push({
      user: userId,
      phoneNumber,
      displayName,
      role,
      joinedAt: new Date(),
      isActive: true,
    });
  }

  return this.save();
};

// Method to remove a member from the group
groupSchema.methods.removeMember = async function (userId) {
  const member = this.members.find(
    (member) => member.user.toString() === userId.toString(),
  );

  if (member) {
    member.isActive = false;
    return this.save();
  }

  throw new Error("Member not found in group");
};

// Method to get active members
groupSchema.methods.getActiveMembers = function () {
  return this.members.filter((member) => member.isActive);
};

// Method to get group balance summary
groupSchema.methods.getBalanceSummary = async function () {
  const Transaction = mongoose.model("Transaction");

  const summary = await Transaction.aggregate([
    {
      $match: {
        groupId: this._id,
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

  return (
    summary[0] || {
      totalAmount: 0,
      transactionCount: 0,
      averageAmount: 0,
    }
  );
};

// Method to get member balances within the group
groupSchema.methods.getMemberBalances = async function () {
  const Transaction = mongoose.model("Transaction");

  const balances = await Transaction.aggregate([
    {
      $match: {
        groupId: this._id,
        isSettled: false,
      },
    },
    {
      $group: {
        _id: {
          debtorId: "$debtorId",
          creditorId: "$creditorId",
        },
        amount: { $sum: "$amount" },
      },
    },
    {
      $lookup: {
        from: "users",
        localField: "_id.debtorId",
        foreignField: "_id",
        as: "debtor",
      },
    },
    {
      $lookup: {
        from: "users",
        localField: "_id.creditorId",
        foreignField: "_id",
        as: "creditor",
      },
    },
  ]);

  return balances;
};

// Get a single user's net balance within this group
// Positive => user is owed money in this group; Negative => user owes
groupSchema.methods.getUserNetInGroup = async function (userId) {
  const Transaction = mongoose.model("Transaction");
  const result = await Transaction.aggregate([
    { $match: { groupId: this._id, isSettled: false } },
    {
      $group: {
        _id: null,
        credit: {
          $sum: {
            $cond: [{ $eq: ["$creditorId", userId] }, "$amount", 0],
          },
        },
        debt: {
          $sum: { $cond: [{ $eq: ["$debtorId", userId] }, "$amount", 0] },
        },
      },
    },
  ]);

  const row = result[0] || { credit: 0, debt: 0 };
  return row.credit - row.debt;
};

module.exports = mongoose.model("Group", groupSchema);
