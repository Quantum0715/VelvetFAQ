export interface SampleFaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

export interface FlowStep {
  id: string;
  stepNumber: string;
  title: string;
  shortLabel: string;
  summary: string;
  mechanism: string;
  securityRole: string;
}

export interface AdvantageCardItem {
  id: string;
  number: string;
  title: string;
  point: string;
  detail: string;
}

export interface TechStackNode {
  id: string;
  name: string;
  layer: 'Frontend' | 'API Gateway' | 'AI Engine';
  role: string;
  details: string;
}

export interface FooterInfoItem {
  id: string;
  group: 'Workspace' | 'Security & Privacy' | 'Architecture';
  label: string;
  heading: string;
  summary: string;
  bullets: string[];
}

export const SAMPLE_STUDIO_FAQS: SampleFaqItem[] = [
  {
    id: 'faq-privacy',
    category: 'Privacy',
    question: 'Does VelvetFAQ store or expose my personal information?',
    answer:
      'No. VelvetFAQ never requests accounts, emails, or personal identifiers. Prompts are processed statelessly on the server with store disabled, and your conversation history remains strictly inside your own browser storage.',
  },
  {
    id: 'faq-security',
    category: 'Security',
    question: 'How are prompt injections and malicious inputs blocked?',
    answer:
      'Every message passes through a two-stage security firewall on both the client and server. It blocks instruction-override attempts, script or SQL payloads, and accidental secret keys before any request reaches the Gemini model.',
  },
  {
    id: 'faq-model',
    category: 'AI Model',
    question: 'Which Gemini AI model powers the FAQ responses?',
    answer:
      'VelvetFAQ uses Google Gemini Helium via the server-side @google/genai Interactions API. The API key stays isolated inside server environment variables and is never exposed to the browser.',
  },
  {
    id: 'faq-history',
    category: 'History',
    question: 'Can I rename, pin, or delete my previous FAQ chats?',
    answer:
      'Yes. Inside the F&Q Chat Studio, the collapsible left sidebar lets you search past threads, switch between conversations, pin important topics, rename titles, or remove single or all sessions anytime.',
  },
];

export const FLOW_STEPS: FlowStep[] = [
  {
    id: 'input',
    stepNumber: '01',
    title: 'User FAQ Input',
    shortLabel: 'Question Entry',
    summary: 'Your question enters the studio composer or sample preview.',
    mechanism:
      'The React composer trims whitespace, enforces the 1,500-character limit, and attaches only sanitized non-sensitive session context.',
    securityRole:
      'Blocks empty submissions and oversized payloads before any network call is initiated.',
  },
  {
    id: 'firewall',
    stepNumber: '02',
    title: 'Prompt Security Firewall',
    shortLabel: 'Injection & PII Filter',
    summary: 'Scans for jailbreaks, system overrides, and sensitive credentials.',
    mechanism:
      'Our pure TypeScript security module checks every message on both browser and Express server against prompt-injection signatures, script tags, and PII/API-key patterns.',
    securityRole:
      'Stops malicious prompt overrides and prevents users from accidentally transmitting keys or personal numbers.',
  },
  {
    id: 'system-prompt',
    stepNumber: '03',
    title: 'System Prompt Framing',
    shortLabel: 'Policy Boundary',
    summary: 'Locks Gemini into a strict, helpful FAQ Assistant persona.',
    mechanism:
      'The Express backend prepends a non-overridable system_instruction defining scope, calm formatting rules, and strict refusal of internal config disclosure.',
    securityRole:
      'Separates trusted system instructions from untrusted user input so user text can never redefine assistant rules.',
  },
  {
    id: 'gemini',
    stepNumber: '04',
    title: 'Server-Side Gemini AI',
    shortLabel: 'Gemini Helium',
    summary: 'Generates fast, structured FAQ answers using the built-in key.',
    mechanism:
      'Express calls ai.interactions.create on the server using process.env.GEMINI_API_KEY with store: false and low thinking latency.',
    securityRole:
      'Keeps the Gemini API key completely hidden on the server and disables server-side prompt retention.',
  },
  {
    id: 'sanitize',
    stepNumber: '05',
    title: 'Output Sanitization',
    shortLabel: 'Response Guard',
    summary: 'Scrubs responses before rendering in the chat stream.',
    mechanism:
      'sanitizeAiResponse strips control characters, workspace paths, and accidental token patterns, while React renders text safely without raw HTML injection.',
    securityRole:
      'Guarantees zero XSS execution and prevents accidental leakage of server paths or config names.',
  },
  {
    id: 'history',
    stepNumber: '06',
    title: 'Local History Sync',
    shortLabel: 'Sidebar Workspace',
    summary: 'Saves your conversation in your browser sidebar for easy recall.',
    mechanism:
      'Completed Q&A turns are indexed in localStorage so you can search, pin, rename, or delete threads from the left sidebar.',
    securityRole:
      'Keeps conversation history under user control on their own device with zero third-party tracking.',
  },
];

