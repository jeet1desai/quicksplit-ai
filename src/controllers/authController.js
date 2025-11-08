const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Joi = require("joi");
const User = require("../models/User");

const signToken = (user) =>
  jwt.sign(
    { sub: user._id, phoneNumber: user.phoneNumber },
    process.env.JWT_SECRET,
    {
      expiresIn: "7d",
    },
  );

const signupSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(8).required(),
  phoneNumber: Joi.string().min(6).required(),
  name: Joi.string().min(1).required(),
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});

const authController = {
  signup: async (req, res) => {
    try {
      const { value, error } = signupSchema.validate(req.body);
      if (error) return res.status(400).json({ error: error.message });

      const { email, password, phoneNumber, name } = value;
      let existing = await User.findOne({ email });
      if (existing)
        return res.status(409).json({ error: "Email already registered" });

      let userByPhone = await User.findOne({ phoneNumber });
      const passwordHash = await bcrypt.hash(password, 10);
      if (userByPhone) {
        // upgrade existing phone-based user
        userByPhone.email = email;
        userByPhone.passwordHash = passwordHash;
        userByPhone.name = userByPhone.name || name;
        await userByPhone.save();
        const token = signToken(userByPhone);
        const cookieOptions = {
          httpOnly: true,
          secure: String(process.env.COOKIE_SECURE).toLowerCase() === "true",
          sameSite:
            String(process.env.COOKIE_SECURE).toLowerCase() === "true"
              ? "none"
              : "lax",
          domain: process.env.COOKIE_DOMAIN || undefined,
          path: "/",
          maxAge: 7 * 24 * 60 * 60 * 1000,
        };
        res.cookie("sb_token", token, cookieOptions);
        return res.json({ userId: userByPhone._id });
      }

      const user = new User({
        email,
        passwordHash,
        phoneNumber,
        name,
        displayName: name,
      });
      await user.save();
      const token = signToken(user);
      const cookieOptions = {
        httpOnly: true,
        secure: String(process.env.COOKIE_SECURE).toLowerCase() === "true",
        sameSite:
          String(process.env.COOKIE_SECURE).toLowerCase() === "true"
            ? "none"
            : "lax",
        domain: process.env.COOKIE_DOMAIN || undefined,
        path: "/",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      };
      res.cookie("sb_token", token, cookieOptions);
      return res.status(201).json({ userId: user._id });
    } catch (err) {
      console.error("Signup error:", err);
      return res.status(500).json({ error: "Internal server error" });
    }
  },

  login: async (req, res) => {
    try {
      const { value, error } = loginSchema.validate(req.body);
      if (error) return res.status(400).json({ error: error.message });
      const { email, password } = value;
      const user = await User.findOne({ email });
      if (!user || !user.passwordHash)
        return res.status(401).json({ error: "Invalid credentials" });
      const ok = await bcrypt.compare(password, user.passwordHash);
      if (!ok) return res.status(401).json({ error: "Invalid credentials" });
      const token = signToken(user);
      const cookieOptions = {
        httpOnly: true,
        secure: String(process.env.COOKIE_SECURE).toLowerCase() === "true",
        sameSite:
          String(process.env.COOKIE_SECURE).toLowerCase() === "true"
            ? "none"
            : "lax",
        domain: process.env.COOKIE_DOMAIN || undefined,
        path: "/",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      };
      res.cookie("sb_token", token, cookieOptions);
      return res.json({ userId: user._id });
    } catch (err) {
      console.error("Login error:", err);
      return res.status(500).json({ error: "Internal server error" });
    }
  },
  logout: async (req, res) => {
    try {
      const cookieOptions = {
        httpOnly: true,
        secure: String(process.env.COOKIE_SECURE).toLowerCase() === "true",
        sameSite:
          String(process.env.COOKIE_SECURE).toLowerCase() === "true"
            ? "none"
            : "lax",
        domain: process.env.COOKIE_DOMAIN || undefined,
        path: "/",
      };
      res.clearCookie("sb_token", cookieOptions);
      return res.json({ ok: true });
    } catch (err) {
      console.error("Logout error:", err);
      return res.status(500).json({ error: "Internal server error" });
    }
  },
};

module.exports = { authController };
