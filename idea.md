1. @mention only add
2. media processing
   Receipt Photo/Image Processing (High Utility Win)
   The biggest point of friction in expense logging is manual data entry. Using your existing Google Gemini AI integration to process receipt images is a natural, high-impact feature.

Feature Description Implementation Focus
Image-to-Expense Allow users to send a photo of a receipt. The bot uses Gemini's multimodal capabilities (gemini-pro-vision) to read the total amount, vendor, date, and sometimes line-item details. AI Integration: Utilize the vision model to extract amount, description, and potentially a list of items for granular splitting.
Automatic Categorization Based on the vendor name extracted from the receipt (e.g., "Starbucks," "Whole Foods"), automatically assign a category to the expense (e.g., Food & Drink, Groceries). Data Model: Add a category: String field to the Transactions Collection. AI Service: Update GeminiService to include category extraction.
Line-Item Splitting If a receipt has a detailed item list, allow the user to reply, e.g., "Split the coffee and bagel to John, and the rest to Jane." UX Flow: This would be a multi-step conversation handled by the GeminiService's context memory.

3. Subscription
4. Settle payment

5. Recurring Expenses and Reminders (UX and Retention)
   Groups often have fixed monthly expenses (rent, utilities, subscriptions). Automating these reduces user effort and is a powerful retention tool.

Feature Description Implementation Focus
Recurring Expense Scheduling Allow users to set up an expense that repeats (e.g., "Add $500 for rent on the 1st of every month to John"). New Collection: RecurringExpenses Collection (fields: groupId, amount, payerId, debtors, frequency: monthly/weekly/daily, startDate).
Automated Reminders Send automatic reminders to debtors (or the whole group) for outstanding balances after a configurable period (e.g., 7 days). Cron Job/Scheduler: A server-side task to check Transactions Collection statuses and trigger Meta API messages.
Group Subscriptions Allow the group to define a list of shared subscriptions (Netflix, Spotify, etc.) and auto-split them monthly. Group Settings: Option to enable/disable recurrin

6. AI-Powered Debt Aggregation (Advanced Settlement)
   The current "optimal settlement" is great, but you can enhance the user control and reporting by letting the user see how the optimal payments are aggregated.

Feature Description Implementation Focus
Consolidated Breakdown When a user requests a settlement, show a consolidated view of the debts that are being cleared. (e.g., "The $75.25 payment to John clears your debts for: Dinner ($20), Rent ($50), and Gas ($5.25).") Settlement Service: Update the service to track the specific transactionIds that comprise a single aggregate settlement entry. You already have a transactions: [ObjectId] field in the Settlement Schema—now use it for reporting.
Custom Settlement Rules Allow the admin to set a "Settlement Threshold" for the group. (e.g., "Only initiate settlements if the debt is over $50"). Group Settings: Add settlementThreshold: Number. Settlement Service: Apply this filter logic during optimal settlement calculation.

Export to Sheets
