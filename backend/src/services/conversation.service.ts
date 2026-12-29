import { DatabaseSync } from "node:sqlite";
import { getDatabase } from "../database/connection.js";

export type ConversationMessage = {
  id: number;
  role: "user" | "assistant";
  content: string;
  agent: string | null;
  feedback: "positive" | "negative" | null;
  createdAt: string;
};

export type ConversationSummary = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
};

type ConversationRow = {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
};

type MessageRow = {
  id: number;
  role: "user" | "assistant";
  content: string;
  agent: string | null;
  feedback: "positive" | "negative" | null;
  created_at: string;
};

export class ConversationStore {
  constructor(private readonly database: DatabaseSync) {
    this.database.exec("PRAGMA foreign_keys = ON");
    this.database.exec(`
      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
        content TEXT NOT NULL,
        agent TEXT,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS messages_conversation_id_id
        ON messages (conversation_id, id);

      CREATE TABLE IF NOT EXISTS message_feedback (
        message_id INTEGER PRIMARY KEY REFERENCES messages(id) ON DELETE CASCADE,
        rating TEXT NOT NULL CHECK (rating IN ('positive', 'negative')),
        note TEXT,
        updated_at TEXT NOT NULL
      );
    `);
  }

  saveTurn(
    id: string,
    title: string,
    userContent: string,
    assistantContent: string,
    agent: string
  ): { userMessageId: number; assistantMessageId: number } {
    const now = new Date().toISOString();
    const insertMessage = this.database.prepare(
      `INSERT INTO messages (conversation_id, role, content, agent, created_at)
       VALUES (?, ?, ?, ?, ?)`
    );

    this.database.exec("BEGIN IMMEDIATE");
    try {
      const conversation = this.database.prepare(
        "SELECT id FROM conversations WHERE id = ?"
      ).get(id);

      if (conversation) {
        this.database.prepare(
          "UPDATE conversations SET updated_at = ? WHERE id = ?"
        ).run(now, id);
      } else {
        this.database.prepare(
          `INSERT INTO conversations (id, title, created_at, updated_at)
           VALUES (?, ?, ?, ?)`
        ).run(id, title, now, now);
      }

      const userMessageId = Number(insertMessage.run(id, "user", userContent, null, now).lastInsertRowid);
      const assistantMessageId = Number(insertMessage.run(
        id,
        "assistant",
        assistantContent,
        agent,
        now
      ).lastInsertRowid);
      this.database.exec("COMMIT");
      return { userMessageId, assistantMessageId };
    } catch (error) {
      this.database.exec("ROLLBACK");
      throw error;
    }
  }

  list(): ConversationSummary[] {
    const rows = this.database.prepare(
      `SELECT id, title, created_at, updated_at
       FROM conversations
       ORDER BY updated_at DESC
       LIMIT 100`
    ).all() as ConversationRow[];

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }));
  }

  get(id: string): (ConversationSummary & { messages: ConversationMessage[] }) | null {
    const row = this.database.prepare(
      `SELECT id, title, created_at, updated_at
       FROM conversations
       WHERE id = ?`
    ).get(id) as ConversationRow | undefined;

    if (!row) {
      return null;
    }

    const rows = this.database.prepare(
      `SELECT messages.id, messages.role, messages.content, messages.agent,
              messages.created_at, message_feedback.rating AS feedback
       FROM messages
       LEFT JOIN message_feedback ON message_feedback.message_id = messages.id
       WHERE messages.conversation_id = ?
       ORDER BY messages.id`
    ).all(id) as MessageRow[];

    return {
      id: row.id,
      title: row.title,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      messages: rows.map((message) => ({
        id: message.id,
        role: message.role,
        content: message.content,
        agent: message.agent,
        feedback: message.feedback,
        createdAt: message.created_at
      }))
    };
  }

  rename(id: string, title: string): boolean {
    return this.database.prepare(
      "UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?"
    ).run(title, new Date().toISOString(), id).changes > 0;
  }

  saveFeedback(
    conversationId: string,
    messageId: number,
    rating: "positive" | "negative",
    note?: string
  ): boolean {
    const message = this.database.prepare(
      "SELECT id FROM messages WHERE id = ? AND conversation_id = ? AND role = 'assistant'"
    ).get(messageId, conversationId);
    if (!message) {
      return false;
    }

    this.database.prepare(
      `INSERT INTO message_feedback (message_id, rating, note, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(message_id) DO UPDATE SET
         rating = excluded.rating,
         note = excluded.note,
         updated_at = excluded.updated_at`
    ).run(messageId, rating, note ?? null, new Date().toISOString());
    return true;
  }

  delete(id: string): boolean {
    return this.database.prepare(
      "DELETE FROM conversations WHERE id = ?"
    ).run(id).changes > 0;
  }
}

let conversationStore: ConversationStore | undefined;

export function getConversationStore(): ConversationStore {
  if (!conversationStore) {
    conversationStore = new ConversationStore(getDatabase());
  }

  return conversationStore;
}
