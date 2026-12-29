import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, ArrowUp, AudioLines, Bot, Check, ChevronDown, CircleHelp,
  Download, FileText, Globe2, Image, Menu, MessageSquare, Mic, MoreHorizontal,
  Paperclip, Plus, Search, Settings, ShieldCheck, Sparkles,
  Pencil, ThumbsDown, ThumbsUp, Trash2, UserRound, X, Zap, FolderOpen, Brain, CalendarDays, Languages,
  Mail, BarChart3, GraduationCap, Workflow, MapPin, Phone, Lock
} from "lucide-react";
import "./App.css";

type Agent = {
  id: string;
  name: string;
  description: string;
  icon: typeof Bot;
};

type ChatMessage = {
  id: number;
  role: "user" | "assistant";
  text: string;
  agent?: string;
  attachments?: string[];
  backendMessageId?: number;
  feedback?: "positive" | "negative";
};

type Chat = {
  id: number;
  title: string;
  messages: ChatMessage[];
  backendConversationId?: string | number;
};

const agents: Agent[] = [
  { id: "research", name: "HL Researcher", description: "Internet research", icon: Globe2 },
  { id: "automation", name: "HL Automation", description: "App automation", icon: Zap },
  { id: "memory", name: "HL Memory", description: "Memory & chat history", icon: Brain },
  { id: "creator", name: "HL Creator", description: "Image & video creation", icon: Image },
  { id: "translator", name: "HL Translator", description: "Language translation", icon: Languages },
  { id: "planner", name: "HL Planner", description: "Tasks & reminders", icon: CalendarDays },
  { id: "security", name: "HL Security", description: "Security & privacy", icon: ShieldCheck },
  { id: "analyst", name: "HL Analyst", description: "Data analysis", icon: BarChart3 },
  { id: "tutor", name: "HL Tutor", description: "Learning & education", icon: GraduationCap },
  { id: "communicator", name: "HL Communicator", description: "Messages & emails", icon: Mail },
  { id: "audio", name: "HL Audio", description: "Audio processing", icon: AudioLines },
  { id: "documents", name: "HL Documents", description: "PDF, Word & Excel", icon: FileText },
  { id: "workflow", name: "HL Workflow", description: "Workflow automation", icon: Workflow },
  { id: "business", name: "HL Business", description: "Business intelligence", icon: Activity },
  { id: "navigator", name: "HL Navigator", description: "Maps & navigation", icon: MapPin },
  { id: "system", name: "HL System", description: "System monitoring", icon: Lock },
  { id: "orchestrator", name: "HL Orchestrator", description: "Manage all agents", icon: Bot },
  { id: "call", name: "HL Call Assistant", description: "Consent-based call support", icon: Phone }
];

const initialMessage: ChatMessage = {
  id: 1,
  role: "assistant",
  text: "Hello! I'm HL AI. Ask me anything, or describe what you want to create. Requests are sent to the backend, and the routed agent may be included in the response.",
  agent: "HL Orchestrator"
};

const CHAT_STORAGE_KEY = "hl-ai:conversations:v1";
const ACTIVE_CHAT_STORAGE_KEY = "hl-ai:active-conversation";

type BackendStatus = "checking" | "ready" | "degraded" | "offline";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isChatMessage(value: unknown): value is ChatMessage {
  if (!isRecord(value)) return false;

  return Number.isSafeInteger(value.id) &&
    Number(value.id) > 0 &&
    (value.role === "user" || value.role === "assistant") &&
    typeof value.text === "string" &&
    (value.agent === undefined || typeof value.agent === "string") &&
    (value.attachments === undefined ||
      (Array.isArray(value.attachments) && value.attachments.every((file) => typeof file === "string"))) &&
    (value.backendMessageId === undefined ||
      (Number.isSafeInteger(value.backendMessageId) && Number(value.backendMessageId) > 0)) &&
    (value.feedback === undefined || value.feedback === "positive" || value.feedback === "negative");
}

function isChat(value: unknown): value is Chat {
  if (!isRecord(value)) return false;

  return Number.isSafeInteger(value.id) &&
    Number(value.id) > 0 &&
    typeof value.title === "string" &&
    Array.isArray(value.messages) &&
    value.messages.every(isChatMessage) &&
    (value.backendConversationId === undefined ||
      (typeof value.backendConversationId === "string" && value.backendConversationId.length > 0) ||
      (Number.isSafeInteger(value.backendConversationId) && Number(value.backendConversationId) > 0));
}

