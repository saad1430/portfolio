import { useCallback, useEffect, useState } from 'react';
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
import { type AuthState, type ContactPrefill } from './utils/auth';
import { downloadPortfolioCvPdf, printPortfolioCvPdf } from './utils/generateCvPdf';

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

function readBootstrappedPortfolio(): { data: PortfolioDatabase; hydrated: boolean } {
  if (typeof document !== 'undefined') {
    try {
      const el = document.getElementById('__INITIAL_PORTFOLIO__');
      if (el?.textContent) {
        const parsed = JSON.parse(el.textContent) as Partial<PortfolioDatabase>;
        return { data: normalizePortfolioData(parsed), hydrated: true };
      }
    } catch {
      // Fall back to default + /api/portfolio fetch
    }
  }
  return { data: DEFAULT_PORTFOLIO_DATA, hydrated: false };
}

export default function App() {
  const [initialBootstrap] = useState(readBootstrappedPortfolio);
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

  const [portfolioData, setPortfolioData] = useState<PortfolioDatabase>(initialBootstrap.data);
  const [storageEngine, setStorageEngine] = useState<string>('local-nosql');
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthState>({
    loading: true,
    authenticated: false,
    isOwner: false,
    user: null,
    providers: { github: false, google: false },
    setup: {
      ownerGithub: false,
      ownerGoogle: false,
      hasOwner: false,
      githubOAuth: false,
      googleOAuth: false,
      hasAnyOAuth: false,
    },
    appVersion: typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0',
    commitId: typeof __APP_COMMIT__ !== 'undefined' && __APP_COMMIT__ ? __APP_COMMIT__ : null,
  });
  const [contactPrefill, setContactPrefill] = useState<ContactPrefill | null>(null);
  const [loginOpen, setLoginOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.location.hash === '#login' || window.location.hash === '#admin';
    }
    return false;
  });

  const refreshAuthStatus = useCallback(
    async (overrideToken?: string | null) => {
      const tokenToUse = overrideToken !== undefined ? overrideToken : sessionToken;
      try {
        const res = await fetch('/api/auth/status', {
          credentials: 'include',
          headers: tokenToUse ? { Authorization: `Bearer ${tokenToUse}` } : undefined,
        });
        const json = await res.json();
        const githubOAuth = Boolean(json.setup?.githubOAuth ?? json.providers?.github);
        const googleOAuth = Boolean(json.setup?.googleOAuth ?? json.providers?.google);
        const ownerGithub = Boolean(json.setup?.ownerGithub);
        const ownerGoogle = Boolean(json.setup?.ownerGoogle);
        setAuthStatus({
          loading: false,
          authenticated: Boolean(json.authenticated),
          isOwner: Boolean(json.isOwner),
          user: json.user || null,
          providers: {
            github: githubOAuth,
            google: googleOAuth,
          },
          setup: {
            ownerGithub,
            ownerGoogle,
            hasOwner: Boolean(json.setup?.hasOwner ?? (ownerGithub || ownerGoogle)),
            githubOAuth,
            googleOAuth,
            hasAnyOAuth: Boolean(json.setup?.hasAnyOAuth ?? (githubOAuth || googleOAuth)),
          },
          appVersion:
            typeof json.version === 'string' && json.version.trim()
              ? json.version.trim()
              : typeof __APP_VERSION__ !== 'undefined'
              ? __APP_VERSION__
              : '1.0.0',
          commitId:
            typeof json.commit === 'string' && json.commit.trim()
              ? json.commit.trim()
              : typeof __APP_COMMIT__ !== 'undefined' && __APP_COMMIT__
              ? __APP_COMMIT__
              : null,
        });
        if (typeof json.engine === 'string') {
          setStorageEngine(json.engine);
        }
      } catch {
        setAuthStatus((prev) => ({
          ...prev,
          loading: false,
          authenticated: false,
          isOwner: false,
          user: null,
        }));
      }
    },
    [sessionToken]
  );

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
    void refreshAuthStatus();
  }, [refreshAuthStatus]);

  useEffect(() => {
    if (initialBootstrap.hydrated) return;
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
  }, [initialBootstrap.hydrated]);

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

  const handleUseAccountInContact = () => {
    if (!authStatus.user) return;
    setContactPrefill({
      name: authStatus.user.name || authStatus.user.handle || '',
      email: authStatus.user.email || '',
      nonce: Date.now(),
    });
    handleCloseLogin();
    window.requestAnimationFrame(() => {
      const section = document.getElementById('contact');
      if (section) {
        section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      window.setTimeout(() => {
        const messageField = document.getElementById('contact-message');
        if (messageField instanceof HTMLTextAreaElement) {
          messageField.focus({ preventScroll: true });
        }
      }, 350);
    });
  };

  const handleDownloadCv = () => {
    downloadPortfolioCvPdf(portfolioData);
  };

  const handlePrintCv = () => {
    printPortfolioCvPdf(portfolioData);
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
        supportLinks={portfolioData.supportLinks}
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
            onPrintCv={handlePrintCv}
          />
        )}

        {vis.contact && (
          <ContactSection
            profile={portfolioData.profile}
            copy={portfolioData.sectionCopy}
            visibility={vis}
            contactChannels={portfolioData.contactChannels}
            authUser={authStatus.authenticated ? authStatus.user : null}
            contactPrefill={contactPrefill}
          />
        )}
      </main>

      <Footer
        profile={portfolioData.profile}
        supportLinks={portfolioData.supportLinks}
        visibility={vis}
        authUser={authStatus.authenticated ? authStatus.user : null}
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
        authStatus={authStatus}
        onSetAuthStatus={setAuthStatus}
        onRefreshAuthStatus={refreshAuthStatus}
        onSetSessionToken={setSessionToken}
        onDataSaved={(updated) => setPortfolioData(normalizePortfolioData(updated))}
        onUseAccountInContact={handleUseAccountInContact}
        onClose={handleCloseLogin}
      />
    </div>
  );
}
