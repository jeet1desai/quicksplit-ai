const User = require("../models/User");
const Group = require("../models/Group");
const Transaction = require("../models/Transaction");
const metaApiService = require("./metaApiService");
const geminiService = require("./geminiService");
const {
  verifyInviteCode,
  issueInviteCodeForPhone,
} = require("./onboardingService");
const {
  parseExpenseMessage,
  parseBalanceQuery,
  parseSettlementCommand,
} = require("./messageParser");
const virtualGroupService = require('./virtualGroupService');

// Helper function to manage typing indicators
const withTypingIndicator = async (to, asyncFunction) => {
  try {
    // Start typing indicator
    await metaApiService.sendTypingIndicator(to);

    // Execute the function
    const result = await asyncFunction();

    // Stop typing indicator
    await metaApiService.stopTypingIndicator(to);

    return result;
  } catch (error) {
    // Stop typing indicator even if there's an error
    await metaApiService.stopTypingIndicator(to);
    throw error;
  }
};

const processMessage = async (message, metadata) => {
  try {
    const { from, id: messageId, type, text } = message;
    const phoneNumber = metaApiService.extractPhoneNumber(from);

    // Mark message as read
    await metaApiService.markMessageAsRead(messageId);

    // Determine if this is a group message or private message
    const isGroupMessage = metadata?.type === "group";

    // Get or create user for context
    const user = await getUserOrCreate(phoneNumber, from);

    // Use AI to analyze the message with typing indicator
    let aiAnalysis;
    try {
      await metaApiService.sendTypingIndicator(from);
      aiAnalysis = await geminiService.analyzeMessage(text?.body || "", {
        isGroupMessage,
        groupName: metadata?.group_name || "",
        userName: user.name,
      });
      console.log("AI Analysis:", aiAnalysis);
    } catch (aiError) {
      console.error("AI Analysis Error:", aiError);
      // Fallback to basic analysis
      aiAnalysis = {
        intent: "unknown",
        confidence: 0.5,
        extractedData: {},
        suggestedResponse:
          "I understand you want to interact with me. Please try a specific command.",
        requiresPrivateAction: false,
      };
    }

    if (isGroupMessage) {
      await withTypingIndicator(from, async () => {
        await handleGroupMessageWithAI(
          message,
          metadata,
          phoneNumber,
          user,
          aiAnalysis,
        );
      });
    } else {
      await withTypingIndicator(from, async () => {
        await handlePrivateMessageWithAI(
          message,
          phoneNumber,
          user,
          aiAnalysis,
        );
      });
    }
  } catch (error) {
    console.error("Error processing message:", error);
  }
};

const handleGroupMessage = async (message, metadata, phoneNumber) => {
  const { from, text, context } = message;
  const groupId = context?.id || metadata?.group_id;

  if (!text?.body) return;

  const messageText = text.body.toLowerCase().trim();

  // Check if message is directed at the bot (contains @bot or mentions)
  if (!isMessageForBot(messageText)) {
    return;
  }

  try {
    // Get or create user
    const user = await getUserOrCreate(phoneNumber, message.from);

    // Get or create group
    const group = await getGroupOrCreate(groupId, metadata);

    // Add user to group if not already a member
    await group.addMember(user._id, phoneNumber, user.name);

    // Parse expense message
    const expenseData = parseExpenseMessage(messageText);

    if (expenseData) {
      await processExpenseLogging(expenseData, user, group, message);
    } else {
      // Send help message for group
      await metaApiService.sendMessage(
        from,
        "Hi! I'm SplitBot. To log an expense, type:\n💰 [Amount] for [Description] to @MemberName\n\nExample: 1000 for tickets to @Ben @Chris",
      );
    }
  } catch (error) {
    console.error("Error handling group message:", error);
    await metaApiService.sendMessage(
      from,
      "Sorry, I encountered an error processing your message. Please try again.",
    );
  }
};

