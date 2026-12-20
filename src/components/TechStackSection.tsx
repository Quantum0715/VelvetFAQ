import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { TECH_STACK_NODES, TechStackNode } from '../data/landingContent';

function TechLogo({ id }: { id: TechStackNode['id'] }) {
  switch (id) {
    case 'react':
      return (
        <svg viewBox="0 0 36 36" className="h-9 w-9 shrink-0" fill="none" aria-hidden="true">
          <circle cx="18" cy="18" r="2.8" fill="#0284C7" />
          <ellipse cx="18" cy="18" rx="14" ry="5.5" stroke="#0284C7" strokeWidth="1.6" />
          <ellipse
            cx="18"
            cy="18"
            rx="14"
            ry="5.5"
            stroke="#0284C7"
            strokeWidth="1.6"
            transform="rotate(60 18 18)"
          />
          <ellipse
            cx="18"
            cy="18"
            rx="14"
            ry="5.5"
            stroke="#0284C7"
            strokeWidth="1.6"
            transform="rotate(120 18 18)"
          />
        </svg>
      );
    case 'typescript':
      return (
        <svg viewBox="0 0 36 36" className="h-9 w-9 shrink-0" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="30" height="30" rx="5" fill="#3178C6" />
          <path
            d="M11 17h8m-4 0v10m7.5-9.8c1-.5 2.4-.6 3.5-.1 1.1.4 1.7 1.3 1.7 2.2h-2.1c-.1-.5-.6-.8-1.4-.8-.9 0-1.4.4-1.4.9 0 .6.6.9 2 1.3 1.9.5 3.1 1.3 3.1 2.9 0 1.8-1.5 2.9-3.7 2.9-1.8 0-3.3-.7-4-2l1.8-1c.5.8 1.2 1.3 2.2 1.3 1 0 1.6-.4 1.6-1 0-.6-.5-1-1.9-1.4-2-.5-3.2-1.2-3.2-2.8 0-1.1.5-2 1.4-2.4Z"
            stroke="#FFFFFF"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'tailwind':
      return (
        <svg viewBox="0 0 36 36" className="h-9 w-9 shrink-0" fill="none" aria-hidden="true">
          <path
            d="M18 9c-4 0-6.5 2-7.5 6 1.5-2 3.25-2.75 5.25-2.25 1.14.28 1.96 1.11 2.86 2.02C20.08 16.26 21.77 18 25.5 18c4 0 6.5-2 7.5-6-1.5 2-3.25 2.75-5.25 2.25-1.14-.28-1.96-1.11-2.86-2.02C23.42 10.74 21.73 9 18 9Zm-7.5 9c-4 0-6.5 2-7.5 6 1.5-2 3.25-2.75 5.25-2.25 1.14.28 1.96 1.11 2.86 2.02C12.58 25.26 14.27 27 18 27c4 0 6.5-2 7.5-6-1.5 2-3.25 2.75-5.25 2.25-1.14-.28-1.96-1.11-2.86-2.02C15.92 19.74 14.23 18 10.5 18Z"
            fill="#0EA5E9"
          />
        </svg>
      );
    case 'vite':
      return (
        <svg viewBox="0 0 36 36" className="h-9 w-9 shrink-0" fill="none" aria-hidden="true">
          <path
            d="M31.5 7.5 18.8 30.2a1 1 0 0 1-1.74 0L4.5 7.5a1 1 0 0 1 1.04-1.47L18 8.3l12.46-2.27a1 1 0 0 1 1.04 1.47Z"
            fill="#646CFF"
            stroke="#FFD62E"
            strokeWidth="1.5"
          />
          <path
            d="m22.2 6.8-6.4 1.3-.9 9.5 4.3-1-.9 5.9 5.3-7.4-4.1.8 2.7-9.1Z"
            fill="#FFD62E"
          />
        </svg>
      );
    case 'express':
      return (
        <svg viewBox="0 0 36 36" className="h-9 w-9 shrink-0" fill="none" aria-hidden="true">
          <polygon
            points="18,3 31,10.5 31,25.5 18,33 5,25.5 5,10.5"
            fill="#3C873A"
            stroke="#002147"
            strokeWidth="1.1"
          />
          <text
            x="18"
            y="22"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="11"
            fontWeight="700"
            fontFamily="monospace"
          >
            JS
          </text>
        </svg>
      );
    case 'gemini':
    default:
      return (
        <svg viewBox="0 0 36 36" className="h-9 w-9 shrink-0" fill="none" aria-hidden="true">
          <defs>
            <linearGradient
              id="geminiStarGrad"
              x1="4"
              y1="4"
              x2="32"
              y2="32"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#002147" />
              <stop offset="50%" stopColor="#3B699E" />
              <stop offset="100%" stopColor="#D2B48C" />
            </linearGradient>
          </defs>
          <path
            d="M18 3C18 11.28 24.72 18 33 18C24.72 18 18 24.72 18 33C18 24.72 11.28 18 3 18C11.28 18 18 11.28 18 3Z"
            fill="url(#geminiStarGrad)"
          />
        </svg>
      );
  }
}

export default function TechStackSection() {
  const [selectedId, setSelectedId] = useState<string>('gemini');
  const activeNode = TECH_STACK_NODES.find((n) => n.id === selectedId) ?? TECH_STACK_NODES[5];

  const frontendNodes = TECH_STACK_NODES.filter((n) => n.layer === 'Frontend');
  const gatewayNodes = TECH_STACK_NODES.filter((n) => n.layer === 'API Gateway');
  const aiNodes = TECH_STACK_NODES.filter((n) => n.layer === 'AI Engine');

  return (
    <section
      id="tech-stack"
      className="border-b border-[var(--vf-border)] bg-[var(--vf-bg)] py-16 lg:py-24 transition-colors duration-200"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-wider text-[var(--vf-kicker)]">
            04. Technology & AI Model
          </p>
          <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[var(--vf-text)] text-balance sm:text-4xl">
            Tech Stack Architecture
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--vf-text-muted)]">
            Every layer of VelvetFAQ is engineered for strict separation between the browser UI,
            security gateway, and the Google Gemini inference engine.
          </p>
        </div>

        {/* Architectural Tech Stack Diagram */}
        <div className="mt-10 grid items-center gap-5 lg:grid-cols-12">
          {/* Column 1: Frontend */}
          <div className="lg:col-span-6">
            <p className="mb-3 text-xs font-semibold text-[var(--vf-kicker)]">
              Client Presentation Layer
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {frontendNodes.map((node) => {
                const active = node.id === activeNode.id;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedId(node.id)}
                    aria-pressed={active}
                    className={`flex items-center gap-3.5 rounded-xl border p-4 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--vf-accent)] ${
                      active
                        ? 'border-[var(--vf-accent)] bg-[var(--vf-accent)] text-[var(--vf-on-accent)]'
                        : 'border-[var(--vf-border)] bg-[var(--vf-surface)] text-[var(--vf-text)] hover:border-[var(--vf-border-strong)]/60 hover:bg-[var(--vf-surface-hover)]'
                    }`}
                  >
                    <TechLogo id={node.id} />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{node.name}</p>
                      <p
                        className={`mt-0.5 text-xs ${
                          active ? 'text-[var(--vf-on-accent)]/80' : 'text-[var(--vf-text-muted)]'
                        }`}
                      >
                        {node.role}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Connector 1 */}
          <div className="flex items-center justify-center lg:col-span-1" aria-hidden="true">
            <ArrowRight className="h-5 w-5 rotate-90 text-[var(--vf-kicker)] lg:rotate-0" />
          </div>

          {/* Column 2: API Gateway */}
          <div className="lg:col-span-2">
            <p className="mb-3 text-xs font-semibold text-[var(--vf-kicker)]">Server Gateway</p>
            <div className="flex flex-col gap-3">
              {gatewayNodes.map((node) => {
                const active = node.id === activeNode.id;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedId(node.id)}
                    aria-pressed={active}
                    className={`flex flex-col items-start gap-3 rounded-xl border p-4 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--vf-accent)] ${
                      active
                        ? 'border-[var(--vf-accent)] bg-[var(--vf-accent)] text-[var(--vf-on-accent)]'
                        : 'border-[var(--vf-border)] bg-[var(--vf-surface)] text-[var(--vf-text)] hover:border-[var(--vf-border-strong)]/60 hover:bg-[var(--vf-surface-hover)]'
                    }`}
                  >
                    <TechLogo id={node.id} />
                    <div>
                      <p className="text-sm font-semibold">{node.name}</p>
                      <p
                        className={`mt-0.5 text-xs ${
                          active ? 'text-[var(--vf-on-accent)]/80' : 'text-[var(--vf-text-muted)]'
                        }`}
                      >
                        {node.role}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Connector 2 */}
          <div className="flex items-center justify-center lg:col-span-1" aria-hidden="true">
            <ArrowRight className="h-5 w-5 rotate-90 text-[var(--vf-kicker)] lg:rotate-0" />
          </div>

          {/* Column 3: AI Engine */}
          <div className="lg:col-span-2">
            <p className="mb-3 text-xs font-semibold text-[var(--vf-kicker)]">
              AI Inference Model
            </p>
            <div className="flex flex-col gap-3">
              {aiNodes.map((node) => {
                const active = node.id === activeNode.id;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedId(node.id)}
                    aria-pressed={active}
                    className={`flex flex-col items-start gap-3 rounded-xl border p-4 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--vf-accent)] ${
                      active
                        ? 'border-[var(--vf-accent)] bg-[var(--vf-accent)] text-[var(--vf-on-accent)]'
                        : 'border-[var(--vf-border)] bg-[var(--vf-surface)] text-[var(--vf-text)] hover:border-[var(--vf-border-strong)]/60 hover:bg-[var(--vf-surface-hover)]'
                    }`}
                  >
                    <TechLogo id={node.id} />
                    <div>
                      <p className="text-sm font-semibold">{node.name}</p>
                      <p
                        className={`mt-0.5 text-xs ${
                          active ? 'text-[var(--vf-on-accent)]/80' : 'text-[var(--vf-text-muted)]'
                        }`}
                      >
                        {node.role}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Selected Node Detail + AI Model Specification */}
        <div className="mt-10 grid gap-6 border-t border-[var(--vf-border)] pt-8 lg:grid-cols-12">
          <div className="flex items-start gap-4 lg:col-span-7">
            <div className="shrink-0 rounded-xl border border-[var(--vf-border)] bg-[var(--vf-surface)] p-3">
              <TechLogo id={activeNode.id} />
            </div>
            <div>
              <p className="text-xs font-medium text-[var(--vf-kicker)]">
                {activeNode.layer} · {activeNode.role}
              </p>
              <h3 className="mt-1 font-display text-2xl font-semibold text-[var(--vf-text)]">
                {activeNode.name}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--vf-text-muted)]">
                {activeNode.details}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--vf-border)] bg-[var(--vf-surface)] p-5 lg:col-span-5">
            <p className="text-xs font-semibold text-[var(--vf-kicker)]">AI Model Specification</p>
            <p className="mt-1.5 text-base font-semibold text-[var(--vf-text)]">
              Google Gemini Helium (<span className="font-mono text-sm">gemini-helium</span>)
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[var(--vf-text-muted)]">
              Invoked server-side via <span className="font-mono">@google/genai</span> Interactions
              API with a non-overridable FAQ system prompt, low-latency reasoning, and{' '}
              <span className="font-mono">store: false</span> so user inputs are never retained on
              the server.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
