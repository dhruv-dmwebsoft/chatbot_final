import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { Conversation, Message } from '@/types';

interface ChatDB extends DBSchema {
  conversations: {
    key: string;
    value: Conversation;
    indexes: { 'by-updated': string };
  };
  messages: {
    key: string;
    value: Message;
    indexes: { 'by-conversation': string; 'by-timestamp': string };
  };
}

let dbPromise: Promise<IDBPDatabase<ChatDB>> | null = null;

function getDB(): Promise<IDBPDatabase<ChatDB>> {
  if (!dbPromise) {
    dbPromise = openDB<ChatDB>('chatbot-db', 1, {
      upgrade(db) {
        const convStore = db.createObjectStore('conversations', {
          keyPath: 'id',
        });
        convStore.createIndex('by-updated', 'updatedAt');

        const msgStore = db.createObjectStore('messages', { keyPath: 'id' });
        msgStore.createIndex('by-conversation', 'conversationId');
        msgStore.createIndex('by-timestamp', 'timestamp');
      },
    });
  }
  return dbPromise;
}

// Conversations
export async function createConversation(
  conv: Conversation
): Promise<Conversation> {
  const db = await getDB();
  await db.put('conversations', conv);
  return conv;
}

export async function getConversation(
  id: string
): Promise<Conversation | undefined> {
  const db = await getDB();
  return db.get('conversations', id);
}

export async function getAllConversations(): Promise<Conversation[]> {
  const db = await getDB();
  const all = await db.getAll('conversations');
  return all.sort((a, b) => {
    // Pinned conversations first
    if (a.pinned && !b.pinned) return -1;
    if (!a.pinned && b.pinned) return 1;
    // Then by updatedAt descending
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}

export async function updateConversation(
  conv: Conversation
): Promise<void> {
  const db = await getDB();
  await db.put('conversations', conv);
}

export async function deleteConversation(id: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['conversations', 'messages'], 'readwrite');
  await tx.objectStore('conversations').delete(id);
  const msgStore = tx.objectStore('messages');
  const index = msgStore.index('by-conversation');
  let cursor = await index.openCursor(IDBKeyRange.only(id));
  while (cursor) {
    cursor.delete();
    cursor = await cursor.continue();
  }
  await tx.done;
}

// Messages
export async function addMessage(msg: Message): Promise<Message> {
  const db = await getDB();
  await db.put('messages', msg);
  return msg;
}

export async function getMessages(
  conversationId: string
): Promise<Message[]> {
  const db = await getDB();
  const all = await db.getAllFromIndex(
    'messages',
    'by-conversation',
    conversationId
  );
  return all.sort(
    (a, b) =>
      new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
}

// Search
export async function searchMessages(
  query: string
): Promise<Conversation[]> {
  const db = await getDB();
  const allMessages = await db.getAll('messages');
  const lowerQuery = query.toLowerCase();

  const matchingConvIds = new Set<string>();
  for (const msg of allMessages) {
    if (msg.content.toLowerCase().includes(lowerQuery)) {
      matchingConvIds.add(msg.conversationId);
    }
  }

  if (matchingConvIds.size === 0) return [];

  const conversations = await Promise.all(
    Array.from(matchingConvIds).map((id) => db.get('conversations', id))
  );

  return conversations.filter(Boolean) as Conversation[];
}
