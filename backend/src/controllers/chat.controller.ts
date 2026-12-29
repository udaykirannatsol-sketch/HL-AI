import type { Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { generateAIResponse } from "../services/ai/ai.service.js";
import { agentList, getAgent } from "../services/agents/orchestrator.service.js";
import { getConversationStore } from "../services/conversation.service.js";

const chatRequestSchema = z.object({
  message: z.string().trim().min(1).max(12000),
  agentId: z.string().trim().min(1).max(64).optional(),
  conversationId: z.string().trim().min(1).max(128).optional(),
  history: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().max(12000)
  })).max(12).optional()
});

export async function chatController(req: Request, res: Response) {
  try {
    const parsedBody = chatRequestSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({
        success: false,
        message: parsedBody.error.issues[0]?.message ?? "Invalid chat request."
      });
      return;
    }

    const body = parsedBody.data;
    const message = body.message;

    if (body.agentId && !agentList.some((agent) => agent.id === body.agentId)) {
      res.status(400).json({
        success: false,
        message: "Unknown agent ID."
      });
      return;
    }

    const agent = getAgent(body.agentId, message);
    const conversationId = body.conversationId?.trim() || randomUUID();

    const history = body.history ?? [];

    const reply = await generateAIResponse([
      {
        role: "system",
        content: `You are HL AI, working as ${agent.name}. ${agent.instruction} Be helpful, honest and clear. If the user writes in Telugu or Tanglish, respond in the same language style. Never claim an external action was completed unless a connected tool actually completed it.`
      },
      ...history,
      { role: "user", content: message }
    ]);

    let messageIds: { userMessageId: number; assistantMessageId: number };
    try {
      messageIds = getConversationStore().saveTurn(
        conversationId,
        message.slice(0, 80),
        message,
        reply,
        agent.name
      );
    } catch (error) {
      console.error("HL AI conversation storage error:", error);
      res.status(500).json({
        success: false,
        message: "The AI response was generated, but the conversation could not be saved."
      });
      return;
    }

    res.status(200).json({
      success: true,
      conversationId,
      messageIds,
      agent: {
        id: agent.id,
        name: agent.name
      },
      reply,
      model: process.env.OLLAMA_MODEL || "qwen2.5:3b"
    });
  } catch (error) {
    const message = error instanceof Error
      ? error.message
      : "Unexpected AI service error.";

    console.error("HL AI chat error:", error);

    res.status(503).json({
      success: false,
      message
    });
  }
}
