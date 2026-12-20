import type { RagKnowledgeItem, RagSourceRef } from './rag';
import { MAX_SESSION_KNOWLEDGE_ITEMS } from './rag';

export type ChatRole = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  timestamp: number;
  blocked?: boolean;
  sources?: RagSourceRef[];
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  pinned: boolean;
  messages: ChatMessage[];
  knowledgeItems?: RagKnowledgeItem[];
}

export const CHAT_STORAGE_KEY = 'velvet_faq_sessions_v1';

export function deriveSessionTitle(firstPrompt: string): string {
  const cleaned = firstPrompt.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'New FAQ Session';
  if (cleaned.length <= 44) return cleaned;
  return `${cleaned.slice(0, 41).trimEnd()}...`;
}

export function createNewSession(title = 'New FAQ Session', now = Date.now()): ChatSession {
  const randomSuffix = Math.random().toString(36).slice(2, 8);
  return {
    id: `faq_${now}_${randomSuffix}`,
    title,
    createdAt: now,
    updatedAt: now,
    pinned: false,
    messages: [],
    knowledgeItems: [],
  };
}

export function addMessageToSession(
  sessions: ChatSession[],
  sessionId: string,
  message: ChatMessage,
): ChatSession[] {
  return sessions.map((session) => {
    if (session.id !== sessionId) return session;
    const isFirstUserMessage =
      session.messages.length === 0 &&
      message.role === 'user' &&
      !message.blocked &&
      session.title === 'New FAQ Session';
    return {
      ...session,
      title: isFirstUserMessage ? deriveSessionTitle(message.content) : session.title,
      updatedAt: message.timestamp,
      messages: [...session.messages, message],
    };
  });
}

export function addKnowledgeItemToSession(
  sessions: ChatSession[],
  sessionId: string,
  item: RagKnowledgeItem,
): ChatSession[] {
  return sessions.map((session) => {
    if (session.id !== sessionId) return session;
    const existing = session.knowledgeItems ?? [];
    // Replace same-named item if re-uploaded, otherwise cap to MAX_SESSION_KNOWLEDGE_ITEMS
    const filtered = existing.filter((k) => k.id !== item.id && k.name !== item.name);
    const nextItems = [...filtered, item].slice(-MAX_SESSION_KNOWLEDGE_ITEMS);
    return {
      ...session,
      updatedAt: Date.now(),
      knowledgeItems: nextItems,
    };
  });
}

export function removeKnowledgeItemFromSession(
  sessions: ChatSession[],
  sessionId: string,
  itemId: string,
): ChatSession[] {
  return sessions.map((session) => {
    if (session.id !== sessionId) return session;
    const existing = session.knowledgeItems ?? [];
    return {
      ...session,
      updatedAt: Date.now(),
      knowledgeItems: existing.filter((k) => k.id !== itemId),
    };
  });
}

export function renameSession(
  sessions: ChatSession[],
  sessionId: string,
  newTitle: string,
): ChatSession[] {
  const trimmed = newTitle.replace(/\s+/g, ' ').trim();
  if (!trimmed) return sessions;
  return sessions.map((session) =>
    session.id === sessionId
      ? { ...session, title: trimmed.slice(0, 60), updatedAt: Date.now() }
      : session,
  );
}

export function togglePinSession(sessions: ChatSession[], sessionId: string): ChatSession[] {
  return sessions.map((session) =>
    session.id === sessionId ? { ...session, pinned: !session.pinned } : session,
  );
}

export function deleteSession(sessions: ChatSession[], sessionId: string): ChatSession[] {
  return sessions.filter((session) => session.id !== sessionId);
}

export function sortAndFilterSessions(sessions: ChatSession[], query: string): ChatSession[] {
  const normalizedQuery = query.trim().toLowerCase();
  const filtered = normalizedQuery
    ? sessions.filter(
        (s) =>
          s.title.toLowerCase().includes(normalizedQuery) ||
          s.messages.some((m) => m.content.toLowerCase().includes(normalizedQuery)) ||
          (s.knowledgeItems ?? []).some((k) => k.name.toLowerCase().includes(normalizedQuery)),
      )
    : sessions;

  return [...filtered].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.updatedAt - a.updatedAt;
  });
}

export function loadSessionsFromStorage(): ChatSession[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ChatSession =>
          item &&
          typeof item.id === 'string' &&
          typeof item.title === 'string' &&
          Array.isArray(item.messages),
      )
      .map((item) => ({
        ...item,
        knowledgeItems: Array.isArray(item.knowledgeItems) ? item.knowledgeItems : [],
      }));
  } catch {
    return [];
  }
}

export function saveSessionsToStorage(sessions: ChatSession[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    // Strip oversized binary payloads when persisting to localStorage to stay safely within browser quota
    const persistable = sessions.slice(0, 40).map((session) => ({
      ...session,
      knowledgeItems: (session.knowledgeItems ?? []).map((item) => {
        const keepBinary = item.base64Data && item.base64Data.length <= 220_000;
        const keepPreview = item.previewDataUrl && item.previewDataUrl.length <= 220_000;
        return {
          ...item,
          base64Data: keepBinary ? item.base64Data : undefined,
          previewDataUrl: keepPreview ? item.previewDataUrl : undefined,
        };
      }),
    }));
    window.localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(persistable));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
