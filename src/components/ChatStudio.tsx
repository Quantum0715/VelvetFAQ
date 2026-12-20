import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, ClipboardEvent, DragEvent } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Edit3,
  FileText,
  Image as ImageIcon,
  MessageSquarePlus,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Pin,
  Plus,
  Search,
  SendHorizontal,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ThemeMode } from '../App';
import { CHAT_STARTER_PROMPTS } from '../data/landingContent';
import {
  ChatMessage,
  ChatSession,
  addKnowledgeItemToSession,
  addMessageToSession,
  createNewSession,
  deleteSession,
  loadSessionsFromStorage,
  removeKnowledgeItemFromSession,
  renameSession,
  saveSessionsToStorage,
  sortAndFilterSessions,
  togglePinSession,
} from '../utils/chatStorage';
import {
  MAX_DOCX_BYTES,
  MAX_IMAGE_BYTES,
  MAX_PDF_BYTES,
  MAX_SESSION_KNOWLEDGE_ITEMS,
  MAX_TEXT_DOC_BYTES,
  RagKnowledgeItem,
  chunkDocumentText,
  classifyUploadFile,
  formatBytes,
  normalizeImageMime,
  retrieveRelevantChunks,
  sanitizeFileName,
} from '../utils/rag';
import { MAX_PROMPT_LENGTH, validateAndSanitizePrompt } from '../utils/security';
import MessageContent from './MessageContent';

interface ChatStudioProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onBackToLanding: () => void;
  initialPrompt?: string;
  onConsumeInitialPrompt?: () => void;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

function extractBase64FromDataUrl(dataUrl: string): string {
  const commaIdx = dataUrl.indexOf(',');
  return commaIdx !== -1 ? dataUrl.slice(commaIdx + 1) : dataUrl;
}