const handlePrivateMessage = async (message, phoneNumber) => {
  const { from, text } = message;

  if (!text?.body) return;

  const messageText = (text.body || "").toLowerCase().trim();

  try {
    // Get or create user
    const user = await getUserOrCreate(phoneNumber, message.from);

    // Parse different types of private messages
    if (messageText.includes("balance") || messageText.includes("owe")) {
      await handleBalanceQuery(user, from);
    } else if (
      messageText.includes("settle") ||
      messageText.includes("settle up")
    ) {
      await handleSettlementRequest(user, from);
    } else if (
      messageText.includes("breakdown") ||
      messageText.includes("details")
    ) {
      await handleBreakdownRequest(user, from);
    } else if (
      messageText.includes("export") ||
      messageText.includes("sheets")
    ) {
      await handleExportRequest(user, from);
    } else {
      // Send help message for private chat
      await metaApiService.sendMessage(
        from,
        "Hi! I'm SplitBot. Here's what you can do:\n\n💰 Check balance: 'balance' or 'how much do I owe?'\n📊 Get breakdown: 'breakdown' or 'details'\n💸 Settle up: 'settle up' or 'settle all'\n📈 Export to sheets: 'export' or 'sheets'\n\nI also work in groups to log expenses!",
      );
    }
  } catch (error) {
    console.error("Error handling private message:", error);
    await metaApiService.sendMessage(
      from,
      "Sorry, I encountered an error processing your request. Please try again.",
    );
  }
};

const handleGroupMessageWithAI = async (
  message,
  metadata,
  phoneNumber,
  user,
  aiAnalysis,
) => {
  const { from, text, context } = message;
  const groupId = context?.id || metadata?.group_id;

  if (!text?.body) return;

  const messageText = (text.body || "").toLowerCase().trim();

  // Check if message is directed at the bot (contains @bot or mentions)
  if (!isMessageForBot(messageText)) {
    return;
  }

  try {
    // Get or create group
    const group = await getGroupOrCreate(groupId, metadata);

    // Add user to group if not already a member
    await group.addMember(user._id, phoneNumber, user.name);

    // Group policy: only answer within-group context. If user asks for overall totals, restrict to this group.
    switch (aiAnalysis.intent) {
      case "expense_log":
        if (aiAnalysis.confidence > 0.7 && aiAnalysis.extractedData.amount) {
          await processExpenseLoggingWithAI(
            aiAnalysis.extractedData,
            user,
            group,
            message,
          );
        } else {
          await metaApiService.sendMessage(
            from,
            aiAnalysis.suggestedResponse ||
              "I understand you want to log an expense. Please use the format: [Amount] for [Description] to @MemberName",
          );
        }
        break;

      case "help":
        await metaApiService.sendMessage(
          from,
          aiAnalysis.suggestedResponse ||
            "Hi! I'm SplitBot. To log an expense, type: [Amount] for [Description] to @MemberName",
        );
        break;

      default:
        // For other intents in group, redirect to private chat
        await metaApiService.sendMessage(
          from,
          `I understand you want to ${aiAnalysis.intent.replace("_", " ")}. Please message me privately for this feature.`,
        );
    }
  } catch (error) {
    console.error("Error handling group message with AI:", error);
    await metaApiService.sendMessage(
      from,
      "Sorry, I encountered an error processing your message. Please try again.",
    );
  }
};

