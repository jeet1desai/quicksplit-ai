const crypto = require("crypto");
const User = require("../models/User");

const INVITE_CODE_LENGTH = 7; // like N7V2Y2E
const INVITE_TTL_MINUTES = 60 * 24; // 24 hours

function generateReadableCode(length = INVITE_CODE_LENGTH) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789abcdefghijklmnopqrstuvwxyz"; // no O/0, I/1
  let code = "";
  for (let i = 0; i < length; i++) {
    const idx = crypto.randomInt(0, alphabet.length);
    code += alphabet[idx];
  }
  return code;
}

async function issueInviteCodeForUser(userId) {
  const user = await User.findById(userId);
  if (!user) throw new Error("User not found");
  const code = generateReadableCode();
  const expiresAt = new Date(Date.now() + INVITE_TTL_MINUTES * 60 * 1000);
  user.onboarding.inviteCode = code;
  user.onboarding.inviteCodeExpiresAt = expiresAt;
  await user.save();
  return { code, expiresAt };
}

async function issueInviteCodeForPhone(phoneNumber) {
  let user = await User.findOne({ phoneNumber });
  if (!user) {
    user = new User({
      phoneNumber,
      name: phoneNumber,
      displayName: phoneNumber,
    });
    await user.save();
  }
  return issueInviteCodeForUser(user._id);
}

async function verifyInviteCode(phoneNumber, code) {
  const user = await User.findOne({ phoneNumber });
  if (!user) return { ok: false, reason: "USER_NOT_FOUND" };
  const { inviteCode, inviteCodeExpiresAt } = user.onboarding || {};
  if (!inviteCode || !inviteCodeExpiresAt)
    return { ok: false, reason: "NO_CODE" };
  const now = new Date();
  if (inviteCodeExpiresAt < now) return { ok: false, reason: "EXPIRED" };
  if ((code || "").trim().toUpperCase() !== inviteCode)
    return { ok: false, reason: "MISMATCH" };
  user.onboarding.isVerified = true;
  await user.save();
  return { ok: true, user };
}

module.exports = {
  issueInviteCodeForUser,
  issueInviteCodeForPhone,
  verifyInviteCode,
};
