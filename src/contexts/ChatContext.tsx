'use client';

import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { Conversation, Message, Provider, ApiKeyRecord } from '@/types';
import {
  getAllConversations,
  createConversation,
  deleteConversation,
  getConversation,
  getMessages,
  addMessage,
  searchMessages,
  updateConversation,
} from '@/lib/db';
import { getApiKeyForProvider } from '@/lib/api-keys';
import { TITLE_GENERATION_PROMPT } from '@/lib/systemPrompt';
import { ProviderError, readErrorBody, friendlyError } from '@/lib/errors';

const LAST_CONVERSATION_KEY = 'chatbot_last_conversation';

// Longest we'll wait for a provider to start/continue a stream before giving up.
const STREAM_TIMEOUT_MS = 120_000;

interface ChatContextType {
  conversations: Conversation[];
  activeConversation: Conversation | null;
  messages: Message[];
  loading: boolean;
  /** True while messages for the active conversation are being fetched from IndexedDB */
  loadingMessages: boolean;
  /** True until the initial conversation restore (from localStorage) has resolved */
  restoringConversation: boolean;
  /** True only when the active conversation is the one currently being streamed */
  isStreamingActive: boolean;
  /** The assistant reply currently being streamed, or null when idle.
   *  Rendered directly by the UI so switching away and back never loses the live stream. */
  streamingMessage: Message | null;
  /** The conversation ID currently being auto-renamed (for typing animation), or null */
  renamingConvId: string | null;
  /** The old title being backspaced during rename animation */
  renameOldTitle: string | null;
  setActiveConversation: (conv: Conversation | null) => void;
  startNewConversation: (provider: Provider, model: string) => Promise<Conversation>;
  sendMessage: (content: string, images?: string[], providerOverride?: Provider, modelOverride?: string) => Promise<void>;
  stopStreaming: () => void;
  deleteConv: (id: string) => Promise<void>;
  searchConversations: (query: string) => Promise<Conversation[]>;
  refreshConversations: () => Promise<void>;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const activeConversationRef = useRef<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  // Start as true so the skeleton shows immediately on page load while the
  // conversation and messages are being restored from localStorage/IndexedDB.
  const [loadingMessages, setLoadingMessages] = useState(true);
  // True until the initial conversation restore check has resolved — prevents
  // the "new chat" empty state from flashing before activeConversation is set.
  const [restoringConversation, setRestoringConversation] = useState(true);
  const abortControllerRef = useRef<AbortController | null>(null);
  // Track which conversation is currently being streamed
  const streamingConvIdRef = useRef<string | null>(null);
  // Single source of truth for the in-flight assistant reply. Rendered directly
  // by the UI (ChatWindow) so it updates live regardless of which conversation
  // the user is currently viewing. Never merged into `messages` until it's saved.
  const [streamingMessage, setStreamingMessage] = useState<Message | null>(null);
  const [renamingConvId, setRenamingConvId] = useState<string | null>(null);
  const [renameOldTitle, setRenameOldTitle] = useState<string | null>(null);

  // Keep ref in sync with state
  useEffect(() => {
    activeConversationRef.current = activeConversation;
  }, [activeConversation]);

  const refreshConversations = useCallback(async () => {
    const convs = await getAllConversations();
    setConversations(convs);
  }, []);

  useEffect(() => {
    refreshConversations();
  }, [refreshConversations]);

  // ── Restore the last-active conversation on page refresh ──
  // If there's a saved conversation, keep loadingMessages=true until
  // messages finish loading (handled by the effect below). If there's
  // no saved conversation, clear the skeleton immediately.
  useEffect(() => {
    const savedId = localStorage.getItem(LAST_CONVERSATION_KEY);
    if (!savedId) {
      setRestoringConversation(false);
      setLoadingMessages(false);
      return;
    }
    getConversation(savedId)
      .then((conv) => {
        if (conv && !activeConversationRef.current) {
          setActiveConversation(conv);
          // Don't clear loadingMessages here — the effect below keeps the
          // skeleton up until the messages have actually loaded. But DO clear
          // restoringConversation, otherwise the skeleton would stick forever.
          setRestoringConversation(false);
        } else {
          setRestoringConversation(false);
          setLoadingMessages(false);
        }
      })
      .catch(() => {
        setRestoringConversation(false);
        setLoadingMessages(false);
      });
  }, []);

  // ── Remember which conversation was last active ──
  const setActiveAndRemember = useCallback((conv: Conversation | null) => {
    setActiveConversation(conv);
    if (conv) {
      localStorage.setItem(LAST_CONVERSATION_KEY, conv.id);
    } else {
      localStorage.removeItem(LAST_CONVERSATION_KEY);
    }
  }, []);

