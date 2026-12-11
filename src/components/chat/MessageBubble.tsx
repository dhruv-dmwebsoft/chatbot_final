'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Message } from '@/types';
import MarkdownMessage from '@/components/MarkdownMessage';

interface MessageBubbleProps {
  message: Message;
  isLastUserMessage?: boolean;
  onDelete?: (id: string) => void;
  onEdit?: (id: string, newContent: string) => void;
}

// Big user messages are clamped to this many visible lines until "Show more".
const USER_CLAMP_LINES = 7;

export default function MessageBubble({ message, isLastUserMessage, onDelete, onEdit }: MessageBubbleProps) {
  const isUser = message.role === 'user';
  const [showActions, setShowActions] = useState(false);
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(message.content);
  const [expanded, setExpanded] = useState(false);
  const [isTruncatable, setIsTruncatable] = useState(false);
  const [editBubbleWidth, setEditBubbleWidth] = useState<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const heightMeasureRef = useRef<HTMLDivElement>(null);
  const userContentRef = useRef<HTMLDivElement>(null);
  const displayContentWidthRef = useRef<number>(0);
  const displayContentHeightRef = useRef<number>(0);

  // Detect whether the user message actually overflows the 7-line clamp.
  // The clamp class is applied on first render, so scrollHeight (full content)
  // vs clientHeight (visible height) tells us if lines are genuinely hidden.
  useEffect(() => {
    if (!isUser) return;
    const el = userContentRef.current;
    if (!el) return;
    setIsTruncatable(el.scrollHeight > el.clientHeight + 1);
  }, [message.content, isUser]);

  // Re-measure on window resize — text re-wraps at different widths.
  // Skipped while expanded so the collapsed state keeps its measurements.
  useEffect(() => {
    if (!isUser || expanded) return;
    const onResize = () => {
      const el = userContentRef.current;
      if (!el) return;
      setIsTruncatable(el.scrollHeight > el.clientHeight + 1);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [isUser, expanded]);

  // Move cursor to end when edit mode starts, measure width, and auto-resize textarea
  useEffect(() => {
    if (editing && textareaRef.current) {
      const len = textareaRef.current.value.length;
      textareaRef.current.setSelectionRange(len, len);
      textareaRef.current.focus();
      // Set height to match the display content's actual height
      if (displayContentHeightRef.current > 0) {
        textareaRef.current.style.height = displayContentHeightRef.current + 'px';
      }
      // Use the captured display content width to match the edit bubble exactly
      if (displayContentWidthRef.current > 0) {
        setEditBubbleWidth(displayContentWidthRef.current + 32); // +32 for px-4
      }
    }
  }, [editing]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleEditSubmit = () => {
    onEdit?.(message.id, editContent);
    setEditing(false);
  };

  const handleEditCancel = () => {
    setEditing(false);
    setEditContent(message.content);
  };

  // Hidden measurement div — mirrors textarea styling to get exact content height
  const heightMeasureDiv = (
    <div
      ref={heightMeasureRef}
      aria-hidden
      className="fixed top-0 left-0 overflow-hidden pointer-events-none invisible"
      style={{
        fontSize: '14px',
        lineHeight: '1.6',
        padding: '0',
        border: 'none',
        whiteSpace: 'pre-wrap',
        wordWrap: 'break-word',
        overflowWrap: 'break-word',
        wordBreak: 'break-word',
      }}
    />
  );

  // In edit mode — show textarea styled like a normal bubble
  if (editing) {
    return (
      <>
        {heightMeasureDiv}
        <div className={`flex ${isUser ? 'justify-end pr-4' : 'justify-start'} mb-3`}>
        <div className={`flex flex-col min-w-0 ${isUser ? 'items-end flex-1' : 'items-start'}`}>
          <div className={`rounded-2xl text-[14px] sm:text-[16px] leading-[1.6] overflow-hidden ${
            isUser
              ? 'bg-[var(--user-bubble)] text-text-primary max-w-[80%] px-4 py-2.5 flex'
              : 'text-text-primary'
          }`}
            style={isUser && editBubbleWidth ? { width: editBubbleWidth + 32 } : undefined}
          >
            <textarea
              ref={textareaRef}
              value={editContent}
              onChange={(e) => {
                setEditContent(e.target.value);
                // Auto-resize textarea to fit content using hidden measurement div
                const el = heightMeasureRef.current;
                if (el) {
                  const taWidth = e.target.clientWidth;
                  el.style.width = taWidth + 'px';
                  el.textContent = e.target.value || ' ';
                  el.style.height = 'auto';
                  e.target.style.height = el.scrollHeight + 'px';
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleEditSubmit();
                }
                if (e.key === 'Escape') handleEditCancel();
              }}
              className="flex-1 min-w-0 bg-transparent border-none outline-none resize-none text-[14px] sm:text-[16px] leading-[1.6] text-text-primary p-0 textarea-auto"
              rows={1}
            />
          </div>
          <div className={`flex items-center gap-2 mt-2 ${isUser ? 'flex-row-reverse' : ''}`}>
            <button
              onClick={handleEditSubmit}
              className="px-3 py-1.5 rounded-lg bg-accent-primary text-accent-text hover:bg-accent-hover hover:text-accent-text-hover transition-colors text-xs font-medium"
              title="Send (Enter)"
            >
              Send
            </button>
            <button
              onClick={handleEditCancel}
              className="p-1.5 rounded-lg text-text-muted hover:text-text-secondary hover:bg-bg-tertiary transition-colors"
              title="Cancel (Esc)"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      </div>
      </>
    );
  }

  // Divider / model-change label — plain muted text, aligned above the user bubble
  if (message.role === 'divider') {
    return (
      <div className="flex justify-center py-4">
        <span className="text-[11px] text-text-muted">{message.content}</span>
      </div>
    );
  }

  return (
    <>
    {heightMeasureDiv}
    <div
      className={`flex w-full ${isUser ? 'justify-end pr-4' : 'justify-start'} mb-3 ${isUser ? '' : 'mt-4'} group`}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
    >
      <div className={`flex flex-col min-w-0 ${isUser ? 'items-end flex-1' : 'items-start'}`}>
        {/* Message bubble */}
        <div
          className={`rounded-2xl text-[14px] sm:text-[16px] leading-[1.6] break-words ${
            message.isError
              ? 'bg-red-500/10 border border-red-500/30 text-red-400 max-w-full px-4 py-3'
              : isUser
                ? 'bg-[var(--user-bubble)] text-text-primary max-w-[80%] px-4 py-2.5'
                : 'text-text-primary max-w-full min-w-0 overflow-hidden'
          }`}
        >
          {/* Images */}
          {message.images && message.images.length > 0 && (
            <div className={`flex gap-1.5 p-2 ${message.content ? '' : 'p-0'}`}>
              {message.images.map((img, i) => (
                <img
                  key={i}
                  src={img}
                  alt={`Uploaded image ${i + 1}`}
                  className={`max-h-48 rounded-lg object-cover ${
                    message.images!.length === 1 ? 'max-w-full' : 'max-w-[48%]'
                  }`}
                />
              ))}
            </div>
          )}
          {/* Text content */}
          {message.content && message.content.trim() !== ' ' && (
            <div
              className={`${isUser ? '' : 'px-4 py-3 min-w-0'}`}
              style={isUser ? { overflowWrap: 'break-word', wordBreak: 'break-word' } : undefined}
            >
              {/* Error icon */}
              {message.isError && (
                <div className="flex items-center gap-1.5 mb-1.5 text-red-400">
                  <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                  <span className="text-xs font-medium">Error</span>
                </div>
              )}
              {isUser ? (
                <>
                  <div
                    ref={userContentRef}
                    className={`${isUser && !expanded ? 'line-clamp-7' : ''}`}
                    style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}
                  >
                    {message.content.split('\n').map((line, i) => (
                      <React.Fragment key={i}>
                        {line}
                        {i < message.content.split('\n').length - 1 && <br />}
                      </React.Fragment>
                    ))}
                  </div>
                  {(isTruncatable || expanded) && (
                    <button
                      onClick={() => setExpanded(!expanded)}
                      className="flex items-center gap-1 text-text-muted hover:text-text-secondary text-sm mt-2 transition-colors"
                    >
                      {expanded ? (
                        <>
                          Show less
                          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 15l7-7 7 7" />
                          </svg>
                        </>
                      ) : (
                        <>
                          Show more
                          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                          </svg>
                        </>
                      )}
                    </button>
                  )}
                </>
              ) : (
                <MarkdownMessage content={message.content} />
              )}
            </div>
          )}
          {/* Partial / stopped indicator */}
          {message.isPartial && (
            <div className={`text-[11px] text-text-muted ${message.isError ? 'px-4 pb-1' : 'px-4 pb-1'}`}>
              (Stopped)
            </div>
          )}
        </div>

        {/* Action buttons — gap always reserved, icons fade in on hover */}
        <div className={`flex items-center gap-1 mt-1 ${isUser ? 'flex-row-reverse' : ''} transition-opacity duration-200 ${showActions ? 'opacity-100' : 'opacity-0'}`}
          style={{ pointerEvents: showActions ? 'auto' : 'none' }}
        >
            <button
              onClick={handleCopy}
              className={`p-1.5 rounded-md text-text-muted hover:text-text-secondary hover:bg-bg-tertiary transition-all duration-200`}
              title="Copy"
            >
              {copied ? (
                <svg className="w-3.5 h-3.5 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              )}
            </button>
            {isUser && isLastUserMessage && (
              <button
                onClick={() => {
                  setEditContent(message.content);
                  // Capture display dimensions before switching to edit mode
                  // Use scrollHeight for height — it gives full content height even when line-clamped
                  if (userContentRef.current) {
                    displayContentWidthRef.current = userContentRef.current.getBoundingClientRect().width + 32;
                    displayContentHeightRef.current = userContentRef.current.scrollHeight;
                  }
                  setEditing(true);
                }}
                className={`p-1.5 rounded-md text-text-muted hover:text-text-secondary hover:bg-bg-tertiary transition-all duration-200`}
                title="Resend"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16.862 3.487a2.1 2.1 0 112.97 2.97L7.5 21H3v-4.5L16.862 3.487z" />
                </svg>
              </button>
            )}
            {onDelete && (
              <button
                onClick={() => onDelete(message.id)}
                className={`p-1.5 rounded-md text-text-muted hover:text-red-400 hover:bg-red-500/10 transition-all duration-200`}
                title="Delete"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}