const handlePrivateMessageWithAI = async (
  message,
  phoneNumber,
  user,
  aiAnalysis,
) => {
  const { from, text } = message;

  if (!text?.body) return;

  try {
    const lower = (text.body || "").trim().toLowerCase();

    // Simple onboarding: if user says hi or start, send signup link and code
    if (lower === "hi" || lower === "hello" || lower === "start") {
      const { code } = await issueInviteCodeForPhone(phoneNumber);
      const link = `${process.env.WEB_BASE_URL || "https://your-site.com"}/signup?phone=${encodeURIComponent(phoneNumber)}`;
      await metaApiService.sendMessage(
        from,
        `Hey there! Welcome to SplitBill.\n\nTo get started, tap the signup link: ${link}\n\nAfter signup, send me this code to verify: ${code}`,
      );
      return;
    }

    // If message looks like invite code (6-8 chars alphanum), try verify; otherwise guide the user
    const maybeCode = (text.body || "").trim().toUpperCase();
    if (/^[A-Z0-9a-z]{6,8}$/.test(maybeCode)) {
      const result = await verifyInviteCode(phoneNumber, maybeCode);
      if (result.ok) {
        await metaApiService.sendMessage(
          from,
          "You're all set! ✅ Your account is verified. You can now log spends, check balance, and more.",
        );
        return;
      }
      await metaApiService.sendMessage(
        from,
        "That code didn't work. Please re-check and send the 7-character code from the website, or type 'hi' to get a new one.",
      );
      return;
    }

    // If unverified in DM, gate all features
    if (!user.onboarding?.isVerified) {
      const { code } = await issueInviteCodeForPhone(phoneNumber);
      const link = `${process.env.WEB_BASE_URL || "https://your-site.com"}/signup?phone=${encodeURIComponent(phoneNumber)}`;
      await metaApiService.sendMessage(
        from,
        `Let's get you verified first.\nSignup: ${link}\nThen send me this code: ${code}`,
      );
      return;
    }

    // Handle based on AI analysis
    switch (aiAnalysis.intent) {
      case "balance_check":
        await handleBalanceQuery(user, from);
        break;

      case "settlement":
        await handleSettlementRequest(user, from);
        break;

      case "settlement_confirm":
        await handleSettlementConfirmation(user, from);
        break;

      case "full_settlement":
        await handleFullSettlement(user, from);
        break;

      case "selective_settlement":
        await handleSelectiveSettlement(user, from);
        break;

      case "partial_settlement":
        await handlePartialSettlement(user, from);
        break;

      case "group_settlement":
        await handleGroupSettlement(user, from);
        break;

      case "breakdown":
        await handleBreakdownRequest(user, from);
        break;

      case "export":
        await handleExportRequest(user, from);
        break;

      case "consent_response":
        if (aiAnalysis.extractedData.transactionId) {
          await handleConsentResponse(aiAnalysis.extractedData, user, from);
        } else {
          await metaApiService.sendMessage(
            from,
            "Please provide a valid transaction ID for consent.",
          );
        }
        break;

      case "settlement_consent_response":
        if (aiAnalysis.extractedData.settlementId) {
          await handleSettlementConsentResponse(
            aiAnalysis.extractedData,
            user,
            from,
          );
        } else {
          await metaApiService.sendMessage(
            from,
            "Please provide a valid settlement ID for consent.",
          );
        }
        break;

      case "help":
        await metaApiService.sendMessage(
          from,
          aiAnalysis.suggestedResponse ||
            "Hi! I'm SplitBot. Here's what you can do:\n\n💰 Check balance: 'balance' or 'how much do I owe?'\n📊 Get breakdown: 'breakdown' or 'details'\n💸 Settle up: 'settle up' or 'settle all'\n📈 Export to sheets: 'export' or 'sheets'",
        );
        break;

      case "general":
        await metaApiService.sendMessage(
          from,
          aiAnalysis.suggestedResponse ||
            "I'm here to help with expense splitting and financial management.",
        );
        break;

      default:
        await metaApiService.sendMessage(
          from,
          aiAnalysis.suggestedResponse ||
            "I'm not sure what you're asking for. Type 'help' for available commands.",
        );
    }
  } catch (error) {
    console.error("Error handling private message with AI:", error);
    await metaApiService.sendMessage(
      from,
      "Sorry, I encountered an error processing your request. Please try again.",
    );
  }
};

const processExpenseLoggingWithAI = async (
  expenseData,
  payer,
  group,
  message,
) => {
  try {
    const { amount, description, taggedUsers, currency = "USD" } = expenseData;

    // Validate required data
    if (!amount || amount <= 0) {
      await metaApiService.sendMessage(
        message.from,
        "Please provide a valid amount for the expense.",
      );
      return;
    }

    if (!description || description.trim().length === 0) {
      await metaApiService.sendMessage(
        message.from,
        "Please provide a description for the expense.",
      );
      return;
    }

    if (!taggedUsers || taggedUsers.length === 0) {
      await metaApiService.sendMessage(
        message.from,
        "Please tag the people who should split this expense. Example: 1000 for tickets to @Ben @Chris",
      );
      return;
    }

    // Get tagged users from the group
    const groupMembers = group.getActiveMembers();
    const taggedMembers = [];

    for (const taggedUser of taggedUsers) {
      const member = groupMembers.find(
        (m) =>
          m.displayName.toLowerCase().includes(taggedUser.toLowerCase()) ||
          m.phoneNumber.includes(taggedUser),
      );

      if (member) {
        taggedMembers.push(member);
      }
    }

    if (taggedMembers.length === 0) {
      await metaApiService.sendMessage(
        message.from,
        "I couldn't find the tagged users in this group. Please check the names and try again.",
      );
      return;
    }

    // Calculate split amount
    const splitAmount = amount / (taggedMembers.length + 1); // +1 for the payer

    // Create transactions for each tagged member
    const transactions = [];

    for (const member of taggedMembers) {
      const transaction = new Transaction({
        amount: splitAmount,
        currency: currency,
        description: description,
        payerId: payer._id,
        debtorId: member.user,
        creditorId: payer._id,
        groupId: group._id,
        metadata: {
          originalMessageId: message.id,
          groupMessageId: message.id,
          tags: taggedUsers,
        },
      });

      await transaction.save();
      transactions.push(transaction);

      // Send PRIVATE consent request to the member
      await sendPrivateConsentRequest(transaction, member, group);
    }

    // Send confirmation to group
    await metaApiService.sendMessage(
      message.from,
      `✅ Expense logged: ${amount} ${currency} for ${description}\nSplit between ${taggedMembers.length + 1} people (${splitAmount.toFixed(2)} each)\nPrivate consent requests sent to tagged members.`,
    );
  } catch (error) {
    console.error("Error processing expense logging with AI:", error);
    await metaApiService.sendMessage(
      message.from,
      "Sorry, I encountered an error processing your expense. Please try again.",
    );
  }
};

