const Group = require('../models/Group');
const User = require('../models/User');
const metaApiService = require('./metaApiService');
const { generateInviteCode } = require('./onboardingService');

/**
 * Creates a new virtual group
 * @param {string} name - Name of the group
 * @param {string} userId - ID of the user creating the group
 * @param {string} userPhone - Phone number of the user creating the group
 * @param {string} [description=''] - Optional group description
 * @returns {Promise<Object>} The created group
 */
const createVirtualGroup = async (name, userId, userPhone, description = '') => {
  try {
    // Generate a unique invite code
    const inviteCode = await generateInviteCode();
    
    // Create the group
    const group = new Group({
      name,
      description,
      isVirtual: true,
      inviteCode,
      createdBy: userId,
      members: [{
        user: userId,
        phoneNumber: userPhone,
        displayName: userPhone, // Will be updated when user sets their name
        role: 'admin',
        isActive: true
      }]
    });

    await group.save();
    
    // Generate the invite link
    const inviteLink = generateInviteLink(group.inviteCode);
    
    return {
      ...group.toObject(),
      inviteLink
    };
  } catch (error) {
    console.error('Error creating virtual group:', error);
    throw new Error('Failed to create virtual group');
  }
};

/**
 * Generates an invite link for a group
 * @param {string} inviteCode - The group's invite code
 * @returns {string} The invite link
 */
const generateInviteLink = (inviteCode) => {
  const botNumber = process.env.META_PHONE_NUMBER_ID.replace('+', '');
  return `https://wa.me/${botNumber}?text=join:${inviteCode}`;
};

/**
 * Joins a user to a virtual group using an invite code
 * @param {string} inviteCode - The invite code
 * @param {string} userId - ID of the user joining
 * @param {string} userPhone - Phone number of the user joining
 * @returns {Promise<Object>} The updated group
 */
const joinVirtualGroup = async (inviteCode, userId, userPhone) => {
  try {
    // Find the group by invite code
    const group = await Group.findOne({ inviteCode });
    
    if (!group) {
      throw new Error('Invalid invite code');
    }
    
    // Check if user is already a member
    const isMember = group.members.some(member => 
      member.user.toString() === userId.toString()
    );
    
    if (isMember) {
      return group; // Already a member, nothing to do
    }
    
    // Add user to the group
    group.members.push({
      user: userId,
      phoneNumber: userPhone,
      displayName: userPhone, // Will be updated when user sets their name
      role: 'member',
      isActive: true
    });
    
    await group.save();
    
    return group;
  } catch (error) {
    console.error('Error joining virtual group:', error);
    throw new Error('Failed to join virtual group');
  }
};

/**
 * Handles the join command from a user
 * @param {string} message - The join message (e.g., "join:ABC123")
 * @param {string} userId - ID of the user joining
 * @param {string} userPhone - Phone number of the user joining
 * @returns {Promise<Object>} Result of the join operation
 */
const handleJoinCommand = async (message, userId, userPhone) => {
  try {
    // Extract invite code from message (format: "join:CODE")
    const inviteCode = message.split(':')[1]?.trim();
    
    if (!inviteCode) {
      throw new Error('Invalid join command format. Use: join:INVITE_CODE');
    }
    
    const group = await joinVirtualGroup(inviteCode, userId, userPhone);
    
    // Get user's display name
    const user = await User.findById(userId);
    const displayName = user?.name || userPhone;
    
    // Notify group admin
    const adminMember = group.members.find(member => member.role === 'admin');
    if (adminMember) {
      await metaApiService.sendTextMessage(
        adminMember.phoneNumber,
        `${displayName} has joined your group "${group.name}"`
      );
    }
    
    return {
      success: true,
      groupName: group.name,
      message: `You have successfully joined the group "${group.name}"`
    };
  } catch (error) {
    console.error('Error handling join command:', error);
    return {
      success: false,
      message: error.message || 'Failed to join group'
    };
  }
};

/**
 * Gets all virtual groups for a user
 * @param {string} userId - ID of the user
 * @returns {Promise<Array>} List of groups the user is a member of
 */
const getUserVirtualGroups = async (userId) => {
  try {
    return await Group.find({
      'members.user': userId,
      'members.isActive': true,
      isVirtual: true
    }).select('name description inviteCode members');
  } catch (error) {
    console.error('Error getting user virtual groups:', error);
    throw new Error('Failed to get user groups');
  }
};

module.exports = {
  createVirtualGroup,
  joinVirtualGroup,
  handleJoinCommand,
  getUserVirtualGroups,
  generateInviteLink
};
