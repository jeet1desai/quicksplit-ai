# SplitBill Bot - Collaborative Split Expense Bot

A powerful WhatsApp bot that manages expense splitting across multiple groups with a hybrid architecture combining group-led expense logging and private financial management.

## 🏗️ Architecture Overview

### Hybrid Design: Group Ledger + Private Portal

**Group Chat Functionality (90% of usage)**

- Expense logging and consensus management
- Real-time expense tracking
- Group member management
- Consent-based transaction approval

**Private Chat Functionality (Financial Hub)**

- Global net balance checking across all groups
- Optimal settlement recommendations
- Personal financial dashboard
- Export to Google Sheets

## 🚀 Features

### Group Features

- **AI-Powered Expense Logging**: Natural language like "I spent 1000 on dinner for John and Jane"
- **Private Consent System**: One-on-one consent requests for privacy
- **Group Management**: Automatic member onboarding/removal
- **Real-time Updates**: Instant notifications and confirmations

### Private Features

- **AI-Enhanced Balance**: Natural queries like "How much do I owe?"
- **Smart Settlement**: AI-powered settlement recommendations
- **Intelligent Breakdown**: Context-aware balance details
- **Export**: Google Sheets integration for financial records

### AI-Powered Features

- **Natural Language Processing**: Understand any user input
- **Context Awareness**: Different responses for group vs private chats
- **Intent Classification**: Automatically categorize user requests
- **Smart Data Extraction**: Extract amounts, descriptions, and users from natural language

### Advanced Features

- **Multi-Currency Support**: Handle different currencies per group
- **Settlement Algorithms**: Optimal, Simple, and Minimal settlement methods
- **Transaction History**: Complete audit trail
- **Group Analytics**: Balance summaries and member insights
- **Google Gemini AI**: Intelligent message understanding and response generation

### New (Onboarding & Auth)

- **Cookie-based Auth (HttpOnly JWT)**: Signup/Login APIs set `sb_token` cookie
- **WhatsApp Onboarding Codes**: Web issues a 7-char code; verify via DM
- **DM Verification Gate**: Personal chat features locked until code verified
- **Group-Scoped Answers**: In groups, answers only use that group's context

## 📋 Prerequisites

- Node.js 18+
- MongoDB 4.4+
- Meta Cloud API access
- Google Gemini API key (for AI features)
- Google Cloud Platform account (for Sheets export)
- ngrok or similar tunneling service (for development)

## 🛠️ Installation

### 1. Clone the Repository

```bash
git clone <repository-url>
cd SplitBill
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Environment Configuration

```bash
cp env.example .env
```

Edit `.env` with your configuration:

```env
# Meta Cloud API Configuration
META_ACCESS_TOKEN=your_meta_access_token_here
META_VERIFY_TOKEN=your_webhook_verify_token_here
META_PHONE_NUMBER_ID=your_phone_number_id_here
META_WEBHOOK_URL=https://your-domain.com/webhook

# Database Configuration
MONGODB_URI=mongodb://localhost:27017/splitbill

# Server Configuration
PORT=3000
NODE_ENV=development
WEB_BASE_URL=https://your-website.com
CORS_ORIGIN=http://localhost:5173
COOKIE_DOMAIN=
COOKIE_SECURE=false

# Security
JWT_SECRET=your_jwt_secret_here

# Google Sheets Integration (Optional)
GOOGLE_SHEETS_CREDENTIALS_PATH=./credentials/google-sheets-credentials.json

# Google Gemini AI Integration
GOOGLE_GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-pro
```

### 4. Database Setup

```bash
# Start MongoDB (if using local instance)
mongod

# Or use MongoDB Atlas cloud service
```

### 5. Google Sheets Setup (Optional)

1. Create a Google Cloud Project
2. Enable Google Sheets API
3. Create a service account
4. Download credentials JSON file
5. Place in `./credentials/google-sheets-credentials.json`

## 🚀 Running the Application

### Development Mode

```bash
npm run dev
```

### Production Mode

```bash
npm start
```

### Testing

```bash
npm test
```

## 📱 Meta Cloud API Setup

### 1. Create Meta App

1. Go to [Meta for Developers](https://developers.facebook.com/)
2. Create a new app
3. Add WhatsApp Business API product
4. Get your access token and phone number ID

### 2. Configure Webhook

1. Set webhook URL: `https://your-domain.com/webhook`
2. Set verify token (same as in .env)
3. Subscribe to `messages` and `message_deliveries` events

