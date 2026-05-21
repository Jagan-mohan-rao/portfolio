import { Router } from "express";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import multer from "multer";
import { readDbAsync, writeDbAsync } from "../db.js";
import { withUser } from "../middleware/auth.js";
import { decryptJson, encryptJson, requireRole } from "../security.js";
import { createRazorpayOrder, hasRazorpayConfig, verifyRazorpaySignature } from "../services/razorpay.js";
import { createId } from "../utils/id.js";

export const messageRouter = Router();
const uploadRoot = join(process.cwd(), "server", "data", "uploads");
if (!existsSync(uploadRoot)) mkdirSync(uploadRoot, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadRoot),
    filename: (req, file, cb) => cb(null, `${Date.now()}-${createId()}-${file.originalname}`)
  }),
  limits: { fileSize: 1024 * 1024 * 1024 }
});

function messageText(message) {
  if (message.encryptedText) {
    try {
      return decryptJson(message.encryptedText).text;
    } catch {
      return "[Encrypted message unavailable]";
    }
  }
  return message.text || "";
}

function publicMessage(message) {
  return {
    ...message,
    text: messageText(message),
    encryptedText: undefined
  };
}

function publicUpload(uploadItem, user) {
  if (!uploadItem) return null;
  let metadata = {};
  if (uploadItem.encryptedMetadata) {
    try {
      metadata = decryptJson(uploadItem.encryptedMetadata);
    } catch {
      metadata = {};
    }
  }

  return {
    id: uploadItem.id,
    conversationId: uploadItem.conversationId,
    senderId: uploadItem.senderId,
    senderRole: uploadItem.senderRole,
    originalName: metadata.originalName || uploadItem.originalName,
    mimeType: metadata.mimeType || uploadItem.mimeType,
    size: metadata.size || uploadItem.size,
    purpose: uploadItem.purpose,
    createdAt: uploadItem.createdAt,
    url: `/api/messages/uploads/${uploadItem.id}/download`
  };
}

function publicConversation(conversation, db) {
  const client = db.users.find((user) => user.id === conversation.clientId);
  const paymentRequests = (db.paymentRequests || []).filter((request) => request.conversationId === conversation.id);
  const uploads = (db.uploads || []).filter((item) => item.conversationId === conversation.id).map(publicUpload);
  const finalDeliveries = (db.finalDeliveries || []).filter((item) => item.conversationId === conversation.id).map(publicUpload);

  return {
    ...conversation,
    client: client ? {
      id: client.id,
      name: client.name,
      email: client.email,
      googleId: client.googleId,
      provider: client.provider
    } : null,
    messages: (conversation.messages || []).map(publicMessage),
    paymentRequests,
    uploads,
    finalDeliveries
  };
}

messageRouter.get("/", withUser, async (req, res) => {
  const db = await readDbAsync();
  const conversations = req.user.role === "admin"
    ? db.conversations || []
    : (db.conversations || []).filter((conversation) => conversation.clientId === req.user.id);

  res.json({ conversations: conversations.map((conversation) => publicConversation(conversation, db)) });
});