const processExpenseLogging = async (expenseData, payer, group, message) => {
  const { amount, description, taggedUsers } = expenseData;

  if (taggedUsers.length === 0) {
    await metaApiService.sendMessage(
      message.from,
      "Please tag the people who should split this expense. Example: 1000 for tickets to @Ben @Chris",
    );
    return;
  }

  // Get tagged users from the group
  const groupMembers = group.getActiveMembers();
  const taggedMembers = [];

  for (const taggedUser of taggedUsers) {
    const member = groupMembers.find(
      (m) =>
        m.displayName.toLowerCase().includes(taggedUser.toLowerCase()) ||
        m.phoneNumber.includes(taggedUser),
    );

    if (member) {
      taggedMembers.push(member);
    }
  }

  if (taggedMembers.length === 0) {
    await metaApiService.sendMessage(
      message.from,
      "I couldn't find the tagged users in this group. Please check the names and try again.",
    );
    return;
  }

  // Calculate split amount
  const splitAmount = amount / (taggedMembers.length + 1); // +1 for the payer

  // Create transactions for each tagged member
  const transactions = [];

  for (const member of taggedMembers) {
    const transaction = new Transaction({
      amount: splitAmount,
      description: description,
      payerId: payer._id,
      debtorId: member.user,
      creditorId: payer._id,
      groupId: group._id,
      metadata: {
        originalMessageId: message.id,
        groupMessageId: message.id,
        tags: taggedUsers,
      },
    });

    await transaction.save();
    transactions.push(transaction);

    // Send consent request to the member
    await sendConsentRequest(transaction, member, group);
  }

  // Send confirmation to group
  await metaApiService.sendMessage(
    message.from,
    `✅ Expense logged: ${amount} for ${description}\nSplit between ${taggedMembers.length + 1} people (${splitAmount.toFixed(2)} each)\nConsent requests sent to tagged members.`,
  );
};

const sendPrivateConsentRequest = async (transaction, member, group) => {
  const consentMessage = `🔔 **Expense Consent Request**

Hey ${member.displayName}!

You owe ${transaction.amount.toFixed(2)} ${transaction.currency} for "${transaction.description}" in ${group.name}.

**To accept:** Reply with YES ${transaction._id}
**To decline:** Reply with NO ${transaction._id}

This is a private message - your response will not be shared in the group.`;

  await metaApiService.sendMessage(member.phoneNumber, consentMessage);
};

const sendConsentRequest = async (transaction, member, group) => {
  const consentMessage = `Hey ${member.displayName}! You owe ${transaction.amount.toFixed(2)} ${transaction.currency} for "${transaction.description}" in ${group.name}.\n\nAccept? Reply YES ${transaction._id}`;

  await metaApiService.sendMessage(member.phoneNumber, consentMessage);
};

