'use client';

import React, { useState } from 'react';

interface CodeBlockProps {
  language?: string;
  children: string;
}

export default function CodeBlock({ language, children }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(children);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-[var(--border-color-light)] code-block-container">
      {/* Header bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-[var(--code-bg)] border-b border-[var(--border-color-light)]">
        <span className="text-xs text-[var(--code-header-text)] font-mono">{language || 'code'}</span>
        <button
          onClick={handleCopy}
          className="text-xs text-[var(--code-header-text)] hover:text-[var(--code-text)] transition-colors px-2 py-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10"
        >
          {copied ? (
              <svg className="w-4 h-4 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            )}
        </button>
      </div>
      {/* Code content */}
      <pre className="p-4 bg-[var(--code-bg)] overflow-x-auto overflow-y-auto max-h-96 max-w-full">
        <code className="text-sm text-[var(--code-text)] font-mono leading-relaxed">{children}</code>
      </pre>
    </div>
  );
}
