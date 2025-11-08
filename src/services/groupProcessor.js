const User = require("../models/User");
const Group = require("../models/Group");
const metaApiService = require("./metaApiService");

const processGroupEvent = async (value) => {
  try {
    const { metadata, contacts } = value;
    const groupId = metadata.group_id;

    if (!groupId) {
      console.log("No group ID found in metadata");
      return;
    }

    // Check if bot was added to group
    if (contacts && contacts.length > 0) {
      const botContact = contacts.find(
        (contact) => contact.wa_id === process.env.META_PHONE_NUMBER_ID,
      );

      if (botContact) {
        await handleBotAddedToGroup(groupId, value);
      }
    }

    // Check if bot was removed from group
    // This would require additional webhook events from Meta
    // For now, we'll handle it through message processing
  } catch (error) {
    console.error("Error processing group event:", error);
  }
};

const handleBotAddedToGroup = async (groupId, eventData) => {
  try {
    console.log(`🤖 Bot added to group: ${groupId}`);

    // Get group information from Meta API
    const groupInfo = await metaApiService.getGroupInfo(groupId);
    const membersData = await metaApiService.getGroupMembers(groupId);

    // Create or update group in database
    let group = await Group.findOne({ groupId });

    if (!group) {
      group = new Group({
        groupId,
        name: groupInfo.name || "Unknown Group",
        description: groupInfo.description || "",
        members: [],
      });
    }

    // Process group members
    const members = [];
    for (const memberData of membersData.data) {
      const phoneNumber = metaApiService.extractPhoneNumber(memberData.wa_id);

      // Get or create user
      let user = await User.findOne({ phoneNumber });
      if (!user) {
        user = new User({
          phoneNumber,
          name: memberData.name || phoneNumber,
          displayName: memberData.name || phoneNumber,
        });
        await user.save();
      }

      // Add user to group members
      members.push({
        user: user._id,
        phoneNumber,
        displayName: memberData.name || phoneNumber,
        role: "member",
        joinedAt: new Date(),
        isActive: true,
      });
    }

    group.members = members;
    await group.save();

    // Send welcome message to group
    await sendGroupWelcomeMessage(groupId, group.name);

    console.log(
      `✅ Group ${group.name} onboarded successfully with ${members.length} members`,
    );
  } catch (error) {
    console.error("Error handling bot addition to group:", error);
  }
};

const sendGroupWelcomeMessage = async (groupId, groupName) => {
  try {
    const welcomeMessage = `👋 Hello ${groupName}! I'm SplitBot, your expense splitting assistant.

💰 To log an expense, type:
[Amount] for [Description] to @MemberName

📝 Examples:
• 1000 for dinner to @John @Jane
• 500 for movie tickets to @Alice
• 2000 for groceries to @Bob @Carol @Dave

💡 I'll automatically:
• Split the expense equally
• Send consent requests to tagged members
• Track balances across all your groups

Type 'help' for more commands!`;

    // Send message to group (this would need to be implemented in metaApiService)
    // For now, we'll log the message
    console.log(`Welcome message for group ${groupId}: ${welcomeMessage}`);
  } catch (error) {
    console.error("Error sending welcome message:", error);
  }
};

const handleBotRemovedFromGroup = async (groupId) => {
  try {
    console.log(`🤖 Bot removed from group: ${groupId}`);

    // Mark group as inactive
    const group = await Group.findOne({ groupId });
    if (group) {
      group.isActive = false;
      await group.save();
    }

    console.log(`✅ Group ${groupId} marked as inactive`);
  } catch (error) {
    console.error("Error handling bot removal from group:", error);
  }
};

const handleGroupMemberAdded = async (groupId, memberData) => {
  try {
    const group = await Group.findOne({ groupId });
    if (!group) {
      console.log(`Group ${groupId} not found in database`);
      return;
    }

    const phoneNumber = metaApiService.extractPhoneNumber(memberData.wa_id);

    // Get or create user
    let user = await User.findOne({ phoneNumber });
    if (!user) {
      user = new User({
        phoneNumber,
        name: memberData.name || phoneNumber,
        displayName: memberData.name || phoneNumber,
      });
      await user.save();
    }

    // Add member to group
    await group.addMember(
      user._id,
      phoneNumber,
      memberData.name || phoneNumber,
    );

    console.log(`✅ Member ${memberData.name} added to group ${group.name}`);
  } catch (error) {
    console.error("Error handling member addition:", error);
  }
};

const handleGroupMemberRemoved = async (groupId, memberData) => {
  try {
    const group = await Group.findOne({ groupId });
    if (!group) {
      console.log(`Group ${groupId} not found in database`);
      return;
    }

    const phoneNumber = metaApiService.extractPhoneNumber(memberData.wa_id);
    const user = await User.findOne({ phoneNumber });

    if (user) {
      await group.removeMember(user._id);
      console.log(
        `✅ Member ${memberData.name} removed from group ${group.name}`,
      );
    }
  } catch (error) {
    console.error("Error handling member removal:", error);
  }
};

module.exports = { processGroupEvent };
