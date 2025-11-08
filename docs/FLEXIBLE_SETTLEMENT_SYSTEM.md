# Flexible Settlement System Documentation

## Overview

The Flexible Settlement System allows users to have complete control over their settlements, supporting partial payments, selective settlements, and group-specific settlements. This addresses the real-world scenario where users may want to settle with specific people or pay only a portion of what they owe.

## 🎯 Settlement Types

### 1. **Full Settlement** (Option 1)

- Settles all debts at once using optimal algorithm
- All parties must consent
- Clears all outstanding balances

### 2. **Selective Settlement** (Option 2)

- Choose specific people to settle with
- User can select "settle with John only" or "settle with John and Jane"
- Only selected parties receive consent requests

### 3. **Partial Settlement** (Option 3)

- Pay only a portion of what you owe
- Options: Half, custom amount, or percentage
- Can be combined with selective settlement

### 4. **Group Settlement** (Option 4)

- Settle within a specific group only
- Useful for group-specific expenses
- Isolates settlement to one group

## 🔄 Enhanced Settlement Flow

### Step 1: Settlement Request

```
User: "settle up all my debts"
Bot: Shows current balance and 4 settlement options
```

### Step 2: User Chooses Settlement Type

```
User: "2" (Selective Settlement)
Bot: Shows list of people they owe money to
```

### Step 3: User Selects Specific People

```
User: "1,3" (settle with first and third person)
Bot: Creates selective settlements and requests consent
```

### Step 4: Consent Collection (Only for Selected Parties)

```
Bot → Selected Person: "🔔 Settlement Consent Request - You owe $75.25..."
```

## 📊 Example Scenarios

### Scenario 1: Selective Settlement

```
Group: A, B, C, D
A owes: $100 to B, $50 to C, $25 to D

User A: "settle up all my debts"
Bot: "💰 Your Current Balance: You OWE $175.00 across all groups.

🔧 Settlement Options:
1️⃣ Full Settlement - Settle all debts at once
2️⃣ Selective Settlement - Choose specific people to settle with
3️⃣ Partial Settlement - Pay only a portion of what you owe
4️⃣ Group Settlement - Settle within a specific group only

Reply with your choice (1, 2, 3, or 4) or describe what you want to do."

User A: "2"
Bot: "🎯 Selective Settlement - Choose Who to Settle With:

People you owe money to:
1. B - $100.00 (Group Name)
2. C - $50.00 (Group Name)
3. D - $25.00 (Group Name)

Reply with the numbers of people you want to settle with, separated by commas.
Example: '1,3' to settle with the first and third person
Or reply 'all' to settle with everyone"

User A: "1,2" (settle with B and C only)
Bot: Creates settlements for B and C only
Bot: Sends consent requests only to B and C
```

### Scenario 2: Partial Settlement

```
User A: "3" (Partial Settlement)
Bot: "💰 Partial Settlement:

Total you owe: $175.00

How much do you want to pay?
1️⃣ Half - Pay $87.50
2️⃣ Custom amount - Specify your own amount
3️⃣ Specific percentage - Pay a percentage of what you owe

Reply with your choice (1, 2, or 3) or specify the amount directly."

User A: "pay $100 to B"
Bot: Creates partial settlement of $100 to B
Bot: Sends consent request only to B
```

### Scenario 3: Group Settlement

```
User A: "4" (Group Settlement)
Bot: "🏷️ Group Settlement - Choose a Group:

1. Family Group - You owe $75.00
2. Friends Group - You owe $100.00
3. Work Group - All settled up

Reply with the number of the group you want to settle within.
Example: '1' to settle within the first group"

User A: "1" (Family Group)
Bot: Creates settlements only within Family Group
Bot: Sends consent requests only to Family Group members
```

## 🤖 AI Integration

### Intent Recognition

The system recognizes these settlement-related intents:

1. **`settlement`** - Initial settlement request
2. **`full_settlement`** - Full settlement option
3. **`selective_settlement`** - Selective settlement option
4. **`partial_settlement`** - Partial settlement option
5. **`group_settlement`** - Group settlement option
6. **`settlement_confirm`** - Settlement confirmation
7. **`settlement_consent_response`** - Consent response

### Natural Language Support

```
"settle with John only" → selective_settlement
"pay $50 to John" → partial_settlement
"settle in family group" → group_settlement
"pay half of what I owe" → partial_settlement
```

## 🔧 Implementation Details

### Key Functions

#### 1. Settlement Options Handler

```javascript
const handleSettlementRequest = async (user, from) => {
  // Show current balance and 4 settlement options
  // Let user choose their preferred settlement type
};
```

#### 2. Selective Settlement Handler

```javascript
const handleSelectiveSettlement = async (user, from) => {
  // Show list of people user owes money to
  // Let user select specific people
  // Create settlements only for selected people
};
```

#### 3. Partial Settlement Handler

```javascript
const handlePartialSettlement = async (user, from) => {
  // Show total amount owed
  // Offer options: half, custom amount, percentage
  // Create partial settlements
};
```

#### 4. Group Settlement Handler

```javascript
const handleGroupSettlement = async (user, from) => {
  // Show user's groups and balances
  // Let user choose specific group
  // Create settlements only within that group
};
```

## 🛡️ Security & Validation

### Authorization Checks

- Only involved parties can give consent
- Settlement amounts are validated
- User selections are verified

### Data Validation

- Settlement amounts must be positive
- Selected people must exist in user's debt list
- Group selections must be valid

### Error Handling

- Comprehensive error handling for all settlement types
- Clear error messages for invalid selections
- Fallback options when selections fail

## 📈 Settlement Status Flow

```
User Request → Settlement Type Selection → Specific Choices →
Consent Requests (Only to Selected Parties) → Settlement Completion
```

## 🎯 Benefits

1. **Flexibility**: Users can choose exactly how to settle
2. **Control**: Partial payments and selective settlements
3. **Privacy**: Only selected parties receive consent requests
4. **Efficiency**: No unnecessary consent requests
5. **User Experience**: Intuitive step-by-step process
6. **Real-world Scenarios**: Handles complex settlement needs

## 🚀 Usage Examples

### Complete Selective Settlement Flow

1. **User requests settlement:**

   ```
   User: "settle up all my debts"
   Bot: Shows balance and 4 settlement options
   ```

2. **User chooses selective settlement:**

   ```
   User: "2"
   Bot: Shows list of people they owe money to
   ```

3. **User selects specific people:**

   ```
   User: "1,3"
   Bot: Creates settlements only for selected people
   ```

4. **Consent requests sent only to selected parties:**

   ```
   Bot → Selected Person 1: "🔔 Settlement Consent Request..."
   Bot → Selected Person 3: "🔔 Settlement Consent Request..."
   ```

5. **Settlement completion:**
   ```
   Bot: "✅ Settlement completed with selected parties!"
   ```

## 🔧 Configuration

### Settlement Options

- **Full Settlement**: Settles all debts at once
- **Selective Settlement**: Choose specific people
- **Partial Settlement**: Pay portion of debt
- **Group Settlement**: Settle within specific group

### Consent System

- Only selected parties receive consent requests
- No unnecessary consent requests
- Clear consent messages with settlement details

This flexible settlement system ensures users have complete control over their settlements while maintaining security and transparency! 🚀
