import { Router } from "express";
import { chatController } from "../controllers/chat.controller.js";
import { getConversationStore } from "../services/conversation.service.js";

const router = Router();

router.get("/conversations", (_req, res, next) => {
  try {
    res.json({
      success: true,
      conversations: getConversationStore().list()
    });
  } catch (error) {
    next(error);
  }
});

router.get("/conversations/:id", (req, res, next) => {
  try {
    const conversation = getConversationStore().get(req.params.id);
    if (!conversation) {
      res.status(404).json({
        success: false,
        message: "Conversation not found."
      });
      return;
    }

    res.json({ success: true, conversation });
  } catch (error) {
    next(error);
  }
});

router.patch("/conversations/:id", (req, res, next) => {
  const title = req.body?.title;
  if (typeof title !== "string" || title.trim().length === 0 || title.trim().length > 120) {
    res.status(400).json({
      success: false,
      message: "Conversation title must contain between 1 and 120 characters."
    });
    return;
  }

  try {
    const renamed = getConversationStore().rename(req.params.id, title.trim());
    if (!renamed) {
      res.status(404).json({
        success: false,
        message: "Conversation not found."
      });
      return;
    }

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

router.put("/conversations/:id/messages/:messageId/feedback", (req, res, next) => {
  const messageId = Number(req.params.messageId);
  const body = req.body as { rating?: unknown; note?: unknown } | null;
  const rating = body?.rating;
  const note = body?.note;

  if (
    !Number.isSafeInteger(messageId) ||
    messageId <= 0 ||
    (rating !== "positive" && rating !== "negative") ||
    (note !== undefined && (typeof note !== "string" || note.length > 1000))
  ) {
    res.status(400).json({
      success: false,
      message: "Feedback requires a valid message ID, rating, and optional note up to 1000 characters."
    });
    return;
  }

  try {
    const saved = getConversationStore().saveFeedback(
      req.params.id,
      messageId,
      rating,
      typeof note === "string" ? note.trim() : undefined
    );
    if (!saved) {
      res.status(404).json({
        success: false,
        message: "Assistant message not found in this conversation."
      });
      return;
    }

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

router.delete("/conversations/:id", (req, res, next) => {
  try {
    const deleted = getConversationStore().delete(req.params.id);
    if (!deleted) {
      res.status(404).json({
        success: false,
        message: "Conversation not found."
      });
      return;
    }

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

router.post("/", chatController);

export default router;