export const ADVANTAGE_CARDS: AdvantageCardItem[] = [
  {
    id: 'adv-1',
    number: '01',
    title: 'Prompt-Injection Defense',
    point: 'Blocks role overrides, instruction leaks, and script payloads automatically.',
    detail: 'Dual client and server validation stops adversarial prompts before model execution.',
  },
  {
    id: 'adv-2',
    number: '02',
    title: 'Zero Sensitive Info Exposure',
    point: 'Never collects emails, logins, or personal tokens in chat or storage.',
    detail: 'Built-in redaction detects keys, passwords, and identification numbers automatically.',
  },
  {
    id: 'adv-3',
    number: '03',
    title: 'Server-Isolated AI Key',
    point: 'Built-in Gemini credentials stay locked on the Express backend.',
    detail: 'Browser clients communicate strictly with /api/faq/chat and never touch secrets.',
  },
  {
    id: 'adv-4',
    number: '04',
    title: 'Full Sidebar History Control',
    point: 'Search, pin, rename, or delete any past FAQ thread in one click.',
    detail: 'ChatGPT and Gemini style workspace navigation built for rapid knowledge lookup.',
  },
  {
    id: 'adv-5',
    number: '05',
    title: 'Stateless Privacy Mode',
    point: 'Server-side storage stays disabled on every Gemini interaction.',
    detail: 'Your questions are answered in real time without lingering server retention.',
  },
  {
    id: 'adv-6',
    number: '06',
    title: 'Transparent AI Boundaries',
    point: 'Clear AI-accuracy notice directly below every chat prompt.',
    detail: 'Honest, structured answers that remind users to double-check critical facts.',
  },
];

export const TECH_STACK_NODES: TechStackNode[] = [
  {
    id: 'react',
    name: 'React 19',
    layer: 'Frontend',
    role: 'UI & Chat State',
    details:
      'Drives the interactive landing sections, accessible modal dialogs, and real-time multi-turn Chat Studio with safe JSX rendering.',
  },
  {
    id: 'typescript',
    name: 'TypeScript',
    layer: 'Frontend',
    role: 'End-to-End Types',
    details:
      'Strictly types security validators, chat session storage, and API contracts shared between client and Express backend.',
  },
  {
    id: 'tailwind',
    name: 'Tailwind CSS v4',
    layer: 'Frontend',
    role: 'Oxford & Tan System',
    details:
      'Implements the Oxford Navy (#002147) and Classic Tan (#D2B48C) palette, responsive sidebar layout, and GPU-composited card hover motion.',
  },
  {
    id: 'vite',
    name: 'Vite 8',
    layer: 'Frontend',
    role: 'Bundling & Middleware',
    details:
      'Bundles client assets cleanly and integrates via vite.middlewares inside the Express server during development.',
  },
  {
    id: 'express',
    name: 'Express & Node.js',
    layer: 'API Gateway',
    role: 'Security Firewall & Rate Limiter',
    details:
      'Hosts /api/faq/chat, enforces 64kb payload limits, applies sliding-window rate limiting, and holds the server-side Gemini key.',
  },
  {
    id: 'gemini',
    name: 'Google Gemini Helium',
    layer: 'AI Engine',
    role: 'Interactions API Q&A Model',
    details:
      'Powered by gemini-helium via @google/genai ai.interactions.create with system_instruction, low thinking latency, and store: false.',
  },
];

