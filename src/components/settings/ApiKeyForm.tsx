'use client';

import React, { useState } from 'react';
import { ApiKeyRecord } from '@/types';
import { KNOWN_PROVIDERS } from '@/lib/providers';
import { saveApiKey } from '@/lib/api-keys';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';

interface ApiKeyFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
  editRecord?: ApiKeyRecord | null;
}

export default function ApiKeyForm({
  isOpen,
  onClose,
  onSave,
  editRecord,
}: ApiKeyFormProps) {
  const [step, setStep] = useState<'pick' | 'details'>(editRecord ? 'details' : 'pick');
  const [providerId, setProviderId] = useState(editRecord?.provider || '');
  const [providerName, setProviderName] = useState(editRecord?.providerName || '');
  const [label, setLabel] = useState(editRecord?.label || '');
  const [apiKey, setApiKey] = useState(editRecord?.apiKey || '');
  const [baseUrl, setBaseUrl] = useState(editRecord?.baseUrl || '');
  const [modelsText, setModelsText] = useState(
    editRecord?.models?.join('\n') || ''
  );
  const [autoSearchModels, setAutoSearchModels] = useState(
    editRecord?.autoSearchModels ?? false
  );
  const [icon, setIcon] = useState(editRecord?.icon || '🔧');
  const [color, setColor] = useState(editRecord?.color || '#6b7280');
  const [showKey, setShowKey] = useState(false);

  const selectedKnown = KNOWN_PROVIDERS.find((p) => p.id === providerId);
  const isCustom = step === 'details' && !selectedKnown;

  const handlePickKnown = (id: string) => {
    const known = KNOWN_PROVIDERS.find((p) => p.id === id);
    if (known) {
      setProviderId(known.id);
      setProviderName(known.name);
      setBaseUrl(known.baseUrl);
      setIcon(known.icon);
      setColor(known.color);
      setLabel(`My ${known.name}`);
      setStep('details');
    }
  };

  const handlePickCustom = () => {
    setProviderId('custom-' + Date.now());
    setProviderName('');
    setBaseUrl('');
    setIcon('🔧');
    setColor('#6b7280');
    setLabel('');
    setStep('details');
  };

  const handleBack = () => {
    setStep('pick');
    setProviderId('');
    setProviderName('');
    setLabel('');
    setApiKey('');
    setBaseUrl('');
    setModelsText('');
    setAutoSearchModels(false);
    setIcon('🔧');
    setColor('#6b7280');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!providerName.trim() || !apiKey.trim()) return;

    const models = modelsText
      .split('\n')
      .map((m) => m.trim())
      .filter(Boolean);

    const record: ApiKeyRecord = {
      id: editRecord?.id || crypto.randomUUID(),
      provider: providerId,
      providerName: providerName.trim(),
      label: label.trim() || providerName.trim(),
      apiKey: apiKey.trim(),
      baseUrl: baseUrl.trim() || undefined,
      models,
      autoSearchModels,
      icon,
      color,
      status: editRecord?.status || 'untested',
      lastTested: editRecord?.lastTested,
      createdAt: editRecord?.createdAt || new Date().toISOString(),
    };

    await saveApiKey(record);
    onSave();
    onClose();
    resetForm();
  };

  const resetForm = () => {
    setStep('pick');
    setProviderId('');
    setProviderName('');
    setLabel('');
    setApiKey('');
    setBaseUrl('');
    setModelsText('');
    setAutoSearchModels(false);
    setIcon('🔧');
    setColor('#6b7280');
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={editRecord ? 'Edit API Key' : step === 'pick' ? 'Add Provider' : 'Add API Key'}
    >
      {step === 'pick' && !editRecord ? (
        /* Step 1: Pick a provider */
        <div className="space-y-4">
          <p className="text-sm text-text-secondary">
            Choose a provider to add, or set up a custom one.
          </p>

          {/* Known providers grid */}
          <div className="grid grid-cols-2 gap-2">
            {KNOWN_PROVIDERS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handlePickKnown(p.id)}
                className="flex items-center gap-3 px-4 py-3 rounded-xl border border-[var(--border-color-light)] bg-bg-tertiary
                  text-text-secondary hover:border-gray-500 hover:bg-bg-secondary transition-colors text-left"
              >
                <div
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-lg flex-shrink-0"
                  style={{ backgroundColor: p.color + '20' }}
                >
                  {p.icon}
                </div>
                <span className="text-sm font-medium">{p.name}</span>
              </button>
            ))}
          </div>

          {/* Custom provider */}
          <button
            type="button"
            onClick={handlePickCustom}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border border-dashed border-gray-600
              bg-bg-tertiary/50 text-text-muted hover:border-gray-500 hover:text-text-secondary transition-colors"
          >
            <div className="w-9 h-9 rounded-lg flex items-center justify-center text-lg bg-[var(--bg-tertiary)]">
              ➕
            </div>
            <span className="text-sm">Custom Provider</span>
          </button>
        </div>
      ) : (
        /* Step 2: Fill details */
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Back button (only when not editing) */}
          {!editRecord && (
            <button
              type="button"
              onClick={handleBack}
              className="flex items-center gap-1 text-xs text-text-muted hover:text-text-secondary transition-colors"
            >
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Back to providers
            </button>
          )}

          {/* Provider preview */}
          <div className="flex items-center gap-3 p-3 bg-bg-tertiary rounded-xl border border-[var(--border-color-light)]">
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center text-xl flex-shrink-0"
              style={{ backgroundColor: color + '20' }}
            >
              {icon}
            </div>
            <div>
              <div className="text-sm font-medium text-text-primary">
                {providerName || 'New Provider'}
              </div>
              <div className="text-xs text-text-muted">
                {isCustom ? 'Custom' : selectedKnown?.name}
              </div>
              {baseUrl && (
                <div className="text-xs text-text-muted truncate max-w-[200px]">
                  {baseUrl}
                </div>
              )}
            </div>
          </div>

          {/* Provider Name */}
          <div className="space-y-1">
            <label className="block text-sm font-medium text-text-secondary">
              Provider Name
            </label>
            <input
              type="text"
              className="w-full px-3 py-2 bg-bg-tertiary border border-[var(--border-color-light)] rounded-lg text-text-primary text-sm
                focus:outline-none focus:ring-2 focus:ring-accent-primary focus:border-transparent
                placeholder:text-text-muted"
              placeholder="e.g. OpenAI, My Company, Together AI"
              value={providerName}
              onChange={(e) => setProviderName(e.target.value)}
              required
              disabled={!isCustom && !!selectedKnown}
            />
          </div>

          {/* Label */}
          <div className="space-y-1">
            <label className="block text-sm font-medium text-text-secondary">
              Label
            </label>
            <input
              type="text"
              className="w-full px-3 py-2 bg-bg-tertiary border border-[var(--border-color-light)] rounded-lg text-text-primary text-sm
                focus:outline-none focus:ring-2 focus:ring-accent-primary focus:border-transparent
                placeholder:text-text-muted"
              placeholder={`e.g. My ${providerName || 'API'} Key`}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>

          {/* API Key */}
          <div className="space-y-1">
            <label className="block text-sm font-medium text-text-secondary">
              API Key
            </label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                className="w-full px-3 py-2 pr-10 bg-bg-tertiary border border-[var(--border-color-light)] rounded-lg text-text-primary text-sm
                  focus:outline-none focus:ring-2 focus:ring-accent-primary focus:border-transparent
                  placeholder:text-text-muted"
                placeholder={`Enter your ${providerName || 'API'} key`}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-secondary"
              >
                {showKey ? (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {/* Custom Base URL (optional) */}
          <div className="space-y-1">
            <label className="block text-sm font-medium text-text-secondary">
              Base URL <span className="text-text-muted font-normal">(optional)</span>
            </label>
            <input
              type="text"
              className="w-full px-3 py-2 bg-bg-tertiary border border-[var(--border-color-light)] rounded-lg text-text-primary text-sm
                focus:outline-none focus:ring-2 focus:ring-accent-primary focus:border-transparent
                placeholder:text-text-muted"
              placeholder={selectedKnown?.baseUrl || 'https://api.example.com/v1'}
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
            />
          </div>

          {/* Model Names */}
          <div className="space-y-1">
            <label className="block text-sm font-medium text-text-secondary">
              Models <span className="text-text-muted font-normal">(one per line)</span>
            </label>
            <textarea
              className="w-full px-3 py-2 bg-bg-tertiary border border-[var(--border-color-light)] rounded-lg text-text-primary text-sm
                focus:outline-none focus:ring-2 focus:ring-accent-primary focus:border-transparent
                placeholder:text-text-muted resize-none"
              rows={4}
              placeholder={
                isCustom
                  ? 'Enter model names, one per line:\ngpt-4o\ngpt-4o-mini'
                  : `e.g.\n${selectedKnown?.models?.slice(0, 2).join('\n') || 'model-name'}`
              }
              value={modelsText}
              onChange={(e) => setModelsText(e.target.value)}
            />
            {isCustom && (
              <p className="text-xs text-text-muted">
                Enter the model IDs this provider supports. You can add more later by editing this key.
              </p>
            )}
          </div>

          {/* Auto-search remaining models toggle */}
          <div>
            <label className="flex items-center gap-3 cursor-pointer select-none py-1" htmlFor="autoSearchModels">
              <button
                id="autoSearchModels"
                type="button"
                role="switch"
                aria-checked={autoSearchModels}
                onClick={() => setAutoSearchModels(!autoSearchModels)}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-accent-primary ${
                  autoSearchModels ? 'bg-accent-primary' : 'bg-bg-tertiary border border-[var(--border-color-light)]'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full shadow-sm transition-transform ${
                    autoSearchModels ? 'translate-x-[18px]' : 'translate-x-[2px]'
                  }`}
                  style={{
                    backgroundColor: autoSearchModels
                      ? 'var(--accent-text)'
                      : 'var(--toggle-knob)',
                  }}
                />
              </button>
              <span className="flex-1">
                <span className="block text-sm font-medium text-text-secondary">
                  Auto search remaining models
                </span>
                <span className="block text-xs text-text-muted">
                  When ON, the rest of the model names are added automatically after testing the API key. When OFF, only the models you entered above are kept.
                </span>
              </span>
            </label>
          </div>

          {/* Icon & Color (custom providers only) */}
          {isCustom && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-sm font-medium text-text-secondary">
                  Icon <span className="text-text-muted font-normal">(emoji)</span>
                </label>
                <input
                  type="text"
                  className="w-full px-3 py-2 bg-bg-tertiary border border-[var(--border-color-light)] rounded-lg text-text-primary text-sm
                    focus:outline-none focus:ring-2 focus:ring-accent-primary focus:border-transparent"
                  placeholder="🔧"
                  value={icon}
                  onChange={(e) => setIcon(e.target.value || '🔧')}
                  maxLength={4}
                />
              </div>
              <div className="space-y-1">
                <label className="block text-sm font-medium text-text-secondary">
                  Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    className="w-9 h-9 rounded-lg border border-[var(--border-color-light)] bg-transparent cursor-pointer"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                  />
                  <input
                    type="text"
                    className="flex-1 px-3 py-2 bg-bg-tertiary border border-[var(--border-color-light)] rounded-lg text-text-primary text-sm
                      focus:outline-none focus:ring-2 focus:ring-accent-primary focus:border-transparent font-mono"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!providerName.trim() || !apiKey.trim()}
            >
              {editRecord ? 'Update' : 'Add'} Key
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
