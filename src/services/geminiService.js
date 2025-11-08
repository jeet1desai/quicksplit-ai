const { GoogleGenerativeAI } = require("@google/generative-ai");

class GeminiService {
  constructor() {
    this.apiKey = process.env.GOOGLE_GEMINI_API_KEY;
    this.model = process.env.GEMINI_MODEL || "gemini-pro";

    if (!this.apiKey) {
      console.warn(
        "⚠️ Google Gemini API key not provided. AI features will be disabled.",
      );
      this.isEnabled = false;
      return;
    }

    this.genAI = new GoogleGenerativeAI(this.apiKey);
    this.model = this.genAI.getGenerativeModel({ model: this.model });
    this.isEnabled = true;
  }

  async analyzeMessage(message, context = {}) {
    if (!this.isEnabled) {
      return this.getFallbackResponse(message);
    }

    try {
      const prompt = this.buildPrompt(message, context);
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      return this.parseAIResponse(text);
    } catch (error) {
      console.error("Gemini AI error:", error);
      return this.getFallbackResponse(message);
    }
  }

  buildPrompt(message, context) {
    const { isGroupMessage = false, groupName = "", userName = "" } = context;

    return `
You are SplitBill Bot, an intelligent expense splitting assistant for WhatsApp groups. 

CONTEXT:
- User: ${userName}
- Group: ${groupName}
- Message Type: ${isGroupMessage ? "Group Chat" : "Private Chat"}
- Current Message: "${message}"

TASK: Analyze the message and determine the user's intent. Respond with a JSON object containing:

1. intent: One of these values:
   - "expense_log" - User wants to log an expense
   - "balance_check" - User wants to check their balance
   - "settlement" - User wants to settle debts
   - "breakdown" - User wants detailed breakdown
   - "export" - User wants to export data
   - "help" - User needs help/instructions
   - "consent_response" - User is responding to a consent request
   - "general" - General conversation
   - "unknown" - Cannot determine intent

2. confidence: Number between 0-1 indicating confidence level

3. extracted_data: Object containing:
   - For expense_log: { amount, description, taggedUsers, currency }
   - For consent_response: { transactionId, consent }
   - For other intents: relevant extracted information

4. suggested_response: Appropriate bot response message

5. requires_private_action: Boolean indicating if this requires private message handling

EXAMPLES:

Input: "1000 for dinner to @John @Jane"
Output: {
  "intent": "expense_log",
  "confidence": 0.95,
  "extracted_data": {
    "amount": 1000,
    "description": "dinner",
    "taggedUsers": ["John", "Jane"],
    "currency": "USD"
  },
  "suggested_response": "✅ Expense logged: 1000 for dinner\\nSplit between 3 people (333.33 each)\\nConsent requests sent to tagged members.",
  "requires_private_action": true
}

Input: "how much do I owe?"
Output: {
  "intent": "balance_check",
  "confidence": 0.9,
  "extracted_data": {},
  "suggested_response": "💰 You owe $150.50 across all your groups.\\n\\nDebts: $200.00\\nCredits: $49.50",
  "requires_private_action": false
}

Input: "yes 507f1f77bcf86cd799439011"
Output: {
  "intent": "consent_response",
  "confidence": 0.95,
  "extracted_data": {
    "transactionId": "507f1f77bcf86cd799439011",
    "consent": true
  },
  "suggested_response": "✅ Consent recorded! Transaction confirmed.",
  "requires_private_action": false
}

Input: "settle up all my debts"
Output: {
  "intent": "settlement",
  "confidence": 0.9,
  "extracted_data": {},
  "suggested_response": "💸 To clear all your debts, I recommend these payments:\\n\\n1. Pay $75.25 to John\\n2. Receive $25.00 from Jane\\n\\nReply 'confirm settle' to proceed.",
  "requires_private_action": false
}

Input: "yes settle 507f1f77bcf86cd799439011"
Output: {
  "intent": "settlement_consent_response",
  "confidence": 0.95,
  "extracted_data": {
    "settlementId": "507f1f77bcf86cd799439011",
    "consent": true
  },
  "suggested_response": "✅ Settlement consent recorded!",
  "requires_private_action": false
}

Input: "confirm settle"
Output: {
  "intent": "settlement_confirm",
  "confidence": 0.9,
  "extracted_data": {},
  "suggested_response": "🔔 Settlement consent requests sent to all parties involved.",
  "requires_private_action": false
}

Input: "1"
Output: {
  "intent": "full_settlement",
  "confidence": 0.9,
  "extracted_data": {},
  "suggested_response": "Processing full settlement...",
  "requires_private_action": false
}

Input: "2"
Output: {
  "intent": "selective_settlement",
  "confidence": 0.9,
  "extracted_data": {},
  "suggested_response": "Processing selective settlement...",
  "requires_private_action": false
}

Input: "3"
Output: {
  "intent": "partial_settlement",
  "confidence": 0.9,
  "extracted_data": {},
  "suggested_response": "Processing partial settlement...",
  "requires_private_action": false
}

Input: "4"
Output: {
  "intent": "group_settlement",
  "confidence": 0.9,
  "extracted_data": {},
  "suggested_response": "Processing group settlement...",
  "requires_private_action": false
}

Input: "settle with John only"
Output: {
  "intent": "selective_settlement",
  "confidence": 0.9,
  "extracted_data": {
    "selectedPeople": ["John"]
  },
  "suggested_response": "Processing selective settlement with John...",
  "requires_private_action": false
}

Input: "pay $50 to John"
Output: {
  "intent": "partial_settlement",
  "confidence": 0.9,
  "extracted_data": {
    "amount": 50,
    "targetPerson": "John"
  },
  "suggested_response": "Processing partial payment of $50 to John...",
  "requires_private_action": false
}

Now analyze this message: "${message}"

Respond with ONLY the JSON object, no additional text.`;
  }