const handleConsentResponse = async (consentData, user, from) => {
  const { transactionId, consent } = consentData;

  try {
    // Validate input data
    if (!transactionId) {
      await metaApiService.sendMessage(
        from,
        "❌ Transaction ID is required for consent.",
      );
      return;
    }

    if (typeof consent !== "boolean") {
      await metaApiService.sendMessage(
        from,
        "❌ Invalid consent value. Please use YES or NO.",
      );
      return;
    }

    const transaction = await Transaction.findById(transactionId);

    if (!transaction) {
      await metaApiService.sendMessage(
        from,
        "❌ Transaction not found. Please check the transaction ID.",
      );
      return;
    }

    // Check if user is authorized to give consent for this transaction
    if (transaction.debtorId.toString() !== user._id.toString()) {
      await metaApiService.sendMessage(
        from,
        "❌ You are not authorized to give consent for this transaction.",
      );
      return;
    }

    // Update consent
    if (consent) {
      transaction.consent.debtorConsent = true;
      await metaApiService.sendMessage(
        from,
        "✅ Consent recorded! Transaction confirmed.",
      );
    } else {
      transaction.consent.debtorConsent = false;
      await metaApiService.sendMessage(
        from,
        "❌ Consent declined. Transaction cancelled.",
      );
    }

    await transaction.save();

    // Check if transaction is fully consented
    if (transaction.isFullyConsented()) {
      await transaction.confirm();

      // Notify the group about the confirmed transaction
      const group = await Group.findById(transaction.groupId);
      if (group) {
        await metaApiService.sendGroupMessage(
          group.groupId,
          `✅ Transaction confirmed: ${transaction.description} (${transaction.amount} ${transaction.currency})`,
        );
      }
    }
  } catch (error) {
    console.error("Error handling consent response:", error);
    await metaApiService.sendMessage(
      from,
      "❌ Error processing your consent. Please try again.",
    );
  }
};

const handleBalanceQuery = async (user, from) => {
  try {
    const balance = await user.getNetBalance();

    let message;
    if (balance.netBalance > 0) {
      message = `💰 You are OWED $${balance.netBalance.toFixed(2)} across all your groups.\n\nDebts: $${balance.totalDebt.toFixed(2)}\nCredits: $${balance.totalCredit.toFixed(2)}`;
    } else if (balance.netBalance < 0) {
      message = `💸 You OWE $${Math.abs(balance.netBalance).toFixed(2)} across all your groups.\n\nDebts: $${balance.totalDebt.toFixed(2)}\nCredits: $${balance.totalCredit.toFixed(2)}`;
    } else {
      message = `✅ You're all settled up! Your net balance is $0.00`;
    }

    await metaApiService.sendMessage(from, message);
  } catch (error) {
    console.error("Error handling balance query:", error);
    await metaApiService.sendMessage(
      from,
      "❌ Error retrieving your balance. Please try again.",
    );
  }
};

const handleSettlementRequest = async (user, from) => {
  try {
    // Get user's current debts and credits
    const balance = await user.getNetBalance();
    const breakdown = await user.getBalanceBreakdown();

    if (balance.netBalance === 0) {
      await metaApiService.sendMessage(
        from,
        "✅ You're all settled up! No payments needed.",
      );
      return;
    }

    // Show current balance and settlement options
    let message = "💰 **Your Current Balance:**\n";
    if (balance.netBalance > 0) {
      message += `You are OWED $${balance.netBalance.toFixed(2)} across all groups.\n\n`;
    } else {
      message += `You OWE $${Math.abs(balance.netBalance).toFixed(2)} across all groups.\n\n`;
    }

    message += "🔧 **Settlement Options:**\n";
    message += "1️⃣ **Full Settlement** - Settle all debts at once\n";
    message +=
      "2️⃣ **Selective Settlement** - Choose specific people to settle with\n";
    message +=
      "3️⃣ **Partial Settlement** - Pay only a portion of what you owe\n";
    message +=
      "4️⃣ **Group Settlement** - Settle within a specific group only\n\n";
    message +=
      "Reply with your choice (1, 2, 3, or 4) or describe what you want to do.";

    await metaApiService.sendMessage(from, message);
  } catch (error) {
    console.error("Error handling settlement request:", error);
    await metaApiService.sendMessage(
      from,
      "❌ Error calculating settlements. Please try again.",
    );
  }
};

