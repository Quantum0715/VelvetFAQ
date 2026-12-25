<div align="center">

# VelvetFAQ

**Privacy-First AI FAQ & Document Intelligence Studio**

*Clean answers, strict prompt-injection security, NLP-assisted RAG uploads, and automatic free OpenRouter multi-model failover.*

<br />

<img src="./public/assets/aistudio/Gemini_Generated_Image_fc4be16029c0d3e6_7b8000f0.png" alt="VelvetFAQ — Privacy-First AI Chatbot Banner" width="100%" />

<br /><br />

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

VelvetFAQ processes every question and uploaded document through a **defense-in-depth 6-stage pipeline** designed for zero key exposure, clean RAG grounding, and automatic free-model reliability.

### End-to-End System Architecture

```mermaid
flowchart TD
    A["1. User Input & File Upload<br/>(Text, PDF, DOCX, Markdown, Image)"] --> B{"2. Client & Server<br/>Security Firewall"}
    B -- "Blocked: Injection / PII / Key" --> B1["Safe Guardrail Alert<br/>(Request Rejected Early)"]
    B -- "Clean Payload" --> C["3. NLP & RAG Pipeline<br/>(wink-nlp Lemmatization + Chunk Ranking)"]
    C --> D["4. Server API Gateway (/api/faq/chat)<br/>System Guard Framing + Rate Limiter"]
    D --> E{"5. OpenRouter Free-Model<br/>Auto-Failover Engine"}
    E -- "Busy (429) / Error / Timeout" --> E
    E -- "Valid Free Response" --> F["6. Output Sanitizer & Formatter<br/>(Scrub Paths + Clean Unicode Math)"]
    F --> G["Browser localStorage Sync<br/>(Left History Sidebar · Zero Server Logging)"]
```

### Detailed Request Lifecycle

| Stage | Layer & Module | Core Operation | Privacy & Reliability Guarantee |
| :--- | :--- | :--- | :--- |
| **01. Input & Attachment Capture** | Frontend (`ChatStudio.tsx`) | Captures the user question (up to 1,500 chars) alongside optional PDF, DOCX, text, or image attachments. | Prevents empty or oversized payloads before any network call begins. |
| **02. Dual Prompt Firewall** | Shared (`src/utils/security.ts`) | Scans incoming text on both browser and server for jailbreaks, role overrides, XSS/SQL signatures, and leaked API keys/PII. | Blocks malicious or sensitive prompts before they ever touch the AI gateway. |
| **03. NLP & RAG Indexing** | Client & Server (`nlpPreprocessing.ts`, `rag.ts`) | Uses `wink-nlp` to segment sentences, remove English/Hinglish stopwords, lemmatize terms, and rank the highest-scoring document chunks. | Grounds answers strictly in relevant excerpts with source citations (`docName · Chunk #`). |
| **04. Policy Framing & Rate Limit** | Backend (`chatCore.ts`, `sharedHelpers.ts`) | Applies sliding-window IP rate limiting and prepends non-overridable system guardrails (tone, scope, and system confidentiality). | Separates trusted system behavior from untrusted user input and uploaded file text. |
| **05. Free-Model Failover Engine** | Backend (`healthCore.ts`, `chatCore.ts`) | Calls `OPENROUTER_API_KEY` server-side across free-only candidates (`openrouter/free` + verified `:free` models). Automatically switches on `429` busy, `5xx`, empty output, or timeout. | Zero paid credit usage (`:free` enforced) and uninterrupted replies even during peak model traffic. |
| **06. Output Hygiene & Local Sync** | Shared (`messageFormatting.ts`) + Browser | Redacts accidental tokens or workspace paths, strips noisy `###` hashes, converts LaTeX into clean Unicode math, and saves threads locally. | Eliminates raw XSS/formatting clutter while keeping chat history 100% on the user's device. |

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

**Q1. Does VelvetFAQ cost money or require paid OpenRouter credits?**  
**Answer:** No. VelvetFAQ is strictly configured to run only on OpenRouter free models (`openrouter/free` and verified `:free` models). Even if a paid model identifier is accidentally left in environment settings, the backend automatically ignores it and routes strictly through free-tier models.

**Q2. What happens if a free AI model is busy, slow, or stops responding?**  
**Answer:** VelvetFAQ uses an automatic multi-model failover engine. If the primary free model returns a rate-limit (`429`), upstream error (`5xx`), empty response, or exceeds its timeout budget, the server automatically retries across backup free text or multimodal models until a clean response is generated.

**Q3. Where is my chat history saved, and does VelvetFAQ collect personal data?**  
**Answer:** Your chat threads, pinned sessions, and uploaded document chunks are stored exclusively inside your own browser's `localStorage`. VelvetFAQ has no login wall, does not track users, and keeps zero server-side conversation databases.

**Q4. How does VelvetFAQ stop prompt-injection attacks and accidental secret leaks?**  
**Answer:** Every message passes through dual client-and-server security checks (`src/utils/security.ts`) that block system-override attempts, HTML `<script>` payloads, SQL injections, and accidental API keys or sensitive identification numbers before reaching the AI layer.

**Q5. Which file formats are supported for Document & Image RAG Q&A?**  
**Answer:** Inside the F&Q Chat Studio, click the `+` upload button to attach **PDF** (`.pdf`), **Word** (`.docx`), **Text & Data Docs** (`.txt`, `.md`, `.csv`, `.json`), and **Images** (`.png`, `.jpg`, `.jpeg`, `.webp`). Text documents are preprocessed with `wink-nlp` for grounded, cited answers.

**Q6. How is my OpenRouter API key kept secure?**  
**Answer:** `OPENROUTER_API_KEY` is stored strictly in backend environment variables (`process.env.OPENROUTER_API_KEY`) and accessed only by server routes (`/api/faq/chat`). It is never bundled into frontend code or exposed to browser network traffic.

**Q7. Who designed and built VelvetFAQ?**  
**Answer:** VelvetFAQ was created and engineered by **Mohini Shukla**.

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for full details.

```text
MIT License — Copyright (c) 2026 Mohini Shukla
Permission is hereby granted, free of charge, to any person obtaining a copy of
this software to use, copy, modify, merge, publish, distribute, sublicense,
and/or sell copies of the Software, subject to standard MIT conditions.
```
