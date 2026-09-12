# AI ChatBot — Architecture

> Complete technical documentation of how this chatbot works.

## Overview

A **fully client-side** AI chatbot that talks to multiple LLM providers through a single chat UI.

- **Framework:** Next.js 14 (App Router) + React 18 + TypeScript
- **Styling:** Tailwind CSS with CSS custom properties for dark/light theming
- **State:** React Context (`ChatProvider`, `ThemeProvider`)
- **Storage:** IndexedDB (conversations/messages via the `idb` library) + `localStorage` (API keys, theme preference)
- **Package name:** `ai-chatbot`
- **No server-side database, no auth, no user accounts.** All data lives in the user's browser.
- The Next.js server acts only as a **thin proxy** — it forwards chat/verify requests to the LLM providers because the browser can't call many of them directly (CORS).

---

## 1. Directory Structure

```
E:\Dhruv\chatbot\
├── src/
│   ├── app/                     # App Router pages + API routes
│   │   ├── layout.tsx           # Root layout (theme flash-prevention script, ThemeProvider)
│   │   ├── page.tsx             # "/" → redirect('/chat')
│   │   ├── api/
│   │   │   ├── chat/route.ts    # POST — proxy chat requests to providers (streaming)
│   │   │   └── verify/route.ts  # POST — verify an API key against a provider
│   │   ├── chat/page.tsx        # Main chat UI (Sidebar + ChatWindow)
│   │   ├── settings/page.tsx    # Settings (General / API Keys tabs)
│   │   └── support-chat/page.tsx# Standalone demo page (hardcoded, simulated responses)
│   ├── components/
│   │   ├── Providers.tsx        # Layout-level client provider wrapper (ThemeProvider)
│   │   ├── MarkdownMessage.tsx  # Renders assistant markdown via react-markdown + remark-gfm
│   │   ├── CodeBlock.tsx        # Code block renderer (language header + copy button)
│   │   ├── chat/
│   │   │   ├── ChatWindow.tsx   # Main chat area — messages, header, model selector, scrolling
│   │   │   ├── ChatInput.tsx    # Message input (textarea, image upload, send/stop)
│   │   │   ├── MessageBubble.tsx# Single message row (user/AI, edit, copy, delete, "Show more")
│   │   │   ├── ModelSelector.tsx# Provider + model dropdowns in chat header
│   │   │   └── ShortcutsModal.tsx # Keyboard shortcuts modal (not currently wired up)
│   │   ├── settings/
│   │   │   ├── ApiKeyForm.tsx   # Two-step add/edit API key modal
│   │   │   ├── ApiKeyList.tsx   # Saved keys list + Test/Edit/Delete actions
│   │   │   └── StatusBadge.tsx  # "Not Tested" / "Working" / "Invalid" badge
│   │   ├── sidebar/
│   │   │   ├── Sidebar.tsx      # Left nav — conversation list, search modal, profile
│   │   │   └── SearchBar.tsx    # Standalone search input (not actively used)
│   │   └── ui/
│   │       ├── Button.tsx       # Reusable button (variants, sizes, loading)
│   │       ├── Input.tsx        # Labeled text input with error message
│   │       ├── Modal.tsx        # Generic modal (backdrop, scroll lock, title)
│   │       └── Navbar.tsx       # Top navbar (NOT rendered in any layout)
│   ├── contexts/
│   │   ├── ChatContext.tsx      # Central chat state + streaming logic
│   │   └── ThemeContext.tsx     # Dark/light theme management
│   ├── lib/
│   │   ├── api-keys.ts          # CRUD for API keys (localStorage)
│   │   ├── db.ts                # IndexedDB wrapper (conversations + messages)
│   │   ├── providers.ts         # KNOWN_PROVIDERS + provider/model helpers
│   │   ├── systemPrompt.ts      # BASE_SYSTEM_PROMPT for the assistant
│   │   └── providers/           # Provider adapter implementations
│   │       ├── index.ts         # ProviderAdapter interface + getAdapter() dispatch
│   │       ├── openai.ts        # OpenAI adapter (also the OpenAI-compatible fallback)
│   │       ├── anthropic.ts     # Anthropic adapter (x-api-key auth, custom SSE transform)
│   │       ├── gemini.ts        # Google Gemini adapter (query-param auth)
│   │       ├── mistral.ts       # Mistral adapter (OpenAI-compatible)
│   │       ├── cohere.ts        # Cohere adapter (custom request shape)
│   │       └── nvidia.ts        # NVIDIA NIM adapter (OpenAI-compatible)
│   └── types/index.ts           # All TypeScript types
├── next.config.js               # Empty config
├── tailwind.config.js           # Theme-aware color system using CSS variables
├── postcss.config.js            # Tailwind + autoprefixer
├── tsconfig.json                # @/* path alias → ./src/*
└── chatbot/                     # ⚠️ Unrelated Obsidian vault — not part of the app
```

