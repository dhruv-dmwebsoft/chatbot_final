'use client';

import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import CodeBlock from './CodeBlock';

interface MarkdownMessageProps {
  content: string;
}

export default function MarkdownMessage({ content }: MarkdownMessageProps) {
  return (
    <div className="text-[14px] sm:text-[16px] leading-[1.6] px-4 py-2.5 overflow-hidden min-w-0 max-w-full break-words" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw, rehypeSanitize]}
        components={{
          code({ className, children, ...props }) {
            const match = /language-(\w+)/.exec(className || '');
            const codeString = String(children).replace(/\n$/, '');

            // Fenced code block (has language class)
            if (match) {
              return <CodeBlock language={match[1]}>{codeString}</CodeBlock>;
            }

            // Inline code
            if (!className && !codeString.includes('\n')) {
              return (
                <code
                  className="px-1.5 py-0.5 bg-[var(--bg-tertiary)] text-[var(--accent-primary)] rounded text-[12px] sm:text-[13px] font-mono"
                  {...props}
                >
                  {children}
                </code>
              );
            }

            // Multi-line code without language — treat as fenced block
            return <CodeBlock>{codeString}</CodeBlock>;
          },
          strong({ children }) {
            return <strong className="font-bold text-text-primary">{children}</strong>;
          },
          h1({ children }) {
            return <h1 className="text-xl sm:text-2xl font-bold text-text-primary mt-6 mb-3">{children}</h1>;
          },
          h2({ children }) {
            return <h2 className="text-lg sm:text-xl font-bold text-text-primary mt-5 mb-2">{children}</h2>;
          },
          h3({ children }) {
            return <h3 className="text-sm sm:text-base font-semibold text-text-primary mt-4 mb-2">{children}</h3>;
          },
          p({ children }) {
            return <p className="text-[14px] sm:text-base leading-relaxed text-text-primary mb-3 last:mb-0 max-w-full" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>{children}</p>;
          },
          ul({ children }) {
            return <ul className="list-disc pl-5 text-text-primary mb-3 space-y-1.5">{children}</ul>;
          },
          ol({ children }) {
            return <ol className="list-decimal pl-5 text-text-primary mb-3 space-y-1.5">{children}</ol>;
          },
          li({ children }) {
            return <li className="text-[14px] sm:text-base leading-relaxed">{children}</li>;
          },
          a({ href, children }) {
            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-400 hover:underline"
              >
                {children}
              </a>
            );
          },
          blockquote({ children }) {
            return (
              <blockquote className="border-l-4 border-[var(--border-color-light)] pl-4 my-3 text-text-muted italic">
                {children}
              </blockquote>
            );
          },
          hr() {
            return <hr className="border-[var(--border-color-light)] my-4" />;
          },
          table({ children }) {
            return (
              <div className="overflow-x-auto my-3">
                <table className="text-sm text-text-primary border-collapse">{children}</table>
              </div>
            );
          },
          th({ children }) {
            return <th className="border border-[var(--border-color-light)] px-3 py-1.5 text-left font-semibold">{children}</th>;
          },
          td({ children }) {
            return <td className="border border-[var(--border-color-light)] px-3 py-1.5">{children}</td>;
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
