# SplitBill Bot API Documentation

## Overview

The SplitBill Bot API provides endpoints for managing expense splitting, user balances, group management, and settlement operations. All endpoints return JSON responses.

## Base URL

```
https://your-domain.com/api
```

## Authentication

Currently, the API uses webhook-based authentication through Meta Cloud API. Future versions may include JWT-based authentication.

## Response Format

All API responses follow this format:

```json
{
  "status": "success|error",
  "data": { ... },
  "message": "Human readable message",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

## Error Handling

Errors are returned with appropriate HTTP status codes:

- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `429` - Too Many Requests
- `500` - Internal Server Error

## Endpoints

### Health Check

#### GET /health

Check API health status.

**Response:**
```json
{
  "status": "OK",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "service": "SplitBill Bot API"
}
```

### User Endpoints

#### GET /users/:userId/balance

Get user's net balance across all groups.

**Parameters:**
- `userId` (string) - User ID

**Response:**
```json
{
  "userId": "507f1f77bcf86cd799439011",
  "name": "John Doe",
  "netBalance": -150.50,
  "totalDebt": 200.00,
  "totalCredit": 49.50,
  "currency": "USD"
}
```

#### GET /users/:userId/breakdown

Get detailed breakdown of user's balances by group.

**Parameters:**
- `userId` (string) - User ID

**Response:**
```json
{
  "userId": "507f1f77bcf86cd799439011",
  "name": "John Doe",
  "breakdown": [
    {
      "_id": "507f1f77bcf86cd799439012",
      "groupName": "Trip to Paris",
      "transactions": [
        {
          "amount": 100.00,
          "description": "Hotel booking",
          "debtor": "John Doe",
          "creditor": "Jane Smith",
          "isDebt": true
        }
      ]
    }
  ]
}
```

#### POST /users/:userId/settle

Settle user's debts using optimal algorithm.

**Parameters:**
- `userId` (string) - User ID

**Request Body:**
```json
{
  "method": "optimal|simple|minimal"
}
```

**Response:**
```json
{
  "message": "Optimal settlements created",
  "settlements": [
    {
      "id": "507f1f77bcf86cd799439013",
      "from": "507f1f77bcf86cd799439014",
      "to": "507f1f77bcf86cd799439015",
      "amount": 75.25,
      "status": "pending"
    }
  ]
}
```

### Group Endpoints

#### GET /groups/:groupId/balance

Get group balance summary.

**Parameters:**
- `groupId` (string) - Group ID

**Response:**
```json
{
  "groupId": "507f1f77bcf86cd799439012",
  "name": "Trip to Paris",
  "balance": {
    "totalAmount": 1500.00,
    "transactionCount": 15,
    "averageAmount": 100.00
  }
}
```

#### GET /groups/:groupId/members

Get group members.

**Parameters:**
- `groupId` (string) - Group ID

**Response:**
```json
{
  "groupId": "507f1f77bcf86cd799439012",
  "name": "Trip to Paris",
  "members": [
    {
      "user": "507f1f77bcf86cd799439011",
      "phoneNumber": "+1234567890",
      "displayName": "John Doe",
      "role": "admin",
      "joinedAt": "2024-01-01T00:00:00.000Z",
      "isActive": true
    }
  ]
}
```

### Transaction Endpoints

#### GET /transactions/:transactionId

Get transaction details.

**Parameters:**
- `transactionId` (string) - Transaction ID

**Response:**
```json
{
  "transaction": {
    "_id": "507f1f77bcf86cd799439016",
    "amount": 100.00,
    "currency": "USD",
    "description": "Hotel booking",
    "payerId": {
      "_id": "507f1f77bcf86cd799439011",
      "name": "John Doe",
      "phoneNumber": "+1234567890"
    },
    "debtorId": {
      "_id": "507f1f77bcf86cd799439014",
      "name": "Jane Smith",
      "phoneNumber": "+1234567891"
    },
    "creditorId": {
      "_id": "507f1f77bcf86cd799439011",
      "name": "John Doe",
      "phoneNumber": "+1234567890"
    },
    "groupId": {
      "_id": "507f1f77bcf86cd799439012",
      "name": "Trip to Paris"
    },
    "status": "confirmed",
    "isSettled": false,
    "consent": {
      "debtorConsent": true,
      "creditorConsent": true,
      "consentTimestamp": "2024-01-01T00:00:00.000Z"
    },
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-01T00:00:00.000Z"
  }
}
```

#### POST /transactions/:transactionId/consent

Give consent to a transaction.

**Parameters:**
- `transactionId` (string) - Transaction ID

**Request Body:**
```json
{
  "userId": "507f1f77bcf86cd799439011",
  "consent": true
}
```

**Response:**
```json
{
  "message": "Consent updated",
  "transaction": {
    "id": "507f1f77bcf86cd799439016",
    "status": "confirmed",
    "consent": {
      "debtorConsent": true,
      "creditorConsent": true
    }
  }
}
```

### Settlement Endpoints

#### GET /settlements/:settlementId

Get settlement details.

**Parameters:**
- `settlementId` (string) - Settlement ID

**Response:**
```json
{
  "settlement": {
    "_id": "507f1f77bcf86cd799439013",
    "settlementId": "SETTLE_1704067200000_abc123",
    "description": "Settlement between users",
    "payerId": {
      "_id": "507f1f77bcf86cd799439014",
      "name": "Jane Smith",
      "phoneNumber": "+1234567891"
    },
    "payeeId": {
      "_id": "507f1f77bcf86cd799439011",
      "name": "John Doe",
      "phoneNumber": "+1234567890"
    },
    "amount": 75.25,
    "currency": "USD",
    "status": "pending",
    "method": "optimal",
    "transactions": ["507f1f77bcf86cd799439016"],
    "metadata": {
      "paymentMethod": "manual",
      "notes": "Generated by optimal settlement algorithm"
    },
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-01T00:00:00.000Z"
  }
}
```

#### POST /settlements/:settlementId/complete

Complete a settlement.

**Parameters:**
- `settlementId` (string) - Settlement ID

**Request Body:**
```json
{
  "paymentMethod": "bank_transfer|digital_wallet|cash|other"
}
```

**Response:**
```json
{
  "message": "Settlement completed",
  "settlement": {
    "id": "507f1f77bcf86cd799439013",
    "status": "completed",
    "completedAt": "2024-01-01T00:00:00.000Z"
  }
}
```

### Export Endpoints

#### GET /export/:userId/sheets

Export user data to Google Sheets.

**Parameters:**
- `userId` (string) - User ID

**Response:**
```json
{
  "message": "Data exported to Google Sheets",
  "spreadsheetUrl": "https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms"
}
```

## Webhook Endpoints

### POST /webhook

Handle incoming webhook events from Meta Cloud API.

**Headers:**
- `X-Hub-Signature-256`: Webhook signature for verification

**Request Body:**
```json
{
  "object": "whatsapp_business_account",
  "entry": [
    {
      "id": "ENTRY_ID",
      "changes": [
        {
          "value": {
            "messaging_product": "whatsapp",
            "metadata": {
              "display_phone_number": "PHONE_NUMBER",
              "phone_number_id": "PHONE_NUMBER_ID"
            },
            "messages": [
              {
                "id": "MESSAGE_ID",
                "from": "PHONE_NUMBER",
                "timestamp": "TIMESTAMP",
                "text": {
                  "body": "MESSAGE_TEXT"
                },
                "type": "text"
              }
            ]
          },
          "field": "messages"
        }
      ]
    }
  ]
}
```

**Response:**
```json
{
  "status": "success"
}
```

## Rate Limiting

The API implements rate limiting to prevent abuse:

- **Window**: 15 minutes
- **Limit**: 100 requests per IP
- **Headers**: `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`

## Error Codes

| Code | Description |
|------|-------------|
| `VALIDATION_ERROR` | Request validation failed |
| `USER_NOT_FOUND` | User does not exist |
| `GROUP_NOT_FOUND` | Group does not exist |
| `TRANSACTION_NOT_FOUND` | Transaction does not exist |
| `SETTLEMENT_NOT_FOUND` | Settlement does not exist |
| `INSUFFICIENT_PERMISSIONS` | User lacks required permissions |
| `INVALID_CONSENT` | Invalid consent operation |
| `SETTLEMENT_NOT_PENDING` | Settlement is not in pending status |
| `RATE_LIMIT_EXCEEDED` | Rate limit exceeded |

## Examples

### Check User Balance

```bash
curl -X GET "https://your-domain.com/api/users/507f1f77bcf86cd799439011/balance"
```

### Settle User Debts

```bash
curl -X POST "https://your-domain.com/api/users/507f1f77bcf86cd799439011/settle" \
  -H "Content-Type: application/json" \
  -d '{"method": "optimal"}'