async function readApiPayload(response: Response): Promise<Record<string, unknown> | null> {
  try {
    const text = await response.text();
    if (!text) return null;
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export default function ChatStudio({
  theme,
  onToggleTheme,
  onBackToLanding,
  initialPrompt,
  onConsumeInitialPrompt,
}: ChatStudioProps) {
  const isDark = theme === 'dark';

  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    const existing = loadSessionsFromStorage();
    if (existing.length > 0) return existing;
    return [createNewSession('New FAQ Session')];
  });

  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    const existing = loadSessionsFromStorage();
    return existing[0]?.id ?? '';
  });

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState<string>('');
  const [confirmClearAll, setConfirmClearAll] = useState<boolean>(false);

  const [inputValue, setInputValue] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [securityModalOpen, setSecurityModalOpen] = useState<boolean>(false);

  // RAG upload & knowledge base state
  const [uploadMenuOpen, setUploadMenuOpen] = useState<boolean>(false);
  const [isProcessingUpload, setIsProcessingUpload] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [kbModalOpen, setKbModalOpen] = useState<boolean>(false);
  const [inspectedItemId, setInspectedItemId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const uploadMenuContainerRef = useRef<HTMLDivElement | null>(null);
  const consumedInitialRef = useRef<boolean>(false);

  useEffect(() => {
    if (!sessions.some((s) => s.id === activeSessionId)) {
      if (sessions.length > 0) {
        setActiveSessionId(sessions[0].id);
      } else {
        const fresh = createNewSession('New FAQ Session');
        setSessions([fresh]);
        setActiveSessionId(fresh.id);
      }
    }
  }, [sessions, activeSessionId]);

  useEffect(() => {
    saveSessionsToStorage(sessions);
  }, [sessions]);

  useEffect(() => {
    if (!uploadMenuOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        uploadMenuContainerRef.current &&
        !uploadMenuContainerRef.current.contains(event.target as Node)
      ) {
        setUploadMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setUploadMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [uploadMenuOpen]);

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) ?? sessions[0] ?? createNewSession();
  const activeKnowledge = activeSession.knowledgeItems ?? [];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession.messages.length, isSending]);

  const processFilesForRag = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setUploadError(null);
    setUploadMenuOpen(false);
    setIsProcessingUpload(true);

    const targetSessionId = activeSession.id;
    const errors: string[] = [];
    let addedCount = 0;

    try {
      for (const file of files) {
        if (activeKnowledge.length + addedCount >= MAX_SESSION_KNOWLEDGE_ITEMS) {
          errors.push(
            `Knowledge limit reached (${MAX_SESSION_KNOWLEDGE_ITEMS} sources per session). Remove an older file to add more.`,
          );
          break;
        }

        const safeName = sanitizeFileName(file.name || 'upload');
        const kind = classifyUploadFile(safeName, file.type);

        if (kind === 'unsupported') {
          errors.push(
            `"${safeName}" is not supported. Upload PDF, DOCX, TXT, MD, CSV, JSON, or PNG/JPG/WebP/GIF images.`,
          );
          continue;
        }

        if (kind === 'image') {
          if (file.size > MAX_IMAGE_BYTES) {
            errors.push(`"${safeName}" exceeds the 4 MB image size limit.`);
            continue;
          }
          const dataUrl = await readFileAsDataUrl(file);
          const base64Data = extractBase64FromDataUrl(dataUrl);
          if (!base64Data) {
            errors.push(`Could not read image "${safeName}".`);
            continue;
          }
          const item: RagKnowledgeItem = {
            id: `rag_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            name: safeName,
            mimeType: normalizeImageMime(file.type, safeName),
            sizeBytes: file.size,
            kind: 'image',
            addedAt: Date.now(),
            chunks: [],
            base64Data,
            previewDataUrl: dataUrl,
          };
          setSessions((prev) => addKnowledgeItemToSession(prev, targetSessionId, item));
          addedCount += 1;
          continue;
        }

        if (kind === 'pdf') {
          if (file.size > MAX_PDF_BYTES) {
            errors.push(`"${safeName}" exceeds the 5 MB PDF limit.`);
            continue;
          }
          const dataUrl = await readFileAsDataUrl(file);
          const base64Data = extractBase64FromDataUrl(dataUrl);
          if (!base64Data) {
            errors.push(`Could not read PDF "${safeName}".`);
            continue;
          }
          const item: RagKnowledgeItem = {
            id: `rag_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            name: safeName,
            mimeType: 'application/pdf',
            sizeBytes: file.size,
            kind: 'pdf',
            addedAt: Date.now(),
            chunks: [],
            base64Data,
          };
          setSessions((prev) => addKnowledgeItemToSession(prev, targetSessionId, item));
          addedCount += 1;
          continue;
        }

        if (kind === 'docx') {
          if (file.size > MAX_DOCX_BYTES) {
            errors.push(`"${safeName}" exceeds the 4 MB DOCX limit.`);
            continue;
          }
          const dataUrl = await readFileAsDataUrl(file);
          const base64Data = extractBase64FromDataUrl(dataUrl);
          const parseRes = await fetch('/api/faq/parse-document', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fileName: safeName, base64Data }),
          });
          const parseJson = await readApiPayload(parseRes);
          if (!parseRes.ok || !parseJson) {
            const errText =
              typeof parseJson?.error === 'string'
                ? parseJson.error
                : parseRes.status === 413
                  ? `"${safeName}" exceeds the 4.5 MB hosted serverless upload limit.`
                  : `Failed to index "${safeName}" (HTTP ${parseRes.status}).`;
            errors.push(errText);
            continue;
          }
          const item: RagKnowledgeItem = {
            id: String(parseJson.docId ?? `doc_${Date.now()}`),
            name: String(parseJson.docName ?? safeName),
            mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            sizeBytes: file.size,
            kind: 'text',
            addedAt: Date.now(),
            chunks: Array.isArray(parseJson.chunks) ? (parseJson.chunks as RagKnowledgeItem['chunks']) : [],
            textLength: typeof parseJson.textLength === 'number' ? parseJson.textLength : 0,
          };
          setSessions((prev) => addKnowledgeItemToSession(prev, targetSessionId, item));
          addedCount += 1;
          continue;
        }

        // Plain text / Markdown / CSV / JSON / HTML documents -> client-side RAG chunking & sanitization
        if (file.size > MAX_TEXT_DOC_BYTES) {
          errors.push(`"${safeName}" exceeds the 1 MB text document limit.`);
          continue;
        }
        const rawText = await file.text();
        const docId = `rag_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const chunks = chunkDocumentText(docId, safeName, rawText);
        if (chunks.length === 0) {
          errors.push(`"${safeName}" contained no readable FAQ text after sanitization.`);
          continue;
        }
        const item: RagKnowledgeItem = {
          id: docId,
          name: safeName,
          mimeType: file.type || 'text/plain',
          sizeBytes: file.size,
          kind: 'text',
          addedAt: Date.now(),
          chunks,
          textLength: rawText.length,
        };
        setSessions((prev) => addKnowledgeItemToSession(prev, targetSessionId, item));
        addedCount += 1;
      }
    } catch {
      errors.push('Unexpected error while reading uploaded file.');
    } finally {
      setIsProcessingUpload(false);
      if (errors.length > 0) {
        setUploadError(errors[0]);
      }
      textareaRef.current?.focus();
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void processFilesForRag(e.target.files);
      e.target.value = '';
    }
  };

  const handleDropFiles = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      void processFilesForRag(e.dataTransfer.files);
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.files;
    if (items && items.length > 0) {
      e.preventDefault();
      void processFilesForRag(items);
    }
  };

  const handleSendMessage = async (overrideText?: string) => {
    const raw = overrideText ?? inputValue;
    if (isSending) return;

    const validation = validateAndSanitizePrompt(raw);
    const targetSessionId = activeSession.id;

    if (!validation.allowed) {
      if (validation.code === 'EMPTY') {
        return;
      }

      const blockedNotice: ChatMessage = {
        id: `msg_${Date.now()}_guard`,
        role: 'assistant',
        content: validation.reason ?? 'Your request was blocked by the security guardrail.',
        timestamp: Date.now(),
        blocked: true,
      };
      setSessions((prev) => addMessageToSession(prev, targetSessionId, blockedNotice));
      if (!overrideText) setInputValue('');
      return;
    }

    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}_u`,
      role: 'user',
      content: validation.sanitizedText,
      timestamp: Date.now(),
    };

    const priorHistory = activeSession.messages
      .filter((m) => !m.blocked)
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));

    // RAG retrieval: pick top relevant text chunks + active binary PDF/image files
    const retrievedChunks = retrieveRelevantChunks(validation.sanitizedText, activeKnowledge, 5);
    const activeAttachments = activeKnowledge
      .filter((item) => (item.kind === 'pdf' || item.kind === 'image') && Boolean(item.base64Data))
      .slice(0, 3)
      .map((item) => ({
        name: item.name,
        kind: item.kind as 'pdf' | 'image',
        mimeType: item.mimeType,
        base64Data: item.base64Data as string,
      }));

    const hasRagPayload = retrievedChunks.length > 0 || activeAttachments.length > 0;

    setSessions((prev) => addMessageToSession(prev, targetSessionId, userMsg));
    if (!overrideText) setInputValue('');
    setIsSending(true);

    try {
      const response = await fetch('/api/faq/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: validation.sanitizedText,
          history: priorHistory,
          ...(hasRagPayload
            ? {
                ragContext: {
                  chunks: retrievedChunks.map((c) => ({
                    docName: c.docName,
                    index: c.index,
                    text: c.text,
                  })),
                  attachments: activeAttachments,
                },
              }
            : {}),
        }),
      });

      const data = await readApiPayload(response);

      if (!response.ok || !data || typeof data.reply !== 'string') {
        const fallbackError =
          response.status === 413
            ? 'Uploaded attachments exceed the 4.5 MB server payload limit. Try smaller files or fewer PDF/image attachments.'
            : response.status === 404 || response.status === 405
              ? `VelvetFAQ API route returned HTTP ${response.status}. Ensure the /api serverless functions are deployed.`
              : `Unable to process your FAQ request right now (HTTP ${response.status}). Please try again.`;

        const errMsg: ChatMessage = {
          id: `msg_${Date.now()}_err`,
          role: 'assistant',
          content: typeof data?.error === 'string' ? data.error : fallbackError,
          timestamp: Date.now(),
          blocked: Boolean(data?.blocked),
        };
        setSessions((prev) => addMessageToSession(prev, targetSessionId, errMsg));
        return;
      }

      const assistantMsg: ChatMessage = {
        id: `msg_${Date.now()}_a`,
        role: 'assistant',
        content: data.reply,
        timestamp: Date.now(),
        sources: Array.isArray(data.sourcesUsed)
          ? (data.sourcesUsed as ChatMessage['sources'])
          : undefined,
      };
      setSessions((prev) => addMessageToSession(prev, targetSessionId, assistantMsg));
    } catch {
      const netErr: ChatMessage = {
        id: `msg_${Date.now()}_net`,
        role: 'assistant',
        content: 'Network error while reaching VelvetFAQ server. Please try again.',
        timestamp: Date.now(),
        blocked: true,
      };
      setSessions((prev) => addMessageToSession(prev, targetSessionId, netErr));
    } finally {
      setIsSending(false);
    }
  };

  useEffect(() => {
    if (initialPrompt && !consumedInitialRef.current) {
      consumedInitialRef.current = true;
      const fresh = createNewSession();
      setSessions((prev) => [fresh, ...prev]);
      setActiveSessionId(fresh.id);
      setInputValue(initialPrompt);
      onConsumeInitialPrompt?.();
      setTimeout(() => {
        textareaRef.current?.focus();
      }, 60);
    }
  }, [initialPrompt, onConsumeInitialPrompt]);

  const handleCreateNewChat = () => {
    const fresh = createNewSession('New FAQ Session');
    setSessions((prev) => [fresh, ...prev]);
    setActiveSessionId(fresh.id);
    setMobileSidebarOpen(false);
    setInputValue('');
    setUploadError(null);
    textareaRef.current?.focus();
  };

  const handleStartRename = (session: ChatSession) => {
    setEditingSessionId(session.id);
    setEditingTitle(session.title);
  };

  const handleCommitRename = () => {
    if (editingSessionId) {
      setSessions((prev) => renameSession(prev, editingSessionId, editingTitle));
    }
    setEditingSessionId(null);
    setEditingTitle('');
  };

  const handleDeleteSession = (sessionId: string) => {
    setSessions((prev) => {
      const next = deleteSession(prev, sessionId);
      if (next.length === 0) {
        const fallback = createNewSession('New FAQ Session');
        setActiveSessionId(fallback.id);
        return [fallback];
      }
      if (activeSessionId === sessionId) {
        setActiveSessionId(next[0].id);
      }
      return next;
    });
  };

  const handleClearAllHistory = () => {
    const fresh = createNewSession('New FAQ Session');
    setSessions([fresh]);
    setActiveSessionId(fresh.id);
    setConfirmClearAll(false);
    setSearchQuery('');
  };

  const handleCopyMessage = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedMsgId(msg.id);
      setTimeout(() => setCopiedMsgId(null), 1600);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const visibleSessions = sortAndFilterSessions(sessions, searchQuery);
  const inspectedItem =
    activeKnowledge.find((item) => item.id === inspectedItemId) ?? activeKnowledge[0] ?? null;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[var(--vf-bg-alt)] text-[var(--vf-text)] transition-colors duration-200">
      {/* Sidebar Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--vf-border)] px-4 py-3.5">
        <button
          type="button"
          onClick={onBackToLanding}
          className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-[var(--vf-text-muted)] transition-colors hover:bg-[var(--vf-surface)] hover:text-[var(--vf-text)] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Overview</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            setMobileSidebarOpen(false);
          }}
          aria-label="Collapse chat history sidebar"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--vf-text-muted)] transition-colors hover:bg-[var(--vf-surface)] hover:text-[var(--vf-text)] cursor-pointer"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>
      </div>

      {/* New Chat Button + Search */}
      <div className="space-y-3 p-3">
        <button
          type="button"
          onClick={handleCreateNewChat}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--vf-accent)] px-4 py-2.5 text-sm font-semibold text-[var(--vf-on-accent)] transition-colors hover:bg-[var(--vf-accent-hover)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--vf-accent)]"
        >
          <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
          <span>New FAQ Chat</span>
        </button>

        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--vf-kicker)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search history..."
            aria-label="Search chat history"
            className="w-full rounded-lg border border-[var(--vf-border)] bg-[var(--vf-surface)] py-2 pr-3 pl-8 text-xs text-[var(--vf-text)] placeholder-[var(--vf-text-muted)]/70 focus:border-[var(--vf-border-strong)] focus:outline-none"
          />
        </div>
      </div>

      {/* Chat History List */}
      <div className="flex-1 overflow-y-auto px-3 py-1" data-testid="history-list">
        <p className="px-2 pb-2 text-xs font-medium text-[var(--vf-kicker)]">
          History ({visibleSessions.length})
        </p>

        {visibleSessions.length === 0 ? (
          <p className="px-2 py-4 text-xs text-[var(--vf-text-muted)]">
            No matching conversations found.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {visibleSessions.map((session) => {
              const isActive = session.id === activeSession.id;
              const isEditing = editingSessionId === session.id;
              const docCount = session.knowledgeItems?.length ?? 0;

              return (
                <li
                  key={session.id}
                  className={`group rounded-xl border transition-colors ${
                    isActive
                      ? 'border-[var(--vf-border-strong)]/60 bg-[var(--vf-surface)]'
                      : 'border-transparent hover:border-[var(--vf-border)] hover:bg-[var(--vf-surface)]/70'
                  }`}
                >
                  {isEditing ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleCommitRename();
                      }}
                      className="flex items-center gap-1 p-1.5"
                    >
                      <input
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        aria-label="Rename conversation title"
                        autoFocus
                        onBlur={handleCommitRename}
                        className="min-w-0 flex-1 rounded border border-[var(--vf-border-strong)] bg-[var(--vf-bg)] px-2 py-1 text-xs text-[var(--vf-text)] focus:outline-none"
                      />
                    </form>
                  ) : (
                    <div className="flex items-center justify-between gap-1 px-2.5 py-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSessionId(session.id);
                          setMobileSidebarOpen(false);
                        }}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5">
                          {session.pinned && (
                            <Pin
                              className="h-3 w-3 shrink-0 text-[var(--vf-kicker)]"
                              aria-label="Pinned"
                            />
                          )}
                          <span className="block truncate text-xs font-medium text-[var(--vf-text)]">
                            {session.title}
                          </span>
                        </div>
                        <span className="mt-0.5 block text-[11px] text-[var(--vf-text-muted)] tabular-nums">
                          {session.messages.length}{' '}
                          {session.messages.length === 1 ? 'message' : 'messages'}
                          {docCount > 0
                            ? ` · ${docCount} ${docCount === 1 ? 'source' : 'sources'}`
                            : ''}
                        </span>
                      </button>

                      <div className="flex shrink-0 items-center gap-0.5 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() =>
                            setSessions((prev) => togglePinSession(prev, session.id))
                          }
                          aria-label={`${session.pinned ? 'Unpin' : 'Pin'} '${session.title}'`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--vf-text-muted)] hover:bg-[var(--vf-surface-hover)] hover:text-[var(--vf-text)] cursor-pointer"
                        >
                          <Pin className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartRename(session)}
                          aria-label={`Rename '${session.title}'`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--vf-text-muted)] hover:bg-[var(--vf-surface-hover)] hover:text-[var(--vf-text)] cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSession(session.id)}
                          aria-label={`Delete '${session.title}'`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--vf-text-muted)] hover:bg-[var(--vf-accent)] hover:text-[var(--vf-on-accent)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Sidebar Footer: Clear History + Privacy Notice */}
      <div className="border-t border-[var(--vf-border)] p-3 space-y-2.5">
        {!confirmClearAll ? (
          <button
            type="button"
            onClick={() => setConfirmClearAll(true)}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--vf-border)] bg-[var(--vf-surface)] px-3 py-2 text-xs font-medium text-[var(--vf-text)] transition-colors hover:border-[var(--vf-border-strong)] hover:bg-[var(--vf-surface-hover)] cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear All History</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClearAllHistory}
              className="flex-1 rounded-lg bg-[var(--vf-accent)] px-2.5 py-1.5 text-xs font-semibold text-[var(--vf-on-accent)] hover:bg-[var(--vf-accent-hover)] cursor-pointer"
            >
              Confirm Clear
            </button>
            <button
              type="button"
              onClick={() => setConfirmClearAll(false)}
              className="rounded-lg border border-[var(--vf-border)] px-2.5 py-1.5 text-xs text-[var(--vf-text)] hover:bg-[var(--vf-surface)] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}

        <p className="text-[11px] leading-relaxed text-[var(--vf-text-muted)]">
          History is stored only in this browser. No personal or sensitive data is collected.
        </p>
      </div>
    </div>
  );

  return (
    <div
      className="relative flex h-screen w-full overflow-hidden bg-[var(--vf-bg)] text-[var(--vf-text)] transition-colors duration-200"
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragOver) setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragOver(false);
      }}
      onDrop={handleDropFiles}
    >
      {/* Hidden native file inputs for Documents & Images */}
      <input
        ref={docInputRef}
        type="file"
        multiple
        data-testid="rag-doc-input"
        accept=".pdf,.docx,.txt,.md,.markdown,.csv,.tsv,.json,.yaml,.yml,.xml,.log,.html,.htm,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/*"
        onChange={handleFileInputChange}
        className="hidden"
        aria-hidden="true"
      />
      <input
        ref={imageInputRef}
        type="file"
        multiple
        data-testid="rag-image-input"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={handleFileInputChange}
        className="hidden"
        aria-hidden="true"
      />

      {/* Drag & Drop RAG Overlay */}
      {isDragOver && (
        <div
          style={{ backgroundColor: 'var(--vf-modal-backdrop)' }}
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-6 backdrop-blur-xs"
        >
          <div className="rounded-2xl border-2 border-dashed border-[var(--vf-border-strong)] bg-[var(--vf-surface)] px-8 py-6 text-center shadow-2xl">
            <Upload className="mx-auto h-8 w-8 text-[var(--vf-kicker)]" aria-hidden="true" />
            <p className="mt-2 font-display text-lg font-semibold text-[var(--vf-text)]">
              Drop documents or images to index for RAG
            </p>
            <p className="mt-1 text-xs text-[var(--vf-text-muted)]">
              Supports PDF, DOCX, TXT, MD, CSV, JSON, PNG, JPG, WebP, GIF
            </p>
          </div>
        </div>
      )}

      {/* Desktop Left Sidebar */}
      {sidebarOpen && (
        <aside
          aria-label="FAQ chat history sidebar"
          className="hidden h-full w-[280px] shrink-0 border-r border-[var(--vf-border)] md:block"
        >
          {sidebarContent}
        </aside>
      )}

      {/* Mobile Drawer Sidebar */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Chat history drawer"
        >
          <div className="h-full w-[280px] border-r border-[var(--vf-border)] bg-[var(--vf-bg-alt)] shadow-2xl">
            {sidebarContent}
          </div>
          <button
            type="button"
            aria-label="Close history overlay"
            onClick={() => setMobileSidebarOpen(false)}
            style={{ backgroundColor: 'var(--vf-modal-backdrop)' }}
            className="flex-1 backdrop-blur-xs"
          />
        </div>
      )}

      {/* Main Chat Viewport */}
      <div className="flex min-w-0 flex-1 flex-col bg-[var(--vf-bg)]">
        {/* Top Studio Header */}
        <header className="flex items-center justify-between gap-4 border-b border-[var(--vf-border)] bg-[var(--vf-bg-alt)] px-4 py-3 sm:px-6 transition-colors duration-200">
          <div className="flex min-w-0 items-center gap-3">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open chat history sidebar"
                className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--vf-border)] bg-[var(--vf-surface)] text-[var(--vf-text)] hover:border-[var(--vf-border-strong)] md:inline-flex cursor-pointer"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open chat history menu"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--vf-border)] bg-[var(--vf-surface)] text-[var(--vf-text)] md:hidden cursor-pointer"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>

            <div className="min-w-0">
              <h1 className="truncate font-display text-base font-semibold text-[var(--vf-text)] sm:text-lg">
                {activeSession.title}
              </h1>
              <p className="truncate text-xs text-[var(--vf-kicker)]">
                VelvetFAQ Studio · Gemini Helium
                {activeKnowledge.length > 0 ? ` · ${activeKnowledge.length} RAG indexed` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeKnowledge.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setInspectedItemId(activeKnowledge[0].id);
                  setKbModalOpen(true);
                }}
                data-testid="rag-kb-button"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--vf-border)] bg-[var(--vf-surface)] px-2.5 text-xs font-medium text-[var(--vf-text)] whitespace-nowrap transition-colors hover:border-[var(--vf-border-strong)] hover:bg-[var(--vf-surface-hover)] cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5 text-[var(--vf-kicker)]" aria-hidden="true" />
                <span>
                  Sources ({activeKnowledge.length})
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              data-testid="chat-theme-toggle"
              aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--vf-border)] bg-[var(--vf-surface)] px-2.5 text-xs font-medium text-[var(--vf-text)] whitespace-nowrap transition-colors hover:border-[var(--vf-border-strong)] hover:bg-[var(--vf-surface-hover)] cursor-pointer"
            >
              {isDark ? (
                <>
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSecurityModalOpen(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--vf-border)] bg-[var(--vf-surface)] px-3 text-xs font-medium text-[var(--vf-text)] whitespace-nowrap transition-colors hover:border-[var(--vf-border-strong)] cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--vf-kicker)]" aria-hidden="true" />
              <span className="hidden sm:inline">Guardrails</span>
            </button>

            <button
              type="button"
              onClick={onBackToLanding}
              className="hidden sm:inline-flex h-8 items-center rounded-lg border border-[var(--vf-border)] px-3 text-xs font-medium text-[var(--vf-text-muted)] whitespace-nowrap transition-colors hover:border-[var(--vf-border-strong)] hover:bg-[var(--vf-surface)] hover:text-[var(--vf-text)] cursor-pointer"
            >
              Exit Studio
            </button>
          </div>
        </header>

        {/* Scrollable Message Stream */}
        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          <div className="mx-auto max-w-3xl">
            {activeSession.messages.length === 0 ? (
              <div className="py-8 sm:py-12">
                <div className="max-w-xl">
                  <p className="text-xs font-semibold tracking-wider text-[var(--vf-kicker)]">
                    VelvetFAQ RAG Assistant
                  </p>
                  <h2 className="mt-2 font-display text-3xl font-semibold text-[var(--vf-text)] text-balance">
                    {activeKnowledge.length > 0
                      ? 'Your knowledge sources are indexed and ready.'
                      : 'What would you like to ask today?'}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[var(--vf-text-muted)] sm:text-base">
                    {activeKnowledge.length > 0
                      ? `Ask any FAQ grounded in your ${activeKnowledge.length} uploaded ${
                          activeKnowledge.length === 1 ? 'source' : 'sources'
                        }. Relevant passages and visuals are retrieved automatically with source citations.`
                      : 'Ask any general FAQ or click the + button below to upload PDFs, Word docs, text files, or images and ask grounded RAG questions.'}
                  </p>
                </div>

                <div className="mt-8 grid gap-3 sm:grid-cols-2">
                  {CHAT_STARTER_PROMPTS.map((starter) => (
                    <button
                      key={starter.title}
                      type="button"
                      onClick={() => handleSendMessage(starter.prompt)}
                      className="rounded-xl border border-[var(--vf-border)] bg-[var(--vf-surface)] p-4 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--vf-border-strong)] hover:bg-[var(--vf-surface-hover)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--vf-accent)]"
                    >
                      <p className="text-xs font-semibold text-[var(--vf-kicker)]">
                        {starter.title}
                      </p>
                      <p className="mt-1.5 text-sm leading-snug text-[var(--vf-text)]">
                        {starter.prompt}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-5" data-testid="chat-messages">
                {activeSession.messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  const timeLabel = new Date(msg.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  if (isUser) {
                    return (
                      <div key={msg.id} className="flex justify-end">
                        <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[var(--vf-bubble-user)] px-4 py-3 text-sm font-medium leading-relaxed text-[var(--vf-bubble-user-text)] sm:max-w-[75%] sm:text-[15px]">
                          <p className="whitespace-pre-wrap">{msg.content}</p>
                          <p className="mt-1.5 text-right text-[11px] opacity-70 tabular-nums">
                            {timeLabel}
                          </p>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={msg.id} className="flex justify-start">
                      <div
                        className={`w-full max-w-[92%] rounded-2xl rounded-bl-sm border px-5 py-4 sm:max-w-[85%] ${
                          msg.blocked
                            ? 'border-[var(--vf-border-strong)] bg-[var(--vf-bg-alt)]'
                            : 'border-[var(--vf-border)] bg-[var(--vf-bubble-ai)]'
                        }`}
                      >
                        <div className="mb-2 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--vf-kicker)]">
                            {msg.blocked ? (
                              <>
                                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                                <span>Security Safeguard</span>
                              </>
                            ) : (
                              <span>VelvetFAQ</span>
                            )}
                            <span aria-hidden="true" className="opacity-40">
                              ·
                            </span>
                            <span className="font-normal text-[var(--vf-text-muted)] tabular-nums">
                              {timeLabel}
                            </span>
                          </div>

                          {!msg.blocked && (
                            <button
                              type="button"
                              onClick={() => handleCopyMessage(msg)}
                              aria-label="Copy response"
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-[var(--vf-text-muted)] transition-colors hover:bg-[var(--vf-surface-hover)] hover:text-[var(--vf-text)] cursor-pointer"
                            >
                              {copiedMsgId === msg.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-[var(--vf-kicker)]" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>

                        <MessageContent content={msg.content} />

                        {msg.sources && msg.sources.length > 0 && (
                          <div
                            data-testid="rag-sources"
                            className="mt-4 border-t border-[var(--vf-border)] pt-3"
                          >
                            <p className="text-[11px] font-semibold text-[var(--vf-kicker)]">
                              Grounded RAG Sources
                            </p>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {msg.sources.map((src, idx) => (
                                <span
                                  key={`${src.docName}_${src.chunkIndex ?? idx}`}
                                  title={src.snippet || src.docName}
                                  className="inline-flex items-center gap-1 rounded-md border border-[var(--vf-border)] bg-[var(--vf-bg)] px-2 py-0.5 text-[11px] text-[var(--vf-text-muted)]"
                                >
                                  {src.kind === 'image' ? (
                                    <ImageIcon className="h-3 w-3 text-[var(--vf-kicker)]" />
                                  ) : (
                                    <FileText className="h-3 w-3 text-[var(--vf-kicker)]" />
                                  )}
                                  <span>
                                    {src.docName}
                                    {src.chunkIndex ? ` · Chunk ${src.chunkIndex}` : ''}
                                  </span>
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {isSending && (
                  <div className="flex justify-start">
                    <div className="rounded-2xl rounded-bl-sm border border-[var(--vf-border)] bg-[var(--vf-bubble-ai)] px-5 py-4">
                      <p className="text-xs font-semibold text-[var(--vf-kicker)]">VelvetFAQ</p>
                      <p className="mt-2 text-sm text-[var(--vf-text-muted)]">
                        {activeKnowledge.length > 0
                          ? 'Retrieving relevant context and drafting grounded answer...'
                          : 'Reviewing security rules and drafting answer...'}
                      </p>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            )}
          </div>
        </main>

        {/* Bottom Composer + RAG Knowledge Chips + Mandatory AI Disclaimer */}
        <div className="border-t border-[var(--vf-border)] bg-[var(--vf-bg-alt)] px-4 pt-3 pb-4 sm:px-6 transition-colors duration-200">
          <div className="mx-auto max-w-3xl">
            {/* Upload error banner */}
            {uploadError && (
              <div
                role="alert"
                className="mb-2.5 flex items-center justify-between gap-3 rounded-xl border border-[var(--vf-border-strong)] bg-[var(--vf-surface)] px-3.5 py-2 text-xs text-[var(--vf-text)]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--vf-kicker)]" />
                  <span className="truncate">{uploadError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setUploadError(null)}
                  aria-label="Dismiss upload error"
                  className="shrink-0 rounded p-1 hover:bg-[var(--vf-surface-hover)] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Uploaded RAG Knowledge Base Chips */}
            {activeKnowledge.length > 0 && (
              <div
                data-testid="rag-knowledge-chips"
                className="mb-2.5 flex flex-wrap items-center gap-2"
              >
                {activeKnowledge.map((item) => {
                  const needsReupload =
                    (item.kind === 'pdf' || item.kind === 'image') && !item.base64Data;

                  return (
                    <div
                      key={item.id}
                      className="inline-flex items-center gap-2 rounded-xl border border-[var(--vf-border)] bg-[var(--vf-surface)] py-1 pr-1.5 pl-2 text-xs text-[var(--vf-text)]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setInspectedItemId(item.id);
                          setKbModalOpen(true);
                        }}
                        className="inline-flex items-center gap-2 text-left cursor-pointer hover:opacity-85"
                        title={`Inspect ${item.name}`}
                      >
                        {item.kind === 'image' && item.previewDataUrl ? (
                          <img
                            src={item.previewDataUrl}
                            alt={item.name}
                            className="h-6 w-6 rounded object-cover border border-[var(--vf-border)]"
                          />
                        ) : item.kind === 'image' ? (
                          <ImageIcon className="h-4 w-4 text-[var(--vf-kicker)]" />
                        ) : (
                          <FileText className="h-4 w-4 text-[var(--vf-kicker)]" />
                        )}
                        <span className="max-w-[150px] truncate font-medium">{item.name}</span>
                        <span className="text-[11px] text-[var(--vf-kicker)]">
                          {needsReupload
                            ? 'Re-upload'
                            : item.kind === 'text'
                              ? `${item.chunks.length} ${item.chunks.length === 1 ? 'chunk' : 'chunks'}`
                              : item.kind === 'pdf'
                                ? 'PDF RAG'
                                : 'Image RAG'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setSessions((prev) =>
                            removeKnowledgeItemFromSession(prev, activeSession.id, item.id),
                          )
                        }
                        aria-label={`Remove ${item.name} from knowledge base`}
                        className="inline-flex h-5 w-5 items-center justify-center rounded-md text-[var(--vf-text-muted)] hover:bg-[var(--vf-accent)] hover:text-[var(--vf-on-accent)] cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="relative flex items-end gap-2.5 rounded-2xl border border-[var(--vf-border)] bg-[var(--vf-surface)] p-2.5 focus-within:border-[var(--vf-border-strong)]"
            >
              {/* + Icon Button & RAG Upload Popover */}
              <div ref={uploadMenuContainerRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setUploadMenuOpen((prev) => !prev)}
                  disabled={isProcessingUpload}
                  data-testid="rag-upload-button"
                  aria-label="Upload document or image for RAG"
                  aria-expanded={uploadMenuOpen}
                  title="Upload document or image (RAG)"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--vf-border)] bg-[var(--vf-bg)] text-[var(--vf-text)] transition-colors hover:border-[var(--vf-border-strong)] hover:bg-[var(--vf-surface-hover)] disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--vf-accent)]"
                >
                  <Plus className="h-5 w-5" aria-hidden="true" />
                </button>

                {uploadMenuOpen && (
                  <div
                    data-testid="rag-upload-menu"
                    role="menu"
                    aria-label="Upload files for FAQ RAG"
                    className="absolute bottom-13 left-0 z-30 w-64 rounded-xl border border-[var(--vf-border)] bg-[var(--vf-surface)] p-1.5 shadow-xl"
                  >
                    <p className="px-2.5 py-1.5 text-[11px] font-semibold text-[var(--vf-kicker)]">
                      Add to RAG Knowledge Base
                    </p>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setUploadMenuOpen(false);
                        docInputRef.current?.click();
                      }}
                      className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-[var(--vf-text)] transition-colors hover:bg-[var(--vf-surface-hover)] cursor-pointer"
                    >
                      <FileText
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vf-kicker)]"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="font-semibold">Upload Document</p>
                        <p className="text-[11px] text-[var(--vf-text-muted)]">
                          PDF, DOCX, TXT, MD, CSV, JSON
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setUploadMenuOpen(false);
                        imageInputRef.current?.click();
                      }}
                      className="mt-0.5 flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-[var(--vf-text)] transition-colors hover:bg-[var(--vf-surface-hover)] cursor-pointer"
                    >
                      <ImageIcon
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vf-kicker)]"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="font-semibold">Upload Image</p>
                        <p className="text-[11px] text-[var(--vf-text-muted)]">
                          PNG, JPG, WebP, GIF screenshots
                        </p>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              <label htmlFor="faq-chat-input" className="sr-only">
                Ask an FAQ question
              </label>
              <textarea
                id="faq-chat-input"
                ref={textareaRef}
                rows={1}
                maxLength={MAX_PROMPT_LENGTH}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onPaste={handlePaste}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder={
                  isProcessingUpload
                    ? 'Indexing uploaded file for RAG...'
                    : activeKnowledge.length > 0
                      ? 'Ask an FAQ about your uploaded docs or images...'
                      : 'Ask a question or click + to upload a doc/image...'
                }
                className="max-h-36 min-h-[40px] flex-1 resize-none bg-transparent px-1.5 py-2 text-sm text-[var(--vf-text)] placeholder-[var(--vf-text-muted)]/70 focus:outline-none sm:text-[15px]"
              />

              <div className="flex items-center gap-2 shrink-0">
                <span className="hidden text-[11px] text-[var(--vf-text-muted)] tabular-nums sm:inline">
                  {inputValue.length}/{MAX_PROMPT_LENGTH}
                </span>
                <button
                  type="submit"
                  disabled={isSending || isProcessingUpload || !inputValue.trim()}
                  aria-label="Send FAQ question"
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--vf-accent)] px-4 text-sm font-semibold text-[var(--vf-on-accent)] transition-colors hover:bg-[var(--vf-accent-hover)] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                >
                  <span className="hidden sm:inline">Send</span>
                  <SendHorizontal className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </form>

            {/* Mandatory Disclaimer directly below Chatbot input */}
            <p
              data-testid="ai-disclaimer"
              className="mt-2.5 text-center text-xs text-[var(--vf-text-muted)]"
            >
              This response is generated by AI and can make mistakes, so double-check it.
            </p>
          </div>
        </div>
      </div>

      {/* Knowledge Base Inspector Modal */}
      {kbModalOpen && inspectedItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="kb-modal-title"
          style={{ backgroundColor: 'var(--vf-modal-backdrop)' }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setKbModalOpen(false)}
        >
          <div
            className="flex max-h-[82vh] w-full max-w-2xl flex-col rounded-2xl border border-[var(--vf-border)] bg-[var(--vf-surface)] p-6 text-[var(--vf-text)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--vf-border)] pb-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[var(--vf-kicker)]">
                  Session RAG Knowledge Base
                </p>
                <h2
                  id="kb-modal-title"
                  className="mt-1 truncate font-display text-xl font-semibold text-[var(--vf-text)]"
                >
                  {inspectedItem.name}
                </h2>
                <p className="mt-1 text-xs text-[var(--vf-text-muted)]">
                  {formatBytes(inspectedItem.sizeBytes)} ·{' '}
                  {inspectedItem.kind === 'text'
                    ? `${inspectedItem.chunks.length} sanitized chunks indexed`
                    : inspectedItem.kind === 'pdf'
                      ? 'Multimodal PDF document ready for Gemini RAG'
                      : 'Image attached for visual FAQ Q&A'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setKbModalOpen(false)}
                aria-label="Close knowledge inspector"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--vf-border)] bg-[var(--vf-bg)] text-[var(--vf-text)] hover:border-[var(--vf-border-strong)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeKnowledge.length > 1 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {activeKnowledge.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setInspectedItemId(item.id)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                      item.id === inspectedItem.id
                        ? 'border-[var(--vf-accent)] bg-[var(--vf-accent)] text-[var(--vf-on-accent)]'
                        : 'border-[var(--vf-border)] bg-[var(--vf-bg)] text-[var(--vf-text)] hover:border-[var(--vf-border-strong)]'
                    }`}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            )}

            <div className="mt-4 flex-1 overflow-y-auto space-y-3 pr-1">
              {inspectedItem.kind === 'image' && inspectedItem.previewDataUrl && (
                <div className="overflow-hidden rounded-xl border border-[var(--vf-border)] bg-[var(--vf-bg)] p-2">
                  <img
                    src={inspectedItem.previewDataUrl}
                    alt={inspectedItem.name}
                    className="mx-auto max-h-72 rounded-lg object-contain"
                  />
                </div>
              )}

              {inspectedItem.kind === 'pdf' && (
                <div className="rounded-xl border border-[var(--vf-border)] bg-[var(--vf-bg)] p-4 text-sm text-[var(--vf-text-muted)]">
                  This PDF is attached directly to Gemini Helium via multimodal document blocks so
                  tables, headings, and text across pages can answer your FAQ questions accurately.
                </div>
              )}

              {inspectedItem.chunks.map((chunk) => (
                <div
                  key={chunk.id}
                  className="rounded-xl border border-[var(--vf-border)] bg-[var(--vf-bg)] p-3.5"
                >
                  <p className="text-[11px] font-semibold text-[var(--vf-kicker)]">
                    Chunk {chunk.index}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-[var(--vf-text-muted)]">
                    {chunk.text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Security Guardrails Modal */}
      {securityModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="guardrails-modal-title"
          style={{ backgroundColor: 'var(--vf-modal-backdrop)' }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setSecurityModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--vf-border)] bg-[var(--vf-surface)] p-6 text-[var(--vf-text)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[var(--vf-kicker)]">Active Protection</p>
                <h2
                  id="guardrails-modal-title"
                  className="mt-1 font-display text-2xl font-semibold text-[var(--vf-text)]"
                >
                  Security & Privacy Guardrails
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSecurityModalOpen(false)}
                aria-label="Close guardrails modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--vf-border)] bg-[var(--vf-bg)] text-[var(--vf-text)] hover:border-[var(--vf-border-strong)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ul className="mt-4 space-y-2.5 text-sm text-[var(--vf-text-muted)]">
              <li>• Prompt-injection and system-override phrases are automatically blocked.</li>
              <li>
                • Uploaded documents are sanitized against indirect injection and accidental secrets.
              </li>
              <li>• Script tags, SQL clauses, and sensitive IDs are rejected before sending.</li>
              <li>• The built-in Gemini API key stays strictly on the Express server.</li>
              <li>• Conversations are stored locally in your browser with zero tracking.</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
