# SplitBill Bot Architecture

## System Overview

The SplitBill Bot implements a hybrid architecture that perfectly balances group expense logging with private financial management.

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                        SPLITBILL BOT SYSTEM                     │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐ │
│  │   GROUP CHAT    │    │  PRIVATE CHAT   │    │   META API      │ │
│  │   (90% usage)   │    │  (Financial     │    │   Webhooks      │ │
│  │                 │    │   Hub)          │    │                 │ │
│  │ • Expense Log   │    │ • Net Balance   │    │ • Message       │ │
│  │ • Consent       │    │ • Settlement    │    │   Processing    │ │
│  │ • Group Mgmt    │    │ • Breakdown     │    │ • Group Events  │ │
│  │ • Real-time     │    │ • Export        │    │ • User Events   │ │
│  └─────────────────┘    └─────────────────┘    └─────────────────┘ │
│           │                       │                       │       │
│           └───────────────────────┼───────────────────────┘       │
│                                   │                               │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │                    CORE SERVICES                            │ │
│  │                                                             │ │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │ │
│  │  │  Message    │  │   Group     │  │ Settlement  │          │ │
│  │  │ Processor   │  │ Processor   │  │  Service    │          │ │
│  │  │             │  │             │  │             │          │ │
│  │  │ • Parse     │  │ • Onboard   │  │ • Optimal   │          │ │
│  │  │ • Route     │  │ • Members   │  │ • Simple    │          │ │
│  │  │ • Respond   │  │ • Events    │  │ • Minimal   │          │ │
│  │  └─────────────┘  └─────────────┘  └─────────────┘          │ │
│  │                                                             │ │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │ │
│  │  │   Export    │  │   Meta API   │  │  Message    │          │ │
│  │  │  Service    │  │  Service     │  │   Parser    │          │ │
│  │  │             │  │             │  │             │          │ │
│  │  │ • Sheets    │  │ • Send Msg  │  │ • Expense   │          │ │
│  │  │ • Reports   │  │ • Get Info   │  │ • Balance   │          │ │
│  │  │ • Analytics │  │ • Webhooks   │  │ • Consent   │          │ │
│  │  └─────────────┘  └─────────────┘  └─────────────┘          │ │
│  └─────────────────────────────────────────────────────────────┘ │
│                                   │                               │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │                    DATABASE LAYER                          │ │
│  │                                                             │ │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │ │
│  │  │    Users     │  │   Groups     │  │Transactions │          │ │
│  │  │             │  │             │  │             │          │ │
│  │  │ • Profile   │  │ • Members   │  │ • Amount    │          │ │
│  │  │ • Balance   │  │ • Settings  │  │ • Consent   │          │ │
│  │  │ • Groups    │  │ • History   │  │ • Status    │          │ │
│  │  └─────────────┘  └─────────────┘  └─────────────┘          │ │
│  │                                                             │ │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │ │
│  │  │ Settlements │  │   Sessions   │  │   Logs      │          │ │
│  │  │             │  │             │  │             │          │ │
│  │  │ • Optimal   │  │ • Active    │  │ • Events    │          │ │
│  │  │ • Status    │  │ • History   │  │ • Errors    │          │ │
│  │  │ • History   │  │ • Metadata  │  │ • Analytics │          │ │
│  │  └─────────────┘  └─────────────┘  └─────────────┘          │ │
│  └─────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

## Data Flow

### Group Expense Logging Flow

```
1. User sends: "1000 for dinner to @John @Jane"
   ↓
2. Message Parser extracts: amount=1000, description="dinner", users=["John", "Jane"]
   ↓
3. Group Processor creates transactions for each tagged user
   ↓
4. Meta API Service sends consent requests to tagged users
   ↓
5. Users respond with consent (YES/NO)
   ↓
6. Transaction status updated based on consent
   ↓
7. Confirmation sent to group
```

### Private Balance Check Flow

```
1. User sends: "balance" in private chat
   ↓
2. Message Processor routes to balance handler
   ↓
3. User model calculates net balance across all groups
   ↓
4. Meta API Service sends formatted response
   ↓
5. User receives: "You owe $150.50 across all groups"
```

### Settlement Flow

```
1. User sends: "settle up" in private chat
   ↓
2. Settlement Service runs optimal algorithm
   ↓
3. Settlement records created in database
   ↓
4. Meta API Service sends settlement recommendations
   ↓
5. User confirms settlements
   ↓
6. Transactions marked as settled
```

## Key Components

### 1. Group Chat Functionality (90% usage)
- **Expense Logging**: Simple commands like `1000 for dinner to @John @Jane`
- **Consent System**: Automatic consent requests to tagged members
- **Group Management**: Automatic member onboarding/removal
- **Real-time Updates**: Instant notifications and confirmations

### 2. Private Chat Functionality (Financial Hub)
- **Net Balance**: Check total debt/credit across all groups
- **Settlement**: Optimal settlement algorithm for minimal transactions
- **Breakdown**: Detailed balance breakdown by group
- **Export**: Google Sheets integration for financial records

### 3. Database Design
- **Users**: Profile, preferences, group memberships
- **Groups**: Members, settings, history
- **Transactions**: Amount, participants, consent, settlement
- **Settlements**: Optimal payment recommendations

### 4. API Integration
- **Meta Cloud API**: WhatsApp messaging and webhooks
- **Google Sheets API**: Export functionality
- **MongoDB**: Data persistence and queries

## Security Features

- **Webhook Verification**: Signature validation for all incoming requests
- **Rate Limiting**: Prevents abuse and ensures fair usage
- **Input Validation**: Sanitizes all user inputs
- **Consent System**: Ensures all transactions are approved
- **Audit Trail**: Complete transaction history

## Performance Optimizations

- **Database Indexing**: Optimized queries for balance calculations
- **Connection Pooling**: Efficient database connections
- **Caching**: Frequently accessed data
- **Settlement Algorithms**: Minimal transaction recommendations

## Scalability Considerations

- **Horizontal Scaling**: Multiple app instances behind load balancer
- **Database Sharding**: Partition data by user or group
- **Message Queuing**: Handle high-volume webhook events
- **CDN Integration**: Serve static assets efficiently

This architecture ensures the system can handle the hybrid requirements of group expense logging and private financial management while maintaining performance, security, and scalability.
