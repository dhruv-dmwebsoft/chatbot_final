'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';

interface ChatInputProps {
  onSend: (message: string, images?: string[]) => void;
  onStop?: () => void;
  loading: boolean;
}

const MAX_IMAGES = 5;
const MAX_IMAGE_SIZE_MB = 5;
// Textarea grows up to 7 rendered lines, then a scrollbar appears.
// 14px font * 1.6 line-height = 22.4px per line, + 24px vertical padding (py-3).
const TEXTAREA_LINE_HEIGHT = 22.4;
const TEXTAREA_V_PADDING = 24;
const MAX_GROW_HEIGHT = 7 * TEXTAREA_LINE_HEIGHT + TEXTAREA_V_PADDING;

export default function ChatInput({ onSend, onStop, loading }: ChatInputProps) {
  const [message, setMessage] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [showScroll, setShowScroll] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    // Reset to 'auto' so scrollHeight reports the full content height,
    // then grow up to 7 lines and cap there.
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, MAX_GROW_HEIGHT) + 'px';
    // Scrollbar only when content exceeds 7 lines.
    setShowScroll(ta.scrollHeight > MAX_GROW_HEIGHT);
  }, [message]);

  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    const remaining = MAX_IMAGES - images.length;
    const filesToProcess = Array.from(files).slice(0, remaining);

    const newImages: string[] = [];
    for (const file of filesToProcess) {
      if (file.size > MAX_IMAGE_SIZE_MB * 1024 * 1024) {
        continue;
      }
      if (!file.type.startsWith('image/')) {
        continue;
      }
      const base64 = await fileToBase64(file);
      newImages.push(base64);
    }

    if (newImages.length > 0) {
      setImages((prev) => [...prev, ...newImages]);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [images.length]);

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = () => {
    if ((!message.trim() && images.length === 0) || loading) return;
    onSend(message.trim() || ' ', images.length > 0 ? images : undefined);
    setMessage('');
    setImages([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const canSend = message.trim() || images.length > 0;

  return (
    <div className="border-t border-[var(--border-color)] bg-bg-primary p-3 sm:p-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-4">
      <div className="w-full sm:w-[80%] max-w-3xl mx-auto px-1 sm:px-0">
        {/* Image preview tray */}
        {images.length > 0 && (
          <div className="flex gap-2 mb-3 flex-wrap">
            {images.map((img, index) => (
              <div key={index} className="relative group">
                <img
                  src={img}
                  alt={`Upload ${index + 1}`}
                  className="w-16 h-16 object-cover rounded-lg border border-[var(--border-color-light)]"
                />
                <button
                  onClick={() => removeImage(index)}
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full
                    flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Input row */}
        <div className="flex items-end gap-3">
          {/* Image upload button */}
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={loading || images.length >= MAX_IMAGES}
            className="p-3 rounded-xl text-text-muted hover:text-text-secondary hover:bg-bg-secondary
              transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
            title={images.length >= MAX_IMAGES ? `Max ${MAX_IMAGES} images` : 'Upload image'}
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFileSelect}
            className="hidden"
          />

          <textarea
            ref={textareaRef}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            rows={1}
            className={`flex-1 px-4 py-3 bg-bg-secondary border border-[var(--border-color-light)] rounded-xl text-[14px] sm:text-[16px] leading-[1.6] text-text-primary
              placeholder:text-text-muted resize-none ${showScroll ? 'overflow-y-auto' : 'overflow-y-hidden'}`}
            style={{ maxHeight: `${MAX_GROW_HEIGHT}px` }}
          />
          {loading ? (
            <button
              onClick={onStop}
              className="p-3 bg-red-500 text-white rounded-xl hover:bg-red-600 transition-colors"
              title="Stop generating"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <rect x="6" y="6" width="12" height="12" rx="2" />
              </svg>
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              disabled={!canSend}
              className="px-2 py-[9px] bg-accent-primary text-[var(--bg-primary)] rounded-xl hover:bg-accent-hover transition-colors
                disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center shrink-0"
            >
              <svg className="w-6 h-6 rotate-45" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
