'use client';

import React from 'react';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const shortcuts = [
  { keys: ['Enter'], action: 'Send message' },
  { keys: ['Shift', 'Enter'], action: 'New line in message' },
  { keys: ['Escape'], action: 'Cancel editing / Close modal' },
  { keys: ['Ctrl', 'K'], action: 'Search conversations' },
  { keys: ['Ctrl', 'N'], action: 'Start new chat' },
  { keys: ['/'], action: 'Focus message input' },
  { keys: ['Ctrl', '/'], action: 'Show keyboard shortcuts' },
];

export default function ShortcutsModal({ isOpen, onClose }: ShortcutsModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className="bg-bg-secondary border border-[var(--border-color-light)] rounded-2xl w-full max-w-lg mx-4 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-color-light)]">
          <h2 className="text-lg font-semibold text-text-primary">Keyboard Shortcuts</h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-text-muted hover:text-text-secondary hover:bg-bg-tertiary transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Shortcuts Table */}
        <div className="px-6 py-4">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--border-color-light)]">
                <th className="text-left text-xs font-medium text-text-muted uppercase tracking-wider pb-3">
                  Shortcut
                </th>
                <th className="text-left text-xs font-medium text-text-muted uppercase tracking-wider pb-3">
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {shortcuts.map((shortcut, idx) => (
                <tr
                  key={idx}
                  className="border-b border-[var(--border-color)] last:border-b-0"
                >
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {shortcut.keys.map((key, ki) => (
                        <React.Fragment key={ki}>
                          <kbd className="px-2 py-1 text-xs font-mono font-medium text-text-primary bg-bg-tertiary border border-gray-600 rounded-md shadow-sm">
                            {key}
                          </kbd>
                          {ki < shortcut.keys.length - 1 && (
                            <span className="text-text-muted text-xs">+</span>
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  </td>
                  <td className="py-3 text-sm text-text-secondary">
                    {shortcut.action}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
