'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Conversation } from '@/types';
import { getProviderInfo } from '@/lib/providers';
import { useChat } from '@/contexts/ChatContext';
import { updateConversation } from '@/lib/db';
import SearchBar from './SearchBar';

interface SidebarProps {
  /** On mobile this toggles the sidebar as an overlay drawer. */
  mobileOpen?: boolean;
  /** Called when the drawer should close (backdrop tap, selecting a chat). */
  onClose?: () => void;
}

export default function Sidebar({ mobileOpen = false, onClose }: SidebarProps) {
  const {
    conversations,
    activeConversation,
    setActiveConversation,
    deleteConv,
    searchConversations,
    refreshConversations,
    renamingConvId,
    renameOldTitle,
  } = useChat();

  const [filteredConversations, setFilteredConversations] = useState<Conversation[] | null>(null);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Conversation[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [contextMenuConvId, setContextMenuConvId] = useState<string | null>(null);
  const [contextMenuPos, setContextMenuPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const searchInputRef = useRef<HTMLInputElement>(null);

  const handleSearch = useCallback(
    async (query: string) => {
      if (!query.trim()) {
        setFilteredConversations(null);
        return;
      }
      const results = await searchConversations(query);
      setFilteredConversations(results);
    },
    [searchConversations]
  );

  const handlePin = useCallback(
    async (conv: Conversation) => {
      const updated = { ...conv, pinned: !conv.pinned, updatedAt: new Date().toISOString() };
      await updateConversation(updated);
      await refreshConversations();
      if (activeConversation?.id === conv.id) setActiveConversation(updated);
    },
    [activeConversation, refreshConversations, setActiveConversation]
  );

  const displayConversations = (filteredConversations ?? conversations).slice().sort((a, b) => {
    // Pinned conversations first
    if (a.pinned && !b.pinned) return -1;
    if (!a.pinned && b.pinned) return 1;
    // Then by updatedAt descending
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });

  const pinnedConversations = displayConversations.filter((c) => c.pinned);
  const recentConversations = displayConversations.filter((c) => !c.pinned);

  const renderConversationRow = (conv: Conversation) => {
    const isActive = activeConversation?.id === conv.id;
    const isEditing = editingId === conv.id;
    return (
      <div
        key={conv.id}
        onClick={() => { if (!isEditing) { setActiveConversation(conv); onClose?.(); } }}
        onContextMenu={(e) => {
          // Only show the custom context menu on mobile (<768px). On desktop
          // the pin/rename/delete hover actions replace it, so keep the native menu.
          if (!window.matchMedia('(max-width: 767px)').matches) return;
          e.preventDefault();
          e.stopPropagation();
          setContextMenuConvId(conv.id);
          setContextMenuPos({ x: e.clientX, y: e.clientY });
        }}
        className={`group flex items-center gap-2 px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${
          isActive
            ? 'bg-bg-tertiary text-text-primary'
            : 'text-text-secondary hover:bg-bg-tertiary/50 hover:text-text-primary'
        }`}
      >
        {isEditing ? (
          <input
            autoFocus
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onKeyDown={async (e) => {
              if (e.key === 'Enter' && editTitle.trim()) {
                const updated = { ...conv, title: editTitle.trim(), updatedAt: new Date().toISOString() };
                await updateConversation(updated);
                await refreshConversations();
                if (activeConversation?.id === conv.id) setActiveConversation(updated);
                setEditingId(null);
              }
              if (e.key === 'Escape') setEditingId(null);
            }}
            onBlur={async () => {
              if (editTitle.trim() && editTitle.trim() !== conv.title) {
                const updated = { ...conv, title: editTitle.trim(), updatedAt: new Date().toISOString() };
                await updateConversation(updated);
                await refreshConversations();
                if (activeConversation?.id === conv.id) setActiveConversation(updated);
              }
              setEditingId(null);
            }}
            onClick={(e) => e.stopPropagation()}
            className="flex-1 bg-transparent border-none outline-none text-sm text-text-primary truncate"
          />
        ) : (
          <span className={`flex-1 min-w-0 truncate text-sm transition-[max-width] duration-200 ${
            conv.pinned
              ? 'md:group-hover:max-w-[calc(100%-72px)]'
              : 'md:group-hover:max-w-[calc(100%-60px)]'
          }`}>
            {renamingConvId === conv.id ? (
              <TypingText oldText={renameOldTitle || ''} newText={conv.title} />
            ) : (
              conv.title
            )}
          </span>
        )}
        {conv.pinned && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              handlePin(conv);
            }}
            className="shrink-0 p-0.5 text-accent-primary hover:text-accent-hover transition-colors"
            title="Unpin"
            aria-label="Unpin chat"
          >
            <svg className="w-3.5 h-3.5 rotate-45" viewBox="0 0 24 24" fill="currentColor">
              <path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z" />
            </svg>
          </button>
        )}
        <div className="hidden md:flex items-center gap-0.5 w-0 md:group-hover:w-auto overflow-hidden transition-all duration-200">
          {!conv.pinned && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                handlePin(conv);
              }}
              className="p-1 text-text-muted hover:text-text-primary transition-colors"
              title="Pin"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z" />
              </svg>
            </button>
          )}
          <button
            onClick={(e) => {
              e.stopPropagation();
              setEditingId(conv.id);
              setEditTitle(conv.title);
            }}
            className="p-1 text-text-muted hover:text-text-primary transition-colors"
            title="Rename"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setDeleteConfirmId(conv.id);
            }}
            className="p-1 text-text-muted hover:text-red-400 transition-colors"
            title="Delete"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </div>
    );
  };

  // Open search modal and focus input
  const openSearchModal = () => {
    setShowSearchModal(true);
    setSearchQuery('');
    setSearchResults([]);
    // Push a history entry so back button closes the modal on mobile
    window.history.pushState({ searchModal: true }, '');
    setTimeout(() => searchInputRef.current?.focus(), 100);
  };

  const closeSearchModal = () => {
    // Only go back if we pushed a state (avoid double-back)
    if (window.history.state?.searchModal) {
      window.history.back();
    }
    setShowSearchModal(false);
    setSearchQuery('');
    setSearchResults([]);
  };

  // Live search as user types
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      const results = await searchConversations(searchQuery);
      if (!cancelled) setSearchResults(results);
    }, 200);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [searchQuery, searchConversations]);

  // Close modal on Escape + mobile back button
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showSearchModal) closeSearchModal();
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        openSearchModal();
      }
    };
    const handlePopState = () => {
      if (showSearchModal) {
        setShowSearchModal(false);
        setSearchQuery('');
        setSearchResults([]);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [showSearchModal]);

  // Recent chats — show latest 7 (or search results if searching)
  const recentChats = searchQuery.trim() ? searchResults : conversations.slice(0, 7);

  return (
    <>
      {/* Mobile backdrop — only below md, when the drawer is open */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 md:hidden"
          onClick={onClose}
          aria-hidden
        />
      )}
      <div
        className={`relative z-40 flex flex-col h-full w-64 bg-bg-secondary border-r border-[var(--border-color)]
          max-md:absolute max-md:inset-y-0 max-md:left-0 max-md:shadow-2xl
          ${mobileOpen ? 'max-md:flex' : 'max-md:hidden'}`}
        style={{
          // Very tight background fade at the very bottom edge only —
          // the rest stays flat sidebar gray, no spread above the transition.
          backgroundImage:
            'linear-gradient(to bottom, transparent 0%, transparent 95%, var(--bg-primary) 100%)',
        }}
      >
      {/* Header — "AI Chat" with full-width underline + search icon */}
      <div className="px-4 pt-4 pb-3 border-b border-[var(--border-color)]">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-text-primary">AI Chat</h2>
          <button
            onClick={openSearchModal}
            className="p-1.5 rounded-lg text-text-muted hover:text-text-secondary hover:bg-bg-tertiary transition-colors"
            title="Search"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </button>
        </div>
      </div>
      {/* New Chat button */}
      <div className="px-4 py-3">
        <button
          onClick={() => {
            if (activeConversation) {
              setActiveConversation(null);
            }
            onClose?.();
          }}
          className={`flex items-center gap-2 w-full px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
            !activeConversation
              ? 'text-text-muted cursor-default'
              : 'text-text-secondary hover:text-text-primary hover:bg-bg-tertiary'
          }`}
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New Chat
        </button>
      </div>

      {/* Conversation list */}
      <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-1 [mask-image:linear-gradient(to_bottom,black_0%,black_94%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_bottom,black_0%,black_94%,transparent_100%)]">
        {displayConversations.length === 0 ? (
          <p className="text-sm text-text-muted text-center py-8">
            {filteredConversations !== null
              ? 'No results found'
              : 'No conversations yet'}
          </p>
        ) : (
          <>
            {/* Pinned Chats section */}
            {pinnedConversations.length > 0 && (
              <div className="mb-1">
                <p className="px-3 py-1.5 text-[10px] font-semibold text-text-muted uppercase tracking-wider">Pinned Chats</p>
                {pinnedConversations.map((conv) => renderConversationRow(conv))}
              </div>
            )}

            {/* Recent Chats section */}
            {recentConversations.length > 0 && (
              <div>
                <p className="px-3 py-1.5 text-[10px] font-semibold text-text-muted uppercase tracking-wider">Recent Chats</p>
                {recentConversations.map((conv) => renderConversationRow(conv))}
              </div>
            )}
          </>
        )}
      </div>

      {/* User profile — the list above fades out via CSS mask on the scroll container */}
      <div className="relative z-10 px-4 py-4">
        <div className="relative flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-bg-tertiary flex items-center justify-center shrink-0">
            <svg className="w-5 h-5 text-text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </div>
          <span className="flex-1 text-sm text-text-secondary truncate">Anonymous</span>
          <a
            href="/settings"
            className="text-gray-500 hover:text-text-primary transition-colors shrink-0"
            title="Settings"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </a>
        </div>
      </div>

      {/* Mobile context menu — shown on long-press / right-click */}
      {contextMenuConvId && (
        <div className="fixed inset-0 z-50" onClick={() => setContextMenuConvId(null)}>
          <div
            className="absolute z-50 w-40 bg-bg-secondary border border-[var(--border-color-light)] rounded-xl shadow-2xl py-1 overflow-hidden"
            style={{ left: contextMenuPos.x, top: contextMenuPos.y }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => {
                const conv = displayConversations.find((c) => c.id === contextMenuConvId);
                if (conv) {
                  handlePin(conv);
                }
                setContextMenuConvId(null);
              }}
              className="flex items-center gap-2 w-full px-3 py-2.5 text-sm text-text-secondary hover:bg-bg-tertiary hover:text-text-primary transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z" />
              </svg>
              {displayConversations.find((c) => c.id === contextMenuConvId)?.pinned ? 'Unpin Chat' : 'Pin Chat'}
            </button>
            <button
              onClick={() => {
                const conv = displayConversations.find((c) => c.id === contextMenuConvId);
                if (conv) {
                  setEditingId(conv.id);
                  setEditTitle(conv.title);
                }
                setContextMenuConvId(null);
              }}
              className="flex items-center gap-2 w-full px-3 py-2.5 text-sm text-text-secondary hover:bg-bg-tertiary hover:text-text-primary transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              Rename
            </button>
            <button
              onClick={() => {
                setDeleteConfirmId(contextMenuConvId);
                setContextMenuConvId(null);
              }}
              className="flex items-center gap-2 w-full px-3 py-2.5 text-sm text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              Delete
            </button>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60" onClick={() => setDeleteConfirmId(null)} />
          <div className="relative w-full max-w-sm mx-4 bg-bg-secondary border border-[var(--border-color-light)] rounded-2xl shadow-2xl p-6">
            <h3 className="text-lg font-semibold text-text-primary mb-2">Delete conversation?</h3>
            <p className="text-sm text-text-secondary mb-6">This action cannot be undone.</p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 text-sm font-medium rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  deleteConv(deleteConfirmId);
                  setDeleteConfirmId(null);
                }}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-red-500 text-white hover:bg-red-600 transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Search modal overlay */}
      {showSearchModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh]">
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/60" onClick={closeSearchModal} />

          {/* Modal */}
          <div className="relative w-full max-w-lg mx-4 bg-bg-secondary border border-[var(--border-color-light)] rounded-2xl shadow-2xl overflow-hidden">
            {/* Search input */}
            <div className="flex items-center gap-3 px-5 py-4 border-b border-[var(--border-color-light)]">
              <svg className="w-5 h-5 text-text-muted shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search..."
                className="flex-1 bg-transparent border-none outline-none text-sm text-text-primary placeholder:text-text-muted"
              />
              <button
                onClick={closeSearchModal}
                className="p-1 rounded-md text-text-muted hover:text-text-secondary hover:bg-bg-tertiary transition-colors"
                title="Close"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Recent chats / Results */}
            <div className="max-h-80 overflow-y-auto">
              <div className="px-5 py-3">
                <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                  {searchQuery.trim() ? 'Results' : 'Recent chats'}
                </h3>
              </div>
              {recentChats.length === 0 ? (
                <div className="px-5 pb-4">
                  <p className="text-sm text-text-muted">
                    {searchQuery.trim() ? 'No conversations found' : 'No recent chats'}
                  </p>
                </div>
              ) : (
                <div className="pb-2">
                  {recentChats.map((conv) => (
                    <button
                      key={conv.id}
                      onClick={() => {
                        setActiveConversation(conv);
                        closeSearchModal();
                        onClose?.();
                      }}
                      className="w-full flex items-center gap-3 px-5 py-2.5 text-left hover:bg-bg-tertiary transition-colors"
                    >
                      <svg className="w-4 h-4 text-text-muted shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                      </svg>
                      <span className="flex-1 truncate text-sm text-text-secondary">{conv.title}</span>
                      <span className="text-[10px] text-text-muted shrink-0">
                        {new Date(conv.updatedAt).toLocaleDateString()}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
    </>
  );
}

/** Animates backspacing old text then typing new text character-by-character. */
function TypingText({ oldText, newText }: { oldText: string; newText: string }) {
  const [phase, setPhase] = useState<'backspace' | 'type'>('backspace');
  const [displayed, setDisplayed] = useState(oldText);

  useEffect(() => {
    if (!oldText && !newText) return;

    // Phase 1: Backspace the old text
    if (phase === 'backspace') {
      let len = oldText.length;
      setDisplayed(oldText);
      if (len === 0) {
        setPhase('type');
        return;
      }
      const interval = setInterval(() => {
        len--;
        setDisplayed(oldText.slice(0, len));
        if (len <= 0) {
          clearInterval(interval);
          setPhase('type');
        }
      }, 30);
      return () => clearInterval(interval);
    }

    // Phase 2: Type the new text
    if (phase === 'type') {
      let i = 0;
      setDisplayed('');
      const interval = setInterval(() => {
        i++;
        setDisplayed(newText.slice(0, i));
        if (i >= newText.length) clearInterval(interval);
      }, 40);
      return () => clearInterval(interval);
    }
  }, [oldText, newText, phase]);

  const isTyping = (phase === 'backspace' && displayed.length > 0) ||
    (phase === 'type' && displayed.length < newText.length);

  return (
    <span>
      {displayed}
      {isTyping && (
        <span className="inline-block w-[2px] h-[1em] bg-text-primary ml-[1px] align-text-bottom animate-pulse" />
      )}
    </span>
  );
}