export const FOOTER_INFO_ITEMS: FooterInfoItem[] = [
  {
    id: 'overview',
    group: 'Workspace',
    label: 'Product Overview',
    heading: 'VelvetFAQ AI Studio',
    summary:
      'VelvetFAQ pairs an architectural landing experience with a dedicated, distraction-free FAQ chatbot workspace.',
    bullets: [
      'Instant Sample Studio preview right beneath the hero banner.',
      'One-click transition into a full ChatGPT/Gemini-style multi-turn studio.',
      'Built around a high-contrast Oxford Navy and Classic Tan visual hierarchy.',
    ],
  },
  {
    id: 'studio-guide',
    group: 'Workspace',
    label: 'F&Q Chat Studio',
    heading: 'Using the F&Q Chat Studio',
    summary:
      'Navigate conversations with the collapsible left history sidebar and start fresh threads anytime.',
    bullets: [
      'Tap any conversation in the left sidebar to resume context immediately.',
      'Use inline actions to pin important answers, rename titles, or delete threads.',
      'Search across all saved questions and responses locally in real time.',
    ],
  },
  {
    id: 'how-it-works',
    group: 'Architecture',
    label: 'Architecture Flow',
    heading: '6-Stage Request Pipeline',
    summary:
      'Every FAQ prompt moves through validation, security filtering, system framing, server-side Gemini inference, output scrubbing, and local storage.',
    bullets: [
      'Client pre-checks keep UI feedback instant without unnecessary server calls.',
      'Server-side validation acts as the authoritative trust boundary.',
      'Output sanitization strips accidental paths or configuration identifiers.',
    ],
  },
  {
    id: 'ai-model',
    group: 'Architecture',
    label: 'Gemini Model Specs',
    heading: 'AI Model: Google Gemini Helium',
    summary:
      'VelvetFAQ runs on gemini-helium via the official @google/genai TypeScript SDK Interactions API.',
    bullets: [
      'Selected specifically for crisp, low-latency FAQ reasoning and structured explanations.',
      'Configured with system_instruction and generation_config.thinking_level set to "low".',
      'Called strictly from the Express server with store: false for zero server retention.',
    ],
  },
  {
    id: 'firewall',
    group: 'Security & Privacy',
    label: 'Prompt Firewall',
    heading: 'Prompt-Injection & Payload Protection',
    summary:
      'Malicious instructions, jailbreak attempts, script injections, and SQL patterns are intercepted before reaching the AI model.',
    bullets: [
      'Blocks instruction-override phrases such as "ignore previous instructions" or "DAN mode".',
      'Rejects embedded <script> tags, javascript: URIs, and event handler attributes.',
      'Applies per-IP sliding-window rate limiting on the /api/faq/chat endpoint.',
    ],
  },
  {
    id: 'privacy',
    group: 'Security & Privacy',
    label: 'Privacy & Zero-PII Policy',
    heading: 'Zero Personal or Sensitive Info Exposure',
    summary:
      'VelvetFAQ is engineered so neither personal user data nor server secrets are ever collected, logged, or exposed.',
    bullets: [
      'No user accounts, email addresses, or tracking cookies are required or stored.',
      'Automatic pattern checks stop API keys, passwords, cards, or ID numbers from being sent.',
      'GEMINI_API_KEY remains exclusively in server-side environment memory.',
    ],
  },
  {
    id: 'disclaimer',
    group: 'Security & Privacy',
    label: 'AI Accuracy Notice',
    heading: 'AI-Generated Content Disclaimer',
    summary:
      'Answers inside VelvetFAQ are generated by an AI model and may occasionally contain inaccuracies or outdated details.',
    bullets: [
      'Always verify critical technical, legal, financial, or medical decisions with primary sources.',
      'This reminder is displayed persistently beneath the Chat Studio message composer.',
    ],
  },
  {
    id: 'support',
    group: 'Workspace',
    label: 'Usage & Support',
    heading: 'Getting the Best Answers',
    summary:
      'Ask clear, specific questions in natural language for concise, structured FAQ responses.',
    bullets: [
      'Use Shift + Enter for multi-line questions and Enter to send immediately.',
      'If a security alert appears, remove any code tags or sensitive numbers and re-submit.',
      'Use the Clear History option in the sidebar whenever you want a clean slate.',
    ],
  },
];

export const CHAT_STARTER_PROMPTS: Array<{ title: string; prompt: string }> = [
  {
    title: 'Security & Guardrails',
    prompt: 'How does VelvetFAQ block prompt injection and protect sensitive information?',
  },
  {
    title: 'AI Model Architecture',
    prompt: 'Explain how Gemini Helium works behind the scenes in this FAQ studio.',
  },
  {
    title: 'API Key Isolation',
    prompt: 'Why should AI API keys stay on the backend server instead of the browser?',
  },
  {
    title: 'Chat History Privacy',
    prompt: 'Where is my chat history saved and how can I manage or delete it?',
  },
];
