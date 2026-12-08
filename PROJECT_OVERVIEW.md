# Project Overview — Nexa (Vintage Analog AI Chatbot)

A Next.js (App Router) AI chatbot web application featuring a **Vintage Analog / Retro Film** UI (with Light & Dark themes), real-time **Text & Voice** modes, **Supabase Auth + Cloud Sync**, per-conversation **Data Sheet (Memory)**, **Hosted IBM Granite Free Token Credits**, and **Bring Your Own Key (BYOK)** multi-provider support.

---

## 1. Tech Stack

- **Framework**: Next.js `16.4.6` (App Router, TypeScript, Turbopack)
- **UI & Styling**: Tailwind CSS `v4`, Georgia Serif + Monospace typography, SVG film grain overlay, Polaroid & light-leak effects
- **Animations**: Framer Motion (`MotionConfig` with `prefers-reduced-motion` support) & HTML5 Canvas reactive Voice Orb
- **Icons**: `lucide-react`
- **State Management**: Zustand (`src/store/chatStore.ts`) with `localStorage` / `sessionStorage` + Supabase sync
- **Markdown & Code**: `react-markdown`, `remark-gfm`, `rehype-highlight`, `highlight.js`
- **Auth & Database**: Supabase (`@supabase/supabase-js`) — PostgreSQL + Row Level Security (RLS)

---

## 2. Pages & API Routes

| Route | File | Purpose |
| :--- | :--- | :--- |
| `/` | `src/app/page.tsx` | Main chat workspace (`ChatApp`) — Hero empty state, active conversation view, sidebar, modals, and voice overlay |
| `POST /api/chat` | `src/app/api/chat/route.ts` | Unified SSE streaming proxy for all providers (BYOK & Hosted IBM Granite credits with token deduction) |
| `GET /api/credits` | `src/app/api/credits/route.ts` | Returns authenticated user's `tokenBalance`, `tokensUsed`, and hosted provider availability |

---

## 3. UI Components (`src/components/`)

| Component | Purpose |
| :--- | :--- |
| `ChatApp.tsx` | Main layout shell: top bar (provider/model pill, token balance badge, Sign In button, Data Sheet button, Markdown export, Command Palette trigger), hero starter screen, streaming message list, and docked composer |
| `Sidebar.tsx` | Collapsible navigation drawer: New Chat, chat search, pinned/recent conversations (pin, rename, delete), Supabase account status & Sign Out, active provider indicator, and Light/Dark theme toggle |
| `Composer.tsx` | Morphing prompt input (`layoutId="grok-composer"`): multi-line textarea, drag-and-drop / file picker attachments (images + text/code files), mode pills (`Fast` \| `Think` \| `Deep`), persona switcher (`Nexa` \| `Concise` \| `Engineer` \| `Custom`), inline mic dictation, Live Voice Mode launcher, and Send/Stop button |
| `MessageItem.tsx` | Renders user bubbles (with Polaroid image attachments) and assistant replies: collapsible `<think>` reasoning accordion, streaming cursor, error banner, Copy, Read Aloud / Stop, Regenerate, model name, and token estimate |
| `MarkdownRenderer.tsx` | GFM Markdown renderer with syntax-highlighted code blocks, Copy button, and **Preview** button for `html` and `svg` snippets |
| `ArtifactPreview.tsx` | Sandboxed `iframe` split-pane viewer for live `HTML` and `SVG` code blocks |
| `SettingsModal.tsx` | 4-tab modal: **API Keys** (Hosted Credits vs BYOK mode switch, provider grid, key show/hide, Test Connection, model selector, Base URL, Project ID, session-only key toggle), **Persona**, **Voice** (auto-speak, speech rate), and **Data & Backup** (JSON export/import, clear all chats) |
| `AuthModal.tsx` | Sign In / Create Account modal backed by Supabase Auth (Email + Password) |
| `MemorySheetModal.tsx` | View, edit, clear, or AI-refresh the per-conversation **Data Sheet** |
| `VoiceOverlay.tsx` | Full-screen live voice mode with real-time mic amplitude metering, SpeechRecognition input, streaming reply captions, automatic `speechSynthesis` playback, mute toggle, and tap-to-interrupt |
| `VoiceOrb.tsx` | Reactive HTML5 Canvas animated orb (`idle`, `listening`, `thinking`, `speaking`) |
| `CommandPalette.tsx` | Quick command & chat switcher (`Ctrl/Cmd + K`) |
| `GrokLogo.tsx` | Animated geometric SVG logo |

---

## 4. Core Features

### A. Dual API Mode: Hosted Free Credits + BYOK
1. **Free Granite Credits (Hosted Mode)**:
   - Signed-in users receive a fixed token allowance (`DEFAULT_FREE_TOKENS=50000`) stored in `public.user_credits`.
   - Requests are routed server-side through `HOSTED_PROVIDER` (`ibm`), `HOSTED_MODEL` (`ibm/granite-4-h-small`), `HOSTED_API_KEY`, and `HOSTED_PROJECT_ID` without exposing keys to the browser.
   - Tokens are deducted after each streamed response; remaining balance is displayed in the top bar (`50,000 TOK`).