const handleBreakdownRequest = async (user, from) => {
  try {
    const breakdown = await user.getBalanceBreakdown();

    let message = "📊 Your balance breakdown by group:\n\n";

    if (breakdown.length === 0) {
      message += "No transactions found.";
    } else {
      breakdown.forEach((group) => {
        message += `🏷️ ${group.groupName}:\n`;
        group.transactions.forEach((txn) => {
          const direction = txn.isDebt ? "You owe" : "You're owed";
          message += `  ${direction} ${txn.amount.toFixed(2)} for "${txn.description}"\n`;
        });
        message += "\n";
      });
    }

    await metaApiService.sendMessage(from, message);
  } catch (error) {
    console.error("Error handling breakdown request:", error);
    await metaApiService.sendMessage(
      from,
      "❌ Error retrieving breakdown. Please try again.",
    );
  }
};

const handleSettlementConfirmation = async (user, from) => {
  try {
    // Find pending settlements for this user
    const Settlement = require("../models/Settlement");
    const pendingSettlements = await Settlement.find({
      $or: [{ payerId: user._id }, { payeeId: user._id }],
      status: "pending",
    }).populate("payerId payeeId", "name phoneNumber");

    if (pendingSettlements.length === 0) {
      await metaApiService.sendMessage(
        from,
        "❌ No pending settlements found. Please start a new settlement process.",
      );
      return;
    }

    // Send consent requests to all parties involved
    await sendSettlementConsentRequests(pendingSettlements, user);

    await metaApiService.sendMessage(
      from,
      "🔔 Settlement consent requests sent to all parties involved. I'll notify you once everyone has responded.",
    );
  } catch (error) {
    console.error("Error handling settlement confirmation:", error);
    await metaApiService.sendMessage(
      from,
      "❌ Error processing settlement confirmation. Please try again.",
    );
  }
};