---

## 2. Data & State

### 2.1 Where data lives

| Data | Location |
|---|---|
| Conversations + Messages | **IndexedDB** (`chatbot-db`, v1) |
| API keys | **localStorage** (`chatbot_api_keys`) |
| Theme preference | **localStorage** (`chatbot_theme`) |

### 2.2 IndexedDB schema (`src/lib/db.ts`, uses `idb` v8)

- **`conversations`** store — keyPath `id`, index `by-updated` on `updatedAt`
- **`messages`** store — keyPath `id`, index `by-conversation` on `conversationId`, index `by-timestamp` on `timestamp`

Functions: `createConversation`, `getConversation`, `getAllConversations` (sorted by `updatedAt` desc), `updateConversation`, `deleteConversation` (cascades to messages via cursor), `addMessage`, `getMessages` (sorted by `timestamp` asc), `searchMessages` (full-text scans message content, returns matching conversations).

### 2.3 Key functions

- **`createConversation(id, title, provider, model)`** — sets `createdAt`/`updatedAt` = now
- **`updateConversation(id, patch)`** — always refreshes `updatedAt`
- **`addMessage(id, conversationId, role, content, images?)`** — sets `timestamp` = now
- **`searchMessages(query)`** — lowercases the query, opens a cursor over all messages, matches `content.includes(query)`, uses a `Set` to dedupe conversation IDs.

---

## 3. Types (`src/types/index.ts`)

| Type | Purpose |
|---|---|
| `Provider` | `string` alias |
| `ProviderInfo` | Known provider metadata: `id`, `name`, `baseUrl`, `authType` (`bearer` / `x-api-key` / `query-param`), `authParamName`, `isOpenAICompatible`, `models[]`, `icon`, `color` |
| `ApiKeyRecord` | Saved key: `id`, `provider`, `providerName`, `label`, `apiKey`, `baseUrl?`, `models[]`, `icon`, `color`, `status` (`untested`/`valid`/`invalid`), `lastTested?`, `createdAt` |
| `Conversation` | `id`, `title`, `provider`, `model`, `createdAt`, `updatedAt` |
| `Message` | `id`, `conversationId`, `role` (`user`/`assistant`/`system`), `content`, `images?` (base64 data URLs), `timestamp`, `tokenUsage?` (defined but never populated) |
| `ChatRequest` | Body for `/api/chat`: `provider`, `apiKey`, `baseUrl?`, `model`, `messages[]`, `stream` |
| `VerifyRequest` | Body for `/api/verify`: `provider`, `apiKey`, `baseUrl?` |
| `VerifyResponse` | `status` (`valid`/`invalid`), `models?`, `error?` |

---

## 4. Contexts

### 4.1 `ChatContext` (`src/contexts/ChatContext.tsx`)

The central state manager. Exposes via `useChat()`:

- **State:** `conversations`, `activeConversation`, `messages`, `loading`
- **Refs:** `abortControllerRef` (cancel in-flight requests), `activeConversationRef` (avoids stale closures)
- **Methods:**
  - `startNewConversation(provider, model)` — creates a conversation in IndexedDB, refreshes the list, sets it active
  - `sendMessage(content, images?, providerOverride?, modelOverride?)` — the full send + stream pipeline (see §7)
  - `stopStreaming()` — aborts the current fetch
  - `deleteConv(id)` — deletes conversation + its messages
  - `searchConversations(query)` — searches IndexedDB messages
  - `refreshConversations()` — reloads all conversations
- **Effects:** loads all conversations on mount.

### 4.2 `ThemeContext` (`src/contexts/ThemeContext.tsx`)

- Reads initial theme from `localStorage` (`chatbot_theme`) to match the inline script in the root layout (prevents flash-of-wrong-theme).
- Toggles `dark` / `light` classes on `<html>`.
- Persists the preference back to `localStorage`.

### 4.3 `Providers.tsx` (`src/components/Providers.tsx`)

