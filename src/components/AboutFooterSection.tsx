import { useState } from 'react';
import { ArrowUpRight, Info, ShieldCheck, X } from 'lucide-react';
import { FOOTER_INFO_ITEMS, FooterInfoItem } from '../data/landingContent';

interface AboutFooterSectionProps {
  onOpenChat: () => void;
}

export default function AboutFooterSection({ onOpenChat }: AboutFooterSectionProps) {
  const [selectedInfo, setSelectedInfo] = useState<FooterInfoItem | null>(null);

  const groups: Array<FooterInfoItem['group']> = [
    'Workspace',
    'Architecture',
    'Security & Privacy',
  ];

  return (
    <footer
      id="about-footer"
      className="bg-[var(--vf-bg-alt)] text-[var(--vf-text)] transition-colors duration-200"
    >
      {/* About Section */}
      <section className="border-b border-[var(--vf-border)] py-16 lg:py-20">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold tracking-wider text-[var(--vf-kicker)]">
              05. About
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[var(--vf-text)] text-balance sm:text-4xl">
              Designed for clarity, built without tracking.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[var(--vf-text-muted)]">
              VelvetFAQ was created to prove that an AI-powered FAQ assistant does not need user
              accounts, invasive analytics, or exposed credentials to feel effortless. Every layer
              is transparent, audited, and respectful of user privacy.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
            <div className="rounded-2xl border border-[var(--vf-border)] bg-[var(--vf-surface)] p-6">
              <ShieldCheck className="h-6 w-6 text-[var(--vf-kicker)]" aria-hidden="true" />
              <h3 className="mt-4 text-base font-semibold text-[var(--vf-text)]">
                No Sensitive Info Exposure
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--vf-text-muted)]">
                Personal emails, API keys, and private identifiers are never requested or displayed
                anywhere in the interface or server responses.
              </p>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-[var(--vf-accent)] bg-[var(--vf-accent)] p-6 text-[var(--vf-on-accent)]">
              <div>
                <Info className="h-6 w-6 text-[var(--vf-on-accent)]" aria-hidden="true" />
                <h3 className="mt-4 text-base font-semibold">Ready to Ask a Question?</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--vf-on-accent)]/85">
                  Open the full conversational workspace with persistent local sidebar history.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenChat}
                className="mt-5 inline-flex items-center gap-2 self-start rounded-lg bg-[var(--vf-on-accent)] px-4 py-2 text-xs font-semibold text-[var(--vf-accent)] transition-opacity hover:opacity-90 cursor-pointer"
              >
                <span>Open F&Q Studio</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Footer */}
      <div className="mx-auto max-w-6xl px-6 py-12">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-4">
            <p className="font-display text-2xl font-semibold text-[var(--vf-text)]">VelvetFAQ</p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-[var(--vf-text-muted)]">
              Select any item in this footer to inspect its detailed documentation, security rules,
              or architectural specification.
            </p>
          </div>

          <div className="grid gap-8 sm:grid-cols-3 md:col-span-8">
            {groups.map((groupName) => (
              <div key={groupName}>
                <h3 className="text-xs font-semibold tracking-wider text-[var(--vf-kicker)]">
                  {groupName}
                </h3>
                <ul className="mt-4 space-y-2.5">
                  {FOOTER_INFO_ITEMS.filter((item) => item.group === groupName).map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedInfo(item)}
                        className="text-left text-sm text-[var(--vf-text-muted)] transition-colors hover:text-[var(--vf-text)] hover:underline hover:underline-offset-4 decoration-[var(--vf-accent)] focus-visible:outline-2 focus-visible:outline-[var(--vf-accent)] cursor-pointer"
                      >
                        {item.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-[var(--vf-border)] pt-6 text-xs text-[var(--vf-text-muted)] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} VelvetFAQ · Privacy-First AI FAQ Studio</p>
          <p>
            Responses are generated by AI and can make mistakes — please double-check important
            info.
          </p>
        </div>
      </div>

      {/* Footer Respected Info Modal */}
      {selectedInfo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="footer-info-title"
          style={{ backgroundColor: 'var(--vf-modal-backdrop)' }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setSelectedInfo(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[var(--vf-border)] bg-[var(--vf-surface)] p-6 text-[var(--vf-text)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[var(--vf-kicker)]">{selectedInfo.group}</p>
                <h3
                  id="footer-info-title"
                  className="mt-1 font-display text-2xl font-semibold text-[var(--vf-text)]"
                >
                  {selectedInfo.heading}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setSelectedInfo(null)}
                aria-label="Close information dialog"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--vf-border)] bg-[var(--vf-bg)] text-[var(--vf-text)] transition-colors hover:border-[var(--vf-border-strong)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[var(--vf-text-muted)]">
              {selectedInfo.summary}
            </p>

            <ul className="mt-5 space-y-2.5 border-t border-[var(--vf-border)] pt-4">
              {selectedInfo.bullets.map((bullet, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm text-[var(--vf-text)]">
                  <span
                    aria-hidden="true"
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--vf-accent)]"
                  />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelectedInfo(null)}
                className="rounded-lg bg-[var(--vf-accent)] px-4 py-2 text-xs font-semibold text-[var(--vf-on-accent)] hover:bg-[var(--vf-accent-hover)] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
