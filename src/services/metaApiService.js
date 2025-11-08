const axios = require("axios");

class MetaApiService {
  constructor() {
    this.accessToken = process.env.META_ACCESS_TOKEN;
    this.phoneNumberId = process.env.META_PHONE_NUMBER_ID;
    this.baseURL = "https://graph.facebook.com/v18.0";
  }

  async sendMessage(to, message, messageType = "text") {
    try {
      const payload = {
        messaging_product: "whatsapp",
        to: to,
        type: messageType,
        [messageType]: {
          body: message,
        },
      };

      const response = await axios.post(
        `${this.baseURL}/${this.phoneNumberId}/messages`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${this.accessToken}`,
            "Content-Type": "application/json",
          },
        },
      );

      return response.data;
    } catch (error) {
      console.error(
        "Error sending message:",
        error.response?.data || error.message,
      );
      throw new Error("Failed to send message via Meta API");
    }
  }

  async sendGroupMessage(groupId, message, messageType = "text") {
    try {
      const payload = {
        messaging_product: "whatsapp",
        to: groupId,
        type: messageType,
        [messageType]: {
          body: message,
        },
      };

      const response = await axios.post(
        `${this.baseURL}/${this.phoneNumberId}/messages`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${this.accessToken}`,
            "Content-Type": "application/json",
          },
        },
      );

      return response.data;
    } catch (error) {
      console.error(
        "Error sending group message:",
        error.response?.data || error.message,
      );
      throw new Error("Failed to send group message via Meta API");
    }
  }

  async sendTemplateMessage(
    to,
    templateName,
    languageCode = "en_US",
    components = [],
  ) {
    try {
      const payload = {
        messaging_product: "whatsapp",
        to: to,
        type: "template",
        template: {
          name: templateName,
          language: {
            code: languageCode,
          },
          components: components,
        },
      };

      const response = await axios.post(
        `${this.baseURL}/${this.phoneNumberId}/messages`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${this.accessToken}`,
            "Content-Type": "application/json",
          },
        },
      );

      return response.data;
    } catch (error) {
      console.error(
        "Error sending template message:",
        error.response?.data || error.message,
      );
      throw new Error("Failed to send template message via Meta API");
    }
  }

  async getGroupInfo(groupId) {
    try {
      const response = await axios.get(`${this.baseURL}/${groupId}`, {
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
        },
      });

      return response.data;
    } catch (error) {
      console.error(
        "Error getting group info:",
        error.response?.data || error.message,
      );
      throw new Error("Failed to get group information");
    }
  }

  async getGroupMembers(groupId) {
    try {
      const response = await axios.get(
        `${this.baseURL}/${groupId}/participants`,
        {
          headers: {
            Authorization: `Bearer ${this.accessToken}`,
          },
        },
      );

      return response.data;
    } catch (error) {
      console.error(
        "Error getting group members:",
        error.response?.data || error.message,
      );
      throw new Error("Failed to get group members");
    }
  }

  async getUserProfile(phoneNumber) {
    try {
      const response = await axios.get(`${this.baseURL}/${phoneNumber}`, {
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
        },
      });

      return response.data;
    } catch (error) {
      console.error(
        "Error getting user profile:",
        error.response?.data || error.message,
      );
      throw new Error("Failed to get user profile");
    }
  }

  async markMessageAsRead(messageId) {
    try {
      const payload = {
        messaging_product: "whatsapp",
        status: "read",
        message_id: messageId,
      };

      const response = await axios.post(
        `${this.baseURL}/${this.phoneNumberId}/messages`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${this.accessToken}`,
            "Content-Type": "application/json",
          },
        },
      );

      return response.data;
    } catch (error) {
      console.error(
        "Error marking message as read:",
        error.response?.data || error.message,
      );
      // Don't throw error for read receipts as they're not critical
    }
  }

  async sendTypingIndicator(to) {
    try {
      const payload = {
        messaging_product: "whatsapp",
        to: to,
        type: "typing",
        typing: {
          action: "typing_on",
        },
      };

      const response = await axios.post(
        `${this.baseURL}/${this.phoneNumberId}/messages`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${this.accessToken}`,
            "Content-Type": "application/json",
          },
        },
      );

      return response.data;
    } catch (error) {
      console.error(
        "Error sending typing indicator:",
        error.response?.data || error.message,
      );
      // Don't throw error for typing indicators as they're not critical
    }
  }

  async stopTypingIndicator(to) {
    try {
      const payload = {
        messaging_product: "whatsapp",
        to: to,
        type: "typing",
        typing: {
          action: "typing_off",
        },
      };

      const response = await axios.post(
        `${this.baseURL}/${this.phoneNumberId}/messages`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${this.accessToken}`,
            "Content-Type": "application/json",
          },
        },
      );

      return response.data;
    } catch (error) {
      console.error(
        "Error stopping typing indicator:",
        error.response?.data || error.message,
      );
      // Don't throw error for typing indicators as they're not critical
    }
  }

  // Helper method to format phone numbers
  formatPhoneNumber(phoneNumber) {
    // Remove all non-digit characters
    const cleaned = phoneNumber.replace(/\D/g, "");

    // Add country code if not present (assuming US +1 for now)
    if (cleaned.length === 10) {
      return `1${cleaned}`;
    }

    return cleaned;
  }

  // Helper method to extract phone number from WhatsApp ID
  extractPhoneNumber(whatsappId) {
    // WhatsApp IDs are in format: 1234567890@s.whatsapp.net
    const match = whatsappId.match(/^(\d+)@/);
    return match ? match[1] : whatsappId;
  }
}

module.exports = new MetaApiService();
