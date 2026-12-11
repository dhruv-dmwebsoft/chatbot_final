'use client';

import React from 'react';

const BUBBLES = [
  { side: 'right' as const, height: 40, width: '55%' },
  { side: 'left' as const, height: 56, width: '70%' },
  { side: 'right' as const, height: 40, width: '40%' },
  { side: 'left' as const, height: 64, width: '80%' },
  { side: 'right' as const, height: 40, width: '60%' },
];

export default function ChatSkeleton() {
  return (
    <div className="pt-12 space-y-4 px-4">
      {BUBBLES.map((b, i) => (
        <div
          key={i}
          className={`flex w-full ${b.side === 'right' ? 'justify-end pr-4' : 'justify-start'} mb-3`}
        >
          <div
            className="rounded-2xl bg-white/10 animate-pulse"
            style={{ height: b.height, maxWidth: b.width }}
          />
        </div>
      ))}
    </div>
  );
}
