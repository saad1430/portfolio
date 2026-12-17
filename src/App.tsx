import { useEffect, useState } from 'react';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import ProjectsSection from './components/ProjectsSection';
import ProjectModal from './components/ProjectModal';
import ResumeSection from './components/ResumeSection';
import ContactSection from './components/ContactSection';
import Footer from './components/Footer';
import AdminPanel from './components/AdminPanel';
import {
  DEFAULT_PORTFOLIO_DATA,
  normalizePortfolioData,
  type PortfolioDatabase,
  type ProjectItem,
  type ThemePreference,
} from './data/portfolioData';
import { downloadPortfolioCvPdf } from './utils/generateCvPdf';

function applyThemeClasses(pref: ThemePreference) {
  const root = document.documentElement;
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;

  root.classList.remove('dark', 'amoled');
  if (pref === 'amoled') {
    root.classList.add('dark', 'amoled');
  } else if (pref === 'dark' || (pref === 'system' && prefersDark)) {
    root.classList.add('dark');
  }
}

export default function App() {
  const [theme, setTheme] = useState<ThemePreference>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved =
          localStorage.getItem('portfolio_theme') ||
          localStorage.getItem('saad_portfolio_theme');
        if (saved === 'system' || saved === 'light' || saved === 'dark' || saved === 'amoled') {
          return saved;
        }
      } catch {
        // Ignore storage errors
      }
    }
    return 'system';
  });

  const [portfolioData, setPortfolioData] = useState<PortfolioDatabase>(DEFAULT_PORTFOLIO_DATA);
  const [storageEngine, setStorageEngine] = useState<string>('local-nosql');
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [loginOpen, setLoginOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.location.hash === '#login' || window.location.hash === '#admin';
    }
    return false;
  });

  useEffect(() => {
    applyThemeClasses(theme);
    try {
      localStorage.setItem('portfolio_theme', theme);
    } catch {
      // Ignore storage errors
    }

    if (theme !== 'system' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMediaChange = () => applyThemeClasses('system');
    mq.addEventListener('change', handleMediaChange);
    return () => mq.removeEventListener('change', handleMediaChange);
  }, [theme]);

  useEffect(() => {
    const layout = portfolioData.layoutSettings;
    const widthValue =
      layout.mode === 'wide'
        ? `${layout.wideMaxWidthValue}${layout.wideMaxWidthUnit}`
        : '72rem';
    document.documentElement.style.setProperty('--page-max-width', widthValue);
  }, [portfolioData.layoutSettings]);

  useEffect(() => {
    const customTitle = portfolioData.seo?.metaTitle?.trim();
    const fallbackTitle = portfolioData.profile.name
      ? `${portfolioData.profile.name} — ${portfolioData.profile.role}`
      : 'Developer Portfolio';
    document.title = customTitle || fallbackTitle;

    const customDesc = portfolioData.seo?.metaDescription?.trim();
    if (customDesc) {
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) metaDesc.setAttribute('content', customDesc);
    }
  }, [portfolioData.profile.name, portfolioData.profile.role, portfolioData.seo]);

  useEffect(() => {
    let active = true;
    fetch('/api/portfolio')
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        if (json.portfolio) {
          setPortfolioData(normalizePortfolioData(json.portfolio));
        }
        if (typeof json.engine === 'string') {
          setStorageEngine(json.engine);
        }
      })
      .catch(() => {
        // Keep default fallback if server is temporarily unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      if (window.location.hash === '#login' || window.location.hash === '#admin') {
        setLoginOpen(true);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleCloseLogin = () => {
    setLoginOpen(false);
    if (window.location.hash === '#login' || window.location.hash === '#admin') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  const handleDownloadCv = () => {
    downloadPortfolioCvPdf(portfolioData);
  };

  const vis = portfolioData.sectionVisibility;

  return (
    <div
      id="top"
      className="min-h-screen flex flex-col bg-zinc-50 text-zinc-950 dark:bg-[#1a1c20] amoled:bg-black dark:text-zinc-100"
    >
      <Navbar
        brandName={portfolioData.profile.name}
        githubUrl={portfolioData.profile.profileUrl}
        visibility={vis}
        theme={theme}
        onSelectTheme={setTheme}
      />

      <main className="flex-1">
        <Hero
          profile={portfolioData.profile}
          metrics={portfolioData.heroMetrics}
          visibility={vis}
          onDownloadCv={handleDownloadCv}
        />

        {vis.projects && (
          <ProjectsSection
            projects={portfolioData.projects}
            copy={portfolioData.sectionCopy}
            onSelectProject={setSelectedProject}
          />
        )}

        {vis.resume && (
          <ResumeSection
            copy={portfolioData.sectionCopy}
            visibility={vis}
            experience={portfolioData.experience}
            education={portfolioData.education}
            certificates={portfolioData.certificates}
            skillGroups={portfolioData.skillGroups}
            onDownloadCv={handleDownloadCv}
          />
        )}

        {vis.contact && (
          <ContactSection
            profile={portfolioData.profile}
            copy={portfolioData.sectionCopy}
            visibility={vis}
            contactChannels={portfolioData.contactChannels}
          />
        )}
      </main>

      <Footer
        profile={portfolioData.profile}
        visibility={vis}
        onOpenAdmin={() => setLoginOpen(true)}
      />

      <ProjectModal
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
      />

      <AdminPanel
        isOpen={loginOpen}
        data={portfolioData}
        storageEngine={storageEngine}
        sessionToken={sessionToken}
        onSetSessionToken={setSessionToken}
        onDataSaved={(updated) => setPortfolioData(normalizePortfolioData(updated))}
        onClose={handleCloseLogin}
      />
    </div>
  );
}
