import { useState } from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import type { ThemeMode } from '../App';

interface NavbarProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenChat: () => void;
}

const NAV_LINKS = [
  { label: 'Sample Studio', href: '#sample-studio' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Advantages', href: '#advantages' },
  { label: 'Tech Stack', href: '#tech-stack' },
  { label: 'About', href: '#about-footer' },
];

export default function Navbar({ theme, onToggleTheme, onOpenChat }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isDark = theme === 'dark';

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--vf-border)] bg-[var(--vf-bg)]/95 backdrop-blur-md transition-colors duration-200">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#top"
          className="font-display text-xl font-semibold tracking-tight text-[var(--vf-text)] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--vf-accent)]"
        >
          VelvetFAQ
        </a>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--vf-text-muted)]"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-[var(--vf-text)] hover:underline hover:underline-offset-8 decoration-[var(--vf-accent)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--vf-accent)]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Theme toggle in header + 1 primary CTA + mobile menu toggle */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            data-testid="theme-toggle-button"
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--vf-border)] bg-[var(--vf-surface)] px-3 text-xs font-semibold text-[var(--vf-text)] whitespace-nowrap shrink-0 transition-colors duration-150 hover:border-[var(--vf-border-strong)] hover:bg-[var(--vf-surface-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vf-accent)] cursor-pointer"
          >
            {isDark ? (
              <>
                <Sun className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Dark</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenChat}
            className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[var(--vf-accent)] px-4 py-2 text-sm font-semibold text-[var(--vf-on-accent)] whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-[var(--vf-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vf-accent)] cursor-pointer"
          >
            Open F&Q Chat
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--vf-border)] bg-[var(--vf-surface)] text-[var(--vf-text)] md:hidden focus-visible:outline-2 focus-visible:outline-[var(--vf-accent)] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-[var(--vf-border)] bg-[var(--vf-bg)] px-6 py-4 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-3">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 text-sm font-medium text-[var(--vf-text-muted)] hover:text-[var(--vf-text)]"
              >
                {link.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenChat();
              }}
              className="mt-2 inline-flex w-full items-center justify-center rounded-lg bg-[var(--vf-accent)] px-4 py-2.5 text-sm font-semibold text-[var(--vf-on-accent)] hover:bg-[var(--vf-accent-hover)] cursor-pointer"
            >
              Open F&Q Chat
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