messageRouter.get("/analytics/summary", withUser, requireRole("admin"), async (req, res) => {
  const db = await readDbAsync();
  const paidPayments = (db.paymentRequests || []).filter((payment) => payment.status === "paid");
  const earnings = paidPayments.reduce((total, payment) => total + Number(payment.amount || 0), 0);
  const clientIds = new Set((db.conversations || []).map((conversation) => conversation.clientId));
  const edits = (db.finalDeliveries || []).length;
  const firstPayment = paidPayments
    .map((payment) => new Date(payment.paidAt || payment.createdAt))
    .sort((a, b) => a - b)[0];
  const months = firstPayment
    ? Math.max(1, (new Date().getFullYear() - firstPayment.getFullYear()) * 12 + (new Date().getMonth() - firstPayment.getMonth()) + 1)
    : 1;
  const avgMonthlyIncome = Math.round(earnings / months);
  const pendingFinals = (db.finalDeliveries || []).filter((delivery) => delivery.locked).length;
  const quotes = [
    "Small edits every day become a strong portfolio.",
    "Your consistency is your real cinematic effect.",
    "Every client chat is a chance to understand the story better.",
    "Clean delivery, clear pricing, and steady practice compound fast."
  ];
  const suggestions = [
    clientIds.size < 5 ? "Ask recent clients for referrals and testimonials." : "Create a premium package for repeat clients.",
    pendingFinals ? "Follow up on pending final-payment deliveries." : "Use this week to publish one new Vimeo case study.",
    avgMonthlyIncome < 25000 ? "Offer a 3-reel starter package to improve monthly predictability." : "Track which edit type has the highest margin."
  ];

  res.json({
    analytics: {
      earnings,
      clients: clientIds.size,
      edits,
      avgMonthlyIncome,
      pendingFinals,
      suggestions,
      quote: quotes[Math.floor(Math.random() * quotes.length)]
    }
  });
});

messageRouter.post("/", withUser, async (req, res) => {
  const text = String(req.body.text || "").trim();
  const topic = String(req.body.topic || "Project enquiry").trim();

  if (!text) return res.status(400).json({ message: "Message is required." });
  if (text.length > 2000) return res.status(400).json({ message: "Message is too long." });

  const db = await readDbAsync();
  db.conversations ||= [];
  let conversation = db.conversations.find((item) => item.clientId === req.user.id && item.status === "open");

  if (!conversation) {
    conversation = {
      id: createId(),
      clientId: req.user.id,
      topic,
      status: "open",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: []
    };
    db.conversations.push(conversation);
  }

  conversation.topic = topic || conversation.topic;
  conversation.updatedAt = new Date().toISOString();
  conversation.messages.push({
    id: createId(),
    senderId: req.user.id,
    senderRole: req.user.role,
    encryptedText: encryptJson({ text }),
    createdAt: new Date().toISOString()
  });

  await writeDbAsync(db);
  res.status(201).json({ conversation: publicConversation(conversation, db) });
});

messageRouter.post("/:id/reply", withUser, requireRole("admin"), async (req, res) => {
  const text = String(req.body.text || "").trim();
  if (!text) return res.status(400).json({ message: "Reply is required." });

  const db = await readDbAsync();
  const conversation = (db.conversations || []).find((item) => item.id === req.params.id);
  if (!conversation) return res.status(404).json({ message: "Conversation not found." });

  conversation.status = "open";
  conversation.updatedAt = new Date().toISOString();
  conversation.messages.push({
    id: createId(),
    senderId: req.user.id,
    senderRole: "admin",
    encryptedText: encryptJson({ text }),
    createdAt: new Date().toISOString()
  });

  await writeDbAsync(db);
  res.json({ conversation: publicConversation(conversation, db) });
});

messageRouter.patch("/:id/status", withUser, requireRole("admin"), async (req, res) => {
  const status = String(req.body.status || "");
  if (!["open", "closed"].includes(status)) {
    return res.status(400).json({ message: "Status must be open or closed." });
  }

  const db = await readDbAsync();
  const conversation = (db.conversations || []).find((item) => item.id === req.params.id);
  if (!conversation) return res.status(404).json({ message: "Conversation not found." });

  conversation.status = status;
  conversation.updatedAt = new Date().toISOString();
  await writeDbAsync(db);
  res.json({ conversation: publicConversation(conversation, db) });
});

