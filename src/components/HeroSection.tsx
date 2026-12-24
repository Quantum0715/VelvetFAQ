import { ArrowRight } from 'lucide-react';
import type { ThemeMode } from '../App';
import HeroAiCharacter3D from './HeroAiCharacter3D';

interface HeroSectionProps {
  theme: ThemeMode;
  onOpenChat: () => void;
}

export default function HeroSection({ theme, onOpenChat }: HeroSectionProps) {
  return (
    <section
      id="top"
      style={{ backgroundImage: 'var(--vf-hero-bg)' }}
      className="relative overflow-hidden border-b border-[var(--vf-border)] transition-colors duration-200"
    >
      <div className="mx-auto grid max-w-6xl items-stretch gap-10 px-6 py-16 lg:grid-cols-12 lg:py-24">
        <div className="flex flex-col justify-center lg:col-span-6">
          <p className="mb-4 text-sm font-medium tracking-wide text-[var(--vf-kicker)]">
            Guarded FAQ Intelligence · OpenRouter AI Gateway · Local History
          </p>

          <h1 className="font-display text-4xl font-semibold leading-[1.12] tracking-tight text-[var(--vf-text)] text-balance sm:text-5xl lg:text-[3.5rem]">
            Answers you can trust, shielded from prompt attacks.
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--vf-text-muted)] sm:text-lg">
            VelvetFAQ is a focused AI FAQ assistant built for clear answers and strict privacy.
            Every question passes through server-side injection filtering, keeps API credentials
            isolated, and stores conversation history only in your browser.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onOpenChat}
              className="inline-flex items-center gap-2.5 rounded-lg bg-[var(--vf-accent)] px-6 py-3 text-sm font-semibold text-[var(--vf-on-accent)] whitespace-nowrap shrink-0 transition-all duration-150 hover:-translate-y-0.5 hover:bg-[var(--vf-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vf-accent)] cursor-pointer"
            >
              <span>Launch F&Q Studio</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <a
              href="#sample-studio"
              className="inline-flex items-center rounded-lg border border-[var(--vf-border-strong)]/40 bg-[var(--vf-surface)] px-5 py-3 text-sm font-medium text-[var(--vf-text)] whitespace-nowrap shrink-0 transition-colors duration-150 hover:border-[var(--vf-border-strong)] hover:bg-[var(--vf-surface-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vf-accent)]"
            >
              Preview Sample Studio
            </a>
          </div>
        </div>

        <div className="flex items-stretch lg:col-span-6">
          <div className="flex w-full flex-col overflow-hidden rounded-2xl border border-[var(--vf-border)] bg-[var(--vf-surface)] shadow-xl">
            <div className="flex-1">
              <HeroAiCharacter3D theme={theme} />
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-[var(--vf-border)] bg-[var(--vf-surface)] px-5 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--vf-text)]">
                  Zero-PII Architecture
                </p>
                <p className="truncate text-xs text-[var(--vf-text-muted)]">
                  Server-isolated OpenRouter key · Client-only history
                </p>
              </div>
              <span className="shrink-0 font-mono text-xs font-medium text-[var(--vf-kicker)]">
                Guard Active
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