```

### Give Transaction Consent

```bash
curl -X POST "https://your-domain.com/api/transactions/507f1f77bcf86cd799439016/consent" \
  -H "Content-Type: application/json" \
  -d '{"userId": "507f1f77bcf86cd799439011", "consent": true}'
```

### Complete Settlement

```bash
curl -X POST "https://your-domain.com/api/settlements/507f1f77bcf86cd799439013/complete" \
  -H "Content-Type: application/json" \
  -d '{"paymentMethod": "bank_transfer"}'
```

## SDK Examples

### JavaScript/Node.js

```javascript
const axios = require('axios');

const api = axios.create({
  baseURL: 'https://your-domain.com/api',
  timeout: 10000
});

// Check user balance
async function getUserBalance(userId) {
  try {
    const response = await api.get(`/users/${userId}/balance`);
    return response.data;
  } catch (error) {
    console.error('Error getting user balance:', error.response.data);
  }
}

// Settle user debts
async function settleUserDebts(userId, method = 'optimal') {
  try {
    const response = await api.post(`/users/${userId}/settle`, { method });
    return response.data;
  } catch (error) {
    console.error('Error settling user debts:', error.response.data);
  }
}
```

### Python

```python
import requests

class SplitBillAPI:
    def __init__(self, base_url):
        self.base_url = base_url
    
    def get_user_balance(self, user_id):
        response = requests.get(f"{self.base_url}/users/{user_id}/balance")
        return response.json()
    
    def settle_user_debts(self, user_id, method='optimal'):
        response = requests.post(
            f"{self.base_url}/users/{user_id}/settle",
            json={'method': method}
        )
        return response.json()

# Usage
api = SplitBillAPI('https://your-domain.com/api')
balance = api.get_user_balance('507f1f77bcf86cd799439011')
```

## Changelog

### v1.0.0
- Initial API release
- User balance and breakdown endpoints
- Group management endpoints
- Transaction consent system
- Settlement algorithms
- Google Sheets export
- Webhook integration

## Support

For API support and questions:
- GitHub Issues: [Create an issue](https://github.com/your-repo/issues)
- Email: api-support@splitbill.com
- Documentation: [API Docs](https://docs.splitbill.com)
