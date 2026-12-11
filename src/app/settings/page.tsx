'use client';

import React, { useState, useEffect } from 'react';
import { ApiKeyRecord } from '@/types';
import { getApiKeys } from '@/lib/api-keys';
import { useTheme } from '@/contexts/ThemeContext';
import ApiKeyList from '@/components/settings/ApiKeyList';
import ApiKeyForm from '@/components/settings/ApiKeyForm';
import Link from 'next/link';

type SettingsTab = 'general' | 'api-keys';

const NAV_ITEMS: { id: SettingsTab; label: string; icon: JSX.Element }[] = [
  {
    id: 'general',
    label: 'General',
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
  {
    id: 'api-keys',
    label: 'API Keys',
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
      </svg>
    ),
  },
];

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [keys, setKeys] = useState<ApiKeyRecord[]>([]);
  const [showForm, setShowForm] = useState(false);
  const { theme, setTheme } = useTheme();

  const refresh = async () => setKeys(await getApiKeys());

  useEffect(() => {
    refresh();
  }, []);

  return (
    <div className="relative flex h-dvh bg-bg-primary overflow-hidden">
      {/* Sidebar — static on desktop (≥768px), hidden on mobile */}
      <div className="relative z-40 flex flex-col h-full w-64 bg-bg-secondary border-r border-[var(--border-color)] max-md:hidden shrink-0">
        {/* Header */}
        <div className="px-4 pt-4 pb-3 border-b border-[var(--border-color)]">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-text-primary">AI Chat</h2>
            <Link
              href="/settings"
              className="p-1.5 rounded-lg text-text-muted hover:text-text-secondary hover:bg-bg-tertiary transition-colors"
              title="Settings"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </Link>
          </div>
        </div>

        {/* New Chat button */}
        <div className="px-4 py-3">
          <Link
            href="/chat"
            className="flex items-center gap-2 w-full px-3 py-2 text-sm font-medium rounded-lg transition-colors
              text-text-secondary hover:text-text-primary hover:bg-bg-tertiary"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            New Chat
          </Link>
        </div>

        {/* Settings navigation */}
        <div className="px-2 py-2 space-y-1">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === item.id
                  ? 'bg-bg-tertiary text-text-primary'
                  : 'text-text-secondary hover:bg-bg-tertiary/50 hover:text-text-primary'
              }`}
            >
              {item.icon}
              {item.label}
              {item.id === 'api-keys' && keys.length > 0 && (
                <span className="ml-auto text-[10px] bg-bg-tertiary text-text-muted px-1.5 py-0.5 rounded-full">
                  {keys.length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* User profile */}
        <div className="relative z-10 px-4 py-4 mt-auto">
          <div className="relative flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-bg-tertiary flex items-center justify-center shrink-0">
              <svg className="w-5 h-5 text-text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <span className="flex-1 text-sm text-text-secondary truncate">Anonymous</span>
            <Link
              href="/settings"
              className="text-gray-500 hover:text-text-primary transition-colors shrink-0"
              title="Settings"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </Link>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile header — "< Chat" back link + "Settings" title */}
        <div className="min-h-14 flex-wrap max-[345px]:flex-nowrap border-b border-[var(--border-color)] bg-bg-secondary flex items-center justify-between px-3 sm:px-6 gap-3 max-[345px]:gap-0 py-2 md:hidden">
          <Link
            href="/chat"
            className="flex items-center gap-1.5 text-text-secondary hover:text-text-primary transition-colors shrink-0"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            <span className="text-sm font-medium">Chat</span>
          </Link>
          <span className="text-sm font-medium text-text-primary">Settings</span>
        </div>

        {/* Mobile category tabs — visible only on mobile */}
        <div className="flex items-center gap-1 px-3 py-2 bg-bg-secondary border-b border-[var(--border-color)] md:hidden overflow-x-auto">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === item.id
                  ? 'bg-bg-tertiary text-text-primary'
                  : 'text-text-secondary hover:bg-bg-tertiary/50 hover:text-text-primary'
              }`}
            >
              {item.icon}
              {item.label}
              {item.id === 'api-keys' && keys.length > 0 && (
                <span className="text-[10px] bg-bg-tertiary text-text-muted px-1.5 py-0.5 rounded-full">
                  {keys.length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto">
          {activeTab === 'general' ? (
            <GeneralSettings theme={theme} setTheme={setTheme} />
          ) : (
            <ApiKeysSettings keys={keys} onRefresh={refresh} showForm={showForm} setShowForm={setShowForm} />
          )}
        </div>
      </div>
    </div>
  );
}

/* ─── General Settings ─── */
function GeneralSettings({ theme, setTheme }: { theme: string; setTheme: (t: 'dark' | 'light') => void }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-8 py-10">
      <h2 className="text-lg sm:text-xl font-bold text-text-primary mb-1">General</h2>
      <p className="text-xs sm:text-sm text-text-secondary mb-8">Customize your experience</p>

      <div className="space-y-4">
        <h3 className="text-xs sm:text-sm font-semibold text-text-primary">Appearance</h3>
        <div className="flex items-center justify-between p-4 bg-bg-secondary rounded-xl border border-[var(--border-color-light)]">
          <div>
            <p className="text-xs sm:text-sm font-medium text-text-primary">Theme</p>
            <p className="text-[11px] sm:text-xs text-text-muted mt-0.5">Switch between dark and light mode</p>
          </div>
          <div className="flex items-center gap-2 bg-bg-tertiary rounded-lg p-1">
            <button
              onClick={() => setTheme('dark')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-[11px] sm:text-xs font-medium transition-colors ${
                mounted && theme === 'dark'
                  ? 'bg-accent-primary text-[var(--bg-primary)] shadow-sm'
                  : 'text-text-muted hover:text-text-secondary'
              }`}
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
              Dark
            </button>
            <button
              onClick={() => setTheme('light')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-[11px] sm:text-xs font-medium transition-colors ${
                mounted && theme === 'light'
                  ? 'bg-accent-primary text-[var(--bg-primary)] shadow-sm'
                  : 'text-text-muted hover:text-text-secondary'
              }`}
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
              Light
            </button>
          </div>
        </div>
      </div>

      <div className="mt-8 space-y-4">
        <h3 className="text-xs sm:text-sm font-semibold text-text-primary">About</h3>
        <div className="p-4 bg-bg-secondary rounded-xl border border-[var(--border-color-light)]">
          <p className="text-xs sm:text-sm text-text-secondary">
            AI ChatBot — Chat with multiple AI providers using your own API keys.
          </p>
          <p className="text-[11px] sm:text-xs text-text-muted mt-2">
            Keys are stored locally in your browser. No data is sent to any server except the AI provider you configure.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ─── API Keys Settings ─── */
function ApiKeysSettings({
  keys,
  onRefresh,
  showForm,
  setShowForm,
}: {
  keys: ApiKeyRecord[];
  onRefresh: () => void;
  showForm: boolean;
  setShowForm: (v: boolean) => void;
}) {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-10">
      <div className="flex items-center justify-between mb-8 flex-wrap gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-text-primary">API Keys</h2>
          <p className="text-xs sm:text-sm text-text-secondary mt-1">
            Manage your API keys for different AI providers.
          </p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 py-2 bg-accent-primary text-accent-text text-xs sm:text-sm font-medium
            rounded-lg hover:bg-accent-hover hover:text-accent-text-hover transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Add Key
        </button>
      </div>

      <ApiKeyList keys={keys} onRefresh={onRefresh} />

      {/* Scoped-key guidance — recommend restricted/rotated provider keys */}
      <div className="mt-6 p-4 bg-bg-secondary rounded-xl border border-[var(--border-color-light)]">
        <p className="text-xs sm:text-sm font-medium text-text-primary">
          🔒 Keys are encrypted before they’re stored locally, but anyone with
          access to this browser could still use them.
        </p>
        <ul className="mt-2 text-[11px] sm:text-xs text-text-secondary space-y-1">
          <li>• Create provider keys with <span className="text-text-primary">restricted or scoped permissions</span> where available (read/chat-only).</li>
          <li>• Set a <span className="text-text-primary">spending limit</span> on each key when your provider supports it.</li>
          <li>• <span className="text-text-primary">Rotate keys</span> regularly — the key never leaves this device, but the browser session is not a trust boundary.</li>
        </ul>
      </div>

      <ApiKeyForm
        isOpen={showForm}
        onClose={() => setShowForm(false)}
        onSave={onRefresh}
      />
    </div>
  );
}
