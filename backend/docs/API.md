# HL AI Backend API

The local API listens on `http://127.0.0.1:5000` by default and only allows the Vite localhost origins unless `CORS_ORIGINS` is configured. Chat exchanges are stored in SQLite at `backend/storage/hl-ai.sqlite`; set `HL_AI_DATABASE_PATH` to use another file. SQLite uses Node's built-in `node:sqlite` API and requires Node.js 22.5 or newer (experimental in Node 22).

## Health

`GET /api/health` returns the backend and Ollama readiness. It reports `status: "degraded"` when Ollama cannot be reached or the configured model is not installed; `ollama.status` indicates server connectivity and `ollama.modelAvailable` indicates whether the configured model is present. The endpoint remains available so the frontend can show backend health accurately.

## Chat

`POST /api/chat`

```json
{
  "message": "Explain arrays",
  "agentId": "tutor",
  "conversationId": "optional-client-id",
  "history": [
    { "role": "user", "content": "Earlier question" },
    { "role": "assistant", "content": "Earlier answer" }
  ]
}
```

`message` is required and limited to 12,000 characters. `agentId` is optional; when omitted, the request is automatically routed to one of the 18 registered agent personas. `history` is limited to the last 12 user/assistant messages. The response includes the generated `conversationId`, persisted user/assistant message IDs, selected agent, reply, and model.

## Conversations

- `GET /api/chat/conversations` lists the 100 most recently updated conversations.
- `GET /api/chat/conversations/:id` loads a conversation and its messages.
- `PATCH /api/chat/conversations/:id` renames a conversation with `{ "title": "New title" }` (1–120 characters).
- `DELETE /api/chat/conversations/:id` deletes the conversation and its messages.
- `PUT /api/chat/conversations/:id/messages/:messageId/feedback` stores `{ "rating": "positive" | "negative", "note"?: "..." }` for an assistant message.

Conversation IDs are opaque strings. A chat request without a `conversationId` creates one and returns it; send that ID on subsequent requests to continue the same persisted conversation.