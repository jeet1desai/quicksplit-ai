const mongoose = require("mongoose");

const settlementSchema = new mongoose.Schema(
  {
    settlementId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    description: {
      type: String,
      required: true,
    },
    payerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    payeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: "USD",
    },
    status: {
      type: String,
      enum: ["pending", "completed", "cancelled", "failed"],
      default: "pending",
    },
    method: {
      type: String,
      enum: ["optimal", "simple", "minimal"],
      default: "optimal",
    },
    consent: {
      payerConsent: {
        type: Boolean,
        default: false,
      },
      payeeConsent: {
        type: Boolean,
        default: false,
      },
      consentGivenAt: {
        type: Date,
      },
    },
    transactions: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Transaction",
      },
    ],
    metadata: {
      paymentMethod: {
        type: String,
        enum: ["manual", "bank_transfer", "digital_wallet", "cash"],
        default: "manual",
      },
      notes: String,
      requestedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    },
    completedAt: {
      type: Date,
    },
    cancelledAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  },
);

// Indexes for better performance
settlementSchema.index({ payerId: 1, status: 1 });
settlementSchema.index({ payeeId: 1, status: 1 });
settlementSchema.index({ status: 1, createdAt: -1 });

// Instance methods
settlementSchema.methods.isFullyConsented = function () {
  return this.consent.payerConsent && this.consent.payeeConsent;
};

settlementSchema.methods.canUserConsent = function (userId) {
  return (
    this.payerId.toString() === userId.toString() ||
    this.payeeId.toString() === userId.toString()
  );
};

settlementSchema.methods.getUserRole = function (userId) {
  if (this.payerId.toString() === userId.toString()) {
    return "payer";
  } else if (this.payeeId.toString() === userId.toString()) {
    return "payee";
  }
  return null;
};

// Static methods
settlementSchema.statics.findPendingSettlements = function (userId) {
  return this.find({
    $or: [{ payerId: userId }, { payeeId: userId }],
    status: "pending",
  }).populate("payerId payeeId", "name phoneNumber displayName");
};

settlementSchema.statics.findUserSettlements = function (
  userId,
  status = null,
) {
  const query = {
    $or: [{ payerId: userId }, { payeeId: userId }],
  };

  if (status) {
    query.status = status;
  }

  return this.find(query)
    .populate("payerId payeeId", "name phoneNumber displayName")
    .sort({ createdAt: -1 });
};

settlementSchema.statics.createSettlement = function (settlementData) {
  return this.create({
    settlementId: `SETTLE_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    ...settlementData,
  });
};

// Pre-save middleware
settlementSchema.pre("save", function (next) {
  // Set consent timestamp when both consents are given
  if (this.isFullyConsented() && !this.consent.consentGivenAt) {
    this.consent.consentGivenAt = new Date();
  }

  // Set completion timestamp
  if (this.status === "completed" && !this.completedAt) {
    this.completedAt = new Date();
  }

  // Set cancellation timestamp
  if (this.status === "cancelled" && !this.cancelledAt) {
    this.cancelledAt = new Date();
  }

  next();
});

module.exports = mongoose.model("Settlement", settlementSchema);
