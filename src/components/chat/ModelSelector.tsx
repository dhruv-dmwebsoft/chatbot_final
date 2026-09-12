'use client';

import React, { useState, useEffect } from 'react';
import { Provider } from '@/types';
import {
  getAvailableProviders,
  getProviderInfo,
  getProviderModels,
} from '@/lib/providers';

interface ModelSelectorProps {
  selectedProvider: Provider;
  selectedModel: string;
  onProviderChange: (provider: Provider) => void;
  onModelChange: (model: string) => void;
}

export default function ModelSelector({
  selectedProvider,
  selectedModel,
  onProviderChange,
  onModelChange,
}: ModelSelectorProps) {
  const [providers, setProviders] = useState<Provider[]>([]);

  useEffect(() => {
    const available = getAvailableProviders();
    setProviders(available);

    // If current provider not available, switch to first one
    if (available.length > 0 && !available.includes(selectedProvider)) {
      onProviderChange(available[0]);
      const models = getProviderModels(available[0]);
      if (models.length > 0) onModelChange(models[0]);
    }
  }, []);

  const currentInfo = getProviderInfo(selectedProvider);
  const models = getProviderModels(selectedProvider);

  if (providers.length === 0) {
    return (
      <div className="text-xs text-text-muted px-3 py-1.5">
        No providers added
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      {/* Provider dropdown */}
      <select
        value={selectedProvider}
        onChange={(e) => {
          const provider = e.target.value as Provider;
          onProviderChange(provider);
          const providerModels = getProviderModels(provider);
          if (providerModels.length > 0) onModelChange(providerModels[0]);
        }}
        className="px-3 py-1.5 bg-bg-tertiary border border-[var(--border-color-light)] rounded-lg text-sm text-text-primary"
      >
        {providers.map((id) => {
          const info = getProviderInfo(id);
          return (
            <option key={id} value={id}>
              {info?.icon || '🔧'} {info?.name || id}
            </option>
          );
        })}
      </select>

      {/* Model dropdown */}
      <select
        value={selectedModel}
        onChange={(e) => onModelChange(e.target.value)}
        className="px-3 py-1.5 bg-bg-tertiary border border-[var(--border-color-light)] rounded-lg text-sm text-text-primary"
      >
        {models.map((model) => (
          <option key={model} value={model}>
            {model}
          </option>
        ))}
      </select>
    </div>
  );
}
