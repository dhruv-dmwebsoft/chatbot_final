'use client';

import React, { useState } from 'react';
import { ApiKeyRecord } from '@/types';
import { getProviderInfo } from '@/lib/providers';
import { deleteApiKey, updateApiKeyStatus, saveApiKey, getApiKeyById } from '@/lib/api-keys';
import Button from '@/components/ui/Button';
import StatusBadge from './StatusBadge';
import ApiKeyForm from './ApiKeyForm';

export default function ApiKeyList({
  keys,
  onRefresh,
}: {
  keys: ApiKeyRecord[];
  onRefresh: () => void;
}) {
  const [testingId, setTestingId] = useState<string | null>(null);
  const [editRecord, setEditRecord] = useState<ApiKeyRecord | null>(null);
  const [showEdit, setShowEdit] = useState(false);

  const handleTest = async (key: ApiKeyRecord) => {
    setTestingId(key.id);
    try {
      const response = await fetch('/api/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: key.provider,
          apiKey: key.apiKey,
          baseUrl: key.baseUrl,
        }),
      });
      const data = await response.json();
      updateApiKeyStatus(key.id, data.status);
      // Merge API-returned models with user-entered models (don't replace) —
      // only when the key has "auto search remaining models" enabled.
      if (key.autoSearchModels !== false && data.models && data.models.length > 0) {
        const existing = getApiKeyById(key.id);
        if (existing) {
          const userModels = Array.isArray(existing.models) ? existing.models : [];
          const apiModels = data.models.filter((m: string) => !userModels.includes(m));
          saveApiKey({ ...existing, models: [...userModels, ...apiModels] });
        }
      }
      onRefresh();
    } catch {
      updateApiKeyStatus(key.id, 'invalid');
      onRefresh();
    } finally {
      setTestingId(null);
    }
  };

  const handleDelete = (id: string) => {
    if (confirm('Delete this API key?')) {
      deleteApiKey(id);
      onRefresh();
    }
  };

  const handleEdit = (key: ApiKeyRecord) => {
    setEditRecord(key);
    setShowEdit(true);
  };

  if (keys.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="text-4xl mb-3">🔑</div>
        <p className="text-text-secondary mb-1">No API keys added yet</p>
        <p className="text-sm text-text-muted">
          Add your first API key to start chatting with AI models
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3">
        {keys.map((key) => {
          // Read provider info from the key record itself
          const icon = key.icon || '🔧';
          const color = key.color || '#6b7280';
          const providerName = key.providerName || key.provider;

          return (
            <div
              key={key.id}
              className="flex flex-wrap items-center gap-3 p-4 bg-bg-secondary border border-[var(--border-color-light)] rounded-xl"
            >
              {/* Provider icon */}
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center text-xl flex-shrink-0"
                style={{ backgroundColor: color + '20' }}
              >
                {icon}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-medium text-text-primary truncate">
                    {key.label}
                  </h3>
                  <StatusBadge status={key.status} />
                </div>
                <p className="text-xs text-text-muted mt-0.5">
                  {providerName} • {key.apiKey.slice(0, 8)}...{key.apiKey.slice(-4)}
                </p>
                {key.models && key.models.length > 0 && (
                  <p className="text-xs text-text-muted mt-0.5 truncate">
                    Models: {key.models.slice(0, 3).join(', ')}
                    {key.models.length > 3 ? ` +${key.models.length - 3} more` : ''}
                  </p>
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleTest(key)}
                  loading={testingId === key.id}
                >
                  Test
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleEdit(key)}
                >
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDelete(key.id)}
                  className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                >
                  Delete
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {showEdit && (
        <ApiKeyForm
          isOpen={showEdit}
          onClose={() => {
            setShowEdit(false);
            setEditRecord(null);
          }}
          onSave={onRefresh}
          editRecord={editRecord}
        />
      )}
    </>
  );
}