const createPendingSettlements = async (userId, settlements) => {
  const Settlement = require("../models/Settlement");
  const settlementRecords = [];

  for (const settlement of settlements) {
    const settlementDoc = new Settlement({
      settlementId: `SETTLE_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      description: `Settlement between users`,
      payerId: settlement.from,
      payeeId: settlement.to,
      amount: settlement.amount,
      method: "optimal",
      status: "pending",
      metadata: {
        paymentMethod: "manual",
        notes: "Pending consent from all parties",
      },
    });

    await settlementDoc.save();
    settlementRecords.push(settlementDoc);
  }

  return settlementRecords;
};

const sendSettlementConsentRequests = async (settlements, requestingUser) => {
  const User = require("../models/User");

  for (const settlement of settlements) {
    // Send consent request to payer
    if (settlement.payerId._id.toString() !== requestingUser._id.toString()) {
      const payerUser = await User.findById(settlement.payerId._id);
      if (payerUser) {
        await sendSettlementConsentRequest(settlement, payerUser, "payer");
      }
    }

    // Send consent request to payee
    if (settlement.payeeId._id.toString() !== requestingUser._id.toString()) {
      const payeeUser = await User.findById(settlement.payeeId._id);
      if (payeeUser) {
        await sendSettlementConsentRequest(settlement, payeeUser, "payee");
      }
    }
  }
};

const sendSettlementConsentRequest = async (settlement, user, role) => {
  const roleText = role === "payer" ? "pay" : "receive";
  const consentMessage = `🔔 **Settlement Consent Request**

Hey ${user.name}!

You are requested to ${roleText} $${settlement.amount.toFixed(2)} as part of a settlement to clear outstanding debts.

**Settlement ID:** ${settlement.settlementId}
**Amount:** $${settlement.amount.toFixed(2)}
**Your Role:** ${role === "payer" ? "Payer" : "Payee"}

**To accept:** Reply with YES SETTLE ${settlement._id}
**To decline:** Reply with NO SETTLE ${settlement._id}

This is a private message - your response will not be shared in the group.`;

  await metaApiService.sendMessage(user.phoneNumber, consentMessage);
};

const handleSettlementConsentResponse = async (consentData, user, from) => {
  const { settlementId, consent } = consentData;

  try {
    const Settlement = require("../models/Settlement");
    const settlement = await Settlement.findById(settlementId);

    if (!settlement) {
      await metaApiService.sendMessage(
        from,
        "❌ Settlement not found. Please check the settlement ID.",
      );
      return;
    }

    // Check if user is authorized to give consent for this settlement
    if (
      settlement.payerId.toString() !== user._id.toString() &&
      settlement.payeeId.toString() !== user._id.toString()
    ) {
      await metaApiService.sendMessage(
        from,
        "❌ You are not authorized to give consent for this settlement.",
      );
      return;
    }

    // Update settlement consent
    if (consent) {
      // Mark user's consent as given
      if (settlement.payerId.toString() === user._id.toString()) {
        settlement.consent = { ...settlement.consent, payerConsent: true };
      } else {
        settlement.consent = { ...settlement.consent, payeeConsent: true };
      }

      await metaApiService.sendMessage(from, "✅ Settlement consent recorded!");
    } else {
      // Decline settlement
      settlement.status = "cancelled";
      await metaApiService.sendMessage(
        from,
        "❌ Settlement declined. Settlement cancelled.",
      );
    }

    await settlement.save();

    // Check if all parties have consented
    if (settlement.consent.payerConsent && settlement.consent.payeeConsent) {
      await completeSettlement(settlement);
    }
  } catch (error) {
    console.error("Error handling settlement consent response:", error);
    await metaApiService.sendMessage(
      from,
      "❌ Error processing your settlement consent. Please try again.",
    );
  }
};

const completeSettlement = async (settlement) => {
  try {
    // Mark settlement as completed
    settlement.status = "completed";
    settlement.completedAt = new Date();
    await settlement.save();

    // Mark related transactions as settled
    const Transaction = require("../models/Transaction");
    await Transaction.updateMany(
      {
        $or: [
          { debtorId: settlement.payerId, creditorId: settlement.payeeId },
          { debtorId: settlement.payeeId, creditorId: settlement.payerId },
        ],
        isSettled: false,
      },
      {
        isSettled: true,
        status: "settled",
        "settlement.settlementId": settlement._id,
        "settlement.settledAt": new Date(),
        "settlement.settlementMethod": "optimal",
      },
    );

    // Notify all parties about completed settlement
    const User = require("../models/User");
    const payer = await User.findById(settlement.payerId);
    const payee = await User.findById(settlement.payeeId);

    if (payer) {
      await metaApiService.sendMessage(
        payer.phoneNumber,
        `✅ Settlement completed! You paid $${settlement.amount.toFixed(2)} to ${payee.name}.`,
      );
    }

    if (payee) {
      await metaApiService.sendMessage(
        payee.phoneNumber,
        `✅ Settlement completed! You received $${settlement.amount.toFixed(2)} from ${payer.name}.`,
      );
    }
  } catch (error) {
    console.error("Error completing settlement:", error);
  }
};

const handleFullSettlement = async (user, from) => {
  try {
    const settlements = await Transaction.findOptimalSettlements(user._id);

    if (settlements.length === 0) {
      await metaApiService.sendMessage(
        from,
        "✅ You're all settled up! No payments needed.",
      );
      return;
    }

    // Create pending settlement records
    const settlementRecords = await createPendingSettlements(
      user._id,
      settlements,
    );

    let message = "💸 **Full Settlement - All Debts:**\n\n";
    settlements.forEach((settlement, index) => {
      message += `${index + 1}. Pay $${settlement.amount.toFixed(2)} to [User]\n`;
    });

    message += "\n🔔 I'll now ask for consent from all parties involved.\n";
    message +=
      "Reply 'CONFIRM SETTLE' to proceed with requesting consent from everyone.";

    await metaApiService.sendMessage(from, message);
  } catch (error) {
    console.error("Error handling full settlement:", error);
    await metaApiService.sendMessage(
      from,
      "❌ Error processing full settlement. Please try again.",
    );
  }
};

const handleSelectiveSettlement = async (user, from) => {
  try {
    // Get user's breakdown to show who they owe money to
    const breakdown = await user.getBalanceBreakdown();

    let message =
      "🎯 **Selective Settlement - Choose Who to Settle With:**\n\n";
    message += "**People you owe money to:**\n";

    const debtors = [];
    breakdown.forEach((group) => {
      group.transactions.forEach((txn) => {
        if (txn.isDebt && txn.amount > 0) {
          debtors.push({
            name: txn.otherUserName,
            amount: txn.amount,
            groupName: group.groupName,
            transactionId: txn.transactionId,
          });
        }
      });
    });

    if (debtors.length === 0) {
      await metaApiService.sendMessage(
        from,
        "✅ You don't owe money to anyone! You're all settled up.",
      );
      return;
    }

    debtors.forEach((debtor, index) => {
      message += `${index + 1}. ${debtor.name} - $${debtor.amount.toFixed(2)} (${debtor.groupName})\n`;
    });

    message +=
      "\n**Reply with the numbers of people you want to settle with, separated by commas.**\n";
    message += "Example: '1,3' to settle with the first and third person\n";
    message += "Or reply 'all' to settle with everyone";

    await metaApiService.sendMessage(from, message);
  } catch (error) {
    console.error("Error handling selective settlement:", error);
    await metaApiService.sendMessage(
      from,
      "❌ Error processing selective settlement. Please try again.",
    );
  }
};

const handlePartialSettlement = async (user, from) => {
  try {
    const balance = await user.getNetBalance();

    if (balance.netBalance >= 0) {
      await metaApiService.sendMessage(
        from,
        "✅ You don't owe any money! You're actually owed money.",
      );
      return;
    }

    const totalOwed = Math.abs(balance.netBalance);

    let message = "💰 **Partial Settlement:**\n\n";
    message += `**Total you owe:** $${totalOwed.toFixed(2)}\n\n`;
    message += "**How much do you want to pay?**\n";
    message += "1️⃣ **Half** - Pay $${(totalOwed / 2).toFixed(2)}\n";
    message += "2️⃣ **Custom amount** - Specify your own amount\n";
    message +=
      "3️⃣ **Specific percentage** - Pay a percentage of what you owe\n\n";
    message +=
      "Reply with your choice (1, 2, or 3) or specify the amount directly.";

    await metaApiService.sendMessage(from, message);
  } catch (error) {
    console.error("Error handling partial settlement:", error);
    await metaApiService.sendMessage(
      from,
      "❌ Error processing partial settlement. Please try again.",
    );
  }
};

const handleGroupSettlement = async (user, from) => {
  try {
    // Get user's groups and their balances
    const breakdown = await user.getBalanceBreakdown();

    let message = "🏷️ **Group Settlement - Choose a Group:**\n\n";

    if (breakdown.length === 0) {
      await metaApiService.sendMessage(
        from,
        "❌ You're not part of any groups with transactions.",
      );
      return;
    }

    breakdown.forEach((group, index) => {
      const groupBalance = group.transactions.reduce((sum, txn) => {
        return sum + (txn.isDebt ? -txn.amount : txn.amount);
      }, 0);

      const balanceText =
        groupBalance > 0
          ? `You're owed $${groupBalance.toFixed(2)}`
          : groupBalance < 0
            ? `You owe $${Math.abs(groupBalance).toFixed(2)}`
            : `All settled up`;

      message += `${index + 1}. ${group.groupName} - ${balanceText}\n`;
    });

    message +=
      "\n**Reply with the number of the group you want to settle within.**\n";
    message += "Example: '1' to settle within the first group";

    await metaApiService.sendMessage(from, message);
  } catch (error) {
    console.error("Error handling group settlement:", error);
    await metaApiService.sendMessage(
      from,
      "❌ Error processing group settlement. Please try again.",
    );
  }
};

