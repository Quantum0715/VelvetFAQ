import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ADVANTAGE_CARDS } from '../data/landingContent';

export default function AdvantagesSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [scrollShiftPx, setScrollShiftPx] = useState(0);
  const [manualOffset, setManualOffset] = useState(0);
  const [maxTravel, setMaxTravel] = useState(720);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const measureAndScroll = () => {
      const section = sectionRef.current;
      const track = trackRef.current;
      if (!section || !track) return;

      const parentWidth = track.parentElement?.clientWidth ?? 1100;
      const overflowWidth = Math.max(240, track.scrollWidth - parentWidth);
      setMaxTravel(overflowWidth);

      if (prefersReduced) {
        setScrollShiftPx(0);
        return;
      }

      const rect = section.getBoundingClientRect();
      const viewportH = window.innerHeight || 900;
      const totalDistance = viewportH + rect.height;
      const progressed = viewportH - rect.top;
      const ratio = Math.min(1, Math.max(0, progressed / totalDistance));

      setScrollShiftPx(Math.round(ratio * overflowWidth));
    };

    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        measureAndScroll();
      });
    };

    measureAndScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const totalTranslate = Math.min(maxTravel, Math.max(0, scrollShiftPx + manualOffset));

  return (
    <section
      id="advantages"
      ref={sectionRef}
      className="overflow-hidden border-b border-[var(--vf-border)] bg-[var(--vf-bg-alt)] py-16 lg:py-24 transition-colors duration-200"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-[var(--vf-kicker)]">
              03. Key Advantages
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[var(--vf-text)] text-balance sm:text-4xl">
              Built for safety, clarity, and speed
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[var(--vf-text-muted)]">
              Scroll through the section to glide each advantage card from right to left, or step
              through them directly.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setManualOffset((prev) => Math.max(-scrollShiftPx, prev - 260))}
              aria-label="Shift advantage cards right"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--vf-border)] bg-[var(--vf-surface)] text-[var(--vf-text)] transition-colors hover:border-[var(--vf-border-strong)] hover:bg-[var(--vf-surface-hover)] focus-visible:outline-2 focus-visible:outline-[var(--vf-accent)] cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() =>
                setManualOffset((prev) => Math.min(maxTravel - scrollShiftPx, prev + 260))
              }
              aria-label="Shift advantage cards left"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--vf-border)] bg-[var(--vf-surface)] text-[var(--vf-text)] transition-colors hover:border-[var(--vf-border-strong)] hover:bg-[var(--vf-surface-hover)] focus-visible:outline-2 focus-visible:outline-[var(--vf-accent)] cursor-pointer"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Overflow-clipped scroll-driven right-to-left square card track */}
        <div className="mt-10 overflow-hidden py-2">
          <div
            ref={trackRef}
            data-testid="advantages-track"
            style={{
              transform: `translate3d(-${totalTranslate}px, 0, 0)`,
            }}
            className="flex gap-6 will-change-transform transition-transform duration-150 ease-out"
          >
            {ADVANTAGE_CARDS.map((card) => (
              <article
                key={card.id}
                className="group relative flex aspect-square w-[270px] shrink-0 flex-col justify-between rounded-2xl border border-[var(--vf-border)] bg-[var(--vf-surface)] p-6 text-[var(--vf-text)] transition-all duration-200 hover:-translate-y-2 hover:border-[var(--vf-accent)] hover:bg-[var(--vf-accent)] hover:text-[var(--vf-on-accent)] hover:shadow-xl sm:w-[300px]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-semibold text-[var(--vf-kicker)] tabular-nums transition-colors duration-200 group-hover:text-[var(--vf-on-accent)]">
                      {card.number}
                    </span>
                    <span className="h-2 w-8 rounded-full bg-[var(--vf-border)] transition-colors duration-200 group-hover:bg-[var(--vf-on-accent)]" />
                  </div>

                  <h3 className="mt-5 font-display text-xl font-semibold leading-snug">
                    {card.title}
                  </h3>

                  <p className="mt-3 text-sm leading-relaxed text-[var(--vf-text-muted)] transition-colors duration-200 group-hover:text-[var(--vf-on-accent)]/90">
                    {card.point}
                  </p>
                </div>

                <p className="border-t border-[var(--vf-border)] pt-3 text-xs leading-relaxed text-[var(--vf-text-muted)] transition-colors duration-200 group-hover:border-[var(--vf-on-accent)]/25 group-hover:text-[var(--vf-on-accent)]/85">
                  {card.detail}
                </p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