2. **Bring Your Own Key (BYOK)**:
   - Users can switch to **My Own Key (BYOK)** in Settings at any time for unlimited usage with no credit deduction.
   - Supported providers (`src/lib/providers.ts`):
     - **xAI (Grok)**: `grok-3`, `grok-3-mini`, `grok-2-latest`, `grok-2-vision-1212`
     - **OpenAI**: `gpt-4o`, `gpt-4o-mini`, `o3-mini`, `gpt-4.1`
     - **Anthropic (Claude)**: `claude-3-7-sonnet-latest`, `claude-3-5-haiku-latest`, `claude-sonnet-4-20250514`
     - **Google Gemini**: `gemini-3.8-flash` (Free Tier default + automatic 429 fallback), `gemini-4-hydrogen`, `gemini-4-argon`, `gemini-4-neon`, `gemini-4-carbon`
     - **IBM Granite (watsonx.ai)**: `ibm/granite-4-h-small`, `ibm/granite-4-h-micro`, `ibm/granite-3-3-8b-instruct`, `ibm/granite-3-2-8b-instruct`, `ibm/granite-vision-3-2-2b`, `ibm/granite-guardian-3-8b`
     - **OpenRouter**: `x-ai/grok-4.3`, `deepseek/deepseek-r1:free`, `meta-llama/llama-3.3-70b-instruct:free`, `anthropic/claude-3.7-sonnet`, `openai/gpt-4o-mini`
     - **Custom (OpenAI-Compatible)**: Ollama, LM Studio, vLLM (`http://localhost:11434/v1`)
   - Optional **Session-only API keys** toggle stores keys in `sessionStorage` instead of `localStorage`.

### B. Per-Conversation Data Sheet (Rolling Memory)
- Implemented in `src/lib/memorySheet.ts` and `src/components/MemorySheetModal.tsx`.
- Stores key facts, user preferences, and technical decisions per conversation (`conversations.memory_sheet` in Supabase).
- Automatically updates in the background at 6 messages and every 4 messages thereafter.
- When a Data Sheet exists, only the Data Sheet + the **last 8 messages** are sent to the AI, saving tokens and keeping context focused.

### C. Voice & Text Modes
- **Inline Dictation**: Browser `SpeechRecognition` / `webkitSpeechRecognition` directly into the composer.
- **Full-Screen Voice Mode**: Real-time microphone audio visualizer (`VoiceOrb`), automatic turn-taking, `speechSynthesis` TTS, mute, and tap-to-interrupt.
- **Per-Message Read Aloud**: Listen/Stop button on every assistant message + optional Auto-speak toggle.

### D. Visual Theme: Vintage Analog / Retro Film
- Configured in `src/app/globals.css` and `src/app/layout.tsx`:
  - **Light Mode**: Film Cream (`#F5E6C8`), Kodak Tan (`#D4A574`), Faded Teal (`#4A7B7C`), Dusty Rose (`#E8B4B8`), Sepia Brown (`#8B4513`), Dark Sepia Ink (`#4E342E`).
  - **Dark Mode**: Deep Espresso (`#241B17` / `#1D1512` / `#2F231E`) with warm cream (`#F5E6C8`) and tan (`#D4A574`) text.
  - Includes SVG film grain overlay, warm light-leak radial gradients, Polaroid image attachments (`.photo` with hover shake + VHS tracking jitter), and `prefers-reduced-motion` support.

---

## 5. Database Schema (`supabase/schema.sql`)

| Table | Key Columns | Security |
| :--- | :--- | :--- |
| `public.conversations` | `id`, `user_id`, `title`, `pinned`, `memory_sheet`, `created_at`, `updated_at` | RLS: users can `select`, `insert`, `update`, `delete` only their own rows (`auth.uid() = user_id`) |
| `public.messages` | `id`, `conversation_id`, `user_id`, `role`, `content`, `reasoning`, `attachments`, `model`, `provider`, `token_estimate`, `error`, `created_at` | RLS: users can `select`, `insert`, `update`, `delete` only their own rows; cascades on conversation delete |
| `public.user_credits` | `user_id`, `token_balance` (default `50000`), `tokens_used`, `updated_at` | RLS: users can `select` their own row; updates happen server-side via `SUPABASE_SERVICE_ROLE_KEY` |

---

## 6. Environment Variables (`.env.local` & Vercel)

```env
NEXT_PUBLIC_SUPABASE_URL=https://wuenleyvutjssaeofbta.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_publishable_or_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_secret_or_service_role_key

HOSTED_PROVIDER=ibm
HOSTED_MODEL=ibm/granite-4-h-small
HOSTED_BASE_URL=https://us-south.ml.cloud.ibm.com/ml/v1
HOSTED_API_KEY=your_ibm_cloud_api_key
HOSTED_PROJECT_ID=your_watsonx_project_id
DEFAULT_FREE_TOKENS=50000
```

---

## 7. Keyboard Shortcuts

- `Ctrl/Cmd + K` — Open Command Palette
- `Ctrl/Cmd + Shift + O` — Start New Conversation
- `Enter` — Send message (`Shift + Enter` for newline)
- `Esc` — Close Command Palette

---

## 8. Running & Deploying

- **Local Development**:
  ```powershell
  npm install
  npm run dev
  ```
- **Production Build**:
  ```powershell
  npm run build
  npm run start
  ```
- **Vercel Deployment**: Add all environment variables from Section 6 in **Vercel → Settings → Environment Variables**, run `supabase/schema.sql` in **Supabase → SQL Editor**, and redeploy.
