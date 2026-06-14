import { getModel } from "./client.js";
import { tools } from "./tools.js";
import { executeTool } from "./executor.js";
import { buildSystemPrompt } from "./prompt.js";

export async function chatStream(
  orgId,
  orgName,
  conversationHistory,
  userMessage,
  callbacks,
) {
  const { onToolCall, onToolResult, onToken, onDone, onError } = callbacks;

  try {
    const model = getModel();

    const geminiChat = model.startChat({
      systemInstruction: {
        parts: [{ text: buildSystemPrompt({ name: orgName }) }],
      },
      tools,
      history: conversationHistory.map((msg) => ({
        role: msg.role === "assistant" ? "model" : "user",
        parts: [{ text: msg.content }],
      })),
    });

    let currentMessage = userMessage;
    let fullReply = "";
    const MAX_ITER = 5;

    for (let i = 0; i < MAX_ITER; i++) {
      // Use sendMessageStream for token-by-token output
      const streamResult = await geminiChat.sendMessageStream(currentMessage);
      const toolCalls = [];
      fullReply = "";

      for await (const chunk of streamResult.stream) {
        // Check for function calls in this chunk
        const calls = chunk.functionCalls?.() ?? [];
        for (const call of calls) {
          toolCalls.push(call);
        }

        // Stream text tokens
        const text = chunk.text?.() ?? "";
        if (text) {
          fullReply += text;
          onToken(text);
        }
      }

      // If no tool calls, we're done
      if (toolCalls.length === 0) {
        onDone(fullReply, {});
        return;
      }

      // Execute tool calls
      const toolResponses = [];

      for (const call of toolCalls) {
        onToolCall(call.name, call.args);

        const result = await executeTool(orgId, call.name, call.args);
        onToolResult(call.name, result);

        toolResponses.push({
          functionResponse: {
            name: call.name,
            response: result,
          },
        });
      }

      // Feed results back for next iteration
      currentMessage = toolResponses;
    }

    onDone(fullReply, {});
  } catch (err) {
    onError(err);
  }
}
