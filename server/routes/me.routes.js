import { Router } from "express";
import { withUser } from "../middleware/auth.js";
import { publicUser } from "../security.js";

export const meRouter = Router();

meRouter.get("/", withUser, (req, res) => {
  res.json({ user: publicUser(req.user) });
});
