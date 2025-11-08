// Parse expense messages like "1000 for tickets to @Ben @Chris"
const parseExpenseMessage = (messageText) => {
  try {
    // Remove bot mentions and clean up
    const cleanText = messageText
      .replace(/@bot\s*/gi, "")
      .replace(/splitbot\s*/gi, "")
      .replace(/split\s*/gi, "")
      .trim();

    // Pattern: [amount] for [description] to @[user1] @[user2] ...
    const expensePattern = /^(\d+(?:\.\d{2})?)\s+for\s+(.+?)\s+to\s+(.+)$/i;
    const match = cleanText.match(expensePattern);

    if (!match) {
      return null;
    }

    const amount = parseFloat(match[1]);
    const description = match[2].trim();
    const taggedUsersText = match[3];

    // Extract tagged users
    const taggedUsers = extractTaggedUsers(taggedUsersText);

    if (amount <= 0) {
      return null;
    }

    return {
      amount,
      description,
      taggedUsers,
    };
  } catch (error) {
    console.error("Error parsing expense message:", error);
    return null;
  }
};

// Extract tagged users from text like "@Ben @Chris" or "Ben Chris"
const extractTaggedUsers = (taggedUsersText) => {
  const users = [];

  // Split by spaces and filter out empty strings
  const parts = taggedUsersText.split(/\s+/).filter((part) => part.length > 0);

  for (const part of parts) {
    // Remove @ symbol if present
    const cleanName = part.replace(/^@/, "").trim();
    if (cleanName.length > 0) {
      users.push(cleanName);
    }
  }

  return users;
};

// Parse balance queries
const parseBalanceQuery = (messageText) => {
  const balanceKeywords = [
    "balance",
    "owe",
    "owed",
    "debt",
    "credit",
    "money",
    "how much",
    "what do i owe",
    "check balance",
  ];

  return balanceKeywords.some((keyword) =>
    messageText.toLowerCase().includes(keyword),
  );
};

// Parse settlement commands
const parseSettlementCommand = (messageText) => {
  const settlementKeywords = [
    "settle",
    "settle up",
    "settle all",
    "pay up",
    "clear",
    "settle debts",
    "pay debts",
    "clear debts",
  ];

  return settlementKeywords.some((keyword) =>
    messageText.toLowerCase().includes(keyword),
  );
};

// Parse breakdown requests
const parseBreakdownRequest = (messageText) => {
  const breakdownKeywords = [
    "breakdown",
    "details",
    "list",
    "show",
    "transactions",
    "history",
    "summary",
    "by group",
  ];

  return breakdownKeywords.some((keyword) =>
    messageText.toLowerCase().includes(keyword),
  );
};

// Parse export requests
const parseExportRequest = (messageText) => {
  const exportKeywords = [
    "export",
    "sheets",
    "excel",
    "csv",
    "download",
    "spreadsheet",
    "google sheets",
  ];

  return exportKeywords.some((keyword) =>
    messageText.toLowerCase().includes(keyword),
  );
};

// Parse consent responses
const parseConsentResponse = (messageText) => {
  const consentPattern = /^(yes|y|accept|ok|confirm)\s+([a-f0-9]{24})$/i;
  const match = messageText.match(consentPattern);

  if (match) {
    return {
      consent: true,
      transactionId: match[2],
    };
  }

  const rejectPattern = /^(no|n|reject|decline)\s+([a-f0-9]{24})$/i;
  const rejectMatch = messageText.match(rejectPattern);

  if (rejectMatch) {
    return {
      consent: false,
      transactionId: rejectMatch[2],
    };
  }

  return null;
};

// Parse help requests
const parseHelpRequest = (messageText) => {
  const helpKeywords = [
    "help",
    "commands",
    "how to",
    "what can",
    "guide",
    "instructions",
    "tutorial",
  ];

  return helpKeywords.some((keyword) =>
    messageText.toLowerCase().includes(keyword),
  );
};

// Parse group-specific commands
const parseGroupCommand = (messageText) => {
  const groupKeywords = [
    "group",
    "members",
    "who is",
    "list members",
    "group info",
    "group balance",
  ];

  return groupKeywords.some((keyword) =>
    messageText.toLowerCase().includes(keyword),
  );
};

// Parse currency amounts with different formats
const parseAmount = (amountText) => {
  // Remove currency symbols and commas
  const cleanAmount = amountText.replace(/[$₹€£¥,\s]/g, "");

  // Try to parse as float
  const amount = parseFloat(cleanAmount);

  if (isNaN(amount) || amount <= 0) {
    return null;
  }

  return amount;
};

// Parse user mentions from text
const parseUserMentions = (text) => {
  const mentionPattern = /@(\w+)/g;
  const mentions = [];
  let match;

  while ((match = mentionPattern.exec(text)) !== null) {
    mentions.push(match[1]);
  }

  return mentions;
};

// Validate expense data
const validateExpenseData = (expenseData) => {
  if (!expenseData) {
    return { valid: false, error: "No expense data provided" };
  }

  if (!expenseData.amount || expenseData.amount <= 0) {
    return { valid: false, error: "Invalid amount" };
  }

  if (!expenseData.description || expenseData.description.trim().length === 0) {
    return { valid: false, error: "Description is required" };
  }

  if (!expenseData.taggedUsers || expenseData.taggedUsers.length === 0) {
    return { valid: false, error: "No users tagged for splitting" };
  }

  return { valid: true };
};

module.exports = {
  parseExpenseMessage,
  parseBalanceQuery,
  parseSettlementCommand,
  parseBreakdownRequest,
  parseExportRequest,
  parseConsentResponse,
  parseHelpRequest,
  parseGroupCommand,
  parseAmount,
  parseUserMentions,
  validateExpenseData,
};