  useEffect(() => {
    if (activeConversation) {
      const start = Date.now();
      getMessages(activeConversation.id).then((msgs) => {
        setMessages(msgs);
        // Keep skeleton visible for at least 400ms so the transition feels smooth
        // instead of flashing a blank screen for < 1ms while IndexedDB resolves.
        const elapsed = Date.now() - start;
        const remaining = Math.max(0, 400 - elapsed);
        setTimeout(() => setLoadingMessages(false), remaining);
      }).catch(() => setLoadingMessages(false));
    } else {
      setMessages([]);
      setLoadingMessages(false);
    }
  }, [activeConversation]);

  const startNewConversation = useCallback(
    async (provider: Provider, model: string): Promise<Conversation> => {
      const conv: Conversation = {
        id: crypto.randomUUID(),
        title: 'New Chat',
        provider,
        model,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await createConversation(conv);
      await refreshConversations();
      // Set ref immediately so sendMessage can read it in same tick
      activeConversationRef.current = conv;
      setActiveAndRemember(conv);
      return conv;
    },
    [refreshConversations, setActiveAndRemember]
  );

  const stopStreaming = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  const sendMessage = useCallback(
    async (content: string, images?: string[], providerOverride?: Provider, modelOverride?: string) => {
      // Read from ref to avoid stale closure issues
      const conv = activeConversationRef.current;
      if (!conv) return;
      const activeConversation = conv;

      // Get API key for the provider being used (override or conversation's)
      const activeProvider = providerOverride || activeConversation.provider;
      const activeModel = modelOverride || activeConversation.model;

      // ── Insert model divider if needed (before user message so it renders above) ──
      // Load existing messages to check context. The divider is persisted before the
      // user message so its earlier timestamp places it above in both DB and state.
      const existingMessages = await getMessages(activeConversation.id);
      const isFirstMsgInConv = existingMessages.filter((m) => m.role === 'user').length === 0;
      // Determine last-used model from the most recent divider in message history,
      // NOT from activeConversation.model which is updated lazily on send start below.
      const lastDivider = existingMessages.filter((m) => m.role === 'divider').pop();
      const lastUsedModel = lastDivider
        ? lastDivider.content.replace('Start chat with ', '').replace('Switched to ', '')
        : activeConversation.model;
      const modelChanged = !isFirstMsgInConv && !!activeModel && activeModel !== lastUsedModel;

      if (isFirstMsgInConv || modelChanged) {
        const dividerMsg: Message = {
          id: crypto.randomUUID(),
          conversationId: activeConversation.id,
          role: 'divider',
          content: isFirstMsgInConv
            ? `Start chat with ${activeModel}`
            : `Switched to ${activeModel}`,
          timestamp: new Date().toISOString(),
        };
        await addMessage(dividerMsg);
        setMessages((prev) => [...prev, dividerMsg]);
      }

      // Save user message (after divider so its later timestamp places it below)
      const userMsg: Message = {
        id: crypto.randomUUID(),
        conversationId: activeConversation.id,
        role: 'user',
        content,
        images: images && images.length > 0 ? images : undefined,
        timestamp: new Date().toISOString(),
      };
      await addMessage(userMsg);
      setMessages((prev) => [...prev, userMsg]);

      // Resolve the API key (async — decrypts from localStorage). A failure to
      // decrypt degrades to "no key" rather than aborting the whole send.
      let keyRecord: ApiKeyRecord | undefined;
      try {
        keyRecord = await getApiKeyForProvider(activeProvider);
      } catch {
        keyRecord = undefined;
      }

      if (!keyRecord) {
        const errorMsg: Message = {
          id: crypto.randomUUID(),
          conversationId: activeConversation.id,
          role: 'assistant',
          content: "You haven't added a working access key for this AI service yet. Open Settings → API Keys and add one to get started.",
          timestamp: new Date().toISOString(),
          isError: true,
        };
        await addMessage(errorMsg);
        setMessages((prev) => [...prev, errorMsg]);
        return;
      }

      // Load fresh messages from IndexedDB so we never send stale history
      // (messages state may still hold the previous conversation's data when
      // startNewConversation and sendMessage run in the same tick).
      const freshMessages = await getMessages(activeConversation.id);
      // Filter out divider messages — they are UI-only, not sent to the LLM
      const allMessages = [...freshMessages, userMsg]
        .filter((m) => m.role !== 'divider')
        .map((m) => ({
          role: m.role,
          content: m.images && m.images.length > 0
            ? [
                { type: 'text', text: m.content },
                ...m.images.map((img) => ({
                  type: 'image_url',
                  image_url: { url: img },
                })),
              ]
            : m.content,
        }));

      setLoading(true);
      streamingConvIdRef.current = activeConversation.id;
      const controller = new AbortController();
      abortControllerRef.current = controller;
      let assistantContent = '';
      const streamConversationId = activeConversation.id;
      const assistantMsg: Message = {
        id: crypto.randomUUID(),
        conversationId: streamConversationId,
        role: 'assistant',
        content: '',
        timestamp: new Date().toISOString(),
      };
      // Start streaming — the bubble shows live content in the UI
      setStreamingMessage({ ...assistantMsg });

      // Only touch `messages` if the user is still viewing this conversation.
      const appendIfOnConv = (msg: Message) => {
        if (activeConversationRef.current?.id === streamConversationId) {
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        }
      };

      // ── Push this conversation to the top of Recent Chats ──
      // Resuming an old chat bumps updatedAt so it resurfaces at the top of the
      // recent list; pinned chats stay pinned above it regardless.
      const touchedConversation = {
        ...activeConversation,
        updatedAt: new Date().toISOString(),
      };
      await updateConversation(touchedConversation);
      await refreshConversations();

      // ── Immediately show the user's prompt as the chat name ──
      const isFirstMessage = activeConversation.title === 'New Chat';
      const promptTitle = content.slice(0, 50) + (content.length > 50 ? '...' : '');
      if (isFirstMessage) {
        const promptUpdated = { ...touchedConversation, title: promptTitle };
        await updateConversation(promptUpdated);
        setActiveAndRemember(promptUpdated);
        await refreshConversations();
      }

      // ── Timeout guard ──
      // A manual timeout (not AbortSignal.timeout) so we can tell a server
      // timeout apart from a deliberate user Stop, and clear it on success.
      let timedOut = false;
      const timeoutId = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, STREAM_TIMEOUT_MS);

      // ── Fire BOTH requests in parallel (async) ──
      // 1) Main response stream  2) Title generation (first message only)
      const mainResponsePromise = (async () => {
        try {
          const response = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              provider: activeProvider,
              apiKey: keyRecord!.apiKey,
              baseUrl: keyRecord!.baseUrl,
              model: activeModel,
              messages: allMessages,
              stream: true,
            }),
            signal: controller.signal,
          });

          if (!response.ok) {
            // Read the body as text first — providers often reply with a plain
            // text error (e.g. on 429s) that response.json() would choke on.
            const bodyMessage = await readErrorBody(response);
            throw Object.assign(new Error(bodyMessage), { status: response.status });
          }

          // Read streaming response — robust SSE parser
          const reader = response.body!.getReader();
          const decoder = new TextDecoder();

          let streamDone = false;
          let buffer = '';
          while (!streamDone) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop()!;

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith('data:')) continue;
              const data = trimmed.slice(5).trim();
              if (data === '[DONE]') {
                streamDone = true;
                break;
              }
              let parsed: any;
              try {
                parsed = JSON.parse(data);
              } catch {
                // Malformed line (keep-alive, partial chunk, provider quirk) —
                // skip it; never treat a parse failure as a fatal error.
                console.warn('[SSE] skipped unparseable:', data.slice(0, 120));
                continue;
              }
              // Provider may send an inline error payload even on HTTP 200
              // (some streams first chunk an error object). Surface it as a real
              // error instead of silently dropping it.
              if (parsed.error) {
                const streamStatus =
                  typeof parsed.error.status === 'number' ? parsed.error.status : undefined;
                const streamMessage = parsed.error.message || String(parsed.error);
                throw streamStatus
                  ? new ProviderError(streamStatus, streamMessage)
                  : new Error(streamMessage);
              }
              const delta = parsed.choices?.[0]?.delta || {};
              const token = delta.content || '';
              if (token) {
                assistantContent += token;
                setStreamingMessage((m) => (m ? { ...m, content: assistantContent } : m));
              }
            }
          }

          // Guard: if the stream ended with no content at all, treat it as a
          // failure rather than persisting a blank bubble.
          if (!assistantContent.trim()) {
            const emptyMsg: Message = {
              ...assistantMsg,
              id: crypto.randomUUID(),
              content: "The AI didn't send anything back. This can happen if the model is temporarily unavailable — try sending your message again.",
              isError: true,
            };
            await addMessage(emptyMsg);
            setStreamingMessage(null);
            appendIfOnConv(emptyMsg);
            return;
          }

          // Save assistant message to IndexedDB
          const finalAssistantMsg: Message = {
            ...assistantMsg,
            content: assistantContent,
          };
          await addMessage(finalAssistantMsg);
          setStreamingMessage(null);
          appendIfOnConv(finalAssistantMsg);
        } catch (error: any) {
          if (timedOut) {
            // Server didn't respond in time — abort was our own doing.
            const errorMsg: Message = {
              ...assistantMsg,
              id: crypto.randomUUID(),
              content: friendlyError(undefined, '', error),
              isError: true,
            };
            await addMessage(errorMsg);
            setStreamingMessage(null);
            appendIfOnConv(errorMsg);
          } else if (error.name === 'AbortError') {
            // User clicked Stop — keep any partial response.
            if (assistantContent) {
              const partialMsg: Message = {
                ...assistantMsg,
                content: assistantContent,
                isPartial: true,
              };
              await addMessage(partialMsg);
              setStreamingMessage(null);
              appendIfOnConv(partialMsg);
            } else {
              // No tokens received — show a "stopped" message so the user gets feedback.
              const stoppedMsg: Message = {
                ...assistantMsg,
                content: 'Response stopped before anything came back.',
                isPartial: true,
              };
              await addMessage(stoppedMsg);
              setStreamingMessage(null);
              appendIfOnConv(stoppedMsg);
            }
          } else {
            const friendly = friendlyError(error?.status, error?.message || '', error);
            const errorMsg: Message = {
              ...assistantMsg,
              id: crypto.randomUUID(),
              content: friendly,
              isError: true,
            };
            await addMessage(errorMsg);
            setStreamingMessage(null);
            appendIfOnConv(errorMsg);
          }
        }
      })();

      // ── Title generation (fires at the same time as main response) ──
      // Shares the same AbortController + timeout so a stopped/hung session
      // never leaves the title request running or the loading spinner stuck.
      const titlePromise = isFirstMessage
        ? fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              provider: activeProvider,
              apiKey: keyRecord!.apiKey,
              baseUrl: keyRecord!.baseUrl,
              model: activeModel,
              messages: [
                { role: 'system', content: TITLE_GENERATION_PROMPT },
                { role: 'user', content },
              ],
              stream: false,
            }),
            signal: controller.signal,
          })
            .then(async (titleResponse) => {
              if (titleResponse.ok) {
                const titleData = await titleResponse.json();
                const generatedTitle = (titleData.choices?.[0]?.message?.content || '').trim().slice(0, 50);
                if (generatedTitle && activeConversationRef.current?.id === streamConversationId) {
                  setRenamingConvId(streamConversationId);
                  setRenameOldTitle(promptTitle);
                  const updated = {
                    ...activeConversation,
                    title: generatedTitle,
                    updatedAt: new Date().toISOString(),
                  };
                  await updateConversation(updated);
                  setActiveAndRemember(updated);
                  await refreshConversations();
                  const backspaceTime = promptTitle.length * 30;
                  const typeTime = generatedTitle.length * 40;
                  setTimeout(() => setRenamingConvId(null), backspaceTime + typeTime + 300);
                }
              }
            })
            .catch((err) => {
              // Silent on Stop/timeout; the main stream already reports those.
              if (err?.name !== 'AbortError') console.warn('Title generation failed:', err);
            })
        : Promise.resolve();

      // Wait for both to complete, then ALWAYS clean up — even if something
      // unexpected rejected (the old code could leave loading stuck on a
      // hanging title request or an IndexedDB write error).
      try {
        await Promise.all([mainResponsePromise, titlePromise]);
      } finally {
        clearTimeout(timeoutId);
        abortControllerRef.current = null;
        if (streamingConvIdRef.current === streamConversationId) {
          streamingConvIdRef.current = null;
        }
        setLoading(false);

        // ── Remember which model/provider this chat last used ──
        // Persist on the conversation record so switching back to this chat
        // restores its own model, not whatever chat was open before.
        try {
          const latest = await getConversation(streamConversationId);
          if (latest) {
            const updated = {
              ...latest,
              provider: activeProvider,
              model: activeModel,
              updatedAt: new Date().toISOString(),
            };
            await updateConversation(updated);
            if (activeConversationRef.current?.id === streamConversationId) {
              setActiveAndRemember(updated);
            }
            await refreshConversations();
          }
        } catch {
          // Best-effort: a failed write-back shouldn't surface an error.
        }
      }
    },
    [refreshConversations, setActiveAndRemember]
  );

  const deleteConv = useCallback(
    async (id: string) => {
      await deleteConversation(id);
      if (activeConversation?.id === id) {
        activeConversationRef.current = null;
        setActiveAndRemember(null);
      }
      await refreshConversations();
    },
    [activeConversation, refreshConversations, setActiveAndRemember]
  );

  const searchConversations = useCallback(async (query: string) => {
    if (!query.trim()) {
      const all = await getAllConversations();
      return all;
    }
    return searchMessages(query);
  }, []);

  const isStreamingActive =
    loading && streamingConvIdRef.current === activeConversation?.id;

  return (
    <ChatContext.Provider
      value={{
        conversations,
        activeConversation,
        messages,
        loading,
        loadingMessages,
        restoringConversation,
        isStreamingActive,
        streamingMessage,
        renamingConvId,
        renameOldTitle,
        setActiveConversation: setActiveAndRemember,
        startNewConversation,
        sendMessage,
        stopStreaming,
        deleteConv,
        searchConversations,
        refreshConversations,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return context;
}