import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import TelegramBot from "node-telegram-bot-api";
import db from "./db.ts";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import multer from "multer";
import dotenv from "dotenv";
import fs from "fs";

dotenv.config();

const app = express();
const PORT = 3000;
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const ADMIN_PASSWORD = process.env.DASHBOARD_PASSWORD || "admin";
const JWT_SECRET = process.env.JWT_SECRET || "tele-secret";

// Ensure upload directory exists
const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

// Middleware
app.use(express.json());
const upload = multer({ dest: "uploads/" });

// Static uploads (protected or public? for now public for the dashboard preview)
app.use("/uploads", express.static("uploads"));

// Telegram Bot Logic
let bot: TelegramBot | null = null;

if (BOT_TOKEN) {
  bot = new TelegramBot(BOT_TOKEN, { polling: true });

  // Handle bot added to group
  bot.on("my_chat_member", (msg) => {
    const chat = msg.chat;
    const newMember = msg.new_chat_member;

    if (newMember.status === "member" || newMember.status === "administrator") {
      db.prepare("INSERT OR REPLACE INTO groups (id, title, type, is_active) VALUES (?, ?, ?, 1)")
        .run(chat.id.toString(), chat.title || "Unknown Group", chat.type);
      console.log(`Bot added to: ${chat.title} (${chat.id})`);
    } else if (newMember.status === "left" || newMember.status === "kicked") {
      db.prepare("UPDATE groups SET is_active = 0 WHERE id = ?").run(chat.id.toString());
      console.log(`Bot removed from: ${chat.id}`);
    }
  });

  // Also handle first messages as a fallback discovery method
  bot.on("message", (msg) => {
    if (msg.chat.type === "group" || msg.chat.type === "supergroup") {
        db.prepare("INSERT OR REPLACE INTO groups (id, title, type, is_active) VALUES (?, ?, ?, 1)")
        .run(msg.chat.id.toString(), msg.chat.title || "Unknown Group", msg.chat.type);
    }
  });
} else {
  console.warn("TELEGRAM_BOT_TOKEN not found in env. Bot features will be disabled.");
}

// Auth Middleware
const authenticate = (req: any, res: any, next: any) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ error: "Unauthorized" });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (e) {
    res.status(401).json({ error: "Invalid token" });
  }
};

// API Routes
app.post("/api/login", async (req, res) => {
  const { password } = req.body;
  if (password === ADMIN_PASSWORD) {
    const token = jwt.sign({ admin: true }, JWT_SECRET, { expiresIn: "7d" });
    res.json({ token });
  } else {
    res.status(401).json({ error: "Invalid password" });
  }
});

app.get("/api/stats", authenticate, (req, res) => {
  const groupCount = db.prepare("SELECT COUNT(*) as count FROM groups WHERE is_active = 1").get() as any;
  const recentBroadcasts = db.prepare("SELECT * FROM broadcasts ORDER BY sent_at DESC LIMIT 5").all();
  res.json({ groups: groupCount.count, recentBroadcasts });
});

app.get("/api/groups", authenticate, (req, res) => {
  const groups = db.prepare("SELECT * FROM groups ORDER BY added_at DESC").all();
  res.json(groups);
});

app.post("/api/broadcast", authenticate, upload.single("media"), async (req, res) => {
  if (!bot) return res.status(500).json({ error: "Bot not initialized" });

  const { message, type } = req.body;
  const file = req.file;

  const groups = db.prepare("SELECT id FROM groups WHERE is_active = 1").all() as any[];

  // Save broadcast record
  const result = db.prepare("INSERT INTO broadcasts (message, media_type, media_path) VALUES (?, ?, ?)")
    .run(message, type, file ? file.filename : null);
  const broadcastId = result.lastInsertRowid;

  res.json({ message: "Broadcast started", id: broadcastId, total: groups.length });

  // Async broadcasting
  for (const group of groups) {
    try {
      if (type === "text") {
        await bot.sendMessage(group.id, message);
      } else if (type === "photo" && file) {
        await bot.sendPhoto(group.id, file.path, { caption: message });
      } else if (type === "video" && file) {
        await bot.sendVideo(group.id, file.path, { caption: message });
      } else if (type === "document" && file) {
        await bot.sendDocument(group.id, file.path, { caption: message });
      }
      db.prepare("INSERT INTO broadcast_logs (broadcast_id, group_id, status) VALUES (?, ?, ?)")
        .run(broadcastId, group.id, "success");
    } catch (err: any) {
      console.error(`Failed to send to ${group.id}:`, err.message);
      db.prepare("INSERT INTO broadcast_logs (broadcast_id, group_id, status, error) VALUES (?, ?, ?, ?)")
        .run(broadcastId, group.id, "error", err.message);
    }
  }
});

app.delete("/api/groups/:id", authenticate, (req, res) => {
    db.prepare("DELETE FROM groups WHERE id = ?").run(req.params.id);
    res.json({ success: true });
});

// Vite Setup
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