  parseAIResponse(text) {
    try {
      // Extract JSON from the response
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error("No JSON found in response");
      }

      const parsed = JSON.parse(jsonMatch[0]);

      // Validate required fields
      if (!parsed.intent || !parsed.confidence) {
        throw new Error("Invalid response format");
      }

      return {
        intent: parsed.intent,
        confidence: parsed.confidence,
        extractedData: parsed.extracted_data || {},
        suggestedResponse: parsed.suggested_response || "",
        requiresPrivateAction: parsed.requires_private_action || false,
      };
    } catch (error) {
      console.error("Error parsing AI response:", error);
      return this.getFallbackResponse(text);
    }
  }

  getFallbackResponse(message) {
    // Fallback to simple pattern matching when AI is not available
    const lowerMessage = message.toLowerCase();

    // Check for expense logging patterns
    if (this.isExpenseMessage(lowerMessage)) {
      return {
        intent: "expense_log",
        confidence: 0.7,
        extractedData: this.extractExpenseData(message),
        suggestedResponse:
          "I understand you want to log an expense. Please use the format: [Amount] for [Description] to @MemberName",
        requiresPrivateAction: true,
      };
    }

    // Check for balance queries
    if (this.isBalanceQuery(lowerMessage)) {
      return {
        intent: "balance_check",
        confidence: 0.8,
        extractedData: {},
        suggestedResponse: "I'll check your balance across all groups.",
        requiresPrivateAction: false,
      };
    }

    // Check for settlement requests
    if (this.isSettlementRequest(lowerMessage)) {
      return {
        intent: "settlement",
        confidence: 0.8,
        extractedData: {},
        suggestedResponse: "I'll calculate the optimal settlements for you.",
        requiresPrivateAction: false,
      };
    }

    // Check for settlement options
    if (lowerMessage === "1" || lowerMessage.includes("full settlement")) {
      return {
        intent: "full_settlement",
        confidence: 0.9,
        extractedData: {},
        suggestedResponse: "Processing full settlement...",
        requiresPrivateAction: false,
      };
    }

    if (
      lowerMessage === "2" ||
      lowerMessage.includes("selective") ||
      lowerMessage.includes("choose")
    ) {
      return {
        intent: "selective_settlement",
        confidence: 0.9,
        extractedData: {},
        suggestedResponse: "Processing selective settlement...",
        requiresPrivateAction: false,
      };
    }

    if (
      lowerMessage === "3" ||
      lowerMessage.includes("partial") ||
      lowerMessage.includes("portion")
    ) {
      return {
        intent: "partial_settlement",
        confidence: 0.9,
        extractedData: {},
        suggestedResponse: "Processing partial settlement...",
        requiresPrivateAction: false,
      };
    }

    if (lowerMessage === "4" || lowerMessage.includes("group settlement")) {
      return {
        intent: "group_settlement",
        confidence: 0.9,
        extractedData: {},
        suggestedResponse: "Processing group settlement...",
        requiresPrivateAction: false,
      };
    }

    // Check for consent responses
    if (this.isConsentResponse(lowerMessage)) {
      return {
        intent: "consent_response",
        confidence: 0.9,
        extractedData: this.extractConsentData(message),
        suggestedResponse: "Consent recorded!",
        requiresPrivateAction: false,
      };
    }

    // Check for settlement consent responses
    if (this.isSettlementConsentResponse(lowerMessage)) {
      return {
        intent: "settlement_consent_response",
        confidence: 0.8,
        extractedData: this.extractSettlementConsentData(message),
        suggestedResponse: "Processing your settlement consent response...",
        requiresPrivateAction: false,
      };
    }

    // Default to help
    return {
      intent: "help",
      confidence: 0.5,
      extractedData: {},
      suggestedResponse:
        'Hi! I\'m SplitBill Bot. I can help you with expense splitting, balance checking, and settlements. Type "help" for more commands.',
      requiresPrivateAction: false,
    };
  }

  isExpenseMessage(message) {
    const expensePatterns = [
      /\d+\s+for\s+.+to\s+@/,
      /\d+\s+for\s+.+to\s+\w+/,
      /split\s+\d+/,
      /expense\s+\d+/,
      /bill\s+\d+/,
    ];

    return expensePatterns.some((pattern) => pattern.test(message));
  }

  isBalanceQuery(message) {
    const balancePatterns = [
      /balance/,
      /owe/,
      /debt/,
      /how much/,
      /check.*balance/,
    ];

    return balancePatterns.some((pattern) => pattern.test(message));
  }

  isSettlementRequest(message) {
    const settlementPatterns = [
      /settle/,
      /pay up/,
      /clear.*debt/,
      /settle.*up/,
    ];

    return settlementPatterns.some((pattern) => pattern.test(message));
  }

  isConsentResponse(message) {
    const consentPatterns = [
      /^(yes|y|accept|ok|confirm)\s+\w+/,
      /^(no|n|reject|decline)\s+\w+/,
    ];

    return consentPatterns.some((pattern) => pattern.test(message));
  }

  isSettlementConsentResponse(message) {
    const settlementConsentPatterns = [
      /yes\s+settle\s+\w+/,
      /no\s+settle\s+\w+/,
      /confirm\s+settle/,
      /settle\s+yes/,
      /settle\s+no/,
    ];

    return settlementConsentPatterns.some((pattern) => pattern.test(message));
  }

  extractExpenseData(message) {
    const expensePattern = /(\d+(?:\.\d{2})?)\s+for\s+(.+?)\s+to\s+(.+)/i;
    const match = message.match(expensePattern);

    if (match) {
      const amount = parseFloat(match[1]);
      const description = match[2].trim();
      const taggedUsersText = match[3];

      const taggedUsers = taggedUsersText
        .split(/\s+/)
        .map((user) => user.replace(/^@/, "").trim())
        .filter((user) => user.length > 0);

      return {
        amount,
        description,
        taggedUsers,
        currency: "USD",
      };
    }

    return {};
  }

  extractConsentData(message) {
    const consentPattern =
      /^(yes|y|accept|ok|confirm|no|n|reject|decline)\s+([a-f0-9]{24})$/i;
    const match = message.match(consentPattern);

    if (match) {
      return {
        transactionId: match[2],
        consent: /^(yes|y|accept|ok|confirm)$/i.test(match[1]),
      };
    }

    return {};
  }

  extractSettlementConsentData(message) {
    const settlementConsentPattern =
      /^(yes|y|accept|ok|confirm|no|n|reject|decline)\s+settle\s+([a-f0-9]{24})$/i;
    const match = message.match(settlementConsentPattern);

    if (match) {
      return {
        settlementId: match[2],
        consent: /^(yes|y|accept|ok|confirm)$/i.test(match[1]),
      };
    }

    return {};
  }

  async generateContextualResponse(intent, context = {}) {
    if (!this.isEnabled) {
      return this.getDefaultResponse(intent);
    }

    try {
      const prompt = `
Generate a contextual response for SplitBill Bot based on the intent: ${intent}

Context: ${JSON.stringify(context)}

Generate a helpful, friendly response that:
1. Acknowledges the user's request
2. Provides relevant information
3. Suggests next steps if appropriate
4. Maintains a conversational tone

Keep the response concise and actionable.`;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      return response.text();
    } catch (error) {
      console.error("Error generating contextual response:", error);
      return this.getDefaultResponse(intent);
    }
  }

  getDefaultResponse(intent) {
    const responses = {
      expense_log:
        "I understand you want to log an expense. Please use the format: [Amount] for [Description] to @MemberName",
      balance_check: "I'll check your balance across all groups.",
      settlement: "I'll calculate the optimal settlements for you.",
      breakdown: "I'll provide a detailed breakdown of your balances.",
      export: "I'll help you export your data to Google Sheets.",
      help: 'Hi! I\'m SplitBill Bot. I can help you with expense splitting, balance checking, and settlements. Type "help" for more commands.',
      consent_response: "Consent recorded!",
      general:
        "I'm here to help with expense splitting and financial management.",
      unknown:
        "I'm not sure what you're asking for. Type \"help\" for available commands.",
    };

    return responses[intent] || responses["unknown"];
  }
}

module.exports = new GeminiService();