- A client wrapper at the layout level. Currently only wraps children in `ThemeProvider`. This is where future global providers would be added.

---

## 5. Routing

| Route | Component | Notes |
|---|---|---|
| `/` | `page.tsx` | Server `redirect('/chat')` |
| `/chat` | `chat/page.tsx` | Client. Wraps everything in `ChatProvider`, renders `Sidebar` + `ChatWindow` side by side |
| `/settings` | `settings/page.tsx` | Client. Own sidebar-nav with two tabs: **General** (theme toggle) and **API Keys** (add/edit/test/delete). Links back to `/chat` |
| `/support-chat` | `support-chat/page.tsx` | Client. Standalone demo — hardcoded colors (not CSS variables), hardcoded conversation, simulated responses via `setTimeout`. Not connected to the real chat system |
| `/api/chat` | `api/chat/route.ts` | `POST` only |
| `/api/verify` | `api/verify/route.ts` | `POST` only |

### Root layout (`src/app/layout.tsx`)

- Server component. Sets metadata (title "AI ChatBot").
- Injects an inline `<script>` in `<head>` that reads `chatbot_theme` from localStorage and applies the class to `<html>` **immediately** on load — this is what prevents the wrong theme flashing on refresh.
- Wraps children in `<Providers>`.
- Uses `suppressHydrationWarning` on `<html>` to tolerate the pre-paint class change.

---

## 6. Theming System

### 6.1 Mechanism

- Tailwind configured with `darkMode: 'class'`.
- The `dark` class on `<html>` switches between two CSS variable sets defined in `src/app/globals.css`.
- Colors are exposed to Tailwind via `tailwind.config.js` custom color slots that reference CSS variables, e.g.:

```js
// tailwind.config.js (conceptual)
colors: {
  'bg-primary': 'var(--bg-primary)',
  'text-primary': 'var(--text-primary)',
  'accent-primary': 'var(--accent-primary)',
  'accent-hover': 'var(--accent-hover)',
  'accent-text': 'var(--accent-text)',       // theme-adaptive button text
  'accent-text-hover': 'var(--accent-text-hover)',
}
```

### 6.2 Theme-adaptive accent colors

The accent system flips visually so the primary action buttons (send, "+ Add Key", edit Send) always read correctly in both themes:

| Variable | Dark mode | Light mode |
|---|---|---|
| `--accent-primary` | `#ffffff` (white bg) | `#1a1a1a` (dark bg) |
| `--accent-hover` | `#e5e5e5` (gray) | `#333333` |
| `--accent-text` | `#000000` (black text) | `#ffffff` (white text) |
| `--accent-text-hover` | `#000000` | `#ffffff` |

Usage pattern (e.g. in `Button.tsx`, `settings/page.tsx`, `MessageBubble.tsx`):

```tsx
className="bg-accent-primary text-accent-text hover:bg-accent-hover hover:text-accent-text-hover"
```

### 6.3 Key CSS variables (globals.css)

- **Backgrounds:** `--bg-primary`, `--bg-secondary`, `--bg-tertiary`, `--bg-hover`
- **Text:** `--text-primary`, `--text-secondary`, `--text-muted`
- **Accent:** `--accent-primary`, `--accent-hover`, `--accent-text`, `--accent-text-hover`
- **Borders:** `--border-color`, `--border-color-light`
- **Status:** `--status-valid`, `--status-invalid`, `--status-pending`
- **Bubbles:** `--user-bubble` (user message bubble background)

---

## 7. The Chat Flow (end-to-end)

### 7.1 Sending a message (`ChatContext.sendMessage`)

1. If no active conversation, `startNewConversation(provider, model)` is called first (from `ChatWindow.handleSend`).
2. **Saves the user message** to IndexedDB immediately, appends to state, clears the input.
3. **Finds an API key**: reads `chatbot_api_keys` from localStorage, picks one matching the active provider with `status === 'valid'` or `'untested'`.
4. **Refreshes messages from IndexedDB** (`getMessages`) to avoid stale history in the request body.
5. **Creates an assistant placeholder** message with empty content.
6. **POSTs to `/api/chat`** with `{ provider, apiKey, baseUrl, model, messages, stream: true }`, using an `AbortController`.
7. **Streams the response** (see §7.3).
8. On completion: auto-titles the conversation from the first user message (first 50 chars + "…") if it's still the default, and **saves the final assistant message** to IndexedDB.
9. **Errors:** Abort errors → save any partial content received. Other errors → render the error message inside the assistant bubble.

