'use client';

import React from 'react';

interface StatusBadgeProps {
  status: 'untested' | 'valid' | 'invalid';
}

export default function StatusBadge({ status }: StatusBadgeProps) {
  const config = {
    untested: { color: 'bg-yellow-500', text: 'Not Tested', textColor: 'text-yellow-400' },
    valid: { color: 'bg-green-500', text: 'Working', textColor: 'text-green-400' },
    invalid: { color: 'bg-red-500', text: 'Invalid', textColor: 'text-red-400' },
  };

  const { color, text, textColor } = config[status];

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${textColor}`}>
      <span className={`w-2 h-2 rounded-full ${color}`} />
      {text}
    </span>
  );
}
