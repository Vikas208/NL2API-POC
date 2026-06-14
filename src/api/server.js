import express from "express";
import cors from "cors";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import chatRoutes from "./routes/chat.js";

const app = express();
const __dir = dirname(fileURLToPath(import.meta.url));

app.use(cors());
app.use(express.json());

// Mount chat (serves HTML at / and SSE at /chat/stream)
app.use("/chat", chatRoutes);

// Redirect root to chat UI
app.get("/", (req, res) => res.redirect("/chat"));

app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\nBI Platform running at http://localhost:${PORT}`);
});