### 7.2 Server proxy (`src/app/api/chat/route.ts`)

1. Validates body: provider, apiKey, model, messages required; model must be a non-empty string ≤ 256 chars.
2. Resolves the adapter with `getAdapter(provider)`.
3. Calls `adapter.chat(apiKey, model, messages, baseUrl, stream)`.
4. **Streaming mode:** returns the adapter's `ReadableStream` directly with `Content-Type: text/event-stream`.
5. **Non-streaming mode:** returns the resolved JSON.
6. Sets `X-Model-Used` response header (debugging).
7. Custom models are explicitly allowed — not restricted to `SUPPORTED_MODELS`.

### 7.3 Streaming (SSE) normalization

The **key design decision**: every provider's stream is normalized to **OpenAI-compatible SSE** on the server, so the client only needs one parser.

- **Client parser:** reads `data:` lines from the response stream. Non-`[DONE]` lines are parsed as JSON; it extracts `choices[0].delta.content` and appends it to the assistant message (updating React state incrementally). Refreshes `message` text and auto-scrolls the message area.
- **Provider transforms (only for non-OpenAI-compatible providers):**
  - **Anthropic:** `content_block_delta` events → `{ choices: [{ delta: { content: text } }] }`
  - **Gemini:** `candidates[0].content.parts[0].text` → same OpenAI shape
  - **Cohere:** `content-delta` events → same OpenAI shape
  - **OpenAI / Mistral / NVIDIA:** already OpenAI-compatible, passed through as-is
- **`[DONE]` sentinel** marks the end of the stream.

### 7.4 Cancellation

`stopStreaming()` → `abortControllerRef.current.abort()` → the fetch throws `AbortError` → the handler keeps any partial assistant content (if non-empty) and saves it.

---

## 8. Provider Adapter System (`src/lib/providers/`)

### 8.1 Interface (`src/lib/providers/index.ts`)

```ts
interface ProviderAdapter {
  verify(apiKey: string, baseUrl?: string): Promise<VerifyResponse>;
  chat(apiKey: string, model: string, messages: any[], baseUrl?: string, stream?: boolean): ...
}
```

- Exports `SUPPORTED_MODELS` (all known model IDs).
- `getAdapter(provider)` returns the matching built-in adapter, **otherwise falls back to the OpenAI adapter** — since most third-party providers are OpenAI-compatible, unknown/custom providers "just work".

### 8.2 Per-provider details

| Adapter | Auth | Verify call | Chat endpoint | Streaming |
|---|---|---|---|---|
| **openai.ts** | `Authorization: Bearer` | `GET /models` | `POST /chat/completions` (system prompt prepended) | native OpenAI SSE |
| **anthropic.ts** | `x-api-key` + `anthropic-version: 2023-06-01` | `POST /messages` (1-token test) | `POST /messages`; system prompt as top-level `system` field; system messages filtered out of the array | transforms `content_block_delta` → OpenAI shape; `max_tokens: 4096` |
| **gemini.ts** | query param `key` | `GET /models?key=` | `POST /models/{model}:generateContent` / `:streamGenerateContent` | transforms Gemini SSE → OpenAI shape; `systemInstruction` field; `maxOutputTokens: 4096` |
| **mistral.ts** | `Authorization: Bearer` | same as OpenAI | OpenAI-compatible against Mistral base URL | native |
| **cohere.ts** | `Authorization: Bearer` | `POST /chat` (minimal test) | `POST /chat` with `message` (last user msg) + `chat_history` (the rest) + `preamble` (system prompt) | transforms `content-delta` → OpenAI shape |
| **nvidia.ts** | `Authorization: Bearer` | same as OpenAI | OpenAI-compatible against NVIDIA NIM | native; adds `max_tokens: 4096`; contains debug `console.log` |

### 8.3 System prompt (`src/lib/systemPrompt.ts`)

`BASE_SYSTEM_PROMPT` instructs the assistant to give thorough, detailed answers using markdown formatting, code blocks, tables, examples, and short paragraphs. It is prepended to the messages array (or the provider-equivalent system field) in every `chat()` call.

---

## 9. Providers & Models Configuration

