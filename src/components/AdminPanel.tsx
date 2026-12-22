import { ChangeEvent, Dispatch, SetStateAction, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  Github,
  Image as ImageIcon,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Star,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import {
  normalizePortfolioData,
  type CertificateItem,
  type ContactChannel,
  type EducationItem,
  type ExperienceItem,
  type HeroMetricItem,
  type LayoutMode,
  type PortfolioDatabase,
  type ProjectCategory,
  type ProjectItem,
  type ProjectVisibility,
  type SectionVisibility,
  type SkillGroup,
  type SubmittedInquiry,
  type WideMaxWidthUnit,
} from '../data/portfolioData';
import { getDisplayAccountLabel, type AuthState, type OAuthUserSummary } from '../utils/auth';

interface AdminPanelProps {
  isOpen: boolean;
  data: PortfolioDatabase;
  storageEngine: string;
  sessionToken: string | null;
  authStatus: AuthState;
  onSetAuthStatus: Dispatch<SetStateAction<AuthState>>;
  onRefreshAuthStatus: (overrideToken?: string | null) => Promise<void>;
  onSetSessionToken: (token: string | null) => void;
  onDataSaved: (updated: PortfolioDatabase) => void;
  onUseAccountInContact: () => void;
  onClose: () => void;
}

type AdminTab =
  | 'profile'
  | 'projects'
  | 'experience'
  | 'education'
  | 'skills'
  | 'contact'
  | 'backup';

const PROJECT_CATEGORIES: Exclude<ProjectCategory, 'All'>[] = [
  'Enterprise & Web',
  'Mobile & QA',
  'Open Source',
  'Automation',
];

const PROJECT_VISIBILITIES: ProjectVisibility[] = [
  'Enterprise · Private',
  'Freelance · Private',
  'Academic',
  'Open Source · Public',
];

const PRESET_IMAGES = [
  { label: 'No cover image (Typographic / icon fallback)', value: '' },
  {
    label: 'Developer Studio Desk (Hero Default)',
    value: '/src/assets/images/hero_developer_studio_1797484251218.jpg',
  },
  {
    label: 'Enterprise Dashboard Workspace',
    value: '/src/assets/images/project_crud_angular_1797484252341.jpg',
  },
  {
    label: 'Backend Server & Unified DB Nodes',
    value: '/src/assets/images/project_mean_backend_1797484252122.jpg',
  },
  {
    label: 'Minimalist Commerce Storefront',
    value: '/src/assets/images/project_nxshop_commerce_1797484251931.jpg',
  },
  {
    label: 'Digital Gallery Display',
    value: '/src/assets/images/project_sami_arts_1797484251516.jpg',
  },
];

const VISIBILITY_CONTROLS: { key: keyof SectionVisibility; label: string }[] = [
  { key: 'heroMetrics', label: 'Hero Metrics Strip' },
  { key: 'downloadCv', label: 'Download CV (PDF) Button' },
  { key: 'projects', label: 'Projects Section' },
  { key: 'resume', label: 'Resume Section' },
  { key: 'experience', label: 'Work Experience' },
  { key: 'education', label: 'Education List' },
  { key: 'skills', label: 'Technical Skills Card' },
  { key: 'certificates', label: 'Certificates Card' },
  { key: 'contact', label: 'Contact Section' },
  { key: 'contactForm', label: 'Contact Form' },
];

function engineLabel(engine: string): string {
  if (engine === 'mongodb') return 'MongoDB';
  if (engine === 'mysql') return 'MySQL';
  return 'Local NoSQL Store';
}

export default function AdminPanel({
  isOpen,
  data,
  storageEngine,
  sessionToken,
  authStatus,
  onSetAuthStatus,
  onRefreshAuthStatus,
  onSetSessionToken,
  onDataSaved,
  onUseAccountInContact,
  onClose,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('projects');
  const [draft, setDraft] = useState<PortfolioDatabase>(data);
  const [dirty, setDirty] = useState(false);

  // OAuth UI state
  const [connectingProvider, setConnectingProvider] = useState<'github' | 'google' | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [copiedCallback, setCopiedCallback] = useState(false);
  const [checkingConfig, setCheckingConfig] = useState(false);
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const pendingNonceRef = useRef<string | null>(null);

  // Save / Status feedback
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Selected project for inline editing
  const [editingProjectId, setEditingProjectId] = useState<string | null>(
    data.projects[0]?.id || null
  );

  // Inquiries inbox
  const [inquiries, setInquiries] = useState<SubmittedInquiry[]>([]);
  const [inquiriesLoading, setInquiriesLoading] = useState(false);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const refreshAuthStatus = onRefreshAuthStatus;
  const setAuthStatus = onSetAuthStatus;

  useEffect(() => {
    if (!isOpen) return;
    setDraft(data);
    setDirty(false);
    setSaveMessage(null);
    setSaveError(null);
  }, [isOpen, data]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    void refreshAuthStatus();
  }, [isOpen, refreshAuthStatus]);

  useEffect(() => {
    if (!isOpen) return;
    const handleMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        pendingNonceRef.current = null;
        setConnectingProvider(null);
        setAuthError(null);
        const token = typeof event.data.appToken === 'string' ? event.data.appToken : null;
        if (token) onSetSessionToken(token);
        await refreshAuthStatus(token);
      } else if (event.data?.type === 'OAUTH_COMPLETE_WITH_NONCE') {
        stopPolling();
        popupRef.current = null;
        const nonce = pendingNonceRef.current;
        pendingNonceRef.current = null;
        const grantId = typeof event.data.grantId === 'string' ? event.data.grantId : '';
        if (!grantId || !nonce) {
          setConnectingProvider(null);
          setAuthError('OAuth verification failed. Please try logging in again.');
          return;
        }
        try {
          const completeRes = await fetch('/api/auth/complete', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ grantId, nonce }),
          });
          const completeJson = (await completeRes.json()) as {
            authenticated?: boolean;
            isOwner?: boolean;
            user?: OAuthUserSummary;
            appToken?: string;
            error?: string;
          };
          if (!completeRes.ok || !completeJson.authenticated) {
            setAuthError(completeJson.error || 'OAuth verification failed.');
            return;
          }
          const token = completeJson.appToken || null;
          if (token) onSetSessionToken(token);
          setAuthError(null);
          setAuthStatus((prev) => ({
            ...prev,
            loading: false,
            authenticated: true,
            isOwner: Boolean(completeJson.isOwner),
            user: completeJson.user || null,
          }));
        } catch {
          setAuthError('Unable to finalize authentication.');
        } finally {
          setConnectingProvider(null);
        }
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        pendingNonceRef.current = null;
        setConnectingProvider(null);
        setAuthError(event.data.error || 'Authentication failed.');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [isOpen, onSetSessionToken, refreshAuthStatus, setAuthStatus, stopPolling]);

  const fetchInquiries = useCallback(async () => {
    setInquiriesLoading(true);
    try {
      const res = await fetch('/api/inquiries', {
        credentials: 'include',
        headers: sessionToken ? { Authorization: `Bearer ${sessionToken}` } : undefined,
      });
      if (res.status === 401) {
        onSetSessionToken(null);
        setAuthStatus((prev) => ({ ...prev, authenticated: false, isOwner: false, user: null }));
        return;
      }
      if (res.status === 403) {
        setInquiries([]);
        return;
      }
      if (res.ok) {
        const json = await res.json();
        setInquiries(Array.isArray(json.inquiries) ? json.inquiries : []);
      }
    } finally {
      setInquiriesLoading(false);
    }
  }, [onSetSessionToken, sessionToken, setAuthStatus]);

  useEffect(() => {
    if (isOpen && authStatus.authenticated && authStatus.isOwner) {
      void fetchInquiries();
    }
  }, [isOpen, authStatus.authenticated, authStatus.isOwner, fetchInquiries]);

  if (!isOpen) return null;

  const updateDraft = (updater: (prev: PortfolioDatabase) => PortfolioDatabase) => {
    setDraft((prev) => updater(prev));
    setDirty(true);
    setSaveMessage(null);
    setSaveError(null);
  };

  const handleOAuthLogin = async (provider: 'github' | 'google') => {
    setAuthError(null);
    setConnectingProvider(provider);
    const popup = window.open('about:blank', 'oauth_popup', 'width=600,height=700');
    if (!popup) {
      pendingNonceRef.current = null;
      setConnectingProvider(null);
      setAuthError('Popups were blocked by your browser. Please allow popups and try again.');
      return;
    }

    try {
      const res = await fetch(`/api/auth/url?provider=${provider}`, {
        credentials: 'include',
      });
      const json = (await res.json()) as {
        url?: string;
        clientNonce?: string;
        error?: string;
      };
      if (!res.ok || !json.url) {
        popup.close();
        setConnectingProvider(null);
        setAuthError(json.error || `Unable to initialize ${provider} sign-in.`);
        return;
      }

      pendingNonceRef.current = json.clientNonce || null;
      popup.location.href = json.url;

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnectingProvider(null);
        await refreshAuthStatus();
      }, 500);
    } catch {
      popup.close();
      pendingNonceRef.current = null;
      setConnectingProvider(null);
      setAuthError('Unable to reach server.');
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: sessionToken ? { Authorization: `Bearer ${sessionToken}` } : undefined,
      });
    } finally {
      onSetSessionToken(null);
      setAuthStatus((prev) => ({ ...prev, authenticated: false, isOwner: false, user: null }));
    }
  };

  const persistPortfolio = async (payload: PortfolioDatabase) => {
    setSaving(true);
    setSaveError(null);
    setSaveMessage(null);

    try {
      const res = await fetch('/api/portfolio', {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
        },
        body: JSON.stringify({ portfolio: payload }),
      });

      if (res.status === 401) {
        onSetSessionToken(null);
        setAuthStatus((prev) => ({ ...prev, authenticated: false, isOwner: false, user: null }));
        setSaveError('Session expired. Please sign in again.');
        return;
      }

      const json = await res.json();
      if (!res.ok || !json.portfolio) {
        setSaveError(json.error || 'Failed to save changes.');
        return;
      }

      const normalized = normalizePortfolioData(json.portfolio);
      onDataSaved(normalized);
      setDraft(normalized);
      setDirty(false);
      setSaveMessage('Saved to database');
    } catch {
      setSaveError('Network error while saving changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      const res = await fetch('/api/portfolio/reset', {
        method: 'POST',
        credentials: 'include',
        headers: sessionToken ? { Authorization: `Bearer ${sessionToken}` } : undefined,
      });
      if (res.status === 401) {
        onSetSessionToken(null);
        setAuthStatus((prev) => ({ ...prev, authenticated: false, isOwner: false, user: null }));
        return;
      }
      const json = await res.json();
      if (res.ok && json.portfolio) {
        const normalized = normalizePortfolioData(json.portfolio);
        onDataSaved(normalized);
        setDraft(normalized);
        setDirty(false);
        setConfirmReset(false);
        setSaveMessage('Restored default CV data');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'portfolio-database.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const escapeSqlString = (val: string) =>
    `'${val.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r')}'`;

  const handleExportMysqlSql = () => {
    const sqlLines = [
      '-- Developer Portfolio Database Seed (MySQL)',
      'CREATE TABLE IF NOT EXISTS portfolio_documents (',
      '  doc_key VARCHAR(64) PRIMARY KEY,',
      '  payload LONGTEXT NOT NULL,',
      '  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP',
      ');',
      'CREATE TABLE IF NOT EXISTS inquiries (',
      '  id VARCHAR(64) PRIMARY KEY,',
      '  name VARCHAR(120) NOT NULL,',
      '  email VARCHAR(160) NOT NULL,',
      '  subject VARCHAR(160) NOT NULL,',
      '  message TEXT NOT NULL,',
      '  submitted_at VARCHAR(64) NOT NULL,',
      '  created_at BIGINT NOT NULL',
      ');',
      '',
      `INSERT INTO portfolio_documents (doc_key, payload) VALUES ('main', ${escapeSqlString(
        JSON.stringify(draft)
      )}) ON DUPLICATE KEY UPDATE payload = VALUES(payload);`,
    ];

    inquiries.forEach((inq, idx) => {
      sqlLines.push(
        `INSERT IGNORE INTO inquiries (id, name, email, subject, message, submitted_at, created_at) VALUES (${escapeSqlString(
          inq.id
        )}, ${escapeSqlString(inq.name)}, ${escapeSqlString(inq.email)}, ${escapeSqlString(
          inq.subject
        )}, ${escapeSqlString(inq.message)}, ${escapeSqlString(inq.submittedAt)}, ${
          Date.now() - idx
        });`
      );
    });

    const blob = new Blob([sqlLines.join('\n')], { type: 'application/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'portfolio-mysql.sql';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<PortfolioDatabase>;
      if (!parsed.profile || !Array.isArray(parsed.projects)) {
        setSaveError('Invalid portfolio JSON file.');
        return;
      }
      const normalized = normalizePortfolioData(parsed);
      setDraft(normalized);
      await persistPortfolio(normalized);
    } catch {
      setSaveError('Unable to parse JSON backup file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleDeleteInquiry = async (id: string) => {
    const res = await fetch(`/api/inquiries/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: sessionToken ? { Authorization: `Bearer ${sessionToken}` } : undefined,
    });
    if (res.ok) {
      setInquiries((prev) => prev.filter((item) => item.id !== id));
    }
  };

  const handleClearInquiries = async () => {
    const res = await fetch('/api/inquiries', {
      method: 'DELETE',
      credentials: 'include',
      headers: sessionToken ? { Authorization: `Bearer ${sessionToken}` } : undefined,
    });
    if (res.ok) {
      setInquiries([]);
    }
  };

  const editingProject =
    draft.projects.find((p) => p.id === editingProjectId) || draft.projects[0] || null;

  const updateProjectField = (id: string, patch: Partial<ProjectItem>) => {
    updateDraft((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  };

  const moveProject = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= draft.projects.length) return;
    updateDraft((prev) => {
      const next = [...prev.projects];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, projects: next };
    });
  };

  const addProject = () => {
    const newProj: ProjectItem = {
      id: `proj-${Date.now()}`,
      title: 'New Project',
      organization: draft.profile.name,
      category: 'Enterprise & Web',
      visibility: 'Enterprise · Private',
      year: new Date().getFullYear().toString(),
      summary: 'Brief overview of the project goals and outcome.',
      description: 'Detailed explanation of the architecture, stack, and key engineering decisions.',
      stack: ['TypeScript', 'React', 'MySQL'],
      highlights: ['Key engineering milestone or delivered feature'],
      primaryLanguage: 'TypeScript',
      hidden: false,
    };
    updateDraft((prev) => ({ ...prev, projects: [newProj, ...prev.projects] }));
    setEditingProjectId(newProj.id);
  };

  const deleteProject = (id: string) => {
    updateDraft((prev) => {
      const remaining = prev.projects.filter((p) => p.id !== id);
      if (editingProjectId === id) {
        setEditingProjectId(remaining[0]?.id || null);
      }
      return { ...prev, projects: remaining };
    });
  };

  const isOwnerSession = authStatus.authenticated && authStatus.isOwner;
  const isVisitorSession = authStatus.authenticated && !authStatus.isOwner;
  const showGitHubLogin = Boolean(authStatus.setup?.githubOAuth ?? authStatus.providers.github);
  const showGoogleLogin = Boolean(authStatus.setup?.googleOAuth ?? authStatus.providers.google);
  const hasOwnerConfigured = Boolean(authStatus.setup?.hasOwner);
  const hasAnyOAuthConfigured = Boolean(
    authStatus.setup?.hasAnyOAuth ?? (showGitHubLogin || showGoogleLogin)
  );
  const needsOwnerSetup = !authStatus.authenticated && !authStatus.loading && !hasOwnerConfigured;
  const needsOAuthSetup =
    !authStatus.authenticated && !authStatus.loading && hasOwnerConfigured && !hasAnyOAuthConfigured;
  const needsSetup = needsOwnerSetup || needsOAuthSetup;

  const callbackUrlDisplay =
    typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : '/auth/callback';

  const handleCopyCallbackUrl = async () => {
    try {
      await navigator.clipboard.writeText(callbackUrlDisplay);
      setCopiedCallback(true);
      window.setTimeout(() => setCopiedCallback(false), 1800);
    } catch {
      setCopiedCallback(false);
    }
  };

  const handleRecheckConfig = async () => {
    setCheckingConfig(true);
    try {
      await refreshAuthStatus();
    } finally {
      setCheckingConfig(false);
    }
  };

  const accountLabel = getDisplayAccountLabel(authStatus.user);
  const dialogTitle = isOwnerSession
    ? 'Portfolio Editor'
    : isVisitorSession
    ? accountLabel
    : needsSetup
    ? 'Login Setup Required'
    : 'Login';

  const safeAvatarUrl =
    authStatus.user?.avatarUrl && /^https:\/\//i.test(authStatus.user.avatarUrl)
      ? authStatus.user.avatarUrl
      : null;

  const githubProfileUrl =
    data.profile.profileUrl && /^https?:\/\//i.test(data.profile.profileUrl)
      ? data.profile.profileUrl
      : '';
  const rawStarRepoUrl = data.profile.portfolioRepoUrl?.trim() || '';
  const starRepoUrl = /^https?:\/\//i.test(rawStarRepoUrl)
    ? rawStarRepoUrl
    : githubProfileUrl.toLowerCase().includes('saad1430')
    ? 'https://github.com/saad1430/portfolio'
    : githubProfileUrl
    ? `${githubProfileUrl.replace(/\/+$/, '')}?tab=repositories`
    : 'https://github.com/saad1430/portfolio';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={dialogTitle}
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/75 backdrop-blur-sm p-2 sm:p-6"
    >
      <div
        className={`flex w-full flex-col overflow-hidden rounded-2xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-zinc-50 dark:bg-[#1a1c20] amoled:bg-black text-zinc-950 dark:text-zinc-100 shadow-2xl ${
          isOwnerSession
            ? 'h-full max-h-[92vh] max-w-6xl'
            : needsSetup
            ? 'max-h-[92vh] max-w-lg'
            : 'max-h-[92vh] max-w-md'
        }`}
      >
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-black px-5 py-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight truncate">
              {dialogTitle}
            </h2>
            {isOwnerSession && authStatus.user && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {`Signed in via ${
                  authStatus.user.provider === 'github' ? 'GitHub' : 'Google'
                } (${authStatus.user.email || authStatus.user.handle}) · ${engineLabel(
                  storageEngine
                )}`}
                {dirty ? ' · Unsaved changes' : ''}
              </p>
            )}
            {isVisitorSession && authStatus.user && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {`Signed in via ${authStatus.user.provider === 'github' ? 'GitHub' : 'Google'}`}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {isOwnerSession && (
              <>
                {saveMessage && (
                  <span className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    {saveMessage}
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => void persistPortfolio(draft)}
                  disabled={saving || !dirty}
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-4 py-1.5 text-xs font-medium text-white transition-colors cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{saving ? 'Saving...' : 'Save Changes'}</span>
                </button>
              </>
            )}

            {authStatus.authenticated && (
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-white dark:bg-[#2a2e37] amoled:bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-[#333843] amoled:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-white dark:bg-[#2a2e37] amoled:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-[#333843] amoled:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        {!authStatus.authenticated ? (
          <div className="p-6 sm:p-7 overflow-y-auto space-y-5">
            {authStatus.loading ? (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Checking login configuration...
              </p>
            ) : needsOwnerSetup ? (
              <div className="space-y-4">
                <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
                  Login is disabled until a default owner account is configured. Follow the steps
                  below, then restart or redeploy your app.
                </p>

                <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                      Step 1 of 2 · Default Owner User
                    </h3>
                    <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                      Required
                    </span>
                  </div>
                  <ol className="list-decimal list-inside space-y-2 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                    <li>
                      Open your environment variables (local{' '}
                      <code className="font-mono text-[11px] bg-white/80 dark:bg-zinc-900 px-1 py-0.5 rounded">
                        .env
                      </code>
                      , Vercel Project Settings → Environment Variables, or hosting Secrets).
                    </li>
                    <li>
                      Add at least one of the following variables (comma-separated for multiple):
                      <div className="mt-2 space-y-1.5 rounded-lg border border-amber-200/80 dark:border-amber-900/40 bg-white dark:bg-[#1f2228] p-2.5 font-mono text-[11px] text-zinc-800 dark:text-zinc-200">
                        <div>ADMIN_GITHUB_LOGIN=your_github_username</div>
                        <div>ADMIN_GOOGLE_EMAIL=you@example.com</div>
                      </div>
                    </li>
                    <li>Save the variable(s) and restart or redeploy the application.</li>
                  </ol>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 px-4 py-3 text-xs">
                  <span className="font-medium text-zinc-700 dark:text-zinc-300">
                    Step 2 of 2 · GitHub or Google OAuth Keys
                  </span>
                  <span
                    className={`font-medium ${
                      hasAnyOAuthConfigured
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {hasAnyOAuthConfigured ? 'Ready' : 'Next'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => void handleRecheckConfig()}
                  disabled={checkingConfig}
                  className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-lg border border-zinc-300 dark:border-[#363b47] bg-white dark:bg-[#22252c] hover:bg-zinc-100 dark:hover:bg-[#2c313b] px-4 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${checkingConfig ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{checkingConfig ? 'Checking...' : 'Check Configuration'}</span>
                </button>
              </div>
            ) : needsOAuthSetup ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/25 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Step 1 complete · Default owner configured (
                    {[
                      authStatus.setup.ownerGithub ? 'ADMIN_GITHUB_LOGIN' : null,
                      authStatus.setup.ownerGoogle ? 'ADMIN_GOOGLE_EMAIL' : null,
                    ]
                      .filter(Boolean)
                      .join(' & ')}
                    )
                  </span>
                </div>

                <div className="rounded-xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 p-4 space-y-3.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    Step 2 of 2 · Add OAuth Client ID & Secret
                  </h3>
                  <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                    Configure at least one provider below using this callback URL:
                  </p>

                  <div className="flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-[#363b47] bg-zinc-50 dark:bg-[#1a1c20] px-3 py-2">
                    <code className="flex-1 min-w-0 font-mono text-[11px] text-zinc-800 dark:text-zinc-200 break-all">
                      {callbackUrlDisplay}
                    </code>
                    <button
                      type="button"
                      onClick={() => void handleCopyCallbackUrl()}
                      className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-zinc-300 dark:border-[#3f4654] bg-white dark:bg-[#2a2e37] px-2 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-[#343a45] transition-colors cursor-pointer"
                    >
                      {copiedCallback ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="space-y-3 pt-1 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                    <div className="rounded-lg border border-zinc-200/80 dark:border-[#323743] p-3 space-y-1">
                      <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                        GitHub OAuth App
                      </p>
                      <p className="text-zinc-600 dark:text-zinc-400">
                        GitHub → Settings → Developer settings → OAuth Apps → New OAuth App. Paste
                        the callback URL above, then set:
                      </p>
                      <p className="font-mono text-[11px] text-zinc-800 dark:text-zinc-200 pt-0.5">
                        GITHUB_CLIENT_ID &amp; GITHUB_CLIENT_SECRET
                      </p>
                    </div>

                    <div className="rounded-lg border border-zinc-200/80 dark:border-[#323743] p-3 space-y-1">
                      <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                        Google OAuth Client
                      </p>
                      <p className="text-zinc-600 dark:text-zinc-400">
                        Google Cloud Console → APIs &amp; Services → Credentials → Create OAuth
                        client ID (Web application). Add the callback URL as an Authorized redirect
                        URI, then set:
                      </p>
                      <p className="font-mono text-[11px] text-zinc-800 dark:text-zinc-200 pt-0.5">
                        GOOGLE_CLIENT_ID &amp; GOOGLE_CLIENT_SECRET
                      </p>
                    </div>
                  </div>

                  {authStatus.setup.ownerGithub && !authStatus.setup.ownerGoogle && (
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Tip: Since only <code className="font-mono">ADMIN_GITHUB_LOGIN</code> is set,
                      configure GitHub OAuth (or add <code className="font-mono">ADMIN_GOOGLE_EMAIL</code>{' '}
                      to sign in with Google as owner).
                    </p>
                  )}
                  {!authStatus.setup.ownerGithub && authStatus.setup.ownerGoogle && (
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Tip: Since only <code className="font-mono">ADMIN_GOOGLE_EMAIL</code> is set,
                      configure Google OAuth (or add <code className="font-mono">ADMIN_GITHUB_LOGIN</code>{' '}
                      to sign in with GitHub as owner).
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void handleRecheckConfig()}
                  disabled={checkingConfig}
                  className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-lg border border-zinc-300 dark:border-[#363b47] bg-white dark:bg-[#22252c] hover:bg-zinc-100 dark:hover:bg-[#2c313b] px-4 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${checkingConfig ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{checkingConfig ? 'Checking...' : 'Check Configuration'}</span>
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
                    <LogIn className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold">Login</h3>
                  </div>
                </div>

                <div className="space-y-3">
                  {showGitHubLogin && (
                    <button
                      type="button"
                      onClick={() => void handleOAuthLogin('github')}
                      disabled={connectingProvider !== null}
                      className="flex w-full min-h-[46px] items-center justify-center gap-3 rounded-lg border border-zinc-300 dark:border-zinc-800 bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-sm font-medium text-white dark:text-zinc-950 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <Github className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {connectingProvider === 'github'
                          ? 'Connecting GitHub...'
                          : 'Login with GitHub'}
                      </span>
                    </button>
                  )}

                  {showGoogleLogin && (
                    <button
                      type="button"
                      onClick={() => void handleOAuthLogin('google')}
                      disabled={connectingProvider !== null}
                      className="flex w-full min-h-[46px] items-center justify-center gap-3 rounded-lg border border-zinc-300 dark:border-zinc-800 bg-white hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-sm font-medium text-zinc-900 dark:text-zinc-100 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.225 1.16-3.25 0-6.01-2.19-6.995-5.14H1.05v3.14C3.065 21.15 7.21 24 12 24Z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.005 14.01A7.19 7.19 0 0 1 4.62 12c0-.7.13-1.37.385-2.01V6.85H1.05A11.98 11.98 0 0 0 0 12c0 1.93.46 3.75 1.05 5.15l3.955-3.14Z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.075 1.19 15.295 0 12 0 7.21 0 3.065 2.85 1.05 6.85l3.955 3.14C5.99 6.94 8.75 4.75 12 4.75Z"
                        />
                      </svg>
                      <span>
                        {connectingProvider === 'google'
                          ? 'Connecting Google...'
                          : 'Login with Google'}
                      </span>
                    </button>
                  )}

                  {authError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300"
                    >
                      <div className="flex items-start gap-1.5">
                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{authError}</span>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        ) : isVisitorSession && authStatus.user ? (
          <div className="p-6 sm:p-7 overflow-y-auto space-y-6">
            <div className="flex items-center gap-3.5">
              {safeAvatarUrl ? (
                <img
                  src={safeAvatarUrl}
                  alt={authStatus.user.name || accountLabel}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-full border border-zinc-200 dark:border-[#363b47] object-cover shrink-0"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-display text-lg font-bold shrink-0">
                  {(authStatus.user.name || accountLabel).charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50 truncate">
                  {authStatus.user.name || accountLabel}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                  {authStatus.user.email || `@${authStatus.user.handle}`}
                </p>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
              Welcome! Portfolio editing is reserved for {data.profile.name}. You can jump straight to their GitHub, star the repository, or autofill the contact form with your account details.
            </p>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={onUseAccountInContact}
                className="flex w-full min-h-[46px] items-center justify-center gap-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors cursor-pointer"
              >
                <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Use Info in Contact Form</span>
              </button>

              {githubProfileUrl && (
                <a
                  href={githubProfileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full min-h-[46px] items-center justify-between gap-2.5 rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 hover:bg-zinc-100 dark:hover:bg-[#2c313b] px-4 py-2.5 text-sm font-medium text-zinc-900 dark:text-zinc-100 transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Github className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Visit GitHub Profile</span>
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-zinc-400 shrink-0" aria-hidden="true" />
                </a>
              )}

              <a
                href={starRepoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full min-h-[46px] items-center justify-between gap-2.5 rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 hover:bg-zinc-100 dark:hover:bg-[#2c313b] px-4 py-2.5 text-sm font-medium text-zinc-900 dark:text-zinc-100 transition-colors"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Star className="h-4 w-4 text-amber-500 shrink-0" aria-hidden="true" />
                  <span>Star Repo on GitHub</span>
                </span>
                <ArrowUpRight className="h-4 w-4 text-zinc-400 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col md:flex-row overflow-hidden">
            {/* Sidebar Navigation */}
            <aside className="border-b md:border-b-0 md:border-r border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-black md:w-56 shrink-0 overflow-x-auto md:overflow-y-auto p-3">
              <nav className="flex md:flex-col gap-1">
                {[
                  { id: 'projects', label: `Projects (${draft.projects.length})` },
                  { id: 'profile', label: 'Profile, Metrics & Layout' },
                  { id: 'experience', label: `Experience (${draft.experience.length})` },
                  { id: 'education', label: 'Education & Certs' },
                  { id: 'skills', label: 'Technical Skills' },
                  { id: 'contact', label: `Contact & Inbox (${inquiries.length})` },
                  { id: 'backup', label: 'Backup & Database' },
                ].map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id as AdminTab)}
                      className={`min-h-[40px] rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                          : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </nav>
            </aside>

            {/* Main Editor Area */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6">
              {saveError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-700 dark:text-red-300"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{saveError}</span>
                </div>
              )}

              {/* PROFILE, METRICS & LAYOUT TAB */}
              {activeTab === 'profile' && (
                <div className="max-w-3xl space-y-8">
                  <div className="space-y-5">
                    <h3 className="font-display text-lg font-bold">Profile &amp; Hero Copy</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field
                        label="Full Name"
                        value={draft.profile.name}
                        onChange={(v) =>
                          updateDraft((p) => ({
                            ...p,
                            profile: { ...p.profile, name: v, shortName: v },
                          }))
                        }
                      />
                      <Field
                        label="Role Title"
                        value={draft.profile.role}
                        onChange={(v) =>
                          updateDraft((p) => ({ ...p, profile: { ...p.profile, role: v } }))
                        }
                      />
                      <Field
                        label="Location"
                        value={draft.profile.location}
                        onChange={(v) =>
                          updateDraft((p) => ({ ...p, profile: { ...p.profile, location: v } }))
                        }
                      />
                      <Field
                        label="Username / Handle"
                        value={draft.profile.login}
                        onChange={(v) =>
                          updateDraft((p) => ({ ...p, profile: { ...p.profile, login: v } }))
                        }
                      />
                      <Field
                        label="Email"
                        value={draft.profile.email}
                        onChange={(v) =>
                          updateDraft((p) => ({ ...p, profile: { ...p.profile, email: v } }))
                        }
                      />
                      <Field
                        label="Phone"
                        value={draft.profile.phone}
                        onChange={(v) =>
                          updateDraft((p) => ({ ...p, profile: { ...p.profile, phone: v } }))
                        }
                      />
                      <Field
                        label="GitHub Profile URL"
                        value={draft.profile.profileUrl}
                        onChange={(v) =>
                          updateDraft((p) => ({ ...p, profile: { ...p.profile, profileUrl: v } }))
                        }
                      />
                      <Field
                        label="LinkedIn URL"
                        value={draft.profile.linkedinUrl}
                        onChange={(v) =>
                          updateDraft((p) => ({ ...p, profile: { ...p.profile, linkedinUrl: v } }))
                        }
                      />
                      <div className="sm:col-span-2">
                        <Field
                          label="Portfolio Repository URL (optional, used by the Star Repo button)"
                          value={draft.profile.portfolioRepoUrl || ''}
                          onChange={(v) =>
                            updateDraft((p) => ({
                              ...p,
                              profile: { ...p.profile, portfolioRepoUrl: v || undefined },
                            }))
                          }
                        />
                      </div>
                    </div>

                    <p className="rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 px-3.5 py-2.5 text-xs text-zinc-600 dark:text-zinc-300">
                      Download CV generates a live PDF directly from your visible profile, projects, experience, education, skills, and certificates.
                    </p>

                    <Field
                      label="Hero Headline"
                      value={draft.profile.heroHeadline}
                      onChange={(v) =>
                        updateDraft((p) => ({ ...p, profile: { ...p.profile, heroHeadline: v } }))
                      }
                    />

                    <TextAreaField
                      label="Hero Bio Summary"
                      rows={3}
                      value={draft.profile.bio}
                      onChange={(v) =>
                        updateDraft((p) => ({ ...p, profile: { ...p.profile, bio: v } }))
                      }
                    />

                    <ImageEditorField
                      title="Hero Section Cover Image"
                      sessionToken={sessionToken}
                      imageUrl={draft.profile.heroImageUrl}
                      imageAlt={draft.profile.heroImageAlt}
                      onChangeUrl={(v) =>
                        updateDraft((p) => ({
                          ...p,
                          profile: { ...p.profile, heroImageUrl: v },
                        }))
                      }
                      onChangeAlt={(v) =>
                        updateDraft((p) => ({
                          ...p,
                          profile: { ...p.profile, heroImageAlt: v },
                        }))
                      }
                    />
                  </div>

                  {/* Site Container Width (Boxed / Wide) */}
                  <div className="space-y-4 border-t border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 pt-6">
                    <div>
                      <h3 className="font-display text-lg font-bold">Page Width Layout</h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Choose between a classic boxed container (1152px) or a wide layout with custom percentage or pixel max-width.
                      </p>
                    </div>

                    <div className="rounded-xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 p-4 space-y-4">
                      <div className="flex flex-wrap items-center gap-2">
                        {(
                          [
                            { id: 'boxed', label: 'Boxed (1152px)' },
                            { id: 'wide', label: 'Wide (Custom Max Width)' },
                          ] as { id: LayoutMode; label: string }[]
                        ).map((opt) => {
                          const active = draft.layoutSettings.mode === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                updateDraft((p) => ({
                                  ...p,
                                  layoutSettings: {
                                    ...p.layoutSettings,
                                    mode: opt.id,
                                  },
                                }))
                              }
                              className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                                active
                                  ? 'border-blue-600 bg-blue-600 text-white'
                                  : 'border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-zinc-50 dark:bg-[#2a2e37] amoled:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-[#333843]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>

                      {draft.layoutSettings.mode === 'wide' && (
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end border-t border-zinc-200/80 dark:border-[#323743] amoled:border-zinc-800 pt-4">
                          <div className="sm:col-span-5">
                            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                              Max Width Value ({draft.layoutSettings.wideMaxWidthUnit === '%' ? '50–100%' : '960–3840px'})
                            </label>
                            <input
                              type="number"
                              min={draft.layoutSettings.wideMaxWidthUnit === '%' ? 50 : 960}
                              max={draft.layoutSettings.wideMaxWidthUnit === '%' ? 100 : 3840}
                              value={draft.layoutSettings.wideMaxWidthValue}
                              onChange={(e) => {
                                const parsed = Number(e.target.value);
                                if (!Number.isFinite(parsed)) return;
                                updateDraft((p) => ({
                                  ...p,
                                  layoutSettings: {
                                    ...p.layoutSettings,
                                    wideMaxWidthValue: parsed,
                                  },
                                }));
                              }}
                              onBlur={() =>
                                updateDraft((p) => {
                                  const unit = p.layoutSettings.wideMaxWidthUnit;
                                  const raw = p.layoutSettings.wideMaxWidthValue;
                                  const clamped =
                                    unit === 'px'
                                      ? Math.min(3840, Math.max(960, Math.round(raw || 1600)))
                                      : Math.min(100, Math.max(50, Math.round(raw || 95)));
                                  return {
                                    ...p,
                                    layoutSettings: { ...p.layoutSettings, wideMaxWidthValue: clamped },
                                  };
                                })
                              }
                              className="w-full min-h-[40px] rounded-lg border border-zinc-300 dark:border-[#363b47] amoled:border-zinc-800 bg-zinc-50 dark:bg-[#2a2e37] amoled:bg-zinc-900 px-3 py-2 text-sm text-zinc-950 dark:text-zinc-100 focus:border-blue-600 focus:outline-none"
                            />
                          </div>

                          <div className="sm:col-span-4">
                            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                              Unit
                            </label>
                            <div className="flex items-center gap-1.5">
                              {(['%', 'px'] as WideMaxWidthUnit[]).map((unit) => {
                                const active = draft.layoutSettings.wideMaxWidthUnit === unit;
                                return (
                                  <button
                                    key={unit}
                                    type="button"
                                    onClick={() =>
                                      updateDraft((p) => ({
                                        ...p,
                                        layoutSettings: {
                                          ...p.layoutSettings,
                                          wideMaxWidthUnit: unit,
                                          wideMaxWidthValue:
                                            p.layoutSettings.wideMaxWidthUnit === unit
                                              ? p.layoutSettings.wideMaxWidthValue
                                              : unit === 'px'
                                              ? 1600
                                              : 95,
                                        },
                                      }))
                                    }
                                    className={`flex-1 min-h-[40px] rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                                      active
                                        ? 'border-blue-600 bg-blue-600 text-white'
                                        : 'border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-zinc-50 dark:bg-[#2a2e37] amoled:bg-zinc-900 text-zinc-700 dark:text-zinc-300'
                                    }`}
                                  >
                                    {unit === '%' ? 'Percent (%)' : 'Pixels (px)'}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="sm:col-span-3 flex flex-wrap gap-1.5">
                            {(draft.layoutSettings.wideMaxWidthUnit === '%'
                              ? [90, 95, 100]
                              : [1440, 1600, 1920]
                            ).map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() =>
                                  updateDraft((p) => ({
                                    ...p,
                                    layoutSettings: {
                                      ...p.layoutSettings,
                                      wideMaxWidthValue: preset,
                                    },
                                  }))
                                }
                                className="min-h-[34px] rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-zinc-50 dark:bg-[#2a2e37] amoled:bg-zinc-900 px-2.5 py-1 text-xs font-mono text-zinc-700 dark:text-zinc-300 hover:border-blue-500 cursor-pointer"
                              >
                                {preset}
                                {draft.layoutSettings.wideMaxWidthUnit}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Hero Metrics Strip */}
                  <div className="space-y-4 border-t border-zinc-200 dark:border-zinc-800 pt-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-display text-lg font-bold">Hero Highlights Strip</h3>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          Edit, add, hide, or remove columns shown directly under your Hero section.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const nextMetric: HeroMetricItem = {
                            id: `metric-${Date.now()}`,
                            label: 'New Column',
                            value: 'Value',
                            hidden: false,
                          };
                          updateDraft((p) => ({
                            ...p,
                            heroMetrics: [...p.heroMetrics, nextMetric],
                          }));
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-zinc-100 px-3 py-1.5 text-xs font-medium text-white dark:text-zinc-950 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add Column</span>
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {draft.heroMetrics.map((m) => (
                        <div
                          key={m.id}
                          className={`rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3.5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end ${
                            m.hidden ? 'opacity-60' : ''
                          }`}
                        >
                          <div className="sm:col-span-2">
                            <Field
                              label="Column Label"
                              value={m.label}
                              onChange={(v) =>
                                updateDraft((p) => ({
                                  ...p,
                                  heroMetrics: p.heroMetrics.map((x) =>
                                    x.id === m.id ? { ...x, label: v } : x
                                  ),
                                }))
                              }
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <Field
                              label="Column Value"
                              value={m.value}
                              onChange={(v) =>
                                updateDraft((p) => ({
                                  ...p,
                                  heroMetrics: p.heroMetrics.map((x) =>
                                    x.id === m.id ? { ...x, value: v } : x
                                  ),
                                }))
                              }
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <VisibilityButton
                              hidden={Boolean(m.hidden)}
                              onToggle={() =>
                                updateDraft((p) => ({
                                  ...p,
                                  heroMetrics: p.heroMetrics.map((x) =>
                                    x.id === m.id ? { ...x, hidden: !x.hidden } : x
                                  ),
                                }))
                              }
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateDraft((p) => ({
                                  ...p,
                                  heroMetrics: p.heroMetrics.filter((x) => x.id !== m.id),
                                }))
                              }
                              aria-label="Delete metric column"
                              className="min-h-[40px] px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Section Visibility Toggles */}
                  <div className="space-y-4 border-t border-zinc-200 dark:border-zinc-800 pt-6">
                    <div>
                      <h3 className="font-display text-lg font-bold">Section Visibility</h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Show or hide entire sections from your public portfolio without deleting their data.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {VISIBILITY_CONTROLS.map((item) => {
                        const visible = draft.sectionVisibility[item.key];
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() =>
                              updateDraft((p) => ({
                                ...p,
                                sectionVisibility: {
                                  ...p.sectionVisibility,
                                  [item.key]: !visible,
                                },
                              }))
                            }
                            className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                              visible
                                ? 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100'
                                : 'border-zinc-200/70 dark:border-zinc-800/70 bg-zinc-100 dark:bg-zinc-900/50 text-zinc-500 dark:text-zinc-400'
                            }`}
                          >
                            <span>{item.label}</span>
                            {visible ? (
                              <Eye className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
                            ) : (
                              <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Section Headings */}
                  <div className="space-y-4 border-t border-zinc-200 dark:border-zinc-800 pt-6">
                    <h3 className="font-display text-lg font-bold">Section Headings</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field
                        label="Projects Kicker"
                        value={draft.sectionCopy.projectsKicker}
                        onChange={(v) =>
                          updateDraft((p) => ({
                            ...p,
                            sectionCopy: { ...p.sectionCopy, projectsKicker: v },
                          }))
                        }
                      />
                      <Field
                        label="Resume Kicker"
                        value={draft.sectionCopy.resumeKicker}
                        onChange={(v) =>
                          updateDraft((p) => ({
                            ...p,
                            sectionCopy: { ...p.sectionCopy, resumeKicker: v },
                          }))
                        }
                      />
                    </div>
                    <Field
                      label="Projects Heading"
                      value={draft.sectionCopy.projectsHeading}
                      onChange={(v) =>
                        updateDraft((p) => ({
                          ...p,
                          sectionCopy: { ...p.sectionCopy, projectsHeading: v },
                        }))
                      }
                    />
                    <Field
                      label="Resume Heading"
                      value={draft.sectionCopy.resumeHeading}
                      onChange={(v) =>
                        updateDraft((p) => ({
                          ...p,
                          sectionCopy: { ...p.sectionCopy, resumeHeading: v },
                        }))
                      }
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field
                        label="Contact Kicker"
                        value={draft.sectionCopy.contactKicker}
                        onChange={(v) =>
                          updateDraft((p) => ({
                            ...p,
                            sectionCopy: { ...p.sectionCopy, contactKicker: v },
                          }))
                        }
                      />
                      <Field
                        label="Contact Heading"
                        value={draft.sectionCopy.contactHeading}
                        onChange={(v) =>
                          updateDraft((p) => ({
                            ...p,
                            sectionCopy: { ...p.sectionCopy, contactHeading: v },
                          }))
                        }
                      />
                    </div>
                    <TextAreaField
                      label="Contact Intro Paragraph"
                      rows={2}
                      value={draft.sectionCopy.contactIntro}
                      onChange={(v) =>
                        updateDraft((p) => ({
                          ...p,
                          sectionCopy: { ...p.sectionCopy, contactIntro: v },
                        }))
                      }
                    />
                  </div>

                  {/* SEO & AI Discovery (AIO) */}
                  <div className="space-y-4 border-t border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 pt-6">
                    <div>
                      <h3 className="font-display text-lg font-bold">SEO &amp; AI Discovery (AIO)</h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Leave fields blank to generate metadata, JSON-LD schema, and <code className="font-mono">/llm.txt</code> automatically from your live profile, projects, and skills.
                      </p>
                    </div>

                    <div className="rounded-xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 p-4 space-y-4">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                        <span className="font-medium text-zinc-700 dark:text-zinc-300">Live Endpoints:</span>
                        <a
                          href="/robots.txt"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          /robots.txt
                        </a>
                        <a
                          href="/llm.txt"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          /llm.txt
                        </a>
                        <a
                          href="/llms.txt"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          /llms.txt
                        </a>
                        <a
                          href="/sitemap.xml"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          /sitemap.xml
                        </a>
                      </div>

                      <Field
                        label="Custom SEO Title (optional, 30–60 chars recommended)"
                        value={draft.seo.metaTitle}
                        onChange={(v) =>
                          updateDraft((p) => ({
                            ...p,
                            seo: { ...p.seo, metaTitle: v },
                          }))
                        }
                      />

                      <TextAreaField
                        label="Custom Meta Description (optional, 120–160 chars recommended)"
                        rows={2}
                        value={draft.seo.metaDescription}
                        onChange={(v) =>
                          updateDraft((p) => ({
                            ...p,
                            seo: { ...p.seo, metaDescription: v },
                          }))
                        }
                      />

                      <Field
                        label="SEO Keywords (comma-separated, optional)"
                        value={draft.seo.keywords.join(', ')}
                        onChange={(v) =>
                          updateDraft((p) => ({
                            ...p,
                            seo: {
                              ...p.seo,
                              keywords: v
                                .split(',')
                                .map((k) => k.trim())
                                .filter(Boolean),
                            },
                          }))
                        }
                      />

                      <TextAreaField
                        label="AI Overview / AIO Bio Summary (for llm.txt & Schema.org, optional)"
                        rows={3}
                        value={draft.seo.aiSummary}
                        onChange={(v) =>
                          updateDraft((p) => ({
                            ...p,
                            seo: { ...p.seo, aiSummary: v },
                          }))
                        }
                      />

                      <div className="flex items-center justify-between gap-4 pt-1 border-t border-zinc-200/80 dark:border-[#323743] amoled:border-zinc-800">
                        <div>
                          <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                            Allow AI Search &amp; LLM Crawlers in robots.txt
                          </p>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            Controls GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, and Google-Extended.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft((p) => ({
                              ...p,
                              seo: {
                                ...p.seo,
                                allowAiCrawlers: !p.seo.allowAiCrawlers,
                              },
                            }))
                          }
                          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors shrink-0 cursor-pointer ${
                            draft.seo.allowAiCrawlers
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-zinc-200 dark:border-[#363b47] bg-zinc-100 dark:bg-[#2a2e37] text-zinc-700 dark:text-zinc-300'
                          }`}
                        >
                          {draft.seo.allowAiCrawlers ? 'Allowed' : 'Blocked'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* PROJECTS TAB */}
              {activeTab === 'projects' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Project List */}
                  <div className="lg:col-span-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-lg font-bold">All Projects</h3>
                      <button
                        type="button"
                        onClick={addProject}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-zinc-100 px-3 py-1.5 text-xs font-medium text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add Project</span>
                      </button>
                    </div>

                    <div className="divide-y divide-zinc-200 dark:divide-zinc-800 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
                      {draft.projects.map((proj, index) => {
                        const selected = editingProject?.id === proj.id;
                        return (
                          <div
                            key={proj.id}
                            className={`flex items-center justify-between gap-2 p-3 ${
                              selected ? 'bg-blue-50/60 dark:bg-blue-950/25' : ''
                            } ${proj.hidden ? 'opacity-60' : ''}`}
                          >
                            <button
                              type="button"
                              onClick={() => setEditingProjectId(proj.id)}
                              className="min-w-0 flex-1 text-left cursor-pointer"
                            >
                              <p className="truncate text-sm font-medium text-zinc-950 dark:text-zinc-100">
                                {proj.title} {proj.hidden ? '(Hidden)' : ''}
                              </p>
                              <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                                {proj.organization} · {proj.category}
                              </p>
                            </button>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  updateProjectField(proj.id, { hidden: !proj.hidden })
                                }
                                title={proj.hidden ? 'Show on site' : 'Hide from site'}
                                aria-label={proj.hidden ? `Show ${proj.title}` : `Hide ${proj.title}`}
                                className="p-1.5 rounded text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                              >
                                {proj.hidden ? (
                                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                                ) : (
                                  <Eye className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => moveProject(index, -1)}
                                disabled={index === 0}
                                aria-label="Move up"
                                className="p-1.5 rounded text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveProject(index, 1)}
                                disabled={index === draft.projects.length - 1}
                                aria-label="Move down"
                                className="p-1.5 rounded text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteProject(proj.id)}
                                aria-label={`Delete ${proj.title}`}
                                className="p-1.5 rounded text-zinc-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Active Project Editor */}
                  <div className="lg:col-span-7">
                    {editingProject ? (
                      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
                        <div className="flex items-center justify-between gap-3">
                          <h4 className="font-display text-base font-bold truncate">
                            Editing: {editingProject.title}
                          </h4>
                          <VisibilityButton
                            hidden={Boolean(editingProject.hidden)}
                            onToggle={() =>
                              updateProjectField(editingProject.id, {
                                hidden: !editingProject.hidden,
                              })
                            }
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <Field
                            label="Project Title"
                            value={editingProject.title}
                            onChange={(v) => updateProjectField(editingProject.id, { title: v })}
                          />
                          <Field
                            label="Organization / Context"
                            value={editingProject.organization}
                            onChange={(v) =>
                              updateProjectField(editingProject.id, { organization: v })
                            }
                          />

                          <div>
                            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                              Category
                            </label>
                            <select
                              value={editingProject.category}
                              onChange={(e) =>
                                updateProjectField(editingProject.id, {
                                  category: e.target.value as Exclude<ProjectCategory, 'All'>,
                                })
                              }
                              className="w-full min-h-[40px] rounded-lg border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
                            >
                              {PROJECT_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                              Visibility Label
                            </label>
                            <select
                              value={editingProject.visibility}
                              onChange={(e) =>
                                updateProjectField(editingProject.id, {
                                  visibility: e.target.value as ProjectVisibility,
                                })
                              }
                              className="w-full min-h-[40px] rounded-lg border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
                            >
                              {PROJECT_VISIBILITIES.map((vis) => (
                                <option key={vis} value={vis}>
                                  {vis}
                                </option>
                              ))}
                            </select>
                          </div>

                          <Field
                            label="Year / Period"
                            value={editingProject.year}
                            onChange={(v) => updateProjectField(editingProject.id, { year: v })}
                          />
                          <Field
                            label="Primary Language / Stack"
                            value={editingProject.primaryLanguage}
                            onChange={(v) =>
                              updateProjectField(editingProject.id, { primaryLanguage: v })
                            }
                          />
                        </div>

                        <TextAreaField
                          label="Short Summary (Card)"
                          rows={2}
                          value={editingProject.summary}
                          onChange={(v) => updateProjectField(editingProject.id, { summary: v })}
                        />

                        <TextAreaField
                          label="Full Description (Modal)"
                          rows={3}
                          value={editingProject.description}
                          onChange={(v) =>
                            updateProjectField(editingProject.id, { description: v })
                          }
                        />

                        <Field
                          label="Technologies (comma-separated)"
                          value={editingProject.stack.join(', ')}
                          onChange={(v) =>
                            updateProjectField(editingProject.id, {
                              stack: v
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean),
                            })
                          }
                        />

                        <TextAreaField
                          label="Key Highlights (one per line)"
                          rows={3}
                          value={editingProject.highlights.join('\n')}
                          onChange={(v) =>
                            updateProjectField(editingProject.id, {
                              highlights: v
                                .split('\n')
                                .map((s) => s.trim())
                                .filter(Boolean),
                            })
                          }
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <Field
                            label="Public GitHub Repo Name (optional)"
                            value={editingProject.repoName || ''}
                            onChange={(v) =>
                              updateProjectField(editingProject.id, {
                                repoName: v || undefined,
                              })
                            }
                          />
                          <Field
                            label="Public GitHub Repo URL (optional)"
                            value={editingProject.repoUrl || ''}
                            onChange={(v) =>
                              updateProjectField(editingProject.id, {
                                repoUrl: v || undefined,
                              })
                            }
                          />
                        </div>

                        <ImageEditorField
                          title="Project Cover Image"
                          sessionToken={sessionToken}
                          imageUrl={editingProject.imageUrl || ''}
                          imageAlt={editingProject.imageAlt || ''}
                          onChangeUrl={(v) =>
                            updateProjectField(editingProject.id, {
                              imageUrl: v || undefined,
                            })
                          }
                          onChangeAlt={(v) =>
                            updateProjectField(editingProject.id, {
                              imageAlt: v || undefined,
                            })
                          }
                        />
                      </div>
                    ) : (
                      <p className="text-sm text-zinc-500">Select or add a project to edit.</p>
                    )}
                  </div>
                </div>
              )}

              {/* EXPERIENCE TAB */}
              {activeTab === 'experience' && (
                <div className="max-w-3xl space-y-5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-lg font-bold">Work Experience</h3>
                    <button
                      type="button"
                      onClick={() => {
                        const nextExp: ExperienceItem = {
                          id: `exp-${Date.now()}`,
                          role: 'Software Developer',
                          organization: 'Company Name',
                          location: 'Remote',
                          period: '2025 — Present',
                          summary: 'Role overview and main responsibilities.',
                          deliverables: ['Delivered key application features'],
                          hidden: false,
                        };
                        updateDraft((p) => ({ ...p, experience: [nextExp, ...p.experience] }));
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-zinc-100 px-3 py-1.5 text-xs font-medium text-white dark:text-zinc-950 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add Role</span>
                    </button>
                  </div>

                  {draft.experience.map((exp) => (
                    <div
                      key={exp.id}
                      className={`rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4 ${
                        exp.hidden ? 'opacity-60' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display font-semibold">
                          {exp.role} {exp.hidden ? '(Hidden)' : ''}
                        </h4>
                        <div className="flex items-center gap-2">
                          <VisibilityButton
                            hidden={Boolean(exp.hidden)}
                            onToggle={() =>
                              updateDraft((p) => ({
                                ...p,
                                experience: p.experience.map((x) =>
                                  x.id === exp.id ? { ...x, hidden: !x.hidden } : x
                                ),
                              }))
                            }
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft((p) => ({
                                ...p,
                                experience: p.experience.filter((item) => item.id !== exp.id),
                              }))
                            }
                            className="text-xs text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Field
                          label="Role"
                          value={exp.role}
                          onChange={(v) =>
                            updateDraft((p) => ({
                              ...p,
                              experience: p.experience.map((x) =>
                                x.id === exp.id ? { ...x, role: v } : x
                              ),
                            }))
                          }
                        />
                        <Field
                          label="Organization"
                          value={exp.organization}
                          onChange={(v) =>
                            updateDraft((p) => ({
                              ...p,
                              experience: p.experience.map((x) =>
                                x.id === exp.id ? { ...x, organization: v } : x
                              ),
                            }))
                          }
                        />
                        <Field
                          label="Location"
                          value={exp.location}
                          onChange={(v) =>
                            updateDraft((p) => ({
                              ...p,
                              experience: p.experience.map((x) =>
                                x.id === exp.id ? { ...x, location: v } : x
                              ),
                            }))
                          }
                        />
                        <Field
                          label="Period"
                          value={exp.period}
                          onChange={(v) =>
                            updateDraft((p) => ({
                              ...p,
                              experience: p.experience.map((x) =>
                                x.id === exp.id ? { ...x, period: v } : x
                              ),
                            }))
                          }
                        />
                      </div>

                      <TextAreaField
                        label="Summary"
                        rows={2}
                        value={exp.summary}
                        onChange={(v) =>
                          updateDraft((p) => ({
                            ...p,
                            experience: p.experience.map((x) =>
                              x.id === exp.id ? { ...x, summary: v } : x
                            ),
                          }))
                        }
                      />

                      <TextAreaField
                        label="Bullet Points (one per line)"
                        rows={4}
                        value={exp.deliverables.join('\n')}
                        onChange={(v) =>
                          updateDraft((p) => ({
                            ...p,
                            experience: p.experience.map((x) =>
                              x.id === exp.id
                                ? {
                                    ...x,
                                    deliverables: v
                                      .split('\n')
                                      .map((s) => s.trim())
                                      .filter(Boolean),
                                  }
                                : x
                            ),
                          }))
                        }
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* EDUCATION & CERTS TAB */}
              {activeTab === 'education' && (
                <div className="max-w-3xl space-y-8">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-lg font-bold">Education</h3>
                      <button
                        type="button"
                        onClick={() => {
                          const nextEdu: EducationItem = {
                            id: `edu-${Date.now()}`,
                            degree: 'Degree / Diploma',
                            institution: 'Institution Name',
                            period: '2022 — 2026',
                            hidden: false,
                          };
                          updateDraft((p) => ({ ...p, education: [nextEdu, ...p.education] }));
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-zinc-100 px-3 py-1.5 text-xs font-medium text-white dark:text-zinc-950 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add Education</span>
                      </button>
                    </div>

                    {draft.education.map((edu) => (
                      <div
                        key={edu.id}
                        className={`rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-3 ${
                          edu.hidden ? 'opacity-60' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-zinc-500">
                            {edu.hidden ? 'Hidden from public CV' : 'Visible'}
                          </span>
                          <div className="flex items-center gap-2">
                            <VisibilityButton
                              hidden={Boolean(edu.hidden)}
                              onToggle={() =>
                                updateDraft((p) => ({
                                  ...p,
                                  education: p.education.map((x) =>
                                    x.id === edu.id ? { ...x, hidden: !x.hidden } : x
                                  ),
                                }))
                              }
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateDraft((p) => ({
                                  ...p,
                                  education: p.education.filter((x) => x.id !== edu.id),
                                }))
                              }
                              className="text-xs text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <Field
                            label="Degree"
                            value={edu.degree}
                            onChange={(v) =>
                              updateDraft((p) => ({
                                ...p,
                                education: p.education.map((x) =>
                                  x.id === edu.id ? { ...x, degree: v } : x
                                ),
                              }))
                            }
                          />
                          <Field
                            label="Institution"
                            value={edu.institution}
                            onChange={(v) =>
                              updateDraft((p) => ({
                                ...p,
                                education: p.education.map((x) =>
                                  x.id === edu.id ? { ...x, institution: v } : x
                                ),
                              }))
                            }
                          />
                          <Field
                            label="Period"
                            value={edu.period}
                            onChange={(v) =>
                              updateDraft((p) => ({
                                ...p,
                                education: p.education.map((x) =>
                                  x.id === edu.id ? { ...x, period: v } : x
                                ),
                              }))
                            }
                          />
                          <Field
                            label="Notes (optional)"
                            value={edu.notes || ''}
                            onChange={(v) =>
                              updateDraft((p) => ({
                                ...p,
                                education: p.education.map((x) =>
                                  x.id === edu.id ? { ...x, notes: v || undefined } : x
                                ),
                              }))
                            }
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-lg font-bold">Certificates</h3>
                      <button
                        type="button"
                        onClick={() => {
                          const nextCert: CertificateItem = {
                            id: `cert-${Date.now()}`,
                            title: 'New Certificate',
                            subtitle: 'Issuing organization or course',
                            date: '2026',
                            hidden: false,
                          };
                          updateDraft((p) => ({
                            ...p,
                            certificates: [nextCert, ...p.certificates],
                          }));
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-zinc-100 px-3 py-1.5 text-xs font-medium text-white dark:text-zinc-950 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add Certificate</span>
                      </button>
                    </div>

                    {draft.certificates.map((cert) => (
                      <div
                        key={cert.id}
                        className={`rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end ${
                          cert.hidden ? 'opacity-60' : ''
                        }`}
                      >
                        <Field
                          label="Title"
                          value={cert.title}
                          onChange={(v) =>
                            updateDraft((p) => ({
                              ...p,
                              certificates: p.certificates.map((x) =>
                                x.id === cert.id ? { ...x, title: v } : x
                              ),
                            }))
                          }
                        />
                        <div className="sm:col-span-2">
                          <Field
                            label="Subtitle"
                            value={cert.subtitle}
                            onChange={(v) =>
                              updateDraft((p) => ({
                                ...p,
                                certificates: p.certificates.map((x) =>
                                  x.id === cert.id ? { ...x, subtitle: v } : x
                                ),
                              }))
                            }
                          />
                        </div>
                        <Field
                          label="Date"
                          value={cert.date}
                          onChange={(v) =>
                            updateDraft((p) => ({
                              ...p,
                              certificates: p.certificates.map((x) =>
                                x.id === cert.id ? { ...x, date: v } : x
                              ),
                            }))
                          }
                        />
                        <div className="flex items-center gap-2">
                          <VisibilityButton
                            hidden={Boolean(cert.hidden)}
                            onToggle={() =>
                              updateDraft((p) => ({
                                ...p,
                                certificates: p.certificates.map((x) =>
                                  x.id === cert.id ? { ...x, hidden: !x.hidden } : x
                                ),
                              }))
                            }
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft((p) => ({
                                ...p,
                                certificates: p.certificates.filter((x) => x.id !== cert.id),
                              }))
                            }
                            aria-label="Remove certificate"
                            className="min-h-[40px] px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SKILLS TAB */}
              {activeTab === 'skills' && (
                <div className="max-w-3xl space-y-5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-lg font-bold">Technical Skill Groups</h3>
                    <button
                      type="button"
                      onClick={() => {
                        const nextGroup: SkillGroup = {
                          id: `sg-${Date.now()}`,
                          group: 'New Skill Group',
                          items: [{ name: 'Tool or Language', context: 'Primary application' }],
                          hidden: false,
                        };
                        updateDraft((p) => ({ ...p, skillGroups: [...p.skillGroups, nextGroup] }));
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-zinc-100 px-3 py-1.5 text-xs font-medium text-white dark:text-zinc-950 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add Group</span>
                    </button>
                  </div>

                  {draft.skillGroups.map((sg) => (
                    <div
                      key={sg.id}
                      className={`rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4 ${
                        sg.hidden ? 'opacity-60' : ''
                      }`}
                    >
                      <div className="flex items-end justify-between gap-3">
                        <div className="flex-1">
                          <Field
                            label="Group Heading"
                            value={sg.group}
                            onChange={(v) =>
                              updateDraft((p) => ({
                                ...p,
                                skillGroups: p.skillGroups.map((x) =>
                                  x.id === sg.id ? { ...x, group: v } : x
                                ),
                              }))
                            }
                          />
                        </div>
                        <VisibilityButton
                          hidden={Boolean(sg.hidden)}
                          onToggle={() =>
                            updateDraft((p) => ({
                              ...p,
                              skillGroups: p.skillGroups.map((x) =>
                                x.id === sg.id ? { ...x, hidden: !x.hidden } : x
                              ),
                            }))
                          }
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft((p) => ({
                              ...p,
                              skillGroups: p.skillGroups.filter((x) => x.id !== sg.id),
                            }))
                          }
                          className="min-h-[40px] px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs text-red-600 dark:text-red-400 cursor-pointer"
                        >
                          Remove Group
                        </button>
                      </div>

                      <div className="space-y-2.5">
                        {sg.items.map((item, idx) => (
                          <div
                            key={idx}
                            className={`grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-end ${
                              item.hidden ? 'opacity-60' : ''
                            }`}
                          >
                            <div className="sm:col-span-2">
                              <Field
                                label="Skill"
                                value={item.name}
                                onChange={(v) =>
                                  updateDraft((p) => ({
                                    ...p,
                                    skillGroups: p.skillGroups.map((x) =>
                                      x.id === sg.id
                                        ? {
                                            ...x,
                                            items: x.items.map((it, i) =>
                                              i === idx ? { ...it, name: v } : it
                                            ),
                                          }
                                        : x
                                    ),
                                  }))
                                }
                              />
                            </div>
                            <div className="sm:col-span-3">
                              <Field
                                label="Context"
                                value={item.context}
                                onChange={(v) =>
                                  updateDraft((p) => ({
                                    ...p,
                                    skillGroups: p.skillGroups.map((x) =>
                                      x.id === sg.id
                                        ? {
                                            ...x,
                                            items: x.items.map((it, i) =>
                                              i === idx ? { ...it, context: v } : it
                                            ),
                                          }
                                        : x
                                    ),
                                  }))
                                }
                              />
                            </div>
                            <div className="flex items-center gap-1.5">
                              <VisibilityButton
                                hidden={Boolean(item.hidden)}
                                onToggle={() =>
                                  updateDraft((p) => ({
                                    ...p,
                                    skillGroups: p.skillGroups.map((x) =>
                                      x.id === sg.id
                                        ? {
                                            ...x,
                                            items: x.items.map((it, i) =>
                                              i === idx ? { ...it, hidden: !it.hidden } : it
                                            ),
                                          }
                                        : x
                                    ),
                                  }))
                                }
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateDraft((p) => ({
                                    ...p,
                                    skillGroups: p.skillGroups.map((x) =>
                                      x.id === sg.id
                                        ? { ...x, items: x.items.filter((_, i) => i !== idx) }
                                        : x
                                    ),
                                  }))
                                }
                                aria-label="Delete skill item"
                                className="min-h-[40px] px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft((p) => ({
                              ...p,
                              skillGroups: p.skillGroups.map((x) =>
                                x.id === sg.id
                                  ? { ...x, items: [...x.items, { name: '', context: '' }] }
                                  : x
                              ),
                            }))
                          }
                          className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          + Add Skill Item
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* CONTACT & INBOX TAB */}
              {activeTab === 'contact' && (
                <div className="max-w-3xl space-y-8">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-lg font-bold">Contact Channels</h3>
                      <button
                        type="button"
                        onClick={() => {
                          const nextCh: ContactChannel = {
                            id: `ch-${Date.now()}`,
                            label: 'Website',
                            handle: 'example.com',
                            href: 'https://example.com',
                            external: true,
                            hidden: false,
                          };
                          updateDraft((p) => ({
                            ...p,
                            contactChannels: [...p.contactChannels, nextCh],
                          }));
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-zinc-100 px-3 py-1.5 text-xs font-medium text-white dark:text-zinc-950 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add Channel</span>
                      </button>
                    </div>

                    {draft.contactChannels.map((ch) => (
                      <div
                        key={ch.id}
                        className={`rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end ${
                          ch.hidden ? 'opacity-60' : ''
                        }`}
                      >
                        <Field
                          label="Label"
                          value={ch.label}
                          onChange={(v) =>
                            updateDraft((p) => ({
                              ...p,
                              contactChannels: p.contactChannels.map((x) =>
                                x.id === ch.id ? { ...x, label: v } : x
                              ),
                            }))
                          }
                        />
                        <Field
                          label="Display Handle"
                          value={ch.handle}
                          onChange={(v) =>
                            updateDraft((p) => ({
                              ...p,
                              contactChannels: p.contactChannels.map((x) =>
                                x.id === ch.id ? { ...x, handle: v } : x
                              ),
                            }))
                          }
                        />
                        <div className="sm:col-span-2">
                          <Field
                            label="Link URL"
                            value={ch.href}
                            onChange={(v) =>
                              updateDraft((p) => ({
                                ...p,
                                contactChannels: p.contactChannels.map((x) =>
                                  x.id === ch.id ? { ...x, href: v } : x
                                ),
                              }))
                            }
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <VisibilityButton
                            hidden={Boolean(ch.hidden)}
                            onToggle={() =>
                              updateDraft((p) => ({
                                ...p,
                                contactChannels: p.contactChannels.map((x) =>
                                  x.id === ch.id ? { ...x, hidden: !x.hidden } : x
                                ),
                              }))
                            }
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft((p) => ({
                                ...p,
                                contactChannels: p.contactChannels.filter((x) => x.id !== ch.id),
                              }))
                            }
                            aria-label="Remove contact channel"
                            className="min-h-[40px] px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Inbox */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-lg font-bold">
                        Contact Form Inbox ({inquiries.length})
                      </h3>
                      {inquiries.length > 0 && (
                        <button
                          type="button"
                          onClick={() => void handleClearInquiries()}
                          className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                        >
                          Clear All Messages
                        </button>
                      )}
                    </div>

                    {inquiriesLoading ? (
                      <p className="text-sm text-zinc-500">Loading inbox...</p>
                    ) : inquiries.length === 0 ? (
                      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-6 text-sm text-zinc-500 dark:text-zinc-400">
                        No contact form submissions yet.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {inquiries.map((inq) => (
                          <div
                            key={inq.id}
                            className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-2"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                                  {inq.subject}
                                </p>
                                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                  {inq.name} · {inq.email} · {inq.submittedAt}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleDeleteInquiry(inq.id)}
                                aria-label="Delete message"
                                className="p-1.5 rounded text-zinc-400 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                            <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                              {inq.message}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* BACKUP & DATABASE TAB */}
              {activeTab === 'backup' && (
                <div className="max-w-2xl space-y-6">
                  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-6 space-y-4">
                    <h3 className="font-display text-lg font-bold">Database &amp; Backups</h3>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      Active backend engine: <strong className="text-zinc-900 dark:text-zinc-100">{engineLabel(storageEngine)}</strong>.
                      When running in cloud preview where a private PC or LAN database is not publicly exposed, the server automatically uses its built-in NoSQL store (<code className="font-mono text-xs">data/</code>). When deployed on your PC or private hosting with <code className="font-mono text-xs">MYSQL_HOST</code> or <code className="font-mono text-xs">MONGODB_URI</code> reachable, it connects and creates tables automatically.
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={handleExportJson}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-2 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                      >
                        <Download className="h-4 w-4" aria-hidden="true" />
                        <span>Export JSON Backup</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleExportMysqlSql}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-2 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                      >
                        <Download className="h-4 w-4" aria-hidden="true" />
                        <span>Export MySQL Seed (.sql)</span>
                      </button>

                      <label className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-2 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer">
                        <Upload className="h-4 w-4" aria-hidden="true" />
                        <span>Import JSON Backup</span>
                        <input
                          type="file"
                          accept="application/json,.json"
                          onChange={handleImportJson}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-6 space-y-4">
                    <h4 className="font-display text-base font-bold">Reset to Default CV Data</h4>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                      Restores your initial CV profile, projects, experience, and skills.
                    </p>

                    {!confirmReset ? (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-red-200 dark:border-red-900/60 px-4 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        <span>Reset Portfolio Data</span>
                      </button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => void handleResetDefaults()}
                          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-red-600 hover:bg-red-700 px-4 py-2 text-xs font-medium text-white cursor-pointer"
                        >
                          Confirm Reset
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="inline-flex min-h-[40px] items-center rounded-lg border border-zinc-200 dark:border-zinc-800 px-4 py-2 text-xs font-medium cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function VisibilityButton({
  hidden,
  onToggle,
}: {
  hidden: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      title={hidden ? 'Hidden — click to show' : 'Visible — click to hide'}
      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors shrink-0 cursor-pointer ${
        hidden
          ? 'border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400'
          : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900'
      }`}
    >
      {hidden ? (
        <>
          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Hidden</span>
        </>
      ) : (
        <>
          <Eye className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <span>Visible</span>
        </>
      )}
    </button>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
        {label}
      </label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full min-h-[40px] rounded-lg border border-zinc-300 dark:border-[#363b47] amoled:border-zinc-800 bg-zinc-50 dark:bg-[#2a2e37] amoled:bg-zinc-900 px-3 py-2 text-base sm:text-sm text-zinc-950 dark:text-zinc-100 focus:border-blue-600 focus:outline-none"
      />
    </div>
  );
}

function TextAreaField({
  label,
  value,
  rows,
  onChange,
}: {
  label: string;
  value: string;
  rows: number;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
        {label}
      </label>
      <textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-zinc-300 dark:border-[#363b47] amoled:border-zinc-800 bg-zinc-50 dark:bg-[#2a2e37] amoled:bg-zinc-900 px-3 py-2 text-base sm:text-sm text-zinc-950 dark:text-zinc-100 focus:border-blue-600 focus:outline-none resize-y"
      />
    </div>
  );
}

function ImageEditorField({
  title,
  sessionToken,
  imageUrl,
  imageAlt,
  onChangeUrl,
  onChangeAlt,
}: {
  title: string;
  sessionToken: string | null;
  imageUrl: string;
  imageAlt: string;
  onChangeUrl: (url: string) => void;
  onChangeAlt: (alt: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);

    if (file.size > 3 * 1024 * 1024) {
      setUploadError('Please select an image smaller than 3 MB.');
      e.target.value = '';
      return;
    }

    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/uploads', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
        },
        body: JSON.stringify({
          filename: file.name,
          contentBase64: dataUrl,
        }),
      });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        setUploadError(json.error || 'Image upload failed.');
        return;
      }
      onChangeUrl(json.url);
    } catch {
      setUploadError('Unable to upload image right now.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40 p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
          <ImageIcon className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <span>{title}</span>
        </span>

        <div className="flex items-center gap-2">
          <label className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-zinc-100 px-3 py-1 text-xs font-medium text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{uploading ? 'Uploading...' : 'Upload Image'}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={uploading}
              onChange={(e) => void handleFileChange(e)}
              className="sr-only"
            />
          </label>

          {imageUrl && (
            <button
              type="button"
              onClick={() => onChangeUrl('')}
              className="inline-flex min-h-[34px] items-center rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
            >
              Remove
            </button>
          )}
        </div>
      </div>

      {imageUrl && (
        <div className="relative h-36 w-full overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900">
          <img
            src={imageUrl}
            alt={imageAlt || title}
            className="h-full w-full object-cover"
          />
        </div>
      )}

      {uploadError && (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          {uploadError}
        </p>
      )}

      <div>
        <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
          Cover Visual Preset
        </label>
        <select
          value={
            PRESET_IMAGES.some((img) => img.value === imageUrl)
              ? imageUrl
              : '__custom__'
          }
          onChange={(e) => {
            if (e.target.value !== '__custom__') {
              onChangeUrl(e.target.value);
            }
          }}
          className="w-full min-h-[40px] rounded-lg border border-zinc-300 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-950 dark:text-zinc-100"
        >
          {PRESET_IMAGES.map((img) => (
            <option key={img.label} value={img.value}>
              {img.label}
            </option>
          ))}
          <option value="__custom__">Uploaded / Custom Image URL</option>
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field
          label="Image Path or HTTPS URL"
          value={imageUrl}
          onChange={onChangeUrl}
        />
        <Field
          label="Image Alt Text"
          value={imageAlt}
          onChange={onChangeAlt}
        />
      </div>
    </div>
  );
}
