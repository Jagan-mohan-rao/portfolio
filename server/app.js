import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { corsOptions } from "./config/cors.js";
import { authRouter } from "./routes/auth.routes.js";
import { meRouter } from "./routes/me.routes.js";
import { messageRouter } from "./routes/message.routes.js";

export function createApp() {
  const app = express();

  app.use(helmet({
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" }
  }));
  app.use(cors(corsOptions));
  app.use(express.json({ limit: "1mb" }));
  app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 300 }));

  app.get("/api/health", (req, res) => {
    res.json({ ok: true, service: "Jagan Rao Portfolio API" });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/me", meRouter);
  app.use("/api/messages", messageRouter);

  return app;
}
