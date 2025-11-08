# AI Integration with Google Gemini

## Overview

The SplitBill Bot now uses Google Gemini AI for intelligent message understanding and natural language processing. This allows users to interact with the bot using natural language instead of rigid command formats.

## Features

### 1. Intelligent Message Understanding
- **Natural Language Processing**: Users can type anything and the bot will understand their intent
- **Context Awareness**: The AI considers group vs private chat context
- **Intent Classification**: Automatically categorizes user messages into appropriate actions
- **Data Extraction**: Extracts relevant information from natural language

### 2. Private Consent System
- **One-on-One Consent**: All consent requests are handled privately
- **Secure Communication**: Consent responses are not shared in group chats
- **Clear Instructions**: Users receive clear instructions on how to respond
- **Transaction Tracking**: Complete audit trail of consent decisions

## AI-Powered Message Types

### Expense Logging
**Natural Language Examples:**
- "I spent 1000 on dinner for John and Jane"
- "Split 500 for movie tickets between Alice and Bob"
- "Add 2000 for groceries to @Carol @Dave @Eve"
- "Bill 150 for coffee to @Frank"

**AI Response:**
```json
{
  "intent": "expense_log",
  "confidence": 0.95,
  "extractedData": {
    "amount": 1000,
    "description": "dinner",
    "taggedUsers": ["John", "Jane"],
    "currency": "USD"
  }
}
```

### Balance Queries
**Natural Language Examples:**
- "How much do I owe?"
- "What's my balance?"
- "Check my debts"
- "Show me what I need to pay"

**AI Response:**
```json
{
  "intent": "balance_check",
  "confidence": 0.9,
  "extractedData": {},
  "suggestedResponse": "I'll check your balance across all groups."
}
```

### Settlement Requests
**Natural Language Examples:**
- "Settle up all my debts"
- "Clear my balances"
- "Pay everyone back"
- "Settle all transactions"

**AI Response:**
```json
{
  "intent": "settlement",
  "confidence": 0.9,
  "extractedData": {},
  "suggestedResponse": "I'll calculate the optimal settlements for you."
}
```

### Consent Responses
**Natural Language Examples:**
- "Yes 507f1f77bcf86cd799439011"
- "No 507f1f77bcf86cd799439012"
- "Accept 507f1f77bcf86cd799439013"
- "Decline 507f1f77bcf86cd799439014"

**AI Response:**
```json
{
  "intent": "consent_response",
  "confidence": 0.95,
  "extractedData": {
    "transactionId": "507f1f77bcf86cd799439011",
    "consent": true
  }
}
```

## Private Consent Flow

### 1. Expense Logging in Group
```
User in Group: "1000 for dinner to @John @Jane"
Bot Response: "✅ Expense logged: 1000 USD for dinner
Split between 3 people (333.33 each)
Private consent requests sent to tagged members."
```

### 2. Private Consent Request
```
Bot to John (Private): "🔔 **Expense Consent Request**

Hey John!

You owe 333.33 USD for "dinner" in Trip to Paris.

**To accept:** Reply with `YES 507f1f77bcf86cd799439011`
**To decline:** Reply with `NO 507f1f77bcf86cd799439011`

This is a private message - your response will not be shared in the group."
```

### 3. Consent Response
```
John (Private): "YES 507f1f77bcf86cd799439011"
Bot Response: "✅ Consent recorded! Transaction confirmed."
```

### 4. Group Notification
```
Bot in Group: "✅ Transaction confirmed: dinner (333.33 USD)"
```

## Configuration

### Environment Variables
```env
# Google Gemini AI Integration
GOOGLE_GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-pro
```

### Getting Gemini API Key
1. Go to [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Create a new API key
3. Add it to your environment variables
4. The bot will automatically use AI features when the key is provided

## AI Service Architecture

### GeminiService Class
```javascript
class GeminiService {
  // Analyze message with AI
  async analyzeMessage(message, context)
  
  // Generate contextual responses
  async generateContextualResponse(intent, context)
  
  // Fallback to pattern matching
  getFallbackResponse(message)
}
```

### Message Processing Flow
```
1. User sends message
2. AI analyzes message and context
3. Intent classification and data extraction
4. Route to appropriate handler
5. Execute action based on intent
6. Send contextual response
```

## Fallback System

When AI is not available or fails:
- **Pattern Matching**: Fallback to regex-based parsing
- **Simple Commands**: Basic keyword detection
- **Help Messages**: Guide users to correct format
- **Error Handling**: Graceful degradation

## Testing

### Test Script
```bash
# Run AI integration tests
node src/tests/geminiTest.js
```

### Test Cases
- Intent classification accuracy
- Data extraction from natural language
- Consent response parsing
- Context awareness
- Fallback behavior

## Performance Considerations

### Caching
- AI responses can be cached for similar messages
- Reduce API calls for common patterns
- Improve response times

### Rate Limiting
- Respect Gemini API rate limits
- Implement exponential backoff
- Queue requests during high load

### Error Handling
- Graceful fallback to pattern matching
- Retry logic for transient failures
- User-friendly error messages

## Security

### API Key Protection
- Store API keys securely
- Use environment variables
- Never commit keys to version control

### Message Privacy
- Consent responses are private
- No sensitive data in group chats
- Secure transaction handling

## Monitoring

### AI Performance Metrics
- Intent classification accuracy
- Response time
- Error rates
- User satisfaction

### Logging
- AI analysis results
- Fallback usage
- Error patterns
- Performance metrics

## Future Enhancements

### Advanced Features
- **Multi-language Support**: Handle messages in different languages
- **Sentiment Analysis**: Understand user emotions
- **Context Memory**: Remember previous conversations
- **Smart Suggestions**: Proactive recommendations

### Integration Options
- **Voice Messages**: Process voice messages with AI
- **Image Recognition**: Handle receipt images
- **Smart Categorization**: Auto-categorize expenses
- **Predictive Text**: Suggest common phrases

## Troubleshooting

### Common Issues

**AI not responding:**
- Check API key configuration
- Verify network connectivity
- Check rate limits

**Incorrect intent classification:**
- Review prompt engineering
- Adjust confidence thresholds
- Update training examples

**Slow responses:**
- Implement caching
- Optimize prompts
- Use faster models

### Debug Mode
```bash
# Enable debug logging
DEBUG=splitbill:gemini npm run dev
```

## Best Practices

### Prompt Engineering
- Clear, specific instructions
- Consistent format requirements
- Good examples for training
- Regular prompt optimization

### User Experience
- Natural language support
- Clear error messages
- Helpful suggestions
- Consistent behavior

### Performance
- Fast response times
- Reliable fallbacks
- Efficient API usage
- Scalable architecture

This AI integration makes the SplitBill Bot more user-friendly and accessible, allowing natural conversation while maintaining the robust functionality of the expense splitting system.
