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
      const controller = new AbortController();
      abortControllerRef.current = controller;
      let assistantContent = '';
      const assistantMsg: Message = {
        id: crypto.randomUUID(),
        conversationId: activeConversation.id,
        role: 'assistant',
        content: '',
        timestamp: new Date().toISOString(),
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

        // Read streaming response
        const reader = response.body!.getReader();
        const decoder = new TextDecoder();
        setMessages((prev) => [...prev, assistantMsg]);

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split('\n');

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const data = line.slice(6);
              if (data === '[DONE]') break;
              try {
                const parsed = JSON.parse(data);
                const content = parsed.choices?.[0]?.delta?.content || '';
                if (content) {
                  assistantContent += content;
                  setMessages((prev) => {
                    const updated = [...prev];
                    const last = updated[updated.length - 1];
                    if (last.role === 'assistant') {
                      updated[updated.length - 1] = {
                        ...last,
                        content: assistantContent,
                      };
                    }
                    return updated;
                  });
                }
              } catch {}
            }
          }
        }

        // Save assistant message
        const finalAssistantMsg: Message = {
          ...assistantMsg,
          content: assistantContent,
        };
        await addMessage(finalAssistantMsg);

        // Update conversation title from first message
        if (activeConversation.title === 'New Chat') {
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
          // User stopped streaming — save whatever content we have
          if (assistantContent) {
            const partialMsg: Message = {
              ...assistantMsg,
              content: assistantContent,
            };
            await addMessage(partialMsg);
          } else {
            // No content received yet — remove the empty assistant message
            setMessages((prev) => prev.filter((m) => m.id !== assistantMsg.id));
          }
        } else {
          console.error('Chat send error:', error);
          const errorMsg: Message = {
            id: crypto.randomUUID(),
            conversationId: activeConversation.id,
            role: 'assistant',
            content: `Error: ${error.message}`,
            timestamp: new Date().toISOString(),
          };
          await addMessage(errorMsg);
          setMessages((prev) => [...prev, errorMsg]);
        }
      } finally {
        abortControllerRef.current = null;
        setLoading(false);
      }
    },
    [activeConversation, messages]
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

  return (
    <ChatContext.Provider
      value={{
        conversations,
        activeConversation,
        messages,
        loading,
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