function loadChats(): { chats: Chat[]; warning?: string } {
  const welcome = [{ id: 1, title: "Welcome to HL AI", messages: [initialMessage] }];
  try {
    const stored = localStorage.getItem(CHAT_STORAGE_KEY);
    if (!stored) return { chats: welcome };

    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) {
      return { chats: welcome, warning: "Saved chat history is invalid; a fresh conversation was opened." };
    }

    const chats = parsed.filter(isChat);
    if (chats.length === 0) {
      return { chats: welcome, warning: "No valid saved chats were found; a fresh conversation was opened." };
    }

    return {
      chats,
      ...(chats.length !== parsed.length
        ? { warning: "Some invalid saved conversations were skipped." }
        : {})
    };
  } catch (error) {
    return {
      chats: welcome,
      warning: error instanceof SyntaxError
        ? "Saved chat history could not be parsed; a fresh conversation was opened."
        : "Browser storage is unavailable; chat history will remain in memory."
    };
  }
}

function App() {
  const [loadedChats] = useState(loadChats);
  const [chats, setChats] = useState<Chat[]>(loadedChats.chats);
  const [activeChatId, setActiveChatId] = useState(() => {
    try {
      const stored = Number(localStorage.getItem(ACTIVE_CHAT_STORAGE_KEY));
      return Number.isSafeInteger(stored) && chats.some((chat) => chat.id === stored)
        ? stored
        : chats[0].id;
    } catch {
      return chats[0].id;
    }
  });
  const [prompt, setPrompt] = useState("");
  const [search, setSearch] = useState("");
  const [activeView, setActiveView] = useState<"chat" | "agents" | "files" | "settings">("chat");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showAgentMenu, setShowAgentMenu] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState("Auto");
  const [attachments, setAttachments] = useState<File[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [backendStatus, setBackendStatus] = useState<BackendStatus>("checking");
  const [backendModel, setBackendModel] = useState("");
  const [modelAvailable, setModelAvailable] = useState<boolean | null>(null);
  const [storageWarning, setStorageWarning] = useState(loadedChats.warning ?? "");
  const [actionNotice, setActionNotice] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const chatsRef = useRef(chats);

  const activeChat = chats.find((chat) => chat.id === activeChatId) ?? chats[0];
  const filteredChats = useMemo(
    () => chats.filter((chat) => chat.title.toLowerCase().includes(search.toLowerCase())),
    [chats, search]
  );

  const updateChats = (update: (previous: Chat[]) => Chat[]) => {
    const nextChats = update(chatsRef.current);
    chatsRef.current = nextChats;
    setChats(nextChats);

    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(nextChats));
      setStorageWarning("");
    } catch {
      setStorageWarning("Chat history could not be saved in this browser.");
    }
  };

  const updateActiveChatId = (id: number) => {
    setActiveChatId(id);

    try {
      localStorage.setItem(ACTIVE_CHAT_STORAGE_KEY, String(id));
      setStorageWarning("");
    } catch {
      setStorageWarning("Chat history could not be saved in this browser.");
    }
  };

  const checkBackend = async () => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 4000);
    try {
      const response = await fetch("http://127.0.0.1:5000/api/health", {
        signal: controller.signal,
        cache: "no-store"
      });
      if (!response.ok) {
        setBackendStatus("offline");
        setBackendModel("");
        setModelAvailable(null);
        return;
      }
      const data = await response.json() as {
        status?: "healthy" | "degraded";
        ollama?: {
          status?: "available" | "unavailable";
          model?: string;
          modelAvailable?: boolean;
        };
      };
      setBackendModel(data.ollama?.model ?? "");
      setModelAvailable(data.ollama?.modelAvailable ?? null);
      setBackendStatus(
        data.status === "degraded" || data.ollama?.status === "unavailable"
          ? "degraded"
          : data.status === "healthy" && data.ollama?.status === "available"
            ? "ready"
            : "degraded"
      );
    } catch {
      setBackendStatus("offline");
      setModelAvailable(null);
    } finally {
      window.clearTimeout(timeout);
    }
  };

  const refreshBackend = () => {
    setBackendStatus("checking");
    void checkBackend();
  };

  useEffect(() => {
    void checkBackend();
    const interval = window.setInterval(() => {
      void checkBackend();
    }, 30_000);

    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const restoreBackendConversations = async () => {
      try {
        const response = await fetch("http://127.0.0.1:5000/api/chat/conversations", {
          cache: "no-store"
        });
        if (!response.ok) return;

        const data = await response.json() as {
          conversations?: Array<{ id: string; title: string }>;
        };
        const missing = (data.conversations ?? []).filter((conversation) =>
          !chatsRef.current.some((chat) => chat.backendConversationId === conversation.id)
        ).slice(0, 30);
        if (missing.length === 0) return;

        const restored = await Promise.all(missing.map(async (summary) => {
          const detailResponse = await fetch(
            `http://127.0.0.1:5000/api/chat/conversations/${encodeURIComponent(summary.id)}`,
            { cache: "no-store" }
          );
          if (!detailResponse.ok) {
            throw new Error(`Could not restore conversation ${summary.id}.`);
          }

          const detail = await detailResponse.json() as {
            conversation?: {
              id: string;
              title: string;
              messages: Array<{
                id: number;
                role: "user" | "assistant";
                content: string;
                agent: string | null;
                feedback: "positive" | "negative" | null;
              }>;
            };
          };
          if (!detail.conversation) {
            throw new Error(`Conversation ${summary.id} was missing from the backend response.`);
          }

          return {
            backendConversationId: detail.conversation.id,
            title: detail.conversation.title,
            messages: detail.conversation.messages.map((message) => ({
              id: message.id,
              role: message.role,
              text: message.content,
              backendMessageId: message.id,
              ...(message.feedback ? { feedback: message.feedback } : {}),
              ...(message.agent ? { agent: message.agent } : {})
            }))
          };
        }));

        if (cancelled) return;
        const usedIds = new Set(chatsRef.current.map((chat) => chat.id));
        let nextId = Date.now();
        const restoredChats = restored.map((conversation) => {
          while (usedIds.has(nextId)) nextId += 1;
          const id = nextId;
          usedIds.add(id);
          nextId += 1;
          return { ...conversation, id };
        });
        const welcomeChat = chatsRef.current.length === 1 &&
          chatsRef.current[0].title === "Welcome to HL AI";

        updateChats((previous) => [
          ...restoredChats,
          ...previous.filter((chat) => !welcomeChat || chat.title !== "Welcome to HL AI")
        ]);
        if (welcomeChat && restoredChats[0]) {
          updateActiveChatId(restoredChats[0].id);
        }
      } catch (error) {
        console.error("Unable to restore backend conversations:", error);
        setStorageWarning(
          error instanceof Error
            ? `Backend conversation history could not be restored: ${error.message}`
            : "Backend conversation history could not be restored."
        );
      }
    };

    void restoreBackendConversations();
    return () => {
      cancelled = true;
    };
  }, []);

  const updateMessages = (messages: ChatMessage[]) => {
    updateChats((previous) => previous.map((chat) =>
      chat.id === activeChatId ? { ...chat, messages } : chat
    ));
  };

  const renameChat = async (chat: Chat) => {
    const title = window.prompt("Rename conversation", chat.title)?.trim();
    if (!title || title === chat.title) return;
    if (title.length > 120) {
      setActionNotice("Conversation names must be 120 characters or fewer.");
      return;
    }

    try {
      if (chat.backendConversationId !== undefined) {
        const response = await fetch(
          `http://127.0.0.1:5000/api/chat/conversations/${encodeURIComponent(chat.backendConversationId)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title })
          }
        );
        const data = await response.json() as { success?: boolean; message?: string };
        if (!response.ok || !data.success) {
          throw new Error(data.message || "Conversation rename failed.");
        }
      }

      updateChats((previous) => previous.map((item) =>
        item.id === chat.id ? { ...item, title } : item
      ));
      setActionNotice("Conversation renamed.");
    } catch (error) {
      setActionNotice(error instanceof Error ? error.message : "Conversation rename failed.");
    }
  };

  const deleteChat = async (chat: Chat) => {
    if (!window.confirm(`Delete "${chat.title}"? This cannot be undone.`)) return;

    try {
      if (chat.backendConversationId !== undefined) {
        const response = await fetch(
          `http://127.0.0.1:5000/api/chat/conversations/${encodeURIComponent(chat.backendConversationId)}`,
          { method: "DELETE" }
        );
        const data = await response.json() as { success?: boolean; message?: string };
        if (!response.ok || !data.success) {
          throw new Error(data.message || "Conversation deletion failed.");
        }
      }

      const remaining = chatsRef.current.filter((item) => item.id !== chat.id);
      if (remaining.length === 0) {
        remaining.push({ id: Date.now(), title: "New conversation", messages: [] });
      }
      updateChats(() => remaining);

      if (activeChatId === chat.id) {
        updateActiveChatId(remaining[0].id);
        setActiveView("chat");
      }
      setActionNotice("Conversation deleted.");
    } catch (error) {
      setActionNotice(error instanceof Error ? error.message : "Conversation deletion failed.");
    }
  };

  const exportChat = (chat: Chat | undefined) => {
    if (!chat) return;
    const content = [
      `# ${chat.title}`,
      "",
      ...chat.messages.flatMap((message) => [
        `## ${message.role === "user" ? "You" : message.agent ?? "HL AI"}`,
        "",
        message.text,
        ""
      ])
    ].join("\n");
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const filename = chat.title.replace(/[^a-z0-9-_]+/gi, "-").slice(0, 60) || "conversation";
    link.href = url;
    link.download = `hl-ai-${filename}.md`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const sendFeedback = async (
    chat: Chat,
    message: ChatMessage,
    rating: "positive" | "negative"
  ) => {
    if (chat.backendConversationId === undefined || message.backendMessageId === undefined) {
      setActionNotice("Feedback is available after this response has been saved.");
      return;
    }

    try {
      const response = await fetch(
        `http://127.0.0.1:5000/api/chat/conversations/${encodeURIComponent(chat.backendConversationId)}/messages/${message.backendMessageId}/feedback`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rating })
        }
      );
      const data = await response.json() as { success?: boolean; message?: string };
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Feedback could not be saved.");
      }

      updateChats((previous) => previous.map((item) => item.id === chat.id
        ? {
          ...item,
          messages: item.messages.map((entry) => entry.id === message.id
            ? { ...entry, feedback: rating }
            : entry)
        }
        : item));
      setActionNotice("Thanks for the feedback.");
    } catch (error) {
      setActionNotice(error instanceof Error ? error.message : "Feedback could not be saved.");
    }
  };

  const newChat = () => {
    const id = Date.now();
    updateChats((previous) => [{ id, title: "New conversation", messages: [] }, ...previous]);
    updateActiveChatId(id);
    setActiveView("chat");
    setPrompt("");
    setAttachments([]);
    setSidebarOpen(false);
  };

  const sendMessage = async () => {
    const text = prompt.trim();

    if (isSending || (!text && attachments.length === 0)) return;

    const current = activeChat?.messages ?? [];

    const attachmentNames = attachments.map((file) => file.name);

    const messageText = text ||
      "Please review these attached file names: " + attachmentNames.join(", ");

    const apiMessage = attachments.length > 0
      ? messageText + "\n\nNote: Only file names are provided. File contents are not uploaded yet."
      : messageText;

    const temporaryAgent = selectedAgent === "Auto"
      ? agents.find((agent) => agent.id === "orchestrator") ?? agents[16]
      : agents.find((item) => item.id === selectedAgent) ?? agents[16];

    const userMessage: ChatMessage = {
      id: Date.now(),
      role: "user",
      text: messageText,
      ...(attachments.length > 0 ? { attachments: attachments.map((file) => file.name) } : {})
    };

    const nextMessages = [...current, userMessage];

    updateMessages(nextMessages);

    updateChats((previous) => previous.map((chat) =>
      chat.id === activeChatId && chat.title === "New conversation"
        ? { ...chat, title: text.slice(0, 34) || "File conversation" }
        : chat
    ));

    setPrompt("");
    setAttachments([]);
    setIsSending(true);
    setBackendStatus("checking");

    try {
      const history = current
        .filter((message) => !(message.id === 1 && message.agent === "HL Orchestrator"))
        .filter((message) => message.role === "user" || message.role === "assistant")
        .slice(-12)
        .map((message) => ({
          role: message.role,
          content: message.text
        }));

      const response = await fetch("http://127.0.0.1:5000/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message: apiMessage,
          ...(selectedAgent !== "Auto" ? { agentId: selectedAgent } : {}),
          ...(activeChat?.backendConversationId !== undefined
            ? { conversationId: activeChat.backendConversationId }
            : {}),
          history
        })
      });

      const data = await response.json() as {
        success?: boolean;
        agent?: {
          id: string;
          name: string;
        };
        reply?: string;
        message?: string;
        model?: string;
        conversationId?: string | number;
        messageIds?: {
          userMessageId?: number;
          assistantMessageId?: number;
        };
      };
      void checkBackend();

      if (!response.ok || !data.success || !data.reply) {
        throw new Error(data.message || "AI response failed.");
      }

      if (data.conversationId !== undefined) {
        updateChats((previous) => previous.map((chat) =>
          chat.id === activeChatId
            ? { ...chat, backendConversationId: data.conversationId }
            : chat
        ));
      }

      const assistantMessage: ChatMessage = {
        id: Date.now() + 1,
        role: "assistant",
        agent: data.agent?.name ?? temporaryAgent.name,
        text: data.reply,
        ...(data.messageIds?.assistantMessageId !== undefined
          ? { backendMessageId: data.messageIds.assistantMessageId }
          : {})
      };

      const savedUserMessage = data.messageIds?.userMessageId !== undefined
        ? { ...userMessage, backendMessageId: data.messageIds.userMessageId }
        : userMessage;
      updateMessages([
        ...nextMessages.map((message) =>
          message.id === userMessage.id ? savedUserMessage : message
        ),
        assistantMessage
      ]);

    } catch (error) {
      setBackendStatus("offline");
      setModelAvailable(null);
      const errorText = error instanceof Error
        ? error.message
        : "Unable to connect to HL AI Backend.";

      const errorMessage: ChatMessage = {
        id: Date.now() + 2,
        role: "assistant",
        agent: "HL System",
        text: "Sorry, I could not get an AI response.\n\n" + errorText +
          "\n\nPlease check that the backend and Ollama are running."
      };

      updateMessages([...nextMessages, errorMessage]);

    } finally {
      setIsSending(false);
    }
  };
  const handleFiles = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      setAttachments((previous) => [...previous, ...Array.from(event.target.files ?? [])]);
    }
    event.target.value = "";
  };

  const renderMessageText = (text: string) =>
    text.split("\n").map((line, index) => (
      <span key={index}>{line.startsWith("**") && line.endsWith("**")
        ? <strong>{line.slice(2, -2)}</strong>
        : line}{index < text.split("\n").length - 1 && <br />}</span>
    ));

  return (
    <div className="hl-app">
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><Sparkles size={21} /></div>
          <div><strong>HL AI</strong><span>Intelligence workspace</span></div>
          <button className="icon-button sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Close menu"><X size={19} /></button>
        </div>

        <button className="new-chat-button" onClick={newChat}>
          <Plus size={18} /> <span>New chat</span> <kbd>⌘ K</kbd>
        </button>

        <div className="sidebar-search">
          <Search size={16} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search chats..." />
        </div>

        <div className="side-label">WORKSPACE</div>
        <nav className="main-nav">
          <button className={activeView === "chat" ? "nav-item active" : "nav-item"} onClick={() => setActiveView("chat")}><MessageSquare size={17} /> AI Chat</button>
          <button className={activeView === "agents" ? "nav-item active" : "nav-item"} onClick={() => setActiveView("agents")}><Bot size={17} /> AI Agents <span className="nav-count">18</span></button>
          <button className={activeView === "files" ? "nav-item active" : "nav-item"} onClick={() => setActiveView("files")}><FolderOpen size={17} /> My Files</button>
        </nav>

        <div className="history-heading"><span className="side-label">RECENT CHATS</span><MoreHorizontal size={17} /></div>
        <div className="chat-history">
          {filteredChats.map((chat) => (
            <div className="history-entry" key={chat.id}>
              <button className={activeChatId === chat.id ? "history-item selected" : "history-item"} onClick={() => { updateActiveChatId(chat.id); setActiveView("chat"); setSidebarOpen(false); }}>
                <MessageSquare size={15} /><span>{chat.title}</span>
              </button>
              <div className="history-entry-actions">
                <button className="icon-button" onClick={() => void renameChat(chat)} aria-label={`Rename ${chat.title}`} title="Rename conversation"><Pencil size={13} /></button>
                <button className="icon-button" onClick={() => void deleteChat(chat)} aria-label={`Delete ${chat.title}`} title="Delete conversation"><Trash2 size={13} /></button>
              </div>
            </div>
          ))}
          {filteredChats.length === 0 && <p className="empty-search">No matching chats</p>}
        </div>

        <div className="sidebar-bottom">
          <button className="workspace-status" onClick={refreshBackend} title="Check backend health">
            <span className={`status-dot ${backendStatus}`} /> Backend
            <span>{backendStatus === "checking" ? "CHECKING" : backendStatus === "ready" ? "READY" : backendStatus === "degraded" ? "DEGRADED" : "OFFLINE"}</span>
          </button>
          <button className={activeView === "settings" ? "nav-item active" : "nav-item"} onClick={() => { setActiveView("settings"); setSidebarOpen(false); }}><Settings size={17} /> Settings</button>
          <div className="profile-row" aria-label="Local HL AI workspace"><div className="avatar">H</div><div><strong>HL AI Workspace</strong><span>Local workspace</span></div></div>
        </div>
      </aside>

      {sidebarOpen && <button className="mobile-overlay" onClick={() => setSidebarOpen(false)} aria-label="Close sidebar" />}

      <main className="main-panel">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
            <div className="breadcrumb">Workspace <span>/</span> <strong>{activeView === "chat" ? "AI Chat" : activeView === "agents" ? "AI Agents" : activeView === "files" ? "My Files" : "Settings"}</strong></div>
          </div>
          <div className="topbar-right">
            <button className={`connection-pill ${backendStatus}`} onClick={refreshBackend} title="Check backend health">
              <span className={`status-dot ${backendStatus}`} />
              {backendStatus === "checking"
                ? "Checking backend"
                : backendStatus === "ready"
                  ? `Backend ready${backendModel ? ` · ${backendModel}` : ""}`
                  : backendStatus === "degraded"
                    ? "Backend degraded"
                    : "Backend offline"}
            </button>
            <button className="icon-button help-button" title="Help is not integrated" aria-label="Help is not integrated" disabled><CircleHelp size={19} /></button>
            <div className="top-avatar">H</div>
          </div>
        </header>

        {(storageWarning || actionNotice) && (
          <div className={`global-notice ${storageWarning ? "warning" : ""}`} role="status">
            <span>{storageWarning || actionNotice}</span>
            <button
              onClick={() => {
                setStorageWarning("");
                setActionNotice("");
              }}
              aria-label="Dismiss notification"
            ><X size={14} /></button>
          </div>
        )}

        {activeView === "chat" && (
          <section className="chat-layout">
            <div className="chat-heading">
              <div><div className="eyebrow"><span className="eyebrow-dot" /> YOUR AI WORKSPACE</div><h1>How can I help you today?</h1><p>One conversation. 18 specialized agents. Infinite possibilities.</p></div>
              <div className="chat-heading-actions">
                <button className="subtle-button" onClick={() => exportChat(activeChat)}><Download size={15} /> Export</button>
                <button className="subtle-button" onClick={newChat}><Plus size={16} /> New chat</button>
              </div>
            </div>

            <div className="messages-area">
              {(activeChat?.messages ?? []).map((message) => (
                <div className={`message-row ${message.role}`} key={message.id}>
                  {message.role === "assistant" && <div className="message-avatar"><Sparkles size={17} /></div>}
                  <div className="message-content">
                    {message.role === "assistant" && <div className="message-author">HL AI <span>{message.agent ?? "Assistant"}</span></div>}
                    <div className="message-bubble">{renderMessageText(message.text)}</div>
                    {message.role === "assistant" && (
                      <div className="message-tools">
                        <button title="Copy response" onClick={() => navigator.clipboard?.writeText(message.text)}><FileText size={14} /> Copy</button>
                        <button
                          className={message.feedback === "positive" ? "feedback-selected" : ""}
                          title="Helpful response"
                          aria-label="Mark response helpful"
                          aria-pressed={message.feedback === "positive"}
                          disabled={activeChat?.backendConversationId === undefined || message.backendMessageId === undefined}
                          onClick={() => activeChat && void sendFeedback(activeChat, message, "positive")}
                        ><ThumbsUp size={14} /></button>
                        <button
                          className={message.feedback === "negative" ? "feedback-selected" : ""}
                          title="Unhelpful response"
                          aria-label="Mark response unhelpful"
                          aria-pressed={message.feedback === "negative"}
                          disabled={activeChat?.backendConversationId === undefined || message.backendMessageId === undefined}
                          onClick={() => activeChat && void sendFeedback(activeChat, message, "negative")}
                        ><ThumbsDown size={14} /></button>
                      </div>
                    )}
                  </div>
                  {message.role === "user" && <div className="user-avatar"><UserRound size={17} /></div>}
                </div>
              ))}
              {isSending && (
                <div className="message-row assistant" role="status" aria-live="polite">
                  <div className="message-avatar"><Sparkles size={17} /></div>
                  <div className="message-content">
                    <div className="message-author">HL AI <span>Routing request</span></div>
                    <div className="message-bubble thinking"><span /><span /><span /> Thinking</div>
                  </div>
                </div>
              )}
            </div>

            {(activeChat?.messages.length ?? 0) === 0 && (
              <div className="empty-chat">
                <div className="empty-orb"><Sparkles size={30} /></div>
                <h2>Start a conversation</h2>
                <p>Tell HL AI what you need. Your request will be matched with a suitable agent.</p>
                <div className="suggestion-grid">
                  <button onClick={() => setPrompt("Research the latest AI technology trends")}><Globe2 size={18} /><span><strong>Research a topic</strong><small>Find and summarize information</small></span></button>
                  <button onClick={() => setPrompt("Help me create an image concept")}><Image size={18} /><span><strong>Create an image</strong><small>Explore a creative idea</small></span></button>
                  <button onClick={() => setPrompt("Explain JavaScript arrays with examples")}><GraduationCap size={18} /><span><strong>Learn something</strong><small>Get a simple explanation</small></span></button>
                  <button onClick={() => setPrompt("Help me organize my tasks for today")}><CalendarDays size={18} /><span><strong>Plan my day</strong><small>Organize tasks and ideas</small></span></button>
                </div>
              </div>
            )}

            <div className="composer-wrap">
              {attachments.length > 0 && <div className="attachment-list">{attachments.map((file, index) => <div className="attachment-chip" key={`${file.name}-${index}`}><FileText size={14} /><span>{file.name}</span><button onClick={() => setAttachments((previous) => previous.filter((_, itemIndex) => itemIndex !== index))}><X size={13} /></button></div>)}</div>}
              <div className="composer">
                <textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); sendMessage(); } }} placeholder="Message HL AI... (Shift + Enter for a new line)" rows={2} />
                <div className="composer-bottom">
                  <div className="composer-actions">
                    <input ref={fileInput} type="file" multiple onChange={handleFiles} hidden />
                    <button className="composer-tool" onClick={() => fileInput.current?.click()}><Paperclip size={16} /><span>Attach</span></button>
                    <div className="agent-picker-wrap">
                      <button className="composer-tool agent-picker" onClick={() => setShowAgentMenu(!showAgentMenu)}><Bot size={16} /><span>{selectedAgent === "Auto" ? "Auto agent" : agents.find((agent) => agent.id === selectedAgent)?.name}</span><ChevronDown size={14} /></button>
                      {showAgentMenu && <div className="agent-dropdown">
                        <button onClick={() => { setSelectedAgent("Auto"); setShowAgentMenu(false); }}><Sparkles size={15} /> Auto select agent {selectedAgent === "Auto" && <Check size={14} />}</button>
                        {agents.map((agent) => <button key={agent.id} onClick={() => { setSelectedAgent(agent.id); setShowAgentMenu(false); }}><agent.icon size={15} /> {agent.name}{selectedAgent === agent.id && <Check size={14} />}</button>)}
                      </div>}
                    </div>
                    <button className="composer-tool unavailable-tool" disabled title="Voice service is not integrated"><Mic size={16} /><span>Voice unavailable</span></button>
                  </div>
                  <button className="send-button" onClick={sendMessage} disabled={isSending || (!prompt.trim() && attachments.length === 0)} aria-label="Send message"><ArrowUp size={19} /></button>
                </div>
              </div>
              <div className="composer-note">
                HL AI can make mistakes. Verify important information.
                <span>·</span>
                {backendStatus === "ready"
                  ? `Backend is ready${backendModel ? ` · ${backendModel}` : ""}`
                  : backendStatus === "checking"
                    ? "Checking backend…"
                    : backendStatus === "degraded"
                        ? modelAvailable === false
                          ? `Configured model unavailable${backendModel ? ` · ${backendModel}` : ""}`
                          : "Backend degraded; check Ollama and its model"
                      : "Backend is offline"}
              </div>
            </div>
          </section>
        )}

        {activeView === "agents" && (
          <section className="content-page">
            <div className="page-title"><div className="eyebrow">SPECIALIZED INTELLIGENCE</div><h1>Your AI agents</h1><p>18 selectable assistants available in the chat routing directory.</p></div>
            <div className="agents-grid">{agents.map((agent) => <div className="agent-card" key={agent.id}><div className="agent-icon"><agent.icon size={21} /></div><span className="agent-state">Selectable in chat</span><h3>{agent.name}</h3><p>{agent.description}</p><button className="agent-card-footer" onClick={() => { setSelectedAgent(agent.id); setActiveView("chat"); }}>Use in chat <span>›</span></button></div>)}</div>
          </section>
        )}

        {activeView === "files" && (
          <section className="content-page">
            <div className="page-title"><div className="eyebrow">YOUR WORKSPACE</div><h1>My files</h1><p>Files selected in chat are currently local previews, not uploaded to a server.</p></div>
            {(() => {
              const fileNames = Array.from(new Set(chats.flatMap((chat) =>
                chat.messages.flatMap((message) => message.attachments ?? [])
              )));
              return fileNames.length === 0 ? (
                <div className="files-empty"><div className="empty-orb"><FolderOpen size={28} /></div><h2>No local file references yet</h2><p>Attach a file inside a chat to save its name locally. File contents are not uploaded.</p><button className="primary-button" onClick={() => setActiveView("chat")}><MessageSquare size={16} /> Go to chat</button></div>
              ) : (
                <div className="local-files">
                  {fileNames.map((name) => <div className="local-file-row" key={name}><FileText size={18} /><div><strong>{name}</strong><span>Reference only · contents not uploaded</span></div></div>)}
                </div>
              );
            })()}
          </section>
        )}

        {activeView === "settings" && (
          <section className="content-page settings-page">
            <div className="page-title"><div className="eyebrow">PREFERENCES</div><h1>Settings</h1><p>Manage your HL AI workspace preferences.</p></div>
            <div className="settings-card">
              <div className="settings-section-title"><Settings size={18} /><div><strong>Assistant preferences</strong><span>Choose which assistant features you want enabled.</span></div></div>
              <div className="setting-row"><div className="setting-icon"><Mic size={19} /></div><div className="setting-copy"><strong>Voice Assistant</strong><span>Not integrated. Microphone access is not enabled.</span></div><span className="integration-badge unavailable">Unavailable</span></div>
              <div className="setting-row"><div className="setting-icon"><Phone size={19} /></div><div className="setting-copy"><strong>Call Assistant</strong><span>Not integrated. No calls can be placed or received.</span></div><span className="integration-badge unavailable">Unavailable</span></div>
              <div className="settings-notice"><ShieldCheck size={17} /><span>Unavailable integrations are clearly disabled and do not activate device permissions.</span></div>
            </div>
            <div className="settings-card"><div className="settings-section-title"><Lock size={18} /><div><strong>Privacy & security</strong><span>Keep your account and information protected.</span></div></div><div className="privacy-line">AI services and secure account settings will be configured during backend integration.</div></div>
          </section>
        )}
      </main>
    </div>
  );
}

export default App;