messageRouter.post("/:id/payment-requests", withUser, requireRole("admin"), async (req, res) => {
  const amount = Number(req.body.amount);
  const description = String(req.body.description || "").trim();
  const milestone = String(req.body.milestone || "advance");
  const dueDate = String(req.body.dueDate || "").trim();

  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ message: "Enter a valid amount." });
  }

  if (!["advance", "remaining"].includes(milestone)) {
    return res.status(400).json({ message: "Milestone must be advance or remaining." });
  }

  const db = await readDbAsync();
  const conversation = (db.conversations || []).find((item) => item.id === req.params.id);
  if (!conversation) return res.status(404).json({ message: "Conversation not found." });

  db.paymentRequests ||= [];
  const request = {
    id: createId(),
    conversationId: conversation.id,
    clientId: conversation.clientId,
    amount,
    description,
    milestone,
    dueDate,
    provider: hasRazorpayConfig() ? "razorpay" : "upi",
    upiId: process.env.UPI_ID || "jaganrao.1008@upi",
    status: "requested",
    createdAt: new Date().toISOString()
  };

  if (hasRazorpayConfig()) {
    const order = await createRazorpayOrder({
      amount,
      receipt: request.id,
      notes: { conversationId: conversation.id, milestone }
    });
    request.razorpayOrderId = order.id;
    request.razorpayOrder = order;
    request.key = process.env.RAZORPAY_KEY_ID;
  }

  db.paymentRequests.push(request);
  conversation.updatedAt = new Date().toISOString();
  conversation.messages.push({
    id: createId(),
    senderId: req.user.id,
    senderRole: "admin",
    encryptedText: encryptJson({ text: `${milestone === "advance" ? "Advance" : "Remaining"} payment request: Rs ${amount}${description ? ` for ${description}` : ""}.` }),
    createdAt: new Date().toISOString()
  });

  await writeDbAsync(db);
  res.status(201).json({ paymentRequest: request, conversation: publicConversation(conversation, db) });
});

messageRouter.patch("/payment-requests/:id", withUser, async (req, res) => {
  const status = String(req.body.status || "");
  if (!["requested", "processing", "paid", "failed", "cancelled"].includes(status)) {
    return res.status(400).json({ message: "Invalid payment status." });
  }

  const db = await readDbAsync();
  const request = (db.paymentRequests || []).find((item) => item.id === req.params.id);
  if (!request) return res.status(404).json({ message: "Payment request not found." });
  if (req.user.role !== "admin" && request.clientId !== req.user.id) {
    return res.status(403).json({ message: "Access denied." });
  }

  request.status = status;
  if (req.body.transactionId) request.transactionId = String(req.body.transactionId);
  if (req.body.failureReason) request.failureReason = String(req.body.failureReason);
  if (status === "paid") request.paidAt = new Date().toISOString();
  request.updatedAt = new Date().toISOString();
  await writeDbAsync(db);
  res.json({ paymentRequest: request });
});

messageRouter.post("/payment-requests/:id/verify", withUser, async (req, res) => {
  const db = await readDbAsync();
  const request = (db.paymentRequests || []).find((item) => item.id === req.params.id);
  if (!request) return res.status(404).json({ message: "Payment request not found." });
  if (req.user.role !== "admin" && request.clientId !== req.user.id) {
    return res.status(403).json({ message: "Access denied." });
  }

  if (request.provider === "razorpay") {
    const valid = verifyRazorpaySignature({
      orderId: req.body.razorpay_order_id,
      paymentId: req.body.razorpay_payment_id,
      signature: req.body.razorpay_signature
    });
    if (!valid) return res.status(400).json({ message: "Invalid Razorpay signature." });
    request.razorpayPaymentId = req.body.razorpay_payment_id;
  }

  request.status = "paid";
  request.paidAt = new Date().toISOString();
  await writeDbAsync(db);
  res.json({ paymentRequest: request });
});

