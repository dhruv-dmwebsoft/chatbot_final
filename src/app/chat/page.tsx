'use client';

import React, { useState } from 'react';
import { ChatProvider } from '@/contexts/ChatContext';
import Sidebar from '@/components/sidebar/Sidebar';
import ChatWindow from '@/components/chat/ChatWindow';

export default function ChatPage() {
  // On mobile the sidebar is a drawer — this toggles it.
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const closeSidebar = () => setSidebarOpen(false);

  return (
    <ChatProvider>
      <div className="relative flex h-dvh bg-bg-primary overflow-hidden">
        <Sidebar mobileOpen={sidebarOpen} onClose={closeSidebar} />
        <ChatWindow onOpenSidebar={() => setSidebarOpen(true)} />
      </div>
    </ChatProvider>
  );
}