### 3. Test Webhook

```bash
# Use ngrok for local development
ngrok http 3000

# Update META_WEBHOOK_URL in .env with ngrok URL
```

## 🎯 Usage Examples

### Group Chat Commands (AI-Powered)

Policy: In groups, the bot only answers within the current group's context. Cross-group totals are never revealed in groups.

**Natural Language Expense Logging:**

```
"I spent 1000 on dinner for John and Jane"
"Split 500 for movie tickets between Alice and Bob"
"Add 2000 for groceries to @Carol @Dave @Eve"
"Bill 150 for coffee to @Frank"
```

**Bot Responses:**

- ✅ Expense logged: 1000 USD for dinner
- Split between 3 people (333.33 each)
- Private consent requests sent to tagged members

### Private Chat Commands (AI-Enhanced)

Policy: Personal chat features are gated until the user is verified with the onboarding code.

**Natural Language Balance Queries:**

```
"How much do I owe?"
"What's my balance?"
"Check my debts"
"Show me what I need to pay"
```

**Smart Settlement Requests:**

```
"Settle up all my debts"
"Clear my balances"
"Pay everyone back"
"Settle all transactions"
```

**Intelligent Breakdown:**

```
"What's my balance breakdown?"
"Show me details by group"
"Give me a summary"
```

**Export Requests:**

```
"Export my data to sheets"
"Download my transactions"
"Create a spreadsheet"
```

### Private Consent System

**Consent Request (Private Message):**

```
🔔 **Expense Consent Request**

Hey John!

You owe 333.33 USD for "dinner" in Trip to Paris.

**To accept:** Reply with `YES 507f1f77bcf86cd799439011`
**To decline:** Reply with `NO 507f1f77bcf86cd799439011`

This is a private message - your response will not be shared in the group.
```

**Consent Response:**

```
User: "YES 507f1f77bcf86cd799439011"
Bot: "✅ Consent recorded! Transaction confirmed."
```

**Group Notification:**

```
Bot in Group: "✅ Transaction confirmed: dinner (333.33 USD)"
```

## 🗄️ Database Schema

### Users Collection

```javascript
{
  phoneNumber: String (unique),
  name: String,
  displayName: String,
  email: String,
  passwordHash: String,
  onboarding: {
    inviteCode: String,
    inviteCodeExpiresAt: Date,
    isVerified: Boolean
  },
  preferences: {
    currency: String,
    timezone: String,
    notifications: Boolean
  },
  groups: [ObjectId],
  lastActive: Date,
  createdAt: Date,
  updatedAt: Date
}
```

### Groups Collection

```javascript
{
  groupId: String (unique),
  name: String,
  description: String,
  members: [{
    user: ObjectId,
    phoneNumber: String,
    displayName: String,
    role: String,
    joinedAt: Date,
    isActive: Boolean
  }],
  settings: {
    currency: String,
    autoSettle: Boolean,
    requireConsent: Boolean,
    settlementThreshold: Number
  },
  isActive: Boolean,
  createdAt: Date,
  updatedAt: Date
}
```

### Transactions Collection

```javascript
{
  amount: Number,
  currency: String,
  description: String,
  payerId: ObjectId,
  debtorId: ObjectId,
  creditorId: ObjectId,
  groupId: ObjectId,
  status: String,
  isSettled: Boolean,
  consent: {
    debtorConsent: Boolean,
    creditorConsent: Boolean,
    consentTimestamp: Date
  },
  settlement: {
    settlementId: ObjectId,
    settledAt: Date,
    settlementMethod: String
  },
  metadata: {
    originalMessageId: String,
    groupMessageId: String,
    tags: [String],
    category: String
  },
  createdAt: Date,
  updatedAt: Date
}
```

## 🔧 API Endpoints

### Webhook Endpoints

- `GET /webhook` - Webhook verification
- `POST /webhook` - Handle incoming messages

### User Endpoints

