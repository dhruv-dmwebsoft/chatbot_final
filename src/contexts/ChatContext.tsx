'use client';

import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { Conversation, Message, Provider } from '@/types';
import {
  getAllConversations,
  createConversation,
  deleteConversation,
  getMessages,
  addMessage,
  searchMessages,
  updateConversation,
} from '@/lib/db';

interface ChatContextType {
  conversations: Conversation[];
  activeConversation: Conversation | null;
  messages: Message[];
  loading: boolean;
  /** True only when the active conversation is the one currently being streamed */
  isStreamingActive: boolean;
  /** The assistant reply currently being streamed, or null when idle.
   *  Rendered directly by the UI so switching away and back never loses the live stream. */
  streamingMessage: Message | null;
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
  const abortControllerRef = useRef<AbortController | null>(null);
  // Track which conversation is currently being streamed
  const streamingConvIdRef = useRef<string | null>(null);
  // Single source of truth for the in-flight assistant reply. Rendered directly
  // by the UI (ChatWindow) so it updates live regardless of which conversation
  // the user is currently viewing. Never merged into `messages` until it's saved.
  const [streamingMessage, setStreamingMessage] = useState<Message | null>(null);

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

  useEffect(() => {
    if (activeConversation) {
      getMessages(activeConversation.id).then(setMessages);
    } else {
      setMessages([]);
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
      setActiveConversation(conv);
      return conv;
    },
    [refreshConversations]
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

      // Save user message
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

      // Get API key for the provider being used (override or conversation's)
      const activeProvider = providerOverride || activeConversation.provider;
      const activeModel = modelOverride || activeConversation.model;
      const keys = JSON.parse(localStorage.getItem('chatbot_api_keys') || '[]');
      const keyRecord = keys.find(
        (k: any) =>
          k.provider === activeProvider &&
          (k.status === 'valid' || k.status === 'untested')
      );

      if (!keyRecord) {
        const errorMsg: Message = {
          id: crypto.randomUUID(),
          conversationId: activeConversation.id,
          role: 'assistant',
          content: 'No valid API key found for this provider. Please add one in Settings.',
          timestamp: new Date().toISOString(),
        };
        await addMessage(errorMsg);
        setMessages((prev) => [...prev, errorMsg]);
        return;
      }

      // Load fresh messages from IndexedDB so we never send stale history
      // (messages state may still hold the previous conversation's data when
      // startNewConversation and sendMessage run in the same tick).
      const freshMessages = await getMessages(activeConversation.id);
      const allMessages = [...freshMessages, userMsg].map((m) => ({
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
      // Guards against appending to another conversation's view, and dedupes
      // in case a re-fetch already loaded the same message id.
      const appendIfOnConv = (msg: Message) => {
        if (activeConversationRef.current?.id === streamConversationId) {
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        }
      };

      try {
        console.log('Sending chat request:', {
          provider: activeProvider,
          model: activeModel,
          baseUrl: keyRecord.baseUrl,
          messageCount: allMessages.length,
        });
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider: activeProvider,
            apiKey: keyRecord.apiKey,
            baseUrl: keyRecord.baseUrl,
            model: activeModel,
            messages: allMessages,
            stream: true,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || 'Chat request failed');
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
          buffer = lines.pop()!; // keep incomplete last line in buffer

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const data = trimmed.slice(5).trim();
            if (data === '[DONE]') {
              streamDone = true;
              break;
            }
            try {
              const parsed = JSON.parse(data);
              const delta = parsed.choices?.[0]?.delta || {};
              const token = delta.content || '';
              if (token) {
                assistantContent += token;
                // Update the single streaming bubble. Safe to set even when the
                // user is viewing another conversation — the bubble is only
                // rendered when its conversation is active again.
                setStreamingMessage((m) => (m ? { ...m, content: assistantContent } : m));
              }
            } catch {
              // Unparseable SSE line — log instead of silently discarding
              console.warn('[SSE] skipped unparseable:', data.slice(0, 120));
            }
          }
        }

        // Save assistant message to IndexedDB (always, even if user switched)
        const finalAssistantMsg: Message = {
          ...assistantMsg,
          content: assistantContent,
        };
        await addMessage(finalAssistantMsg);
        // Remove the streaming bubble and show the persisted message in the UI
        setStreamingMessage(null);
        appendIfOnConv(finalAssistantMsg);

        // Update conversation title from first user message (only if still active)
        if (
          activeConversationRef.current?.id === streamConversationId &&
          activeConversation.title === 'New Chat'
        ) {
          const updated = {
            ...activeConversation,
            title: content.slice(0, 50) + (content.length > 50 ? '...' : ''),
            updatedAt: new Date().toISOString(),
          };
          await updateConversation(updated);
          setActiveConversation(updated);
          await refreshConversations();
        }
      } catch (error: any) {
        if (error.name === 'AbortError') {
          // User stopped streaming — save whatever content we have to IndexedDB
          if (assistantContent) {
            const partialMsg: Message = {
              ...assistantMsg,
              content: assistantContent,
            };
            await addMessage(partialMsg);
            setStreamingMessage(null);
            appendIfOnConv(partialMsg);
          } else {
            // No content received yet — just drop the empty streaming bubble
            setStreamingMessage(null);
          }
        } else {
          console.error('Chat send error:', error);
          // Save error to IndexedDB so it persists
          const errorMsg: Message = {
            id: crypto.randomUUID(),
            conversationId: streamConversationId,
            role: 'assistant',
            content: `Error: ${error.message}`,
            timestamp: new Date().toISOString(),
          };
          await addMessage(errorMsg);
          setStreamingMessage(null);
          // Only show error in UI if still on same conversation
          appendIfOnConv(errorMsg);
        }
      } finally {
        abortControllerRef.current = null;
        // Only clear if this stream is still the current one (handles concurrent streams)
        if (streamingConvIdRef.current === streamConversationId) {
          streamingConvIdRef.current = null;
        }
        setLoading(false);
      }
    },
    [activeConversation]
  );

  const deleteConv = useCallback(
    async (id: string) => {
      await deleteConversation(id);
      if (activeConversation?.id === id) {
        setActiveConversation(null);
      }
      await refreshConversations();
    },
    [activeConversation, refreshConversations]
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
        isStreamingActive,
        streamingMessage,
        setActiveConversation,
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
