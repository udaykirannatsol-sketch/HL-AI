import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { unlinkSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { ConversationStore } from "../../src/services/conversation.service.js";

describe("ConversationStore", () => {
  let database: DatabaseSync;
  let store: ConversationStore;

  beforeEach(() => {
    database = new DatabaseSync(":memory:");
    store = new ConversationStore(database);
  });

  afterEach(() => {
    database.close();
  });

  it("persists turns, lists conversations, and deletes messages with the conversation", () => {
    const messageIds = store.saveTurn("chat-1", "First question", "First question", "Answer", "HL Tutor");
    store.saveTurn("chat-1", "Ignored later title", "Follow-up", "Follow-up answer", "HL Tutor");

    expect(store.rename("chat-1", "Renamed chat")).toBe(true);
    expect(store.saveFeedback("chat-1", messageIds.assistantMessageId, "positive", "Helpful")).toBe(true);
    expect(store.saveFeedback("chat-1", messageIds.assistantMessageId, "negative")).toBe(true);
    expect(store.saveFeedback("chat-1", messageIds.userMessageId, "positive")).toBe(false);
    expect(store.list()).toHaveLength(1);
    expect(store.get("chat-1")).toMatchObject({
      id: "chat-1",
      title: "Renamed chat",
      messages: [
        { role: "user", content: "First question", agent: null, feedback: null },
        { role: "assistant", content: "Answer", agent: "HL Tutor", feedback: "negative" },
        { role: "user", content: "Follow-up", agent: null },
        { role: "assistant", content: "Follow-up answer", agent: "HL Tutor" }
      ]
    });
    expect(store.rename("missing", "No chat")).toBe(false);

    expect(store.delete("chat-1")).toBe(true);
    expect(store.get("chat-1")).toBeNull();
    expect(database.prepare(
      "SELECT COUNT(*) AS count FROM messages WHERE conversation_id = ?"
    ).get("chat-1")).toMatchObject({ count: 0 });
    expect(store.delete("chat-1")).toBe(false);
  });

  it("rolls back both messages when saving a turn fails", () => {
    database.exec(`
      CREATE TRIGGER reject_assistant_message
      BEFORE INSERT ON messages
      WHEN NEW.role = 'assistant'
      BEGIN
        SELECT RAISE(FAIL, 'assistant message rejected');
      END;
    `);

    expect(() => store.saveTurn("chat-2", "Question", "Question", "Answer", "HL Tutor"))
      .toThrow("assistant message rejected");
    expect(store.list()).toEqual([]);
    expect(store.get("chat-2")).toBeNull();
  });

  it("keeps conversations after closing and reopening the database", () => {
    const databasePath = join(tmpdir(), `hl-ai-${randomUUID()}.sqlite`);
    const persistentDatabase = new DatabaseSync(databasePath);

    try {
      new ConversationStore(persistentDatabase)
        .saveTurn("durable-chat", "Question", "Question", "Answer", "HL Tutor");
      persistentDatabase.close();

      const reopenedDatabase = new DatabaseSync(databasePath);
      try {
        expect(new ConversationStore(reopenedDatabase).get("durable-chat")?.messages)
          .toHaveLength(2);
      } finally {
        reopenedDatabase.close();
      }
    } finally {
      unlinkSync(databasePath);
    }
  });
});
