import { ChangeEvent, Dispatch, SetStateAction, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Coffee,
  Copy,
  Database,
  Download,
  Eye,
  EyeOff,
  Github,
  Heart,
  Info,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  Rocket,
  RotateCcw,
  Save,
  Star,
  Trash2,
  Undo2,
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
  type SkillGroup,
  type SubmittedInquiry,
  type SupportLinksPlacement,
  type WideMaxWidthUnit,
} from '../data/portfolioData';
import { getDisplayAccountLabel, type AuthState, type OAuthUserSummary } from '../utils/auth';
import {
  Field,
  ImageEditorField,
  PROJECT_CATEGORIES,
  PROJECT_VISIBILITIES,
  TextAreaField,
  VISIBILITY_CONTROLS,
  VisibilityButton,
  engineLabel,
} from './admin/AdminFields';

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
  | 'hero'
  | 'experience'
  | 'projects'
  | 'education'
  | 'certifications'
  | 'skills'
  | 'contact'
  | 'layout'
  | 'seo'
  | 'inbox'
  | 'backup'
  | 'about';

type ConfirmPromptKind = 'discard' | 'close' | 'logout' | null;

const MAX_UNDO_STEPS = 60;
const TYPING_COALESCE_MS = 700;
const TEMPLATE_REPO_URL = 'https://github.com/saad1430/portfolio';
const TEMPLATE_AUTHOR_GITHUB = 'https://github.com/saad1430';
const VERCEL_DEPLOY_URL =
  'https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fsaad1430%2Fportfolio';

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
  const [activeTab, setActiveTab] = useState<AdminTab>('profile');
  const [draft, setDraft] = useState<PortfolioDatabase>(data);
  const [history, setHistory] = useState<PortfolioDatabase[]>([]);
  const [dirty, setDirty] = useState(false);

  const savedSnapshotRef = useRef<string>(JSON.stringify(data));
  const lastEditMetaRef = useRef<{ key: string | null; ts: number }>({ key: null, ts: 0 });

  // OAuth UI state
  const [connectingProvider, setConnectingProvider] = useState<'github' | 'google' | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [copiedCallback, setCopiedCallback] = useState(false);
  const [checkingConfig, setCheckingConfig] = useState(false);
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const pendingNonceRef = useRef<string | null>(null);

  // Save / Status / Dialog feedback
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmClearInbox, setConfirmClearInbox] = useState(false);
  const [showSqlExportDialog, setShowSqlExportDialog] = useState(false);
  const [confirmPrompt, setConfirmPrompt] = useState<ConfirmPromptKind>(null);

  // Selected project for inline editing
  const [editingProjectId, setEditingProjectId] = useState<string | null>(
    data.projects[0]?.id || null
  );

  // Inquiries inbox
  const [inquiries, setInquiries] = useState<SubmittedInquiry[]>([]);
  const [inquiriesLoading, setInquiriesLoading] = useState(false);

  const isOwnerSession = authStatus.authenticated && authStatus.isOwner;
  const isVisitorSession = authStatus.authenticated && !authStatus.isOwner;

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const refreshAuthStatus = onRefreshAuthStatus;
  const setAuthStatus = onSetAuthStatus;

  const resetEditorToSaved = useCallback((source: PortfolioDatabase) => {
    const normalized = normalizePortfolioData(source);
    savedSnapshotRef.current = JSON.stringify(normalized);
    lastEditMetaRef.current = { key: null, ts: 0 };
    setDraft(normalized);
    setHistory([]);
    setDirty(false);
    setSaveError(null);
    setConfirmPrompt(null);
    setConfirmReset(false);
  }, []);

  const requestCloseModal = useCallback(() => {
    if (isOwnerSession && dirty) {
      setConfirmPrompt('close');
      return;
    }
    setConfirmPrompt(null);
    setShowSqlExportDialog(false);
    setConfirmReset(false);
    setConfirmClearInbox(false);
    onClose();
  }, [dirty, isOwnerSession, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    savedSnapshotRef.current = JSON.stringify(normalizePortfolioData(data));
    lastEditMetaRef.current = { key: null, ts: 0 };
    setDraft(data);
    setHistory([]);
    setDirty(false);
    setSaveMessage(null);
    setSaveError(null);
    setConfirmPrompt(null);
    setShowSqlExportDialog(false);
    setConfirmReset(false);
    setConfirmClearInbox(false);
  }, [isOpen, data]);

  // Warn user before closing or refreshing the browser tab with unsaved changes
  useEffect(() => {
    if (!isOpen || !isOwnerSession || !dirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isOpen, isOwnerSession, dirty]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmPrompt) {
          setConfirmPrompt(null);
        } else if (showSqlExportDialog) {
          setShowSqlExportDialog(false);
        } else {
          requestCloseModal();
        }
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, confirmPrompt, showSqlExportDialog, requestCloseModal]);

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

  const updateDraft = (
    updater: (prev: PortfolioDatabase) => PortfolioDatabase,
    historyKey?: string
  ) => {
    setDraft((prev) => {
      const next = updater(prev);
      const prevJson = JSON.stringify(prev);
      const nextJson = JSON.stringify(next);
      if (prevJson === nextJson) {
        return prev;
      }

      const now = Date.now();
      const shouldCoalesce =
        Boolean(historyKey) &&
        lastEditMetaRef.current.key === historyKey &&
        now - lastEditMetaRef.current.ts < TYPING_COALESCE_MS;

      if (!shouldCoalesce) {
        setHistory((prevHistory) => [...prevHistory.slice(-(MAX_UNDO_STEPS - 1)), prev]);
      }
      lastEditMetaRef.current = { key: historyKey ?? null, ts: now };
      setDirty(nextJson !== savedSnapshotRef.current);
      setSaveMessage(null);
      setSaveError(null);
      return next;
    });
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    lastEditMetaRef.current = { key: null, ts: 0 };
    setDraft(previous);
    setDirty(JSON.stringify(previous) !== savedSnapshotRef.current);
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

  const executeLogout = async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: sessionToken ? { Authorization: `Bearer ${sessionToken}` } : undefined,
      });
    } finally {
      onSetSessionToken(null);
      setConfirmPrompt(null);
      resetEditorToSaved(data);
      setAuthStatus((prev) => ({ ...prev, authenticated: false, isOwner: false, user: null }));
    }
  };

  const handleLogoutClick = () => {
    if (isOwnerSession && dirty) {
      setConfirmPrompt('logout');
      return;
    }
    void executeLogout();
  };

  const persistPortfolio = async (payload: PortfolioDatabase): Promise<boolean> => {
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
        return false;
      }

      const json = await res.json();
      if (!res.ok || !json.portfolio) {
        setSaveError(json.error || 'Failed to save changes.');
        return false;
      }

      const normalized = normalizePortfolioData(json.portfolio);
      onDataSaved(normalized);
      savedSnapshotRef.current = JSON.stringify(normalized);
      lastEditMetaRef.current = { key: null, ts: 0 };
      setDraft(normalized);
      setHistory([]);
      setDirty(false);
      setSaveMessage('Saved');
      return true;
    } catch {
      setSaveError('Network error while saving changes.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDiscardAction = () => {
    const kind = confirmPrompt;
    resetEditorToSaved(data);
    setSaveMessage('Changes discarded');
    if (kind === 'close') {
      onClose();
    } else if (kind === 'logout') {
      void executeLogout();
    }
  };

  const handleSaveAndProceed = async () => {
    const kind = confirmPrompt;
    const ok = await persistPortfolio(draft);
    if (!ok) return;
    setConfirmPrompt(null);
    if (kind === 'close') {
      onClose();
    } else if (kind === 'logout') {
      await executeLogout();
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
        resetEditorToSaved(normalized);
        setSaveMessage('Restored default template');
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

  const handleExportMysqlSql = (includeData: boolean) => {
    const sqlLines = [
      '-- Developer Portfolio Database Schema (MySQL)',
      includeData
        ? '-- Export mode: Schema + Portfolio Data & Inquiries'
        : '-- Export mode: Empty Database Schema Only',
      '',
      'CREATE TABLE IF NOT EXISTS portfolio_documents (',
      '  doc_key VARCHAR(64) PRIMARY KEY,',
      '  payload LONGTEXT NOT NULL,',
      '  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP',
      ');',
      '',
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
      'CREATE TABLE IF NOT EXISTS uploaded_assets (',
      '  id VARCHAR(64) PRIMARY KEY,',
      '  filename VARCHAR(180) NOT NULL,',
      '  mime VARCHAR(64) NOT NULL,',
      '  data LONGBLOB NOT NULL,',
      '  created_at BIGINT NOT NULL',
      ');',
      '',
      'CREATE TABLE IF NOT EXISTS auth_sessions (',
      '  token_hash CHAR(64) PRIMARY KEY,',
      '  user_json TEXT NOT NULL,',
      '  expires_at BIGINT NOT NULL,',
      '  created_at BIGINT NOT NULL',
      ');',
    ];

    if (includeData) {
      sqlLines.push(
        '',
        `INSERT INTO portfolio_documents (doc_key, payload) VALUES ('main', ${escapeSqlString(
          JSON.stringify(draft)
        )}) ON DUPLICATE KEY UPDATE payload = VALUES(payload);`
      );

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
    }

    const blob = new Blob([sqlLines.join('\n')], { type: 'application/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = includeData ? 'portfolio-mysql-with-data.sql' : 'portfolio-mysql-schema.sql';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setShowSqlExportDialog(false);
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
      setConfirmClearInbox(false);
    }
  };

  const editingProject =
    draft.projects.find((p) => p.id === editingProjectId) || draft.projects[0] || null;

  const updateProjectField = (
    id: string,
    patch: Partial<ProjectItem>,
    historyKey?: string
  ) => {
    updateDraft(
      (prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      }),
      historyKey
    );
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

  const moveExperience = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= draft.experience.length) return;
    updateDraft((prev) => {
      const next = [...prev.experience];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, experience: next };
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

  const versionLabel = authStatus.commitId
    ? `v${authStatus.appVersion || '1.0.0'} · ${authStatus.commitId}`
    : `v${authStatus.appVersion || '1.0.0'}`;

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
    ? TEMPLATE_REPO_URL
    : githubProfileUrl
    ? `${githubProfileUrl.replace(/\/+$/, '')}?tab=repositories`
    : TEMPLATE_REPO_URL;
  const visitorPatreonUrl =
    data.supportLinks?.patreonUrl && /^https?:\/\//i.test(data.supportLinks.patreonUrl.trim())
      ? data.supportLinks.patreonUrl.trim()
      : '';
  const visitorKofiUrl =
    data.supportLinks?.kofiUrl && /^https?:\/\//i.test(data.supportLinks.kofiUrl.trim())
      ? data.supportLinks.kofiUrl.trim()
      : '';
  const visitorVercelUrl = /^https:\/\/github\.com\/[^/]+\/[^/?#]+/i.test(rawStarRepoUrl)
    ? `https://vercel.com/new/clone?repository-url=${encodeURIComponent(rawStarRepoUrl)}`
    : VERCEL_DEPLOY_URL;

  const sidebarTabs: { id: AdminTab; label: string; count?: number }[] = [
    { id: 'profile', label: 'Profile' },
    { id: 'hero', label: 'Hero' },
    { id: 'experience', label: 'Experience', count: draft.experience.length },
    { id: 'projects', label: 'Projects', count: draft.projects.length },
    { id: 'education', label: 'Education', count: draft.education.length },
    { id: 'certifications', label: 'Certifications', count: draft.certificates.length },
    { id: 'skills', label: 'Technical Skills', count: draft.skillGroups.length },
    { id: 'contact', label: 'Contact Info', count: draft.contactChannels.length },
    { id: 'layout', label: 'Website Layout' },
    { id: 'seo', label: 'SEO / AIO' },
    { id: 'inbox', label: 'Contact Inbox', count: inquiries.length },
    { id: 'backup', label: 'Backup / Import' },
    { id: 'about', label: 'About' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={dialogTitle}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          requestCloseModal();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/75 backdrop-blur-sm p-2 sm:p-6"
    >
      <div
        className={`relative flex w-full flex-col overflow-hidden rounded-2xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-zinc-50 dark:bg-[#1a1c20] amoled:bg-black text-zinc-950 dark:text-zinc-100 shadow-2xl ${
          isOwnerSession
            ? 'h-full max-h-[92vh] max-w-6xl'
            : needsSetup
            ? 'max-h-[92vh] max-w-lg'
            : 'max-h-[92vh] max-w-md'
        }`}
      >
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-black px-4 sm:px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight truncate">
              {dialogTitle}
            </h2>
            {isOwnerSession && authStatus.user && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                <span className="font-mono text-[11px] text-zinc-600 dark:text-zinc-300">
                  {versionLabel}
                </span>
                {` · ${authStatus.user.provider === 'github' ? 'GitHub' : 'Google'} (${
                  authStatus.user.email || authStatus.user.handle
                }) · ${engineLabel(storageEngine)}`}
                {dirty ? ' · Unsaved changes' : ''}
              </p>
            )}
            {isVisitorSession && authStatus.user && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {`Signed in via ${authStatus.user.provider === 'github' ? 'GitHub' : 'Google'}`}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isOwnerSession && (
              <>
                {saveMessage && !dirty && (
                  <span className="hidden lg:inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 mr-1">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    {saveMessage}
                  </span>
                )}

                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={history.length === 0 || saving}
                  title={history.length > 0 ? `Undo last change (${history.length} available)` : 'Nothing to undo'}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-white dark:bg-[#2a2e37] amoled:bg-zinc-900 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-[#333843] disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Undo</span>
                  {history.length > 0 && (
                    <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                      ({history.length})
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmPrompt('discard')}
                  disabled={!dirty || saving}
                  title="Discard all unsaved changes"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-white dark:bg-[#2a2e37] amoled:bg-zinc-900 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:border-red-300 hover:text-red-600 dark:hover:border-red-800 dark:hover:text-red-400 disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Discard</span>
                </button>

                <button
                  type="button"
                  onClick={() => void persistPortfolio(draft)}
                  disabled={saving || !dirty}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-3 sm:px-4 py-1.5 text-xs font-medium text-white transition-colors cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{saving ? 'Saving...' : 'Save'}</span>
                </button>
              </>
            )}

            {authStatus.authenticated && (
              <button
                type="button"
                onClick={handleLogoutClick}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-white dark:bg-[#2a2e37] amoled:bg-zinc-900 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-[#333843] amoled:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            )}

            <button
              type="button"
              onClick={requestCloseModal}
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
                    Step 2 of 2 · Add OAuth Client ID &amp; Secret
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
              Welcome! Portfolio editing is reserved for {data.profile.name}. You can jump straight
              to their GitHub, star the repository, or autofill the contact form with your account
              details.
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

              {visitorPatreonUrl && (
                <a
                  href={visitorPatreonUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full min-h-[46px] items-center justify-between gap-2.5 rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 hover:bg-zinc-100 dark:hover:bg-[#2c313b] px-4 py-2.5 text-sm font-medium text-zinc-900 dark:text-zinc-100 transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Heart className="h-4 w-4 text-rose-500 shrink-0" aria-hidden="true" />
                    <span>Support on Patreon</span>
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-zinc-400 shrink-0" aria-hidden="true" />
                </a>
              )}

              {visitorKofiUrl && (
                <a
                  href={visitorKofiUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full min-h-[46px] items-center justify-between gap-2.5 rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 hover:bg-zinc-100 dark:hover:bg-[#2c313b] px-4 py-2.5 text-sm font-medium text-zinc-900 dark:text-zinc-100 transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Coffee className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                    <span>Buy a Coffee on Ko-fi</span>
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-zinc-400 shrink-0" aria-hidden="true" />
                </a>
              )}

              <a
                href={visitorVercelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full min-h-[46px] items-center justify-between gap-2.5 rounded-lg bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-zinc-200 px-4 py-2.5 text-sm font-medium text-white dark:text-zinc-950 transition-colors"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Rocket className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Deploy Own Copy on Vercel</span>
                </span>
                <ArrowUpRight className="h-4 w-4 opacity-70 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col md:flex-row overflow-hidden">
            {/* 13-Category Sidebar Navigation */}
            <aside className="border-b md:border-b-0 md:border-r border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-black md:w-56 shrink-0 overflow-x-auto md:overflow-y-auto p-3">
              <nav className="flex md:flex-col gap-1" aria-label="Editor categories">
                {sidebarTabs.map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex min-h-[38px] items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-left text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                          : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-[#2a2e37] amoled:hover:bg-zinc-900'
                      }`}
                    >
                      <span>{tab.label}</span>
                      {typeof tab.count === 'number' && (
                        <span
                          className={`font-mono text-[10px] ${
                            active
                              ? 'text-blue-600 dark:text-blue-400'
                              : 'text-zinc-400 dark:text-zinc-500'
                          }`}
                        >
                          {tab.count}
                        </span>
                      )}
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

              {/* 1. PROFILE */}
              {activeTab === 'profile' && (
                <div className="max-w-3xl space-y-5">
                  <div>
                    <h3 className="font-display text-lg font-bold">Profile</h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Basic personal identity, contact links, and repository URL used across the site and generated CV.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field
                      label="Full Name"
                      value={draft.profile.name}
                      onChange={(v) =>
                        updateDraft(
                          (p) => ({
                            ...p,
                            profile: { ...p.profile, name: v, shortName: v },
                          }),
                          'profile.name'
                        )
                      }
                    />
                    <Field
                      label="Role Title"
                      value={draft.profile.role}
                      onChange={(v) =>
                        updateDraft(
                          (p) => ({ ...p, profile: { ...p.profile, role: v } }),
                          'profile.role'
                        )
                      }
                    />
                    <Field
                      label="Location"
                      value={draft.profile.location}
                      onChange={(v) =>
                        updateDraft(
                          (p) => ({ ...p, profile: { ...p.profile, location: v } }),
                          'profile.location'
                        )
                      }
                    />
                    <Field
                      label="Username / Handle"
                      value={draft.profile.login}
                      onChange={(v) =>
                        updateDraft(
                          (p) => ({ ...p, profile: { ...p.profile, login: v } }),
                          'profile.login'
                        )
                      }
                    />
                    <Field
                      label="Email"
                      value={draft.profile.email}
                      onChange={(v) =>
                        updateDraft(
                          (p) => ({ ...p, profile: { ...p.profile, email: v } }),
                          'profile.email'
                        )
                      }
                    />
                    <Field
                      label="Phone"
                      value={draft.profile.phone}
                      onChange={(v) =>
                        updateDraft(
                          (p) => ({ ...p, profile: { ...p.profile, phone: v } }),
                          'profile.phone'
                        )
                      }
                    />
                    <Field
                      label="GitHub Profile URL"
                      value={draft.profile.profileUrl}
                      onChange={(v) =>
                        updateDraft(
                          (p) => ({ ...p, profile: { ...p.profile, profileUrl: v } }),
                          'profile.profileUrl'
                        )
                      }
                    />
                    <Field
                      label="LinkedIn URL"
                      value={draft.profile.linkedinUrl}
                      onChange={(v) =>
                        updateDraft(
                          (p) => ({ ...p, profile: { ...p.profile, linkedinUrl: v } }),
                          'profile.linkedinUrl'
                        )
                      }
                    />
                    <div className="sm:col-span-2">
                      <Field
                        label="Portfolio Repository URL (optional, used by the Star Repo button)"
                        value={draft.profile.portfolioRepoUrl || ''}
                        onChange={(v) =>
                          updateDraft(
                            (p) => ({
                              ...p,
                              profile: { ...p.profile, portfolioRepoUrl: v || undefined },
                            }),
                            'profile.portfolioRepoUrl'
                          )
                        }
                      />
                    </div>
                  </div>

                  <div className="space-y-4 border-t border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 pt-6">
                    <div>
                      <h4 className="font-display text-base font-bold">Support Links (Patreon &amp; Ko-fi)</h4>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Choose where added support links appear. When set, they are also shown in the signed-in visitor account panel.
                      </p>
                    </div>

                    <div className="rounded-xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 p-4 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Field
                          label="Patreon URL (optional)"
                          placeholder="https://www.patreon.com/yourhandle"
                          value={draft.supportLinks.patreonUrl}
                          onChange={(v) =>
                            updateDraft(
                              (p) => ({
                                ...p,
                                supportLinks: { ...p.supportLinks, patreonUrl: v },
                              }),
                              'supportLinks.patreonUrl'
                            )
                          }
                        />
                        <Field
                          label="Ko-fi URL (optional)"
                          placeholder="https://ko-fi.com/yourhandle"
                          value={draft.supportLinks.kofiUrl}
                          onChange={(v) =>
                            updateDraft(
                              (p) => ({
                                ...p,
                                supportLinks: { ...p.supportLinks, kofiUrl: v },
                              }),
                              'supportLinks.kofiUrl'
                            )
                          }
                        />
                      </div>

                      <div className="space-y-2 pt-1 border-t border-zinc-200/80 dark:border-[#323743] amoled:border-zinc-800">
                        <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                          Show Links In
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          {(
                            [
                              { id: 'navbar', label: 'Navbar' },
                              { id: 'footer', label: 'Footer' },
                              { id: 'both', label: 'Both' },
                            ] as { id: SupportLinksPlacement; label: string }[]
                          ).map((opt) => {
                            const active = draft.supportLinks.placement === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() =>
                                  updateDraft((p) => ({
                                    ...p,
                                    supportLinks: { ...p.supportLinks, placement: opt.id },
                                  }))
                                }
                                className={`min-h-[36px] rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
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
                      </div>
                    </div>
                  </div>

                  <p className="rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 px-3.5 py-2.5 text-xs text-zinc-600 dark:text-zinc-300">
                    Download CV generates a live single-page A4 PDF directly from your visible profile, projects, experience, education, skills, and certifications.
                  </p>
                </div>
              )}

              {/* 2. HERO */}
              {activeTab === 'hero' && (
                <div className="max-w-3xl space-y-6">
                  <div>
                    <h3 className="font-display text-lg font-bold">Hero</h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Manage your hero headline, bio introduction, cover image, and highlight strip.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <Field
                      label="Hero Headline"
                      value={draft.profile.heroHeadline}
                      onChange={(v) =>
                        updateDraft(
                          (p) => ({ ...p, profile: { ...p.profile, heroHeadline: v } }),
                          'hero.headline'
                        )
                      }
                    />

                    <TextAreaField
                      label="Hero Bio Summary"
                      rows={3}
                      value={draft.profile.bio}
                      onChange={(v) =>
                        updateDraft(
                          (p) => ({ ...p, profile: { ...p.profile, bio: v } }),
                          'hero.bio'
                        )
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
                        updateDraft(
                          (p) => ({
                            ...p,
                            profile: { ...p.profile, heroImageAlt: v },
                          }),
                          'hero.imageAlt'
                        )
                      }
                    />
                  </div>

                  {/* Hero Highlights Strip */}
                  <div className="space-y-4 border-t border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 pt-6">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h4 className="font-display text-base font-bold">Hero Highlights Strip</h4>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          Edit, add, hide, or remove columns shown directly below the hero content.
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
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-zinc-100 px-3 py-1.5 text-xs font-medium text-white dark:text-zinc-950 shrink-0 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add Column</span>
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {draft.heroMetrics.map((m) => (
                        <div
                          key={m.id}
                          className={`rounded-xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 p-3.5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end ${
                            m.hidden ? 'opacity-60' : ''
                          }`}
                        >
                          <div className="sm:col-span-2">
                            <Field
                              label="Column Label"
                              value={m.label}
                              onChange={(v) =>
                                updateDraft(
                                  (p) => ({
                                    ...p,
                                    heroMetrics: p.heroMetrics.map((x) =>
                                      x.id === m.id ? { ...x, label: v } : x
                                    ),
                                  }),
                                  `metric.label.${m.id}`
                                )
                              }
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <Field
                              label="Column Value"
                              value={m.value}
                              onChange={(v) =>
                                updateDraft(
                                  (p) => ({
                                    ...p,
                                    heroMetrics: p.heroMetrics.map((x) =>
                                      x.id === m.id ? { ...x, value: v } : x
                                    ),
                                  }),
                                  `metric.value.${m.id}`
                                )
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
                              className="min-h-[40px] px-2.5 rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 text-zinc-500 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* 3. EXPERIENCE */}
              {activeTab === 'experience' && (
                <div className="max-w-3xl space-y-5">
                  <div className="flex items-center justify-between gap-3">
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

                  {draft.experience.map((exp, index) => (
                    <div
                      key={exp.id}
                      className={`rounded-xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 p-5 space-y-4 ${
                        exp.hidden ? 'opacity-60' : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-display font-semibold">
                          {exp.role} {exp.hidden ? '(Hidden)' : ''}
                        </h4>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => moveExperience(index, -1)}
                            disabled={index === 0}
                            aria-label="Move experience up"
                            className="p-2 rounded-lg border border-zinc-200 dark:border-[#363b47] text-zinc-500 hover:bg-zinc-100 dark:hover:bg-[#2c313b] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveExperience(index, 1)}
                            disabled={index === draft.experience.length - 1}
                            aria-label="Move experience down"
                            className="p-2 rounded-lg border border-zinc-200 dark:border-[#363b47] text-zinc-500 hover:bg-zinc-100 dark:hover:bg-[#2c313b] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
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
                            className="px-2.5 text-xs text-red-600 dark:text-red-400 hover:underline cursor-pointer"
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
                            updateDraft(
                              (p) => ({
                                ...p,
                                experience: p.experience.map((x) =>
                                  x.id === exp.id ? { ...x, role: v } : x
                                ),
                              }),
                              `exp.role.${exp.id}`
                            )
                          }
                        />
                        <Field
                          label="Organization"
                          value={exp.organization}
                          onChange={(v) =>
                            updateDraft(
                              (p) => ({
                                ...p,
                                experience: p.experience.map((x) =>
                                  x.id === exp.id ? { ...x, organization: v } : x
                                ),
                              }),
                              `exp.org.${exp.id}`
                            )
                          }
                        />
                        <Field
                          label="Location"
                          value={exp.location}
                          onChange={(v) =>
                            updateDraft(
                              (p) => ({
                                ...p,
                                experience: p.experience.map((x) =>
                                  x.id === exp.id ? { ...x, location: v } : x
                                ),
                              }),
                              `exp.loc.${exp.id}`
                            )
                          }
                        />
                        <Field
                          label="Period"
                          value={exp.period}
                          onChange={(v) =>
                            updateDraft(
                              (p) => ({
                                ...p,
                                experience: p.experience.map((x) =>
                                  x.id === exp.id ? { ...x, period: v } : x
                                ),
                              }),
                              `exp.period.${exp.id}`
                            )
                          }
                        />
                      </div>

                      <TextAreaField
                        label="Summary"
                        rows={2}
                        value={exp.summary}
                        onChange={(v) =>
                          updateDraft(
                            (p) => ({
                              ...p,
                              experience: p.experience.map((x) =>
                                x.id === exp.id ? { ...x, summary: v } : x
                              ),
                            }),
                            `exp.summary.${exp.id}`
                          )
                        }
                      />

                      <TextAreaField
                        label="Bullet Points (one per line)"
                        rows={4}
                        value={exp.deliverables.join('\n')}
                        onChange={(v) =>
                          updateDraft(
                            (p) => ({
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
                            }),
                            `exp.deliverables.${exp.id}`
                          )
                        }
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* 4. PROJECTS */}
              {activeTab === 'projects' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-lg font-bold">Projects</h3>
                      <button
                        type="button"
                        onClick={addProject}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-zinc-100 px-3 py-1.5 text-xs font-medium text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add Project</span>
                      </button>
                    </div>

                    <div className="divide-y divide-zinc-200 dark:divide-[#323743] amoled:divide-zinc-800 rounded-xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950">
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
                                onClick={() => updateProjectField(proj.id, { hidden: !proj.hidden })}
                                title={proj.hidden ? 'Show on site' : 'Hide from site'}
                                aria-label={proj.hidden ? `Show ${proj.title}` : `Hide ${proj.title}`}
                                className="p-1.5 rounded text-zinc-500 hover:bg-zinc-100 dark:hover:bg-[#2c313b] cursor-pointer"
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
                                className="p-1.5 rounded text-zinc-500 hover:bg-zinc-100 dark:hover:bg-[#2c313b] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveProject(index, 1)}
                                disabled={index === draft.projects.length - 1}
                                aria-label="Move down"
                                className="p-1.5 rounded text-zinc-500 hover:bg-zinc-100 dark:hover:bg-[#2c313b] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteProject(proj.id)}
                                aria-label={`Delete ${proj.title}`}
                                className="p-1.5 rounded text-zinc-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-[#2c313b] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="lg:col-span-7">
                    {editingProject ? (
                      <div className="rounded-xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 p-5 space-y-4">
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
                            onChange={(v) =>
                              updateProjectField(editingProject.id, { title: v }, `proj.title.${editingProject.id}`)
                            }
                          />
                          <Field
                            label="Organization / Context"
                            value={editingProject.organization}
                            onChange={(v) =>
                              updateProjectField(
                                editingProject.id,
                                { organization: v },
                                `proj.org.${editingProject.id}`
                              )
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
                              className="w-full min-h-[40px] rounded-lg border border-zinc-300 dark:border-[#363b47] amoled:border-zinc-800 bg-zinc-50 dark:bg-[#2a2e37] amoled:bg-zinc-900 px-3 py-2 text-sm"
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
                              className="w-full min-h-[40px] rounded-lg border border-zinc-300 dark:border-[#363b47] amoled:border-zinc-800 bg-zinc-50 dark:bg-[#2a2e37] amoled:bg-zinc-900 px-3 py-2 text-sm"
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
                            onChange={(v) =>
                              updateProjectField(editingProject.id, { year: v }, `proj.year.${editingProject.id}`)
                            }
                          />
                          <Field
                            label="Primary Language / Stack"
                            value={editingProject.primaryLanguage}
                            onChange={(v) =>
                              updateProjectField(
                                editingProject.id,
                                { primaryLanguage: v },
                                `proj.lang.${editingProject.id}`
                              )
                            }
                          />
                        </div>

                        <TextAreaField
                          label="Short Summary (Card)"
                          rows={2}
                          value={editingProject.summary}
                          onChange={(v) =>
                            updateProjectField(
                              editingProject.id,
                              { summary: v },
                              `proj.summary.${editingProject.id}`
                            )
                          }
                        />

                        <TextAreaField
                          label="Full Description (Modal)"
                          rows={3}
                          value={editingProject.description}
                          onChange={(v) =>
                            updateProjectField(
                              editingProject.id,
                              { description: v },
                              `proj.desc.${editingProject.id}`
                            )
                          }
                        />

                        <Field
                          label="Technologies (comma-separated)"
                          value={editingProject.stack.join(', ')}
                          onChange={(v) =>
                            updateProjectField(
                              editingProject.id,
                              {
                                stack: v
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              },
                              `proj.stack.${editingProject.id}`
                            )
                          }
                        />

                        <TextAreaField
                          label="Key Highlights (one per line)"
                          rows={3}
                          value={editingProject.highlights.join('\n')}
                          onChange={(v) =>
                            updateProjectField(
                              editingProject.id,
                              {
                                highlights: v
                                  .split('\n')
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              },
                              `proj.highlights.${editingProject.id}`
                            )
                          }
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <Field
                            label="Public GitHub Repo Name (optional)"
                            value={editingProject.repoName || ''}
                            onChange={(v) =>
                              updateProjectField(
                                editingProject.id,
                                { repoName: v || undefined },
                                `proj.repoName.${editingProject.id}`
                              )
                            }
                          />
                          <Field
                            label="Public GitHub Repo URL (optional)"
                            value={editingProject.repoUrl || ''}
                            onChange={(v) =>
                              updateProjectField(
                                editingProject.id,
                                { repoUrl: v || undefined },
                                `proj.repoUrl.${editingProject.id}`
                              )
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
                            updateProjectField(
                              editingProject.id,
                              { imageAlt: v || undefined },
                              `proj.imgAlt.${editingProject.id}`
                            )
                          }
                        />
                      </div>
                    ) : (
                      <p className="text-sm text-zinc-500">Select or add a project to edit.</p>
                    )}
                  </div>
                </div>
              )}

              {/* 5. EDUCATION */}
              {activeTab === 'education' && (
                <div className="max-w-3xl space-y-4">
                  <div className="flex items-center justify-between gap-3">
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
                      className={`rounded-xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 p-5 space-y-3 ${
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
                            updateDraft(
                              (p) => ({
                                ...p,
                                education: p.education.map((x) =>
                                  x.id === edu.id ? { ...x, degree: v } : x
                                ),
                              }),
                              `edu.degree.${edu.id}`
                            )
                          }
                        />
                        <Field
                          label="Institution"
                          value={edu.institution}
                          onChange={(v) =>
                            updateDraft(
                              (p) => ({
                                ...p,
                                education: p.education.map((x) =>
                                  x.id === edu.id ? { ...x, institution: v } : x
                                ),
                              }),
                              `edu.inst.${edu.id}`
                            )
                          }
                        />
                        <Field
                          label="Period"
                          value={edu.period}
                          onChange={(v) =>
                            updateDraft(
                              (p) => ({
                                ...p,
                                education: p.education.map((x) =>
                                  x.id === edu.id ? { ...x, period: v } : x
                                ),
                              }),
                              `edu.period.${edu.id}`
                            )
                          }
                        />
                        <Field
                          label="Notes (optional)"
                          value={edu.notes || ''}
                          onChange={(v) =>
                            updateDraft(
                              (p) => ({
                                ...p,
                                education: p.education.map((x) =>
                                  x.id === edu.id ? { ...x, notes: v || undefined } : x
                                ),
                              }),
                              `edu.notes.${edu.id}`
                            )
                          }
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* 6. CERTIFICATIONS */}
              {activeTab === 'certifications' && (
                <div className="max-w-3xl space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-display text-lg font-bold">Certifications</h3>
                    <button
                      type="button"
                      onClick={() => {
                        const nextCert: CertificateItem = {
                          id: `cert-${Date.now()}`,
                          title: 'New Certificate',
                          subtitle: 'Issuing organization or course',
                          date: new Date().getFullYear().toString(),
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
                      className={`rounded-xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end ${
                        cert.hidden ? 'opacity-60' : ''
                      }`}
                    >
                      <Field
                        label="Title"
                        value={cert.title}
                        onChange={(v) =>
                          updateDraft(
                            (p) => ({
                              ...p,
                              certificates: p.certificates.map((x) =>
                                x.id === cert.id ? { ...x, title: v } : x
                              ),
                            }),
                            `cert.title.${cert.id}`
                          )
                        }
                      />
                      <div className="sm:col-span-2">
                        <Field
                          label="Issuer / Subtitle"
                          value={cert.subtitle}
                          onChange={(v) =>
                            updateDraft(
                              (p) => ({
                                ...p,
                                certificates: p.certificates.map((x) =>
                                  x.id === cert.id ? { ...x, subtitle: v } : x
                                ),
                              }),
                              `cert.sub.${cert.id}`
                            )
                          }
                        />
                      </div>
                      <Field
                        label="Date"
                        value={cert.date}
                        onChange={(v) =>
                          updateDraft(
                            (p) => ({
                              ...p,
                              certificates: p.certificates.map((x) =>
                                x.id === cert.id ? { ...x, date: v } : x
                              ),
                            }),
                            `cert.date.${cert.id}`
                          )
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
                          className="min-h-[40px] px-2.5 rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 text-zinc-500 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* 7. TECHNICAL SKILLS */}
              {activeTab === 'skills' && (
                <div className="max-w-3xl space-y-5">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-display text-lg font-bold">Technical Skills</h3>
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
                      className={`rounded-xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 p-5 space-y-4 ${
                        sg.hidden ? 'opacity-60' : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-end justify-between gap-3">
                        <div className="flex-1 min-w-[200px]">
                          <Field
                            label="Group Heading"
                            value={sg.group}
                            onChange={(v) =>
                              updateDraft(
                                (p) => ({
                                  ...p,
                                  skillGroups: p.skillGroups.map((x) =>
                                    x.id === sg.id ? { ...x, group: v } : x
                                  ),
                                }),
                                `sg.group.${sg.id}`
                              )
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
                          className="min-h-[40px] px-3 rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 text-xs text-red-600 dark:text-red-400 cursor-pointer"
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
                                  updateDraft(
                                    (p) => ({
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
                                    }),
                                    `sg.name.${sg.id}.${idx}`
                                  )
                                }
                              />
                            </div>
                            <div className="sm:col-span-3">
                              <Field
                                label="Context"
                                value={item.context}
                                onChange={(v) =>
                                  updateDraft(
                                    (p) => ({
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
                                    }),
                                    `sg.ctx.${sg.id}.${idx}`
                                  )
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
                                className="min-h-[40px] px-2.5 rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 text-zinc-500 hover:text-red-600 cursor-pointer"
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

              {/* 8. CONTACT INFO */}
              {activeTab === 'contact' && (
                <div className="max-w-3xl space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-lg font-bold">Contact Info</h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Manage the contact channels listed beside your inquiry form.
                      </p>
                    </div>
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
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-zinc-100 px-3 py-1.5 text-xs font-medium text-white dark:text-zinc-950 shrink-0 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add Channel</span>
                    </button>
                  </div>

                  {draft.contactChannels.map((ch) => (
                    <div
                      key={ch.id}
                      className={`rounded-xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end ${
                        ch.hidden ? 'opacity-60' : ''
                      }`}
                    >
                      <Field
                        label="Label"
                        value={ch.label}
                        onChange={(v) =>
                          updateDraft(
                            (p) => ({
                              ...p,
                              contactChannels: p.contactChannels.map((x) =>
                                x.id === ch.id ? { ...x, label: v } : x
                              ),
                            }),
                            `ch.label.${ch.id}`
                          )
                        }
                      />
                      <Field
                        label="Display Handle"
                        value={ch.handle}
                        onChange={(v) =>
                          updateDraft(
                            (p) => ({
                              ...p,
                              contactChannels: p.contactChannels.map((x) =>
                                x.id === ch.id ? { ...x, handle: v } : x
                              ),
                            }),
                            `ch.handle.${ch.id}`
                          )
                        }
                      />
                      <div className="sm:col-span-2">
                        <Field
                          label="Link URL"
                          value={ch.href}
                          onChange={(v) =>
                            updateDraft(
                              (p) => ({
                                ...p,
                                contactChannels: p.contactChannels.map((x) =>
                                  x.id === ch.id ? { ...x, href: v } : x
                                ),
                              }),
                              `ch.href.${ch.id}`
                            )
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
                          className="min-h-[40px] px-2.5 rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 text-zinc-500 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* 9. WEBSITE LAYOUT */}
              {activeTab === 'layout' && (
                <div className="max-w-3xl space-y-8">
                  <div className="space-y-4">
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
                              Max Width Value (
                              {draft.layoutSettings.wideMaxWidthUnit === '%' ? '50–100%' : '960–3840px'})
                            </label>
                            <input
                              type="number"
                              min={draft.layoutSettings.wideMaxWidthUnit === '%' ? 50 : 960}
                              max={draft.layoutSettings.wideMaxWidthUnit === '%' ? 100 : 3840}
                              value={draft.layoutSettings.wideMaxWidthValue}
                              onChange={(e) => {
                                const parsed = Number(e.target.value);
                                if (!Number.isFinite(parsed)) return;
                                updateDraft(
                                  (p) => ({
                                    ...p,
                                    layoutSettings: {
                                      ...p.layoutSettings,
                                      wideMaxWidthValue: parsed,
                                    },
                                  }),
                                  'layout.maxWidth'
                                );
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

                  {/* Section Visibility Toggles */}
                  <div className="space-y-4 border-t border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 pt-6">
                    <div>
                      <h3 className="font-display text-lg font-bold">Section Visibility</h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Show or hide entire sections from your public portfolio without deleting their data.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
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
                                ? 'border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 text-zinc-900 dark:text-zinc-100'
                                : 'border-zinc-200/70 dark:border-[#323743]/70 amoled:border-zinc-800/70 bg-zinc-100 dark:bg-[#1f2228] amoled:bg-zinc-900/50 text-zinc-500 dark:text-zinc-400'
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

                  {/* Section Renaming & Headings */}
                  <div className="space-y-4 border-t border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 pt-6">
                    <div>
                      <h3 className="font-display text-lg font-bold">Section Headings &amp; Labels</h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Rename section kickers, titles, and intro copy shown on your public page.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field
                        label="Projects Kicker"
                        value={draft.sectionCopy.projectsKicker}
                        onChange={(v) =>
                          updateDraft(
                            (p) => ({
                              ...p,
                              sectionCopy: { ...p.sectionCopy, projectsKicker: v },
                            }),
                            'copy.projectsKicker'
                          )
                        }
                      />
                      <Field
                        label="Resume Kicker"
                        value={draft.sectionCopy.resumeKicker}
                        onChange={(v) =>
                          updateDraft(
                            (p) => ({
                              ...p,
                              sectionCopy: { ...p.sectionCopy, resumeKicker: v },
                            }),
                            'copy.resumeKicker'
                          )
                        }
                      />
                    </div>
                    <Field
                      label="Projects Heading"
                      value={draft.sectionCopy.projectsHeading}
                      onChange={(v) =>
                        updateDraft(
                          (p) => ({
                            ...p,
                            sectionCopy: { ...p.sectionCopy, projectsHeading: v },
                          }),
                          'copy.projectsHeading'
                        )
                      }
                    />
                    <Field
                      label="Resume Heading"
                      value={draft.sectionCopy.resumeHeading}
                      onChange={(v) =>
                        updateDraft(
                          (p) => ({
                            ...p,
                            sectionCopy: { ...p.sectionCopy, resumeHeading: v },
                          }),
                          'copy.resumeHeading'
                        )
                      }
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field
                        label="Contact Kicker"
                        value={draft.sectionCopy.contactKicker}
                        onChange={(v) =>
                          updateDraft(
                            (p) => ({
                              ...p,
                              sectionCopy: { ...p.sectionCopy, contactKicker: v },
                            }),
                            'copy.contactKicker'
                          )
                        }
                      />
                      <Field
                        label="Contact Heading"
                        value={draft.sectionCopy.contactHeading}
                        onChange={(v) =>
                          updateDraft(
                            (p) => ({
                              ...p,
                              sectionCopy: { ...p.sectionCopy, contactHeading: v },
                            }),
                            'copy.contactHeading'
                          )
                        }
                      />
                    </div>
                    <TextAreaField
                      label="Contact Intro Paragraph"
                      rows={2}
                      value={draft.sectionCopy.contactIntro}
                      onChange={(v) =>
                        updateDraft(
                          (p) => ({
                            ...p,
                            sectionCopy: { ...p.sectionCopy, contactIntro: v },
                          }),
                          'copy.contactIntro'
                        )
                      }
                    />
                  </div>
                </div>
              )}

              {/* 10. SEO / AIO */}
              {activeTab === 'seo' && (
                <div className="max-w-3xl space-y-5">
                  <div>
                    <h3 className="font-display text-lg font-bold">SEO &amp; AI Discovery (AIO)</h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Leave fields blank to generate metadata, JSON-LD schema, and{' '}
                      <code className="font-mono">/llm.txt</code> automatically from your live profile, projects, and skills.
                    </p>
                  </div>

                  <div className="rounded-xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 p-5 space-y-4">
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
                        href="/llms-full.txt"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        /llms-full.txt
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
                        updateDraft(
                          (p) => ({ ...p, seo: { ...p.seo, metaTitle: v } }),
                          'seo.metaTitle'
                        )
                      }
                    />

                    <TextAreaField
                      label="Custom Meta Description (optional, 120–160 chars recommended)"
                      rows={2}
                      value={draft.seo.metaDescription}
                      onChange={(v) =>
                        updateDraft(
                          (p) => ({ ...p, seo: { ...p.seo, metaDescription: v } }),
                          'seo.metaDescription'
                        )
                      }
                    />

                    <Field
                      label="SEO Keywords (comma-separated, optional)"
                      value={draft.seo.keywords.join(', ')}
                      onChange={(v) =>
                        updateDraft(
                          (p) => ({
                            ...p,
                            seo: {
                              ...p.seo,
                              keywords: v
                                .split(',')
                                .map((k) => k.trim())
                                .filter(Boolean),
                            },
                          }),
                          'seo.keywords'
                        )
                      }
                    />

                    <TextAreaField
                      label="AI Overview / AIO Bio Summary (for llm.txt & Schema.org, optional)"
                      rows={3}
                      value={draft.seo.aiSummary}
                      onChange={(v) =>
                        updateDraft(
                          (p) => ({ ...p, seo: { ...p.seo, aiSummary: v } }),
                          'seo.aiSummary'
                        )
                      }
                    />

                    <div className="flex items-center justify-between gap-4 pt-2 border-t border-zinc-200/80 dark:border-[#323743] amoled:border-zinc-800">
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
              )}

              {/* 11. CONTACT INBOX */}
              {activeTab === 'inbox' && (
                <div className="max-w-3xl space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-display text-lg font-bold">
                      Contact Inbox ({inquiries.length})
                    </h3>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void fetchInquiries()}
                        disabled={inquiriesLoading}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-[#363b47] bg-white dark:bg-[#22252c] px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-[#2c313b] cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${inquiriesLoading ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        <span>Refresh</span>
                      </button>

                      {inquiries.length > 0 && !confirmClearInbox && (
                        <button
                          type="button"
                          onClick={() => setConfirmClearInbox(true)}
                          className="text-xs font-medium text-zinc-500 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400 px-2 py-1 cursor-pointer"
                        >
                          Clear All
                        </button>
                      )}
                    </div>
                  </div>

                  {confirmClearInbox && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 dark:border-[#363b47] bg-zinc-100/80 dark:bg-[#22252c] px-4 py-3 text-xs">
                      <span className="text-zinc-700 dark:text-zinc-300">
                        Delete all {inquiries.length} contact messages permanently?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmClearInbox(false)}
                          className="rounded-lg border border-zinc-300 dark:border-[#3f4654] bg-white dark:bg-[#2a2e37] px-3 py-1.5 font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleClearInquiries()}
                          className="rounded-lg bg-zinc-900 dark:bg-zinc-100 px-3 py-1.5 font-medium text-white dark:text-zinc-950 hover:bg-red-600 dark:hover:bg-red-500 dark:hover:text-white transition-colors cursor-pointer"
                        >
                          Confirm Clear
                        </button>
                      </div>
                    </div>
                  )}

                  {inquiriesLoading ? (
                    <p className="text-sm text-zinc-500">Loading inbox...</p>
                  ) : inquiries.length === 0 ? (
                    <div className="rounded-xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 p-6 text-sm text-zinc-500 dark:text-zinc-400">
                      No contact form submissions yet.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {inquiries.map((inq) => (
                        <div
                          key={inq.id}
                          className="rounded-xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 p-4 space-y-2"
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
                          <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap">
                            {inq.message}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 12. BACKUP / IMPORT */}
              {activeTab === 'backup' && (
                <div className="max-w-2xl space-y-6">
                  <div className="rounded-xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 p-6 space-y-4">
                    <h3 className="font-display text-lg font-bold">Backup &amp; Import</h3>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      Active backend engine:{' '}
                      <strong className="text-zinc-900 dark:text-zinc-100">
                        {engineLabel(storageEngine)}
                      </strong>
                      . Exports reflect your current editor state, while imports save directly to the database.
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={handleExportJson}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-white dark:bg-[#2a2e37] amoled:bg-zinc-900 px-4 py-2 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-[#333843] transition-colors cursor-pointer"
                      >
                        <Download className="h-4 w-4" aria-hidden="true" />
                        <span>Export JSON Backup</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowSqlExportDialog(true)}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-white dark:bg-[#2a2e37] amoled:bg-zinc-900 px-4 py-2 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-[#333843] transition-colors cursor-pointer"
                      >
                        <Database className="h-4 w-4" aria-hidden="true" />
                        <span>Export SQL (.sql)</span>
                      </button>

                      <label className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-white dark:bg-[#2a2e37] amoled:bg-zinc-900 px-4 py-2 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-[#333843] transition-colors cursor-pointer">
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

                    {showSqlExportDialog && (
                      <div className="rounded-xl border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-zinc-50 dark:bg-[#1a1c20] p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                              Choose SQL Export Format
                            </h4>
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                              Export only the empty database tables or include your portfolio data and inbox messages.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowSqlExportDialog(false)}
                            aria-label="Close SQL export options"
                            className="p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => handleExportMysqlSql(false)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-[#3f4654] bg-white dark:bg-[#2a2e37] px-3.5 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-[#333843] cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Empty Schema Only</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExportMysqlSql(true)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3.5 py-1.5 text-xs font-medium text-white cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Include Data &amp; Inquiries</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Subtle Reset Portfolio Data Confirmation */}
                  <div className="rounded-xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 p-6 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h4 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          Reset Portfolio Data
                        </h4>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          Restore the initial template defaults across all sections.
                        </p>
                      </div>

                      {!confirmReset && (
                        <button
                          type="button"
                          onClick={() => setConfirmReset(true)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-[#363b47] px-3 py-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-zinc-50 hover:border-zinc-400 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Reset...</span>
                        </button>
                      )}
                    </div>

                    {confirmReset && (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 dark:border-[#363b47] bg-zinc-50 dark:bg-[#1a1c20] px-4 py-3 text-xs">
                        <span className="text-zinc-600 dark:text-zinc-300">
                          Are you sure? Consider exporting a JSON backup first.
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setConfirmReset(false)}
                            className="min-h-[32px] rounded-lg border border-zinc-300 dark:border-[#3f4654] bg-white dark:bg-[#2a2e37] px-3 py-1 font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleResetDefaults()}
                            disabled={saving}
                            className="min-h-[32px] rounded-lg bg-zinc-900 dark:bg-zinc-100 px-3 py-1 font-medium text-white dark:text-zinc-950 hover:bg-red-600 dark:hover:bg-red-500 dark:hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            {saving ? 'Resetting...' : 'Yes, Reset'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 13. ABOUT */}
              {activeTab === 'about' && (
                <div className="max-w-2xl space-y-5">
                  <div className="rounded-xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 p-6 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 shrink-0">
                        <Info className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="font-display text-lg font-bold">About This Portfolio Template</h3>
                        <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                          {versionLabel}
                        </p>
                      </div>
                    </div>

                    <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
                      Open-source developer portfolio &amp; live CMS with server-rendered SEO/AIO
                      metadata, single-page A4 PDF resume generation, dual OAuth login, and support
                      for MongoDB, MySQL, or local NoSQL storage.
                    </p>

                    <div className="border-t border-zinc-200/80 dark:border-[#323743] amoled:border-zinc-800 pt-4 space-y-2 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                          Created by
                        </span>
                        <span className="font-medium text-zinc-950 dark:text-zinc-100">
                          Muhammad Saad (saad1430)
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                          GitHub Profile
                        </span>
                        <a
                          href={TEMPLATE_AUTHOR_GITHUB}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-xs text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          <span>github.com/saad1430</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                          Repository
                        </span>
                        <a
                          href={TEMPLATE_REPO_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-xs text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          <span>github.com/saad1430/portfolio</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-2">
                      <a
                        href={TEMPLATE_REPO_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-zinc-200 dark:border-[#363b47] bg-zinc-50 dark:bg-[#2a2e37] hover:bg-zinc-100 dark:hover:bg-[#333843] px-4 py-2 text-xs font-medium text-zinc-900 dark:text-zinc-100 transition-colors"
                      >
                        <Star className="h-4 w-4 text-amber-500" aria-hidden="true" />
                        <span>View &amp; Star Repository</span>
                      </a>

                      <a
                        href={VERCEL_DEPLOY_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-zinc-200 px-4 py-2 text-xs font-medium text-white dark:text-zinc-950 transition-colors"
                      >
                        <span>Deploy Copy on Vercel</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Inline Unsaved Changes / Discard Confirmation Overlay */}
        {confirmPrompt && isOwnerSession && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-zinc-950/55 backdrop-blur-[2px] p-4">
            <div
              role="alertdialog"
              aria-modal="true"
              aria-label="Unsaved changes confirmation"
              className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 p-6 shadow-2xl space-y-4"
            >
              <div className="space-y-1.5">
                <h3 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50">
                  {confirmPrompt === 'discard'
                    ? 'Discard unsaved changes?'
                    : confirmPrompt === 'logout'
                    ? 'Unsaved changes before signing out'
                    : 'Unsaved changes before closing'}
                </h3>
                <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                  {confirmPrompt === 'discard'
                    ? 'All edits made since your last save will be undone and restored to the saved version.'
                    : 'You have unsaved edits in the Portfolio Editor. Save or discard them before leaving.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmPrompt(null)}
                  className="min-h-[38px] rounded-lg border border-zinc-200 dark:border-[#363b47] bg-white dark:bg-[#2a2e37] px-3.5 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-[#333843] cursor-pointer"
                >
                  Keep Editing
                </button>

                <button
                  type="button"
                  onClick={handleConfirmDiscardAction}
                  className="min-h-[38px] rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-3.5 py-1.5 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/50 cursor-pointer"
                >
                  {confirmPrompt === 'discard' ? 'Confirm Discard' : 'Discard Changes'}
                </button>

                {confirmPrompt !== 'discard' && (
                  <button
                    type="button"
                    onClick={() => void handleSaveAndProceed()}
                    disabled={saving}
                    className="min-h-[38px] rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-3.5 py-1.5 text-xs font-medium text-white cursor-pointer"
                  >
                    {saving
                      ? 'Saving...'
                      : confirmPrompt === 'logout'
                      ? 'Save & Sign Out'
                      : 'Save & Close'}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
