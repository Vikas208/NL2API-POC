import express from "express";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import db from "../../db/client.js";
import { chatStream } from "../../ai/chat.js";

const router = express.Router();
const __dir = dirname(fileURLToPath(import.meta.url));
const sessions = new Map();

// Serve the HTML
router.get("/", (req, res) => {
  const html = readFileSync(join(__dir, "../public/index.html"), "utf-8");
  res.setHeader("Content-Type", "text/html");
  res.send(html);
});

// SSE stream endpoint
router.get("/stream", async (req, res) => {
  const { message, session_id } = req.query;

  if (!message || !session_id) {
    res.status(400).json({ error: "message and session_id are required" });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  const send = (event, data) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const orgResult = await db.query(
      `SELECT id, name FROM organisations LIMIT 1`,
    );
    if (orgResult.rows.length === 0) {
      send("error", { message: "No organisation found. Run ETL first." });
      res.end();
      return;
    }
    const { id: orgId, name: orgName } = orgResult.rows[0];

    if (!sessions.has(session_id)) sessions.set(session_id, []);
    const history = sessions.get(session_id);

    send("status", { message: "Thinking..." });

    await chatStream(orgId, orgName, history, message, {
      onToolCall: (tool, args) => send("tool_call", { tool, args }),
      onToolResult: (tool, result) => send("tool_result", { tool, result }),
      onToken: (text) => send("token", { text }),
      onDone: (fullReply, usage) => {
        history.push({ role: "user", content: message });
        history.push({ role: "assistant", content: fullReply });
        send("done", { usage });
        res.end();
      },
      onError: (err) => {
        send("error", { message: err.message });
        res.end();
      },
    });
  } catch (err) {
    send("error", { message: err.message });
    res.end();
  }
});

export default router;