messageRouter.post("/:id/uploads", withUser, upload.single("file"), async (req, res) => {
  const db = await readDbAsync();
  const conversation = (db.conversations || []).find((item) => item.id === req.params.id);
  if (!conversation) return res.status(404).json({ message: "Conversation not found." });
  if (req.user.role !== "admin" && conversation.clientId !== req.user.id) {
    return res.status(403).json({ message: "Access denied." });
  }
  if (!req.file) return res.status(400).json({ message: "File is required." });

  db.uploads ||= [];
  const uploadItem = {
    id: createId(),
    conversationId: conversation.id,
    senderId: req.user.id,
    senderRole: req.user.role,
    purpose: String(req.body.purpose || "requirement"),
    storedName: req.file.filename,
    path: req.file.path,
    encryptedMetadata: encryptJson({
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size
    }),
    createdAt: new Date().toISOString()
  };

  db.uploads.push(uploadItem);
  conversation.updatedAt = new Date().toISOString();
  conversation.messages.push({
    id: createId(),
    senderId: req.user.id,
    senderRole: req.user.role,
    encryptedText: encryptJson({ text: `Shared file: ${req.file.originalname}` }),
    uploadId: uploadItem.id,
    createdAt: new Date().toISOString()
  });

  await writeDbAsync(db);
  res.status(201).json({ upload: publicUpload(uploadItem), conversation: publicConversation(conversation, db) });
});

messageRouter.post("/:id/final-delivery", withUser, requireRole("admin"), upload.single("file"), async (req, res) => {
  const db = await readDbAsync();
  const conversation = (db.conversations || []).find((item) => item.id === req.params.id);
  if (!conversation) return res.status(404).json({ message: "Conversation not found." });
  if (!req.file) return res.status(400).json({ message: "Final edit file is required." });

  const payments = (db.paymentRequests || []).filter((item) => item.conversationId === conversation.id);
  const advancePaid = payments.some((item) => item.milestone === "advance" && item.status === "paid");
  const remainingPaid = payments.some((item) => item.milestone === "remaining" && item.status === "paid");

  db.finalDeliveries ||= [];
  const delivery = {
    id: createId(),
    conversationId: conversation.id,
    senderId: req.user.id,
    senderRole: "admin",
    purpose: "final-edit",
    storedName: req.file.filename,
    path: req.file.path,
    locked: !(advancePaid && remainingPaid),
    encryptedMetadata: encryptJson({
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size
    }),
    createdAt: new Date().toISOString()
  };

  db.finalDeliveries.push(delivery);
  conversation.updatedAt = new Date().toISOString();
  conversation.messages.push({
    id: createId(),
    senderId: req.user.id,
    senderRole: "admin",
    encryptedText: encryptJson({ text: delivery.locked ? "Final edit uploaded. It will unlock after full payment." : "Final edit delivered and unlocked." }),
    uploadId: delivery.id,
    createdAt: new Date().toISOString()
  });

  await writeDbAsync(db);
  res.status(201).json({ delivery: publicUpload(delivery), conversation: publicConversation(conversation, db) });
});

messageRouter.get("/uploads/:id/download", withUser, async (req, res) => {
  const db = await readDbAsync();
  const item = [...(db.uploads || []), ...(db.finalDeliveries || [])].find((uploadItem) => uploadItem.id === req.params.id);
  if (!item) return res.status(404).json({ message: "File not found." });
  const conversation = (db.conversations || []).find((entry) => entry.id === item.conversationId);
  if (!conversation) return res.status(404).json({ message: "Conversation not found." });
  if (req.user.role !== "admin" && conversation.clientId !== req.user.id) {
    return res.status(403).json({ message: "Access denied." });
  }

  if (item.purpose === "final-edit" && req.user.role !== "admin") {
    const payments = (db.paymentRequests || []).filter((payment) => payment.conversationId === conversation.id);
    const fullyPaid = payments.some((payment) => payment.milestone === "advance" && payment.status === "paid")
      && payments.some((payment) => payment.milestone === "remaining" && payment.status === "paid");
    if (!fullyPaid) return res.status(402).json({ message: "Final edit unlocks after full payment." });
  }

  const publicItem = publicUpload(item);
  res.download(item.path, publicItem.originalName);
});
