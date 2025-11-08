const { google } = require("googleapis");
const User = require("../models/User");
const Transaction = require("../models/Transaction");
const Group = require("../models/Group");

class ExportService {
  constructor() {
    this.auth = null;
    this.sheets = null;
    this.initializeAuth();
  }

  async initializeAuth() {
    try {
      // Initialize Google Sheets API
      this.auth = new google.auth.GoogleAuth({
        keyFile: process.env.GOOGLE_SHEETS_CREDENTIALS_PATH,
        scopes: ["https://www.googleapis.com/auth/spreadsheets"],
      });

      this.sheets = google.sheets({ version: "v4", auth: this.auth });
    } catch (error) {
      console.error("Error initializing Google Sheets auth:", error);
    }
  }

  async exportToSheets(userId) {
    try {
      if (!this.sheets) {
        throw new Error("Google Sheets API not initialized");
      }

      const user = await User.findById(userId);
      if (!user) {
        throw new Error("User not found");
      }

      // Get user's transaction history
      const transactions = await Transaction.find({
        $or: [{ debtorId: userId }, { creditorId: userId }],
      })
        .populate("payerId", "name phoneNumber")
        .populate("debtorId", "name phoneNumber")
        .populate("creditorId", "name phoneNumber")
        .populate("groupId", "name")
        .sort({ createdAt: -1 });

      // Get user's groups
      const groups = await Group.find({
        "members.user": userId,
        "members.isActive": true,
      });

      // Create spreadsheet
      const spreadsheet = await this.createSpreadsheet(user.name);
      const spreadsheetId = spreadsheet.spreadsheetId;

      // Add summary sheet
      await this.addSummarySheet(spreadsheetId, user, transactions, groups);

      // Add transaction history sheet
      await this.addTransactionHistorySheet(spreadsheetId, transactions);

      // Add group breakdown sheets
      for (const group of groups) {
        await this.addGroupBreakdownSheet(spreadsheetId, group, userId);
      }

      return `https://docs.google.com/spreadsheets/d/${spreadsheetId}`;
    } catch (error) {
      console.error("Error exporting to sheets:", error);
      throw error;
    }
  }

  async createSpreadsheet(userName) {
    try {
      const spreadsheet = await this.sheets.spreadsheets.create({
        resource: {
          properties: {
            title: `${userName}'s SplitBill Report - ${new Date().toLocaleDateString()}`,
          },
        },
      });

      return spreadsheet.data;
    } catch (error) {
      console.error("Error creating spreadsheet:", error);
      throw error;
    }
  }

  async addSummarySheet(spreadsheetId, user, transactions, groups) {
    try {
      const summaryData = [
        ["SplitBill Summary Report"],
        ["Generated on:", new Date().toLocaleString()],
        ["User:", user.name],
        ["Phone:", user.phoneNumber],
        [""],
        ["Net Balance Summary"],
        ["Total Debt:", this.calculateTotalDebt(transactions, user._id)],
        ["Total Credit:", this.calculateTotalCredit(transactions, user._id)],
        ["Net Balance:", this.calculateNetBalance(transactions, user._id)],
        [""],
        ["Group Summary"],
        ["Total Groups:", groups.length],
        ["Total Transactions:", transactions.length],
        [""],
        ["Group Details"],
      ];

      // Add group details
      for (const group of groups) {
        const groupTransactions = transactions.filter(
          (t) => t.groupId._id.toString() === group._id.toString(),
        );

        summaryData.push([
          group.name,
          groupTransactions.length,
          this.calculateNetBalance(groupTransactions, user._id),
        ]);
      }

      await this.sheets.spreadsheets.values.update({
        spreadsheetId,
        range: "Summary!A1",
        valueInputOption: "RAW",
        resource: {
          values: summaryData,
        },
      });

      // Format the summary sheet
      await this.formatSummarySheet(spreadsheetId);
    } catch (error) {
      console.error("Error adding summary sheet:", error);
      throw error;
    }
  }

  async addTransactionHistorySheet(spreadsheetId, transactions) {
    try {
      const headers = [
        "Date",
        "Description",
        "Amount",
        "Currency",
        "Payer",
        "Debtor",
        "Creditor",
        "Group",
        "Status",
        "Settled",
      ];

      const transactionData = transactions.map((txn) => [
        new Date(txn.createdAt).toLocaleDateString(),
        txn.description,
        txn.amount,
        txn.currency,
        txn.payerId.name,
        txn.debtorId.name,
        txn.creditorId.name,
        txn.groupId.name,
        txn.status,
        txn.isSettled ? "Yes" : "No",
      ]);

      const allData = [headers, ...transactionData];

      await this.sheets.spreadsheets.values.update({
        spreadsheetId,
        range: "TransactionHistory!A1",
        valueInputOption: "RAW",
        resource: {
          values: allData,
        },
      });

      // Format the transaction history sheet
      await this.formatTransactionHistorySheet(spreadsheetId);
    } catch (error) {
      console.error("Error adding transaction history sheet:", error);
      throw error;
    }
  }

