'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Provider, ProviderInfo } from '@/types';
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

function CustomSelect({
  value,
  options,
  onChange,
  placeholder,
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', handleClickOutside);
    return () => document.removeEventListener('pointerdown', handleClickOutside);
  }, [open]);

  const selected = options.find((o) => o.value === value);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onPointerDown={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
        className="flex items-center gap-1.5 px-2 py-1.5 sm:px-3 bg-bg-secondary border border-[var(--border-color-light)] rounded-lg text-sm text-text-primary truncate max-w-[160px]"
      >
        <span className="truncate">{selected?.label || placeholder}</span>
        <svg className={`w-3 h-3 shrink-0 text-text-muted transition-transform ${open ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && (
        <div className="absolute top-full left-0 mt-1 z-50 min-w-[160px] max-w-[240px] bg-bg-secondary border border-[var(--border-color-light)] rounded-xl shadow-lg overflow-hidden">
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => { onChange(opt.value); setOpen(false); }}
              className={`w-full text-left px-3 py-2 text-sm transition-colors truncate ${
                opt.value === value
                  ? 'bg-white text-black font-medium'
                  : 'text-text-primary hover:bg-white/10'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ModelSelector({
  selectedProvider,
  selectedModel,
  onProviderChange,
  onModelChange,
}: ModelSelectorProps) {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [providerInfoMap, setProviderInfoMap] = useState<Map<string, ProviderInfo>>(new Map());
  const [models, setModels] = useState<string[]>([]);

  // API keys decrypt asynchronously, so resolve the provider list once.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const available = await getAvailableProviders();
      const infoMap = new Map<string, ProviderInfo>();
      for (const p of available) {
        const info = await getProviderInfo(p);
        if (info) infoMap.set(p, info);
      }
      if (cancelled) return;
      setProviders(available);
      setProviderInfoMap(infoMap);
      // If the current provider is no longer available, switch to the first one.
      if (available.length > 0 && !available.includes(selectedProvider)) {
        const firstModels = await getProviderModels(available[0]);
        if (!cancelled) {
          onProviderChange(available[0]);
          if (firstModels.length > 0) onModelChange(firstModels[0]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Models for the selected provider (also async-decrypted).
  useEffect(() => {
    let cancelled = false;
    getProviderModels(selectedProvider).then((ms) => {
      if (!cancelled) setModels(ms || []);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedProvider]);

  if (providers.length === 0) {
    return (
      <div className="text-xs text-text-muted px-3 py-1.5">
        No providers added
      </div>
    );
  }

  return (
    <div className="flex flex-row items-center gap-1.5 sm:gap-3 min-w-0">
      <CustomSelect
        value={selectedProvider}
        options={providers.map((id) => {
          const info = providerInfoMap.get(id);
          return { value: id, label: info?.name || id };
        })}
        onChange={(val) => onProviderChange(val as Provider)}
        placeholder="Provider"
      />
      <CustomSelect
        value={selectedModel}
        options={models.map((m) => ({ value: m, label: m }))}
        onChange={onModelChange}
        placeholder="Model"
      />
    </div>
  );
}