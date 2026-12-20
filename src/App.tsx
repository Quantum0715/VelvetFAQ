import { useEffect, useState } from 'react';
import Navbar from './components/Navbar';
import HeroSection from './components/HeroSection';
import SampleStudioSection from './components/SampleStudioSection';
import HowItWorksSection from './components/HowItWorksSection';
import AdvantagesSection from './components/AdvantagesSection';
import TechStackSection from './components/TechStackSection';
import AboutFooterSection from './components/AboutFooterSection';
import ChatStudio from './components/ChatStudio';

type ActiveView = 'landing' | 'chat';
export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'velvet_faq_theme_v1';

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') {
        return saved;
      }
    }
    return 'light';
  });

  const [view, setView] = useState<ActiveView>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1' || params.get('view') === 'chat') {
        return 'chat';
      }
    }
    return 'landing';
  });

  const [pendingPrompt, setPendingPrompt] = useState<string | undefined>(undefined);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage quota errors
    }
  }, [theme]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [view]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const handleOpenChat = (initialPrompt?: string) => {
    if (initialPrompt) {
      setPendingPrompt(initialPrompt);
    }
    setView('chat');
  };

  if (view === 'chat') {
    return (
      <ChatStudio
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onBackToLanding={() => setView('landing')}
        initialPrompt={pendingPrompt}
        onConsumeInitialPrompt={() => setPendingPrompt(undefined)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[var(--vf-bg)] text-[var(--vf-text)] transition-colors duration-200">
      <Navbar
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenChat={() => handleOpenChat()}
      />
      <main>
        <HeroSection theme={theme} onOpenChat={() => handleOpenChat()} />
        <SampleStudioSection onOpenChat={handleOpenChat} />
        <HowItWorksSection />
        <AdvantagesSection />
        <TechStackSection />
      </main>
      <AboutFooterSection onOpenChat={() => handleOpenChat()} />
    </div>
  );
}