- **Providers are NOT pre-loaded.** A provider only appears in the UI after the user adds an API key for it.
- **Flow:**
  1. Settings → API Keys → **Add Key** → `ApiKeyForm` modal.
  2. Step 1 ("pick"): a grid of 6 known providers (**OpenAI, Anthropic, Gemini, Mistral, Cohere, NVIDIA**) plus **Custom Provider**.
  3. Step 2 ("details"): fields for provider name, label, API key (show/hide toggle), base URL (optional), model names (one per line), and — for custom providers — an emoji icon + color.
  4. Selecting a known provider pre-fills its name, base URL, icon, color, and suggested models.
  5. Save → record goes to `localStorage`.
- **Derived data** (`src/lib/providers.ts`):
  - `getAvailableProviders()` → providers that have at least one saved key
  - `getProviderInfo(id)` → builds `ProviderInfo` from saved keys
  - `getProviderModels(id)` → dedupes models across all keys for a provider
  - `KNOWN_PROVIDERS` holds the 6 built-ins with their default configs (auth type, base URL, icon, color, models).

---

## 10. API Keys (`src/lib/api-keys.ts`)

- **Storage:** `localStorage` key `chatbot_api_keys`, a JSON array of `ApiKeyRecord`.
- **Functions:** `getApiKeys()`, `saveApiKey(record)`, `deleteApiKey(id)`, `getApiKeyById(id)`, `getApiKeyForProvider(provider)` (prefers `valid`, then `untested`), `updateApiKeyStatus(id, status)`.
- **Verification («Test» button):** calls `apiKeyList` → `POST /api/verify` → provider responds → status becomes `valid`/`invalid` in localStorage. On success, **merges API-returned models with user-entered models** (does not replace them).
- **Security note:** keys are stored in plaintext in the browser and are only sent to the Next.js server to be forwarded to the provider. The server never persists them.

### Status lifecycle

`untested` (yellow) → `valid` (green) / `invalid` (red), shown via `StatusBadge`.

---

## 11. Chat UI Components

### 11.1 `ChatWindow.tsx` — layout & behavior

```
┌────────────────────────────────────────────┐
│ Header (h-14): title + ModelSelector       │
├────────────────────────────────────────────┤
│ Scroll area (flex-1, overflow-y-auto)      │
│   • Messages (MessageBubble list)          │
│   • Loading dots (bouncing)                │
│   • Empty-state prompts (no keys / no msgs)│
├────────────────────────────────────────────┤
│ Scroll-to-bottom button (floats above input)│
├────────────────────────────────────────────┤
│ ChatInput (border-t)                       │
└────────────────────────────────────────────┘
```

- **Provider/model state is local** to `ChatWindow` (`useState`), seeded on mount from `getDefaultProviderModel()` (first available provider + its first model) to avoid hydration mismatch.
- **Smart auto-scroll:** tracks `isAutoScrollingRef`; only auto-scrolls when the user is already within 100px of the bottom. A scroll-down button appears otherwise.
- **`handleSend`:** creates a conversation if needed, then calls `sendMessage` passing the current dropdown provider/model as **overrides** — so changing providers/models mid-conversation takes effect immediately without creating a new conversation.
- **`handleEditMessage` (partial):** currently starts a *new* conversation and resends the edited text (true in-place editing/resuming is not implemented).
- Empty-state logic: `!mounted` → icon screen; `!hasKeys` → "Add your API keys in Settings"; `messages.length === 0` → "Start a conversation".
- `hasKeys` is true only when at least one key has status `valid` or `untested`.

### 11.2 `MessageBubble.tsx`

- Compatible with user vs assistant messages.
- **User bubble:** `rounded-2xl bg-[var(--user-bubble)] max-w-[80%] px-4 py-2.5`, 16px / 1.6 line-height, `break-words`, right-aligned.
- **Assistant bubble:** full-width, left-aligned; rendered through `MarkdownMessage`.
- **Long-message handling:** if a message is more than **5 lines or >300 chars**, it's truncated to 5 lines with a **"Show more" / "Show less"** toggle.
- **Action buttons:** copy (all messages), edit/resend (last user message only), delete (when `onDelete` passed). They fade in on hover; space is always reserved so layout doesn't jump.
- **Inline editing** (last user message): swaps the bubble for an auto-resizing textarea (textarea grows to `scrollHeight` on mount and on every keystroke). Enter = send, Shift+Enter = newline, Esc = cancel. The Send button uses the same theme-adaptive accent classes: `bg-accent-primary text-accent-text hover:bg-accent-hover hover:text-accent-text-hover`.
- Renders uploaded base64 images above the text content.

### 11.3 `MarkdownMessage.tsx`

