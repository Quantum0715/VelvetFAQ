import { useState } from 'react';
import { ArrowUpRight, MessageSquareText, ShieldCheck } from 'lucide-react';
import { SAMPLE_STUDIO_FAQS } from '../data/landingContent';

interface SampleStudioSectionProps {
  onOpenChat: (initialPrompt?: string) => void;
}

export default function SampleStudioSection({ onOpenChat }: SampleStudioSectionProps) {
  const [selectedFaqId, setSelectedFaqId] = useState<string>(SAMPLE_STUDIO_FAQS[0].id);
  const activeFaq =
    SAMPLE_STUDIO_FAQS.find((item) => item.id === selectedFaqId) ?? SAMPLE_STUDIO_FAQS[0];

  return (
    <section
      id="sample-studio"
      className="border-b border-[var(--vf-border)] bg-[var(--vf-bg-alt)] py-16 lg:py-24 transition-colors duration-200"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-[var(--vf-kicker)]">
              01. Interactive Preview
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[var(--vf-text)] text-balance sm:text-4xl">
              Sample Studio
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[var(--vf-text-muted)]">
              Inspect how VelvetFAQ frames questions and filters responses before stepping into the
              full conversational workspace.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenChat()}
            data-testid="launch-fq-button"
            className="inline-flex items-center justify-center gap-2.5 self-start rounded-xl bg-[var(--vf-accent)] px-6 py-3.5 text-sm font-semibold text-[var(--vf-on-accent)] shadow-md whitespace-nowrap shrink-0 transition-all duration-150 hover:-translate-y-0.5 hover:bg-[var(--vf-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vf-accent)] cursor-pointer"
          >
            <MessageSquareText className="h-4 w-4" aria-hidden="true" />
            <span>F&Q</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Miniature Studio Frame */}
        <div className="mt-10 grid overflow-hidden rounded-2xl border border-[var(--vf-border)] bg-[var(--vf-surface)] lg:grid-cols-12">
          {/* Left Preview Sidebar */}
          <div className="border-b border-[var(--vf-border)] bg-[var(--vf-bg)]/60 p-6 lg:col-span-4 lg:border-r lg:border-b-0">
            <p className="text-xs font-medium text-[var(--vf-kicker)]">Sample Topics</p>
            <div className="mt-4 flex flex-col gap-2">
              {SAMPLE_STUDIO_FAQS.map((faq) => {
                const isSelected = faq.id === activeFaq.id;
                return (
                  <button
                    key={faq.id}
                    type="button"
                    onClick={() => setSelectedFaqId(faq.id)}
                    aria-pressed={isSelected}
                    className={`w-full rounded-xl border px-4 py-3 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--vf-accent)] ${
                      isSelected
                        ? 'border-[var(--vf-accent)] bg-[var(--vf-accent)] text-[var(--vf-on-accent)]'
                        : 'border-[var(--vf-border)] bg-[var(--vf-surface)] text-[var(--vf-text)] hover:border-[var(--vf-border-strong)]/60 hover:bg-[var(--vf-surface-hover)]'
                    }`}
                  >
                    <span
                      className={`block text-xs ${
                        isSelected ? 'text-[var(--vf-on-accent)]/75' : 'text-[var(--vf-kicker)]'
                      }`}
                    >
                      {faq.category}
                    </span>
                    <span className="mt-1 block text-sm font-medium leading-snug">
                      {faq.question}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Preview Conversation */}
          <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-8">
            <div>
              <div className="flex items-center justify-between gap-4 border-b border-[var(--vf-border)] pb-4">
                <div className="flex items-center gap-2 text-xs text-[var(--vf-text-muted)]">
                  <span>{activeFaq.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>Guarded Sample Session</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--vf-kicker)]">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Prompt Safe</span>
                </div>
              </div>

              <div className="mt-6 space-y-5">
                <div className="ml-auto max-w-xl rounded-2xl rounded-br-sm bg-[var(--vf-bubble-user)] px-5 py-3.5 text-sm font-medium leading-relaxed text-[var(--vf-bubble-user-text)]">
                  {activeFaq.question}
                </div>

                <div className="max-w-2xl rounded-2xl rounded-bl-sm border border-[var(--vf-border)] bg-[var(--vf-bg)]/65 px-5 py-4">
                  <p className="text-xs font-semibold text-[var(--vf-kicker)]">
                    VelvetFAQ Assistant
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--vf-text)] sm:text-base">
                    {activeFaq.answer}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-[var(--vf-border)] pt-5 sm:flex-row sm:items-center">
              <p className="text-xs text-[var(--vf-text-muted)]">
                Responses are generated by AI and can make mistakes, so please double-check it.
              </p>

              <button
                type="button"
                onClick={() => onOpenChat(activeFaq.question)}
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--vf-accent)] px-4 py-2 text-xs font-semibold text-[var(--vf-on-accent)] whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-[var(--vf-accent-hover)] focus-visible:outline-2 focus-visible:outline-[var(--vf-accent)] cursor-pointer"
              >
                <span>Ask This in F&Q Chat</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
