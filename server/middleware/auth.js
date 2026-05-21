import { readDb } from "../db.js";
import { adminEmails } from "../config/admins.js";
import { requireAuth } from "../security.js";

export const withUser = [
  requireAuth,
  (req, res, next) => {
    const db = readDb();
    const user = db.users.find((item) => item.id === req.auth.sub);

    if (!user || user.status === "blocked") {
      return res.status(403).json({ message: "User is blocked or missing" });
    }

    if (adminEmails().includes(String(user.email || "").toLowerCase())) {
      user.role = "admin";
    }

    req.user = user;
    next();
  }
];