const handleExportRequest = async (user, from) => {
  // This would integrate with Google Sheets export
  await metaApiService.sendMessage(
    from,
    "📈 Export functionality will be available soon! This will create a Google Sheets document with all your transaction history.",
  );
};

// Helper functions
const isMessageForBot = (messageText) => {
  // Only trigger API if message contains any @mention (user can save bot with any name)
  // Check for @ followed by any word characters (letters, numbers, underscore)
  return /@\w+/.test(messageText);
};

const getUserOrCreate = async (phoneNumber, from) => {
  let user = await User.findOne({ phoneNumber });

  if (!user) {
    user = new User({
      phoneNumber,
      name: from || "Unknown User",
      displayName: from || "Unknown User",
    });
    await user.save();
  }

  return user;
};

const getGroupOrCreate = async (groupId, metadata) => {
  let group = await Group.findOne({ groupId });

  if (!group) {
    // Get group info from Meta API
    const groupInfo = await metaApiService.getGroupInfo(groupId);
    const members = await metaApiService.getGroupMembers(groupId);

    group = new Group({
      groupId,
      name: groupInfo.name || "Unknown Group",
      description: groupInfo.description || "",
      members: members.data.map((member) => ({
        user: null, // Will be populated when users are added
        phoneNumber: member.phone_number,
        displayName: member.name || member.phone_number,
        role: "member",
      })),
    });

    await group.save();
  }

  return group;
};

module.exports = { processMessage };
