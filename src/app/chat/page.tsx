'use client';

import React from 'react';
import { ChatProvider } from '@/contexts/ChatContext';
import Sidebar from '@/components/sidebar/Sidebar';
import ChatWindow from '@/components/chat/ChatWindow';

export default function ChatPage() {
  return (
    <ChatProvider>
      <div className="flex h-screen bg-bg-primary">
        <Sidebar />
        <ChatWindow />
      </div>
    </ChatProvider>
  );
}
