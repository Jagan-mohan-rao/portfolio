import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { MongoClient } from "mongodb";

const dbPath = join(process.cwd(), "server", "data", "db.json");
let mongoClient;
let mongoDatabase;

function hasMongoConfig() {
  return Boolean(process.env.MONGODB_URI);
}

async function getMongoDatabase() {
  if (!hasMongoConfig()) return null;
  if (mongoDatabase) return mongoDatabase;

  mongoClient = new MongoClient(process.env.MONGODB_URI);
  await mongoClient.connect();
  mongoDatabase = mongoClient.db(process.env.MONGODB_DB || "jagan_rao_portfolio");
  return mongoDatabase;
}

export async function ensureDatabase() {
  const mongo = await getMongoDatabase();
  if (mongo) {
    const existing = await mongo.collection("appState").findOne({ id: "main" });
    if (existing) return;
    await mongo.collection("appState").insertOne({ id: "main", ...initialDb() });
    return;
  }

  if (existsSync(dbPath)) return;
  mkdirSync(dirname(dbPath), { recursive: true });

  writeFileSync(dbPath, JSON.stringify(initialDb(), null, 2));
}

function initialDb() {
  return {
    users: [
      {
        id: "admin-1",
        name: "Jagan Rao",
        email: "jaganrao.1008@gmail.com",
        role: "admin",
        status: "active",
        provider: "admin-seed",
        createdAt: new Date().toISOString()
      }
    ],
    portfolio: {
      name: "Jagan Rao",
      title: "Freelance Video Editor",
      location: "India",
      availability: "Available now",
      behanceUrl: "https://www.behance.net/gallery/238100589/PORTFOLIO-VIDEO-EDITOR-JAGAN-RAO",
      tools: ["Premiere Pro", "CapCut", "DaVinci Resolve", "After Effects"],
      services: ["Short-form reels", "YouTube edits", "Wedding highlights", "Color correction", "Motion graphics", "Graphic design"],
      projects: []
    },
    conversations: [],
    paymentRequests: [],
    uploads: [],
    finalDeliveries: []
  };
}

export function readDb() {
  return JSON.parse(readFileSync(dbPath, "utf8"));
}

export function writeDb(db) {
  writeFileSync(dbPath, JSON.stringify(db, null, 2));
}

export async function readDbAsync() {
  const mongo = await getMongoDatabase();
  if (!mongo) return readDb();
  const state = await mongo.collection("appState").findOne({ id: "main" });
  if (!state) return initialDb();
  const { _id, id, ...db } = state;
  return db;
}

export async function writeDbAsync(db) {
  const mongo = await getMongoDatabase();
  if (!mongo) return writeDb(db);
  await mongo.collection("appState").updateOne(
    { id: "main" },
    { $set: { ...db, id: "main", updatedAt: new Date().toISOString() } },
    { upsert: true }
  );
}