- Renders assistant content with `react-markdown` + `remark-gfm`.
- **Overflow protection:** container is `overflow-hidden min-w-0 max-w-full break-words` with inline `overflowWrap: break-word; wordBreak: break-word`; the `<p>` override repeats this. **This is the key to the "AI text cut off on the right" fix** — long words/URLs wrap instead of forcing horizontal overflow.
- Custom renderers: fenced + inline code (delegates to `CodeBlock`), headings h1–h3, paragraphs, lists, external links, blockquotes, `hr`, tables (wrapped in `overflow-x-auto`).

### 11.4 `CodeBlock.tsx`

- Header bar with the language name (or "code") + a copy-to-clipboard button.
- Code shown in a horizontally scrollable container, max height 384px, monospace. **No syntax highlighting.**

### 11.5 `ChatInput.tsx`

- 16px / 1.6 line-height textarea that **auto-resizes** up to `maxHeight: 256px` (≈8 lines); beyond that a vertical scrollbar appears and the scrollbar thumb has `cursor-pointer`.
- **Image upload:** up to 5 images, 5 MB each, converted to base64 data URLs via `FileReader`. Preview tray with per-image remove. Same file can be re-selected (input reset after each pick).
- Enter = send, Shift+Enter = newline. Send disabled when empty. **Stop** button (red square) replaces Send while `loading`.

### 11.6 `ModelSelector.tsx`

- Two `<select>`s in the header: provider, then model. Re-populates models when provider changes; auto-corrects to the first available provider if the current one disappears.

### 11.7 `Sidebar.tsx`

- Left column, 264px, sticky.
- **"AI Chat"** header + search icon → opens a **search modal** (Ctrl+K also triggers it; does live search via `searchMessages` from IndexedDB).
- **New Chat** button (sets `activeConversation` to null).
- **Conversation list:** each row shows an "AI" badge, an editable title (rename via double-click / action), and hover-visible rename/delete buttons.
- **Bottom profile area:** "Anonymous" user + settings gear link.
- Uses `window.history.pushState` for mobile back-button support.

---

## 12. Settings Page (`src/app/settings/page.tsx`)

- Own sidebar-like nav with two tabs:
  - **General:** theme toggle (dark/light).
  - **API Keys:** `ApiKeyList` (all saved keys with provider icon, label, truncated key, status badge, model count; Test / Edit / Delete actions) + an **"+ Add Key"** button that opens `ApiKeyForm`.
- The header "+ Add Key" button uses the theme-adaptive accent classes.

---

## 13. Known Incomplete / Optional Areas

- **`handleEditMessage`** — resends via a new conversation rather than editing in place.
- **`tokenUsage`** — defined on `Message` but never populated or displayed.
- **`ShortcutsModal`** — component exists and the Ctrl+/ shortcut is listed, but no key listener is actually registered.
- **`Navbar`** — component exists but is not rendered in any layout (the app uses the Sidebar).
- **`SearchBar`** — standalone component not used; the Sidebar implements its own search modal.
- **`support-chat`** — a self-contained demo page that doesn't integrate with the real chat system (hardcoded colors and responses).
- **Middleware** (for regulating model changes) — mentioned in `changes.txt` as a plan, not implemented.
- **`console.log` in `nvidia.ts`** — debugging leftover.

---

## 14. Configuration Files

### `package.json` (runtime deps)
`next@14.2`, `react@18.3`, `react-markdown@10.1`, `remark-gfm@4.0`, `uuid@9.0`, `idb@8.0`. Dev: TypeScript, Tailwind, PostCSS, autoprefixer.

### Scripts
`dev` (port 3000) · `build` · `start` · `lint`

### `next.config.js`
Empty.

### `tailwind.config.js`
- Content: `src/pages`, `src/components`, `src/app`.
- Dark mode: `class` strategy.
- Custom colors map to CSS custom properties (see §6). Includes `accent.text` / `accent['text-hover']`.

### `tsconfig.json`
- Target ES5, strict mode, bundler resolution.
- Path alias `@/*` → `./src/*`.

---

## 15. Security Considerations

- **API keys are client-side artifacts** — anyone with browser access to the machine can read them from localStorage. This is acceptable for a local/single-user tool, not for a public production deployment.
- The Next.js server is a **proxy only** — it never stores keys.
- Provider requests originate server-side specifically to bypass browser CORS restrictions.
- No authentication, no rate limiting, no server-side persistence — an exposed deployment would let anyone use the proxy with their own keys (or none).