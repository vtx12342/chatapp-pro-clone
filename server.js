import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import fetch from "node-fetch";
import multer from "multer";
import { v2 as cloudinary } from "cloudinary";
import { CloudinaryStorage } from "multer-storage-cloudinary";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// MongoDB
mongoose.connect(process.env.MONGO_URI);

// Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUD_NAME,
  api_key: process.env.API_KEY,
  api_secret: process.env.API_SECRET
});

// Models
const User = mongoose.model("User", { username: String, password: String });
const Chat = mongoose.model("Chat", { userId: String, messages: Array });

// Upload configs
const imageStorage = new CloudinaryStorage({
  cloudinary,
  params: { folder: "chatapp/images", resource_type: "image" }
});

const videoStorage = new CloudinaryStorage({
  cloudinary,
  params: { folder: "chatapp/videos", resource_type: "video" }
});

const uploadImage = multer({ storage: imageStorage });
const uploadVideo = multer({ storage: videoStorage });

// LOGIN
app.post("/login", async (req, res) => {
  const { username, password } = req.body;

  let user = await User.findOne({ username });
  if (!user) user = await User.create({ username, password });

  if (user.password !== password) {
    return res.status(401).json({ error: "Senha incorreta" });
  }

  res.json({ userId: user._id });
});

// CHAT IA
app.post("/chat", async (req, res) => {
  const { message, userId } = req.body;

  let chat = await Chat.findOne({ userId });
  if (!chat) chat = await Chat.create({ userId, messages: [] });

  chat.messages.push({ role: "user", content: message });

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.ANTHROPIC_KEY,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 800,
      messages: chat.messages
    })
  });

  const data = await response.json();
  const reply = data.content?.[0]?.text || "Erro";

  chat.messages.push({ role: "assistant", content: reply });
  await chat.save();

  res.json({ reply });
});

// UPLOAD IMAGE
app.post("/upload-image", uploadImage.single("image"), async (req, res) => {
  res.json({ imageUrl: req.file.path });
});

// UPLOAD VIDEO
app.post("/upload-video", uploadVideo.single("video"), async (req, res) => {
  res.json({ videoUrl: req.file.path });
});

app.listen(3000, () => console.log("Servidor rodando 🚀"));