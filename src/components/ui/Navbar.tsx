'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function Navbar() {
  const pathname = usePathname();

  const links = [
    { href: '/chat', label: 'Chat', icon: '💬' },
    { href: '/settings', label: 'API Keys', icon: '🔑' },
  ];

  return (
    <nav className="h-14 border-b border-[var(--border-color)] bg-bg-secondary flex items-center px-6">
      <div className="flex items-center gap-2 mr-8">
        <span className="text-xl">🤖</span>
        <span className="font-bold text-text-primary">AI ChatBot</span>
      </div>
      <div className="flex items-center gap-1">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              pathname === link.href
                ? 'bg-bg-tertiary text-text-primary'
                : 'text-text-secondary hover:text-text-primary hover:bg-bg-tertiary/50'
            }`}
          >
            <span>{link.icon}</span>
            {link.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
