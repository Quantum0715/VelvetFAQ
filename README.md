<div align="center">

# VelvetFAQ

**Privacy-First AI FAQ & Document Intelligence Studio**

*Clean answers, strict prompt-injection security, NLP-assisted RAG uploads, and automatic free OpenRouter multi-model failover.*

<br />

<!-- Tech Stack Badges -->
![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-3D_Hero-000000?style=for-the-badge&logo=threedotjs&logoColor=white)
![Lucide Icons](https://img.shields.io/badge/Lucide-Icons-F56565?style=for-the-badge&logo=lucide&logoColor=white)
<br />
![Node.js](https://img.shields.io/badge/Node.js-Backend-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-API_Gateway-000000?style=for-the-badge&logo=express&logoColor=white)
![winkNLP](https://img.shields.io/badge/wink--nlp-Text_Preprocessing-002147?style=for-the-badge)
![Mammoth](https://img.shields.io/badge/Mammoth-DOCX_Parser-D2B48C?style=for-the-badge)
![OpenRouter](https://img.shields.io/badge/OpenRouter-Free_Models_API-6366F1?style=for-the-badge)
![Vercel](https://img.shields.io/badge/Vercel-Serverless-000000?style=for-the-badge&logo=vercel&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-002147?style=for-the-badge)

</div>

---

## Table of Contents

- [Introduction](#introduction)
- [Workflow](#workflow)
- [Work Panel and Interface](#work-panel-and-interface)
- [Tech Stack](#tech-stack)
- [Advantages](#advantages)
- [Getting Started](#getting-started)
- [F&Q](#fq)
- [License](#license)

---

## Introduction

**VelvetFAQ** is a focused, privacy-first AI FAQ Assistant and Document Intelligence Studio designed for clear, reliable answers without compromising user security.

Unlike generic chat wrappers that send raw user prompts directly to external APIs or store conversations on remote servers, VelvetFAQ validates every question on both the client and backend, processes uploaded files locally using NLP-powered Retrieval-Augmented Generation (RAG), isolates your API credentials strictly on the server, and stores conversation history exclusively in the user's own browser.

Built with an architectural **Oxford Navy (`#002147`)** and **Classic Tan (`#D2B48C`)** design system, VelvetFAQ provides both an interactive overview landing page and a distraction-free **F&Q Chat Studio** powered solely by **OpenRouter free models** with automatic multi-model busy failover.

---

## Workflow

Every prompt and document in VelvetFAQ moves through a structured **6-stage request and response pipeline**:

```text
[1. User Input / File Upload]
         │
         ▼
[2. Dual Prompt Security Firewall] ──► Blocks injections, XSS/SQL & leaked secrets
         │
         ▼
[3. NLP Preprocessing & RAG Index] ──► wink-nlp lemmatization, keywords & chunking
         │
         ▼
[4. Server-Side OpenRouter Gateway] ─► Free-only models + automatic busy failover
         │
         ▼
[5. Output Sanitization & Formatter] ► Redacts sensitive patterns + clean formulas
         │
         ▼
[6. Browser-Local History Sync] ─────► Saved only in user localStorage sidebar
```

| Stage | Module / Layer | What Happens |
| :--- | :--- | :--- |
| **01. Question & File Entry** | `ChatStudio.tsx` | Trims input (max 1,500 chars), supports up to multiple uploaded documents/images, and prepares lightweight session history. |
| **02. Prompt Security Firewall** | `src/utils/security.ts` | Validates messages on both client and server to block prompt-injection overrides, `<script>` tags, SQL fragments, and accidental API keys/PII. |
| **03. NLP & RAG Grounding** | `nlpPreprocessing.ts` & `rag.ts` | Uses `wink-nlp` for sentence segmentation, lemmatization, stopword removal, and POS keyword scoring to pick the most relevant document chunks. |
| **04. Free-Model AI Gateway** | `chatCore.ts` & `healthCore.ts` | Routes queries exclusively through free OpenRouter models (`openrouter/free` and verified `:free` models). If a model is busy or times out, it automatically fails over to the next free backup model. |
| **05. Clean Output Scrubbing** | `messageFormatting.ts` | Redacts any accidental paths/config names, removes raw Markdown `#` heading hashes, and converts raw LaTeX expressions into clean readable Unicode math. |
| **06. Local Workspace Sync** | Browser `localStorage` | Stores sessions strictly in the browser so users can search, pin, rename, or delete any thread with zero server-side tracking. |

---

## Work Panel and Interface

VelvetFAQ is organized into two seamless surfaces designed for clarity and zero clutter:

### 1. Landing Experience & Interactive Overview
- **Hero Showcase & 3D Assistant**: Features an interactive Three.js 3D mascot beside clear entry actions (`Launch F&Q Studio` and `Preview Sample Studio`).
- **Sample Studio Preview**: Lets first-time visitors click curated FAQ questions and inspect how security framing and structured responses behave before opening the full studio.
- **Architectural Flow & Tech Explorer**: Visualizes each step of the 6-stage security pipeline and interactive tech-stack layers.
- **Adaptive Theme Toggle**: Instant switching between the warm parchment Light Mode and deep Oxford Navy Dark Mode.

### 2. F&Q Chat Studio (Main Work Panel)
- **Collapsible History Sidebar (Left Panel)**:
  - **New FAQ Chat** button for starting isolated topics anytime.
  - **Real-time Search Bar** filtering across saved thread titles and messages.
  - **Thread Controls** to **Pin**, **Rename**, **Delete**, or **Clear All History**.
- **Conversation Workspace (Center Panel)**:
  - **Starter Prompt Cards** for instant onboarding when a session is empty.
  - **RAG Sources Drawer** showing every indexed document and cited chunk reference used in answers.
  - **Clean Message Renderer** displaying bold section headings, formatted lists, syntax-clean code blocks, Unicode math notation, and one-click **Copy** actions.
- **Multimodal Composer (Bottom Dock)**:
  - **Attachment Button (`+`)** supporting `.pdf`, `.docx`, `.txt`, `.md`, `.csv`, `.json`, `.png`, `.jpg`, `.jpeg`, and `.webp` files.
  - Live character counter (`0/1500`), keyboard shortcuts (`Enter` to send, `Shift + Enter` for a new line), and clear **Guardrails** status inspection modal.

---

## Tech Stack

| Category | Technology | Role in VelvetFAQ |
| :--- | :--- | :--- |
| **Frontend UI** | **React 19** + **TypeScript** | Modular UI components, accessible dialogs, and end-to-end type safety |
| **Styling & Icons** | **Tailwind CSS v4** + **Lucide React** | Oxford Navy & Classic Tan design tokens, responsive layout, and crisp UI icons |
| **3D Graphics** | **Three.js** | Interactive animated 3D AI character in the hero showcase |
| **Build Tool** | **Vite 8** | Fast client bundling and Express dev middleware integration |
| **NLP & Document Parsing** | **wink-nlp** + **wink-eng-lite-web-model** + **Mammoth** | Lemmatization, keyword ranking, sentence splitting, and `.docx` text extraction |
| **Backend & Serverless** | **Express** + **Node.js** + **Vercel Functions** (`/api/*`) | Security firewall, rate limiting, document parsing, and API key isolation |
| **AI Inference** | **OpenRouter API** (Free Models Only) | Free-tier routing (`openrouter/free` + `:free` fallbacks) with automatic busy failover |

---

## Advantages

1. **Dual-Layer Prompt-Injection Protection**
   Stops instruction-override prompts, jailbreaks, script injections, and sensitive credential leaks before reaching the AI model.
2. **Free OpenRouter Models with Automatic Failover**
   Locked strictly to free models (`openrouter/free` and curated `:free` text/multimodal models). If one free model is rate-limited (`429`), returns empty text, or times out, the server automatically rotates to the next available free model.
3. **Zero Server-Side Data Retention**
   No login walls, no user tracking, and no backend database logging—conversation history stays strictly inside the user's browser.
4. **NLP-Powered Document & Image RAG**
   Uploaded PDFs, Word documents, Markdown/text notes, and images are indexed with `wink-nlp` keyword weights so answers stay grounded with source citations.
5. **Clean, Readable Formatting**
   Automatically strips noisy Markdown `###` hashes and formats math expressions into clean, copy-friendly Unicode symbols.
6. **Complete Key Isolation**
   `OPENROUTER_API_KEY` lives exclusively in server environment variables and is never exposed in client-side JavaScript bundles.

---

## Getting Started

### Prerequisites
- **Node.js 18+**
- An **OpenRouter API Key** (free tier supported)

### Local Installation

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env` and add your OpenRouter key:
   ```env
   OPENROUTER_API_KEY="your_openrouter_api_key_here"
   OPENROUTER_MODEL="openrouter/free"
   APP_URL="http://localhost:3000"
   ```

3. **Run the development server**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

### Available Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Runs Express + Vite development server on port `3000` |
| `npm run build` | Builds the production frontend bundle into `dist/` |
| `npm run start` | Starts the production Node/Express server (`server.ts`) |
| `npm run lint` | Runs strict TypeScript type-checking (`tsc --noEmit`) |

### Deploying to Vercel
- Set **`OPENROUTER_API_KEY`** inside **Vercel Project Settings > Environment Variables**.
- Optionally set **`OPENROUTER_MODEL`** to `openrouter/free` (or leave unset; paid models are automatically ignored in favor of free models).
- Push to GitHub and trigger a Vercel deployment—`vercel.json` automatically serves `dist/` alongside `/api/health`, `/api/faq/chat`, and `/api/faq/parse-document`.

---

## F&Q

<details>
<summary><strong>1. Does VelvetFAQ cost money or require paid OpenRouter credits?</strong></summary>
<br />
No. VelvetFAQ is configured to use only free OpenRouter models (<code>openrouter/free</code> and active <code>:free</code> models). Paid model overrides are automatically ignored so your free key stays within free-tier access.
</details>

<details>
<summary><strong>2. What happens if one free model is busy or fails to reply?</strong></summary>
<br />
The backend automatically detects busy limits (<code>429</code>), upstream errors (<code>5xx</code>), empty outputs, or slow timeouts and immediately retries across a curated backup chain of free text and multimodal models until one responds cleanly.
</details>

<details>
<summary><strong>3. Where is my chat history saved?</strong></summary>
<br />
All chat threads, pinned sessions, and uploaded RAG document snippets are saved strictly inside your own browser's <code>localStorage</code>. Nothing is persisted on a remote database.
</details>

<details>
<summary><strong>4. Which file formats can I upload in the Chat Studio?</strong></summary>
<br />
You can upload <strong>PDF</strong> (<code>.pdf</code>), <strong>Word</strong> (<code>.docx</code>), <strong>Plain Text / Docs</strong> (<code>.txt</code>, <code>.md</code>, <code>.csv</code>, <code>.json</code>), and <strong>Images</strong> (<code>.png</code>, <code>.jpg</code>, <code>.jpeg</code>, <code>.webp</code>).
</details>

<details>
<summary><strong>5. How is my OpenRouter API key protected?</strong></summary>
<br />
Your key stays inside backend environment variables (<code>process.env.OPENROUTER_API_KEY</code>) and is only used by server routes (<code>/api/faq/chat</code>). Client code never receives or stores the key.
</details>

<details>
<summary><strong>6. Who created VelvetFAQ?</strong></summary>
<br />
VelvetFAQ was designed and developed by <strong>Mohini Shukla</strong>.
</details>

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for full details.

```text
MIT License — Copyright (c) 2026 Mohini Shukla
Permission is hereby granted, free of charge, to any person obtaining a copy of
this software to use, copy, modify, merge, publish, distribute, sublicense,
and/or sell copies of the Software, subject to standard MIT conditions.
```
