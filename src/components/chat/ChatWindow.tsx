'use client';

import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Provider } from '@/types';
import { useChat } from '@/contexts/ChatContext';
import { getApiKeys } from '@/lib/api-keys';
import { getAvailableProviders, getProviderModels } from '@/lib/providers';
import MessageBubble from './MessageBubble';
import ChatInput from './ChatInput';
import ChatSkeleton from './ChatSkeleton';
import ModelSelector from './ModelSelector';
import MessageNavBar from './MessageNavBar';

// Persisted across refreshes so the last-used provider/model survive a reload.
const LAST_PROVIDER_KEY = 'chatbot_last_provider';
const LAST_MODEL_KEY = 'chatbot_last_model';

export default function ChatWindow({ onOpenSidebar }: { onOpenSidebar?: () => void }) {
  const { activeConversation, messages, isStreamingActive, streamingMessage, loadingMessages, restoringConversation, sendMessage, stopStreaming, startNewConversation } =
    useChat();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [provider, setProvider] = useState<Provider>('');
  const [model, setModel] = useState('');
  const [mounted, setMounted] = useState(false);
  const [hasKeys, setHasKeys] = useState(false);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const isAutoScrollingRef = useRef(true);
  const messageRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  // Provider -> models map, resolved once on mount (API keys decrypt async).
  const modelsByProvRef = useRef<Map<Provider, string[]>>(new Map());

  // Ref callback to store each message div
  const setMsgRef = useCallback((idx: number, el: HTMLDivElement | null) => {
    if (el) {
      messageRefs.current.set(idx, el);
    } else {
      messageRefs.current.delete(idx);
    }
  }, []);

  // Extract user messages for the nav bar
  const userMessages = messages
    .map((msg, idx) => ({ msg, idx }))
    .filter(({ msg }) => msg.role === 'user')
    .map(({ msg, idx }) => ({ index: idx, content: msg.content }));

  // Persist the visible dropdown selection and update state together.
  const applySelection = useCallback((p: Provider, m: string) => {
    setProvider(p);
    setModel(m);
    localStorage.setItem(LAST_PROVIDER_KEY, p);
    localStorage.setItem(LAST_MODEL_KEY, m);
  }, []);

  // Init provider/model/hasKeys on client only (avoids hydration mismatch).
  // Priority: last-used provider/model (validated) -> first available default.
  // A restored conversation's own model is adopted by the sync effect below.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const keys = await getApiKeys();
      const available = await getAvailableProviders();
      const modelsMap = new Map<Provider, string[]>();
      for (const p of available) modelsMap.set(p, await getProviderModels(p));
      modelsByProvRef.current = modelsMap;

      const storedProvider = localStorage.getItem(LAST_PROVIDER_KEY) || '';
      const storedModel = localStorage.getItem(LAST_MODEL_KEY) || '';
      const isValid = (p: Provider, m: string) =>
        !!p && !!m && available.includes(p) && (modelsMap.get(p) || []).some((mm) => mm === m);

      let nextProvider = storedProvider;
      let nextModel = storedModel;
      if (!isValid(nextProvider, nextModel)) {
        nextProvider = available[0] || '';
        nextModel = (modelsMap.get(nextProvider) || [])[0] || '';
      }

      if (!cancelled) {
        setProvider(nextProvider);
        setModel(nextModel);
        setHasKeys(keys.some((k) => k.status === 'valid' || k.status === 'untested'));
        setMounted(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // On conversation switch, adopt THAT chat's own stored model/provider —
  // never the selection carried over from the previously-open chat.
  // Deliberately NOT keyed on provider/model so a mid-conversation dropdown
  // change isn't yanked back to the conversation's values.
  useEffect(() => {
    if (!activeConversation || !mounted) return;
    const { provider: p, model: m } = activeConversation;
    if (!p || !m) return;
    if (p === provider && m === model) return;
    if (modelsByProvRef.current.has(p)) {
      const validModels = modelsByProvRef.current.get(p)!;
      applySelection(p, validModels.includes(m) ? m : validModels[0] || '');
    }
  }, [activeConversation, mounted]);

  // Smart auto-scroll: only scroll to bottom if user is already near the bottom.
  // Uses 'instant' so the user can scroll up without fighting a smooth animation.
  useEffect(() => {
    if (isAutoScrollingRef.current) {
      const container = scrollContainerRef.current;
      if (container) {
        container.scrollTo({ top: container.scrollHeight, behavior: 'instant' });
      }
    }
  }, [messages, streamingMessage?.content]);

  // Track scroll position to determine if user is near bottom
  const handleScroll = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const { scrollTop, scrollHeight, clientHeight } = container;
    const distanceFromBottom = scrollHeight - scrollTop - clientHeight;
    const isNearBottom = distanceFromBottom < 100;

    isAutoScrollingRef.current = isNearBottom;
    setShowScrollDown(!isNearBottom);
  }, []);

  // Scroll to bottom when button is clicked
  const scrollToBottom = useCallback(() => {
    const container = scrollContainerRef.current;
    if (container) {
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    }
    isAutoScrollingRef.current = true;
    setShowScrollDown(false);
  }, []);

  const canSend = mounted && !!provider && !!model;

  // Find the last user message index
  const lastUserMsgIndex = (() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'user') return i;
    }
    return -1;
  })();

  const handleSend = async (content: string, images?: string[]) => {
    if (!canSend) return;
    if (!activeConversation) {
      await startNewConversation(provider, model);
    }
    // Pass current dropdown values as overrides so model/provider
    // changes take effect immediately without creating a new conversation.
    await sendMessage(content, images, provider, model);
  };

  // Handle model/provider change — just switch directly
  const handleProviderChange = useCallback(
    (newProvider: Provider) => {
      const ms = modelsByProvRef.current.get(newProvider) || [];
      const nextModel = ms[0] || '';
      setProvider(newProvider);
      setModel(nextModel);
      localStorage.setItem(LAST_PROVIDER_KEY, newProvider);
      localStorage.setItem(LAST_MODEL_KEY, nextModel);
    },
    []
  );

  const handleModelChange = useCallback((newModel: string) => {
    setModel(newModel);
    localStorage.setItem(LAST_MODEL_KEY, newModel);
  }, []);

  // Handle edit — resend edited message to LLM
  const handleEditMessage = async (messageId: string, newContent: string) => {
    // Remove all messages after the edited one (including the assistant response)
    const msgIndex = messages.findIndex((m) => m.id === messageId);
    if (msgIndex === -1) return;

    // For now, just update the message content in the UI
    // A full implementation would truncate conversation and resend
    // Simple approach: start a new conversation with the edited message
    if (activeConversation) {
      await startNewConversation(provider, model);
      await sendMessage(newContent);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden relative">
      {/* Header */}
      <div className="min-h-14 flex-wrap max-[345px]:flex-nowrap border-b border-[var(--border-color)] bg-bg-secondary flex items-center justify-between px-3 sm:px-6 gap-3 max-[345px]:gap-0 py-2">
        {onOpenSidebar && (
          <button
            onClick={onOpenSidebar}
            className="md:hidden p-1.5 -ml-1 rounded-lg text-text-muted hover:text-text-primary hover:bg-bg-tertiary transition-colors shrink-0"
            title="Open menu"
            aria-label="Open conversation menu"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        )}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 md:ml-auto">
          <ModelSelector
            selectedProvider={provider}
            selectedModel={model}
            onProviderChange={handleProviderChange}
            onModelChange={handleModelChange}
          />
        </div>
      </div>

      {/* Messages area */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto overflow-x-hidden pb-4 flex flex-col relative"
      >
        <div className={`w-full sm:w-[80%] max-w-3xl mx-auto px-3 sm:px-0 flex flex-col ${messages.length === 0 ? 'flex-1 justify-center' : ''}`}>
        {restoringConversation || loadingMessages ? (
          <ChatSkeleton />
        ) : !mounted ? (
          <div className="flex flex-col items-center justify-center text-center py-20">
            <div className="text-4xl sm:text-5xl mb-4">💬</div>
            <h3 className="text-base sm:text-lg font-medium text-text-primary mb-2">
              Start a Conversation
            </h3>
            <p className="text-xs sm:text-sm text-text-secondary">
              Type a message below to begin chatting
            </p>
          </div>
        ) : !hasKeys ? (
          <div className="flex flex-col items-center justify-center text-center py-20">
            <div className="text-4xl sm:text-5xl mb-4">🔑</div>
            <h3 className="text-base sm:text-lg font-medium text-text-primary mb-2">
              No API Keys Configured
            </h3>
            <p className="text-xs sm:text-sm text-text-secondary max-w-md">
              Add your API keys in the{' '}
              <a href="/settings" className="text-text-primary underline">
                Settings
              </a>{' '}
              page to start chatting with AI models.
            </p>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-20">
            <div className="text-4xl sm:text-5xl mb-4">💬</div>
            <h3 className="text-base sm:text-lg font-medium text-text-primary mb-2">
              Start a Conversation
            </h3>
            <p className="text-xs sm:text-sm text-text-secondary">
              Type a message below to begin chatting
            </p>
          </div>
        ) : (
          <div className="pt-12">
            {messages.map((msg, idx) => (
              <div
                key={msg.id}
                id={`msg-${idx}`}
                data-msg-index={idx}
                ref={(el) => setMsgRef(idx, el)}
              >
                <MessageBubble
                  message={msg}
                  isLastUserMessage={idx === lastUserMsgIndex}
                  onEdit={handleEditMessage}
                />
              </div>
            ))}
            {streamingMessage && streamingMessage.conversationId === activeConversation?.id && (
              <div
                key={streamingMessage.id}
                id={`msg-${messages.length}`}
                data-msg-index={messages.length}
                ref={(el) => setMsgRef(messages.length, el)}
              >
                <MessageBubble message={streamingMessage} />
              </div>
            )}
            {isStreamingActive && streamingMessage && streamingMessage.content === '' && (
              <div className="flex justify-start mb-3">
                <div className="bg-bg-secondary border border-[var(--border-color-light)] rounded-2xl rounded-bl-md px-4 py-2.5">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-text-muted rounded-full animate-bounce" />
                    <div className="w-2 h-2 bg-text-muted rounded-full animate-bounce [animation-delay:0.1s]" />
                    <div className="w-2 h-2 bg-text-muted rounded-full animate-bounce [animation-delay:0.2s]" />
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
        </div>

        {/* Scroll to bottom button — sticky inside scroll area, no background strip */}
        {showScrollDown && (
          <div className="sticky bottom-0 flex justify-center pb-2 -mb-2 z-10 pointer-events-none">
            <button
              onClick={scrollToBottom}
              className="pointer-events-auto w-10 h-10 rounded-full bg-bg-tertiary/80 border border-[var(--border-color-light)] flex items-center justify-center text-text-muted hover:text-text-primary hover:bg-bg-hover transition-all shadow-md backdrop-blur-sm"
              title="Scroll to bottom"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
              </svg>
            </button>
          </div>
        )}
      </div>

      {/* Message navigation bar — right side, proportional bars per user message */}
      <MessageNavBar
        userMessages={userMessages}
        scrollContainerRef={scrollContainerRef}
        messageRefs={messageRefs.current}
        onNavigate={(idx) => {}}
      />

      {/* Input */}
      <ChatInput onSend={handleSend} onStop={stopStreaming} loading={isStreamingActive} />
    </div>
  );
}