import { Router } from "express";
import { OAuth2Client } from "google-auth-library";
import { adminEmails } from "../config/admins.js";
import { readDb, writeDb } from "../db.js";
import { publicUser, signToken } from "../security.js";
import { createId } from "../utils/id.js";

export const authRouter = Router();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

function normalizeEmail(email) {
  return String(email || "").toLowerCase().trim();
}

function roleFor(email, currentRole = "client") {
  return adminEmails().includes(email) ? "admin" : currentRole;
}

authRouter.post("/google", async (req, res) => {
  const { credential } = req.body;

  if (!process.env.GOOGLE_CLIENT_ID) {
    return res.status(500).json({ message: "Google login is not configured. Add GOOGLE_CLIENT_ID to .env." });
  }

  if (!credential) {
    return res.status(400).json({ message: "Google credential is required" });
  }

  let payload;

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID
    });
    payload = ticket.getPayload();
  } catch {
    return res.status(401).json({ message: "Invalid Google login token" });
  }

  if (!payload?.email || !payload.email_verified) {
    return res.status(401).json({ message: "Google email must be verified" });
  }

  const db = readDb();
  const normalizedEmail = normalizeEmail(payload.email);
  let user = db.users.find((item) => item.email === normalizedEmail);
  const role = roleFor(normalizedEmail, user?.role || "client");

  if (!user) {
    user = {
      id: createId(),
      name: payload.name || normalizedEmail.split("@")[0],
      email: normalizedEmail,
      role,
      status: "active",
      provider: "google",
      googleId: payload.sub,
      picture: payload.picture,
      createdAt: new Date().toISOString()
    };
    db.users.push(user);
  } else {
    user.name = payload.name || user.name;
    user.provider = "google";
    user.googleId = payload.sub;
    user.picture = payload.picture;
    user.role = role;
  }

  if (user.status === "blocked") {
    return res.status(403).json({ message: "User is blocked" });
  }

  writeDb(db);
  res.json({ token: signToken(user), user: publicUser(user) });
});