- `GET /api/users/:userId/balance` - Get user's net balance
- `GET /api/users/:userId/breakdown` - Get detailed breakdown
- `POST /api/users/:userId/settle` - Settle user's debts

### Group Endpoints

- `GET /api/groups/:groupId/balance` - Get group balance
- `GET /api/groups/:groupId/members` - Get group members

### Transaction Endpoints

- `GET /api/transactions/:transactionId` - Get transaction details
- `POST /api/transactions/:transactionId/consent` - Give consent

### Settlement Endpoints

- `GET /api/settlements/:settlementId` - Get settlement details
- `POST /api/settlements/:settlementId/complete` - Complete settlement

### Export Endpoints

- `GET /api/export/:userId/sheets` - Export to Google Sheets

### Auth Endpoints (Cookie-based JWT)

- `POST /api/auth/signup` - Body: `{ email, password, phoneNumber, name }` → sets HttpOnly `sb_token`, returns `{ userId }`
- `POST /api/auth/login` - Body: `{ email, password }` → sets HttpOnly `sb_token`, returns `{ userId }`
- `POST /api/auth/logout` - Clears `sb_token`

### Onboarding Endpoints

- `POST /api/users/:userId/onboarding/invite` - Issue a new 7-char onboarding code (for web portal)
- `POST /api/onboarding/verify` - Verify a code via HTTP (optional; WhatsApp DM flow also supported)

### WhatsApp DM Onboarding Flow

1. User sends "hi" to bot in personal chat
2. Bot replies with signup link (`WEB_BASE_URL`) and a 7-char code
3. User completes web signup/login and can also see/request the code
4. User sends the code back in DM; bot verifies and unlocks features
5. If code missing/invalid, bot re-prompts and can re-issue a code

## 🧪 Testing

### Unit Tests

```bash
npm test
```

### Integration Tests

```bash
npm run test:integration
```

### Load Testing

```bash
npm run test:load
```

## 📊 Monitoring and Logging

### Health Check

```bash
curl http://localhost:3000/health
```

### Logs

- Application logs: `./logs/app.log`
- Error logs: `./logs/error.log`
- Access logs: `./logs/access.log`

## 🚀 Deployment

### Docker Deployment

```bash
# Build image
docker build -t splitbill-bot .

# Run container
docker run -p 3000:3000 --env-file .env splitbill-bot
```

### PM2 Deployment

```bash
# Install PM2
npm install -g pm2

# Start application
pm2 start src/index.js --name splitbill-bot

# Monitor
pm2 monit
```

### Environment Variables for Production

```env
NODE_ENV=production
MONGODB_URI=mongodb://your-production-db
META_ACCESS_TOKEN=your-production-token
META_WEBHOOK_URL=https://your-production-domain.com/webhook
```

## 🔒 Security Considerations

- Webhook signature verification
- Rate limiting on all endpoints
- Input validation and sanitization
- Secure environment variable handling
- Database connection encryption
- CORS configuration (credentials enabled, origins from `CORS_ORIGIN`)
- HttpOnly cookie `sb_token` with SameSite and Secure controlled by env

## 📈 Performance Optimization

- Database indexing on frequently queried fields
- Connection pooling for MongoDB
- Caching for frequently accessed data
- Rate limiting to prevent abuse
- Efficient settlement algorithms

## 🐛 Troubleshooting

### Common Issues

**Webhook not receiving messages:**

- Check webhook URL is accessible
- Verify webhook signature
- Ensure correct event subscriptions

**Database connection issues:**

- Check MongoDB connection string
- Verify database permissions
- Check network connectivity

**Meta API errors:**

- Verify access token
- Check phone number ID
- Ensure proper API permissions

### Debug Mode

```bash
DEBUG=splitbill:* npm run dev
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details

## 🆘 Support

- GitHub Issues: [Create an issue](https://github.com/your-repo/issues)
- Documentation: [Wiki](https://github.com/your-repo/wiki)
- Email: support@splitbill.com

## 🎉 Acknowledgments

- Meta Cloud API for WhatsApp integration
- Google Sheets API for export functionality
- MongoDB for data storage
- Express.js for the web framework

---

**Built with ❤️ for seamless expense splitting**