  async addGroupBreakdownSheet(spreadsheetId, group, userId) {
    try {
      const sheetName = group.name
        .replace(/[^a-zA-Z0-9]/g, "")
        .substring(0, 30);

      // Get transactions for this group
      const transactions = await Transaction.find({
        groupId: group._id,
        $or: [{ debtorId: userId }, { creditorId: userId }],
      })
        .populate("payerId", "name phoneNumber")
        .populate("debtorId", "name phoneNumber")
        .populate("creditorId", "name phoneNumber")
        .sort({ createdAt: -1 });

      const headers = [
        "Date",
        "Description",
        "Amount",
        "Payer",
        "Debtor",
        "Creditor",
        "Status",
        "Settled",
      ];

      const transactionData = transactions.map((txn) => [
        new Date(txn.createdAt).toLocaleDateString(),
        txn.description,
        txn.amount,
        txn.payerId.name,
        txn.debtorId.name,
        txn.creditorId.name,
        txn.status,
        txn.isSettled ? "Yes" : "No",
      ]);

      const allData = [headers, ...transactionData];

      await this.sheets.spreadsheets.values.update({
        spreadsheetId,
        range: `${sheetName}!A1`,
        valueInputOption: "RAW",
        resource: {
          values: allData,
        },
      });

      // Format the group breakdown sheet
      await this.formatGroupBreakdownSheet(spreadsheetId, sheetName);
    } catch (error) {
      console.error("Error adding group breakdown sheet:", error);
      throw error;
    }
  }

  async formatSummarySheet(spreadsheetId) {
    try {
      await this.sheets.spreadsheets.batchUpdate({
        spreadsheetId,
        resource: {
          requests: [
            {
              repeatCell: {
                range: {
                  sheetId: 0,
                  startRowIndex: 0,
                  endRowIndex: 1,
                },
                cell: {
                  userEnteredFormat: {
                    textFormat: {
                      bold: true,
                      fontSize: 16,
                    },
                  },
                },
                fields: "userEnteredFormat(textFormat)",
              },
            },
          ],
        },
      });
    } catch (error) {
      console.error("Error formatting summary sheet:", error);
    }
  }

  async formatTransactionHistorySheet(spreadsheetId) {
    try {
      await this.sheets.spreadsheets.batchUpdate({
        spreadsheetId,
        resource: {
          requests: [
            {
              repeatCell: {
                range: {
                  sheetId: 1,
                  startRowIndex: 0,
                  endRowIndex: 1,
                },
                cell: {
                  userEnteredFormat: {
                    textFormat: {
                      bold: true,
                    },
                    backgroundColor: {
                      red: 0.9,
                      green: 0.9,
                      blue: 0.9,
                    },
                  },
                },
                fields: "userEnteredFormat(textFormat,backgroundColor)",
              },
            },
          ],
        },
      });
    } catch (error) {
      console.error("Error formatting transaction history sheet:", error);
    }
  }

  async formatGroupBreakdownSheet(spreadsheetId, sheetName) {
    try {
      await this.sheets.spreadsheets.batchUpdate({
        spreadsheetId,
        resource: {
          requests: [
            {
              repeatCell: {
                range: {
                  sheetId: 2, // Assuming this is the third sheet
                  startRowIndex: 0,
                  endRowIndex: 1,
                },
                cell: {
                  userEnteredFormat: {
                    textFormat: {
                      bold: true,
                    },
                    backgroundColor: {
                      red: 0.9,
                      green: 0.9,
                      blue: 0.9,
                    },
                  },
                },
                fields: "userEnteredFormat(textFormat,backgroundColor)",
              },
            },
          ],
        },
      });
    } catch (error) {
      console.error("Error formatting group breakdown sheet:", error);
    }
  }

  calculateTotalDebt(transactions, userId) {
    return transactions
      .filter((t) => t.debtorId._id.toString() === userId.toString())
      .reduce((sum, t) => sum + t.amount, 0);
  }

  calculateTotalCredit(transactions, userId) {
    return transactions
      .filter((t) => t.creditorId._id.toString() === userId.toString())
      .reduce((sum, t) => sum + t.amount, 0);
  }

  calculateNetBalance(transactions, userId) {
    const totalDebt = this.calculateTotalDebt(transactions, userId);
    const totalCredit = this.calculateTotalCredit(transactions, userId);
    return totalCredit - totalDebt;
  }
}

module.exports = new ExportService